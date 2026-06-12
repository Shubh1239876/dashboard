import logging
import numpy as np
import pandas as pd
from datetime import datetime

logger = logging.getLogger("petrodesk_backend")

class SignalGenerator:
    def __init__(self, data_store, regime_engine, regression_engine):
        self.data_store = data_store
        self.regime_engine = regime_engine
        self.regression_engine = regression_engine
        self.ranked_signals = []

    def generate_signals(self) -> list:
        logger.info("Generating analytical signals...")
        
        current_regime_info = self.regime_engine.get_current_regime()
        if not current_regime_info or "regime_id" not in current_regime_info:
            logger.warning("No valid regime info available for signal generation.")
            return []
            
        current_regime_id = str(current_regime_info["regime_id"])
        
        df = self.data_store.get_all_features_df()
        if df.empty:
            logger.warning("No feature data for signal generation.")
            return []
            
        features_df = self.regime_engine._compute_features(df)
        
        # Ensure spreads are computed
        if 'HO=F' in df.columns and 'BZ=F' in df.columns:
            features_df['gasoil_crack'] = df['HO=F'] * 42 - df['BZ=F']
        else:
            features_df['gasoil_crack'] = 0.0
            
        if 'NG=F' in df.columns and 'CL=F' in df.columns:
            features_df['ng_oil_ratio'] = df['NG=F'] / df['CL=F'] * 100
        else:
            features_df['ng_oil_ratio'] = 0.0
            
        latest_features = features_df.iloc[-1]
        
        all_models = self.regression_engine.get_model_outputs()
        rolling_data = self.regression_engine.get_rolling_data()
        
        signals = []
        
        for spread, models in all_models.items():
            try:
                regime_models = models.get("regime_specific", {})
                if current_regime_id not in regime_models:
                    continue
                    
                model = regime_models[current_regime_id]
                if model.get("status") != "success":
                    continue
                    
                actual_val = float(latest_features.get(spread, 0.0))
                
                # Predict fair value manually from coefficients
                coeffs = model.get("coefficients", {})
                pred_val = 0.0
                for feature, coef in coeffs.items():
                    val = float(latest_features.get(feature, 0.0))
                    # Normalization handled by ridgeCV pipeline, but here we just use the pre-computed latest prediction
                    # Actually, better to use the one saved in the model
                
                pred_val = float(model.get("latest_prediction", actual_val))
                
                residual = actual_val - pred_val
                
                # Z-score against regime residuals (approximation: use spread_history if available, 
                # or just use model r_squared to estimate typical error)
                # For simplicity, we assume error std dev is roughly proportional to actual std dev
                # * (1 - R^2).
                
                historical_spread = df[spread] if spread in df.columns else features_df[spread]
                spread_std = historical_spread.std()
                r_squared = float(model.get("r_squared", 0.0))
                # rough estimate of residual standard error
                rmse = spread_std * np.sqrt(max(0, 1 - r_squared))
                if rmse == 0: rmse = 1.0
                
                z_score = residual / rmse
                
                if abs(z_score) >= 0.0: # Always show signals for demo purposes, ranked by score
                    direction = "SPREAD_TOO_WIDE" if z_score > 0 else "SPREAD_TOO_NARROW"
                    
                    obs_count = int(model.get("observation_count", 0))
                    
                    # stability from rolling models
                    r2_list = rolling_data.get(spread, {}).get("r_squared", [])
                    if r2_list:
                        r2_std = np.std(r2_list[-63:]) if len(r2_list) >= 63 else np.std(r2_list)
                        stability = 1.0 - min(r2_std * 10, 1.0)
                    else:
                        stability = 0.5
                        
                    reversion = 0.5 # Default placeholder
                    
                    rank_score = self._compute_composite_score(z_score, r_squared, obs_count, stability, reversion)
                    
                    confidence = "HIGH" if rank_score > 75 else "MEDIUM" if rank_score > 50 else "LOW"
                    
                    signal = {
                        "signal_id": f"{spread}_{datetime.now().strftime('%Y%m%d')}",
                        "spread_name": spread.replace('_', ' ').title(),
                        "current_value": actual_val,
                        "predicted_fair_value": pred_val,
                        "residual": residual,
                        "z_score": z_score,
                        "direction": direction,
                        "confidence": confidence,
                        "composite_rank_score": float(rank_score),
                        "regime_id": int(current_regime_id),
                        "regime_name": current_regime_info.get("name", "Unknown"),
                        "regime_r_squared": r_squared,
                        "regime_observations": obs_count,
                        "explanation": f"In {current_regime_info.get('name')}, {spread.replace('_', ' ')} is {direction}. Actual: {actual_val:.2f}, Fair: {pred_val:.2f}."
                    }
                    signals.append(signal)
                    
            except Exception as e:
                logger.error(f"Error generating signal for {spread}: {e}")
                
        signals.sort(key=lambda x: x["composite_rank_score"], reverse=True)
        self.ranked_signals = signals
        self.data_store.save_signals(signals)
        
        logger.info(f"Generated {len(signals)} signals.")
        return signals

    def _compute_composite_score(self, z_score, r_squared, obs_count, coeff_stability, mean_reversion_rate) -> float:
        z_score_component = min(abs(z_score) / 3.0, 1.0) * 100 * 0.30
        r2_component = r_squared * 100 * 0.25
        obs_component = min(obs_count / 500, 1.0) * 100 * 0.15
        stability_component = coeff_stability * 100 * 0.15
        reversion_component = mean_reversion_rate * 100 * 0.15
        
        return z_score_component + r2_component + obs_component + stability_component + reversion_component

    def get_ranked_signals(self) -> list:
        return self.ranked_signals
