import logging
import pandas as pd
import numpy as np
import statsmodels.api as sm
from sklearn.linear_model import RidgeCV, LassoCV
from sklearn.model_selection import TimeSeriesSplit
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

logger = logging.getLogger("petrodesk_backend")

class RegressionEngine:
    def __init__(self, data_store, regime_engine):
        self.data_store = data_store
        self.regime_engine = regime_engine
        self.results = {}
        self.rolling_data = {}
        self.feature_importances = {}

        self.spreads_to_model = [
            'brent_wti_spread',
            'crack_spread_321',
            'gasoil_crack',
            'ng_oil_ratio'
        ]

        self.feature_cols = [
            'inventory_zscore',
            'inventory_weekly_change',
            'vix_level',
            'dxy_returns_21d',
            'realized_vol_21d',
            'seasonal_sin',
            'seasonal_cos',
            'yield_curve'
        ]

    def run_all_models(self, factor_weights: dict = None) -> dict:
        logger.info("Running all regression models...")
        
        # Default neutral weights if none provided
        if factor_weights is None:
            factor_weights = {col: 1.0 for col in self.feature_cols}
            # Append NLP sentiment factor default
            factor_weights['sentiment_score'] = 1.0
        
        df = self.data_store.get_all_features_df()
        if df.empty:
            logger.warning("Empty data for regression engine.")
            return {}

        features_df = self.regime_engine._compute_features(df)
        
        # Add the spreads that aren't computed in regime_engine
        if 'HO=F' in df.columns and 'BZ=F' in df.columns:
            features_df['gasoil_crack'] = df['HO=F'] * 42 - df['BZ=F']
        else:
            features_df['gasoil_crack'] = 0.0
            
        if 'NG=F' in df.columns and 'CL=F' in df.columns:
            features_df['ng_oil_ratio'] = df['NG=F'] / df['CL=F'] * 100
        else:
            features_df['ng_oil_ratio'] = 0.0

        # Get regime labels
        cur = self.data_store.conn.cursor()
        cur.execute("SELECT date, regime_id FROM regime_labels ORDER BY date")
        regime_map = {row[0]: row[1] for row in cur.fetchall()}
        
        regime_labels = []
        for idx in features_df.index:
            date_str = idx.strftime('%Y-%m-%d')
            regime_labels.append(regime_map.get(date_str, 0))
            
        features_df['regime_id'] = regime_labels

        for spread in self.spreads_to_model:
            try:
                logger.info(f"Modeling spread: {spread}")
                X, y, dates, regimes = self._prepare_regression_data(features_df, spread)
                
                if len(X) < 100:
                    logger.warning(f"Not enough data for {spread}")
                    continue

                self.results[spread] = {
                    "ols": self._run_full_sample_ols(X, y),
                    "ridge": self._run_ridge(X, y, factor_weights),
                    "lasso": self._run_lasso(X, y),
                    "regime_specific": self._run_regime_specific(X, y, regimes)
                }
                
                self.rolling_data[spread] = self._run_rolling_ols(X, y)
                self.feature_importances[spread] = self._compute_feature_importance(X, y)
                
            except Exception as e:
                logger.error(f"Error modeling {spread}: {e}")
                
        logger.info("Regression models complete.")
        return self.results

    def _prepare_regression_data(self, features_df: pd.DataFrame, spread_name: str) -> tuple:
        df = features_df[self.feature_cols + [spread_name, 'regime_id']].dropna()
        X = df[self.feature_cols]
        y = df[spread_name]
        dates = df.index
        regimes = df['regime_id']
        return X, y, dates, regimes

    def _run_full_sample_ols(self, X: pd.DataFrame, y: pd.Series) -> dict:
        X_scaled = pd.DataFrame(StandardScaler().fit_transform(X), columns=X.columns, index=X.index)
        X_with_const = sm.add_constant(X_scaled)
        model = sm.OLS(y, X_with_const).fit()
        
        coeffs = model.params.to_dict()
        p_values = model.pvalues.to_dict()
        
        return {
            "r_squared": float(model.rsquared),
            "adj_r_squared": float(model.rsquared_adj),
            "coefficients": {k: float(v) for k, v in coeffs.items()},
            "p_values": {k: float(v) for k, v in p_values.items()}
        }

    def _run_ridge(self, X: pd.DataFrame, y: pd.Series, factor_weights: dict = None) -> dict:
        tscv = TimeSeriesSplit(n_splits=5)
        
        # Apply custom factor weighting by scaling features before Ridge penalty
        X_scaled = StandardScaler().fit_transform(X)
        X_scaled_df = pd.DataFrame(X_scaled, columns=X.columns, index=X.index)
        
        if factor_weights:
            for col in X_scaled_df.columns:
                weight = factor_weights.get(col, 1.0)
                # Multiply by sqrt(weight) so the penalty is effectively divided by weight
                X_scaled_df[col] = X_scaled_df[col] * np.sqrt(max(weight, 0.01))
                
        model = RidgeCV(cv=tscv)
        model.fit(X_scaled_df, y)
        
        coeffs = dict(zip(X.columns, model.coef_))
        
        return {
            "r_squared": float(model.score(X_scaled_df, y)),
            "best_alpha": float(model.alpha_),
            "coefficients": {k: float(v) for k, v in coeffs.items()}
        }

    def _run_lasso(self, X: pd.DataFrame, y: pd.Series) -> dict:
        tscv = TimeSeriesSplit(n_splits=5)
        model = make_pipeline(StandardScaler(), LassoCV(cv=tscv, random_state=42))
        model.fit(X, y)
        
        lasso = model.named_steps['lassocv']
        coeffs = dict(zip(X.columns, lasso.coef_))
        
        return {
            "r_squared": float(model.score(X, y)),
            "best_alpha": float(lasso.alpha_),
            "coefficients": {k: float(v) for k, v in coeffs.items()}
        }

    def _run_rolling_ols(self, X: pd.DataFrame, y: pd.Series, window=63) -> dict:
        # Avoid statsmodels RollingOLS for simplicity/stability, compute manually
        X_arr = X.values
        y_arr = y.values
        
        r2_list = []
        coef_list = {col: [] for col in X.columns}
        coef_list['const'] = []
        dates_list = []
        
        for i in range(window, len(X)):
            X_win = X_arr[i-window:i]
            y_win = y_arr[i-window:i]
            
            # Simple scaling for the window
            scaler = StandardScaler()
            X_win_scaled = scaler.fit_transform(X_win)
            
            # Add constant
            X_win_c = np.column_stack([np.ones(len(X_win_scaled)), X_win_scaled])
            
            try:
                # OLS: beta = (X'X)^-1 X'Y
                beta = np.linalg.inv(X_win_c.T @ X_win_c) @ X_win_c.T @ y_win
                
                # R2
                y_pred = X_win_c @ beta
                ss_res = np.sum((y_win - y_pred)**2)
                ss_tot = np.sum((y_win - np.mean(y_win))**2)
                r2 = 1 - (ss_res / ss_tot) if ss_tot > 0 else 0
                
                r2_list.append(float(r2))
                coef_list['const'].append(float(beta[0]))
                for j, col in enumerate(X.columns):
                    coef_list[col].append(float(beta[j+1]))
                    
                dates_list.append(X.index[i].strftime('%Y-%m-%d'))
                
            except np.linalg.LinAlgError:
                # Singular matrix, skip
                r2_list.append(0.0)
                coef_list['const'].append(0.0)
                for col in X.columns:
                    coef_list[col].append(0.0)
                dates_list.append(X.index[i].strftime('%Y-%m-%d'))

        return {
            "dates": dates_list,
            "r_squared": r2_list,
            "coefficients": coef_list
        }

    def _run_regime_specific(self, X: pd.DataFrame, y: pd.Series, regimes: pd.Series) -> dict:
        results = {}
        unique_regimes = regimes.unique()
        
        for r in unique_regimes:
            mask = (regimes == r)
            X_r = X[mask]
            y_r = y[mask]
            
            if len(X_r) < 30:
                results[str(r)] = {"status": "insufficient_data", "observation_count": len(X_r)}
                continue
                
            try:
                tscv = TimeSeriesSplit(n_splits=min(5, len(X_r)//5))
                model = make_pipeline(StandardScaler(), RidgeCV(cv=tscv))
                model.fit(X_r, y_r)
                
                ridge = model.named_steps['ridgecv']
                coeffs = dict(zip(X.columns, ridge.coef_))
                
                # Get latest prediction
                latest_X = X_r.iloc[-1:]
                pred = float(model.predict(latest_X)[0])
                
                results[str(r)] = {
                    "status": "success",
                    "observation_count": len(X_r),
                    "r_squared": float(model.score(X_r, y_r)),
                    "coefficients": {k: float(v) for k, v in coeffs.items()},
                    "latest_prediction": pred
                }
            except Exception as e:
                results[str(r)] = {"status": "error", "message": str(e)}
                
        return results

    def _compute_feature_importance(self, X: pd.DataFrame, y: pd.Series) -> list:
        # Use Lasso for feature importance ranking
        tscv = TimeSeriesSplit(n_splits=5)
        model = make_pipeline(StandardScaler(), LassoCV(cv=tscv, random_state=42))
        model.fit(X, y)
        
        lasso = model.named_steps['lassocv']
        coefs = np.abs(lasso.coef_)
        
        # Normalize to 0-100%
        total = np.sum(coefs)
        if total > 0:
            importances = coefs / total * 100
        else:
            importances = coefs
            
        ranking = []
        for i, col in enumerate(X.columns):
            ranking.append({
                "feature": col,
                "importance_score": float(importances[i]),
                "coefficient": float(lasso.coef_[i])
            })
            
        ranking.sort(key=lambda x: x["importance_score"], reverse=True)
        return ranking

    def get_model_outputs(self) -> dict:
        return self.results

    def get_rolling_data(self) -> dict:
        return self.rolling_data

    def get_feature_importance(self) -> dict:
        return self.feature_importances
