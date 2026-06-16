import logging
import pandas as pd
import numpy as np
import json
from sklearn.mixture import GaussianMixture
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger("petrodesk_backend")

class RegimeEngine:
    def __init__(self, data_store):
        self.data_store = data_store
        self.scaler = StandardScaler()
        self.best_hmm = None
        self.current_regime_info = None

    def run_classification(self) -> dict:
        logger.info("Running Regime Engine Classification...")
        df = self.data_store.get_all_features_df()
        if df.empty:
            logger.warning("Feature DataFrame is empty. Cannot run classification.")
            return {"status": "error", "message": "No data"}

        features_df = self._compute_features(df)
        if features_df.empty:
            logger.warning("Computed features DataFrame is empty.")
            return {"status": "error", "message": "No valid features"}

        try:
            best_model, regime_labels_array, n_states = self._fit_gmm(features_df)
            self.best_gmm = best_model
            
            characteristics = self._characterize_regimes(features_df, regime_labels_array, n_states, best_model)
            sub_regimes = self._compute_sub_regimes(features_df)
            
            # Add regime labels to a dataframe to save to db
            regime_df = pd.DataFrame(index=features_df.index)
            regime_df['regime_id'] = regime_labels_array
            regime_df['regime_name'] = regime_df['regime_id'].map(lambda x: characteristics.get(x, {}).get('name', f'Regime {x}'))
            
            # Simple confidence proxy (hmm doesn't directly give this easily per day without predict_proba)
            probs = best_model.predict_proba(self.scaler.transform(features_df[['wti_returns_5d', 'realized_vol_21d', 'inventory_zscore', 'vix_level']]))
            regime_df['confidence'] = np.max(probs, axis=1)
            
            # Sub-regimes to json
            drivers_list = []
            for i in range(len(features_df)):
                drivers = {
                    "curve_structure": sub_regimes['curve_structure'].iloc[i],
                    "volatility_bucket": sub_regimes['volatility_bucket'].iloc[i],
                    "inventory_regime": sub_regimes['inventory_regime'].iloc[i],
                    "seasonal_phase": sub_regimes['seasonal_phase'].iloc[i]
                }
                drivers_list.append(json.dumps(drivers))
            regime_df['drivers_json'] = drivers_list

            self.data_store.save_regime_labels(regime_df)
            
            current_id = int(regime_labels_array[-1])
            self.current_regime_info = {
                "regime_id": current_id,
                "name": characteristics.get(current_id, {}).get('name', f'Regime {current_id}'),
                "confidence": float(regime_df['confidence'].iloc[-1]),
                "sub_regimes": {
                    "curve_structure": sub_regimes['curve_structure'].iloc[-1],
                    "volatility_bucket": sub_regimes['volatility_bucket'].iloc[-1],
                    "inventory_regime": sub_regimes['inventory_regime'].iloc[-1],
                    "seasonal_phase": sub_regimes['seasonal_phase'].iloc[-1]
                },
                "characteristics": characteristics,
                "transition_matrix": [] # Transition matrix unavailable with GMM
            }
            logger.info(f"Regime classification complete. Current: {self.current_regime_info['name']}")
            return self.current_regime_info
            
        except Exception as e:
            logger.error(f"Error in regime classification: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}

    def _compute_features(self, df: pd.DataFrame) -> pd.DataFrame:
        features = pd.DataFrame(index=df.index)
        
        # Prices
        cl_close = df.get('CL=F')
        if cl_close is None: return pd.DataFrame()
        
        features['wti_returns_5d'] = cl_close.pct_change(5)
        features['wti_returns_21d'] = cl_close.pct_change(21)
        features['realized_vol_21d'] = cl_close.pct_change(1).rolling(21).std() * np.sqrt(252)
        features['realized_vol_63d'] = cl_close.pct_change(1).rolling(63).std() * np.sqrt(252)
        
        # Spreads
        if 'BZ=F' in df.columns:
            features['brent_wti_spread'] = df['BZ=F'] - cl_close
        else:
            features['brent_wti_spread'] = 0.0
            
        if 'CL=F' in df.columns and 'CL=F_c2' in df.columns:
            features['wti_time_spread'] = df['CL=F'] - df['CL=F_c2']
        else:
            features['wti_time_spread'] = 0.0
            
        if 'CL=F' in df.columns and 'CL=F_c12' in df.columns:
            features['wti_time_spread_m1_m12'] = df['CL=F'] - df['CL=F_c12']
        else:
            features['wti_time_spread_m1_m12'] = 0.0
            
        if all(k in df.columns for k in ['HO=F', 'RB=F']):
            features['crack_spread_321'] = (2 * df['RB=F'] * 42 + df['HO=F'] * 42 - 3 * cl_close) / 3
        else:
            features['crack_spread_321'] = 0.0

        # Inventory
        inv_val = df.get('inv_value')
        if inv_val is not None:
            roll_mean = inv_val.rolling(260).mean()
            roll_std = inv_val.rolling(260).std()
            features['inventory_zscore'] = (inv_val - roll_mean) / roll_std
            features['inventory_weekly_change'] = df.get('inv_change', 0.0)
        else:
            features['inventory_zscore'] = 0.0
            features['inventory_weekly_change'] = 0.0

        # Macro
        features['vix_level'] = df.get('VIXCLS', df.get('^VIX', 20.0))
        dxy = df.get('DTWEXBGS', df.get('DX-Y.NYB'))
        if dxy is not None:
            features['dxy_returns_21d'] = dxy.pct_change(21)
        else:
            features['dxy_returns_21d'] = 0.0
            
        features['yield_curve'] = df.get('T10Y2Y', df.get('^TNX', 0.0))

        # Seasonality
        day_of_year = features.index.dayofyear
        features['seasonal_sin'] = np.sin(2 * np.pi * day_of_year / 365.25)
        features['seasonal_cos'] = np.cos(2 * np.pi * day_of_year / 365.25)

        return features.dropna()

    def _fit_gmm(self, features_df: pd.DataFrame) -> tuple:
        cols = ['wti_returns_5d', 'realized_vol_21d', 'inventory_zscore', 'vix_level']
        X_raw = features_df[cols].values
        X_scaled = self.scaler.fit_transform(X_raw)

        best_score = float('inf')
        best_model = None
        best_n_states = 3
        best_labels = None

        for n_states in [2, 3, 4]:
            try:
                model = GaussianMixture(n_components=n_states, covariance_type="full", random_state=42)
                model.fit(X_scaled)
                bic = model.bic(X_scaled)
                
                if bic < best_score:
                    best_score = bic
                    best_model = model
                    best_n_states = n_states
                    best_labels = model.predict(X_scaled)
            except Exception as e:
                logger.warning(f"GMM fit failed for n={n_states}: {e}")

        if best_model is None:
            raise ValueError("Failed to fit any GMM models")

        return best_model, best_labels, best_n_states

    def _characterize_regimes(self, features_df: pd.DataFrame, labels: np.array, n_states: int, model) -> dict:
        chars = {}
        
        # Pre-compute global medians/percentiles for smarter labeling
        med_vol = features_df['realized_vol_21d'].median()
        med_ret = features_df['wti_returns_5d'].median()
        med_inv = features_df['inventory_zscore'].median()
        med_vix = features_df['vix_level'].median()
        
        for i in range(n_states):
            mask = (labels == i)
            subset = features_df[mask]
            
            if len(subset) == 0:
                chars[i] = {"name": f"Empty Regime {i}"}
                continue
                
            mean_ret = subset['wti_returns_5d'].mean()
            mean_vol = subset['realized_vol_21d'].mean()
            mean_inv = subset['inventory_zscore'].mean()
            mean_vix = subset['vix_level'].mean()
            obs_count = len(subset)
            
            # Calculate average run length (consecutive days in same regime)
            regime_positions = np.where(mask)[0]
            if len(regime_positions) > 1:
                diffs = np.diff(regime_positions)
                runs = []
                current_run = 1
                for d in diffs:
                    if d == 1:
                        current_run += 1
                    else:
                        runs.append(current_run)
                        current_run = 1
                runs.append(current_run)
                avg_duration = float(np.mean(runs))
            else:
                avg_duration = 1.0
            
            # Multi-dimensional labeling using return, vol, inventory, and VIX
            # This creates more distinct labels than a simple 2x2 grid
            is_bull = mean_ret > 0
            is_high_vol = mean_vol > med_vol
            is_draw = mean_inv < med_inv  # Below median = tighter supply
            is_high_fear = mean_vix > med_vix
            
            if is_bull and not is_high_vol and is_draw:
                name = "Bull Trend / Tight Supply"
            elif is_bull and not is_high_vol and not is_draw:
                name = "Steady Accumulation"
            elif not is_bull and is_high_vol and is_high_fear:
                name = "Risk-Off Selldown"
            elif not is_bull and is_high_vol and not is_high_fear:
                name = "Bearish Liquidation"
            elif is_bull and is_high_vol and is_draw:
                name = "Volatile Recovery"
            elif is_bull and is_high_vol and not is_draw:
                name = "Speculative Rally"
            elif not is_bull and not is_high_vol and is_draw:
                name = "Quiet Contango / Draw"
            elif not is_bull and not is_high_vol:
                name = "Range-Bound / Contango"
            else:
                name = f"Mixed Regime"
                
            chars[i] = {
                "name": name,
                "mean_return": float(mean_ret),
                "mean_volatility": float(mean_vol),
                "mean_inventory_zscore": float(mean_inv),
                "mean_vix": float(mean_vix),
                "observation_count": int(obs_count),
                "avg_duration_days": float(avg_duration)
            }
        
        # Enforce unique names — if duplicates exist, append a distinguishing qualifier
        name_counts = {}
        for i, c in chars.items():
            n = c.get("name", "")
            name_counts[n] = name_counts.get(n, 0) + 1
        
        duplicated = {n for n, count in name_counts.items() if count > 1}
        
        if duplicated:
            for i, c in chars.items():
                if c.get("name") in duplicated:
                    # Differentiate by the most distinctive feature
                    vol_label = "High Vol" if c["mean_volatility"] > med_vol * 1.1 else "Low Vol"
                    inv_label = "Tight Inv" if c["mean_inventory_zscore"] < -0.3 else "Ample Inv" if c["mean_inventory_zscore"] > 0.3 else "Neutral Inv"
                    chars[i]["name"] = f"{c['name']} ({vol_label}, {inv_label})"
            
        return chars

    def _compute_sub_regimes(self, df: pd.DataFrame) -> pd.DataFrame:
        subs = pd.DataFrame(index=df.index)
        
        # Curve Structure (Time Spread)
        # Using wti_time_spread (M1 - M2). If > 0, Backwardation. If < 0, Contango.
        time_spread = df['wti_time_spread']
        spread_std = time_spread.std()
        
        def curve_bucket(val):
            if val > spread_std: return "Deep Backwardation"
            if val > 0: return "Backwardation"
            if val < -spread_std: return "Deep Contango"
            return "Contango"
            
        subs['curve_structure'] = time_spread.apply(curve_bucket)
        
        # Volatility
        vol_33 = df['realized_vol_21d'].quantile(0.33)
        vol_66 = df['realized_vol_21d'].quantile(0.66)
        
        def vol_bucket(v):
            if v < vol_33: return "Low"
            if v < vol_66: return "Medium"
            return "High"
            
        subs['volatility_bucket'] = df['realized_vol_21d'].apply(vol_bucket)
        
        # Inventory
        def inv_regime(z):
            if z < -1: return "Deep Draw"
            if z < 0: return "Draw"
            if z < 1: return "Build"
            return "Heavy Build"
            
        subs['inventory_regime'] = df['inventory_zscore'].apply(inv_regime)
        
        # Seasonality
        def season(m):
            if 5 <= m <= 9: return "Driving Season"
            if m >= 11 or m <= 3: return "Heating Season"
            return "Shoulder"
            
        subs['seasonal_phase'] = df.index.month.map(season)
        
        return subs

    def get_current_regime(self) -> dict:
        return self.current_regime_info or {"status": "initializing"}

    def get_regime_history(self) -> dict:
        cur = self.data_store.conn.cursor()
        cur.execute("SELECT date, regime_id, regime_name FROM regime_labels ORDER BY date")
        rows = cur.fetchall()
        
        dates = []
        regimes = []
        names_map = {}
        
        for r in rows:
            dates.append(r[0])
            regimes.append(r[1])
            names_map[r[1]] = r[2]
            
        return {
            "dates": dates,
            "regimes": regimes,
            "regime_names": names_map
        }

    def get_regime_characteristics(self) -> dict:
        if not self.current_regime_info:
            return {}
        return {
            "characteristics": self.current_regime_info.get("characteristics", {}),
            "transition_matrix": self.current_regime_info.get("transition_matrix", [])
        }

    def get_spread_history_with_regimes(self) -> dict:
        df_features = self._compute_features(self.data_store.get_all_features_df())
        if df_features.empty: return {}
        
        cur = self.data_store.conn.cursor()
        cur.execute("SELECT date, regime_id, regime_name, drivers_json FROM regime_labels ORDER BY date")
        
        import json
        regime_data = {}
        for row in cur.fetchall():
            try:
                drivers = json.loads(row[3]) if row[3] else {}
            except Exception:
                drivers = {}
            regime_data[row[0]] = (row[1], row[2], drivers)
        
        dates = []
        spreads = {}
        spread_names = ['brent_wti_spread', 'crack_spread_321', 'wti_time_spread', 'wti_time_spread_m1_m12']
        
        for name in spread_names:
            spreads[name] = []
            
        regimes = []
        curve_structures = []
        
        for idx, row in df_features.iterrows():
            date_str = idx.strftime('%Y-%m-%d')
            dates.append(date_str)
            for name in spread_names:
                spreads[name].append(float(row.get(name, 0.0)))
                
            r_id, r_name, drivers = regime_data.get(date_str, (0, "Unknown", {}))
            regimes.append(r_id)
            curve_structures.append(drivers.get("curve_structure", "Unknown"))
            
        return {
            "dates": dates,
            "spreads": spreads,
            "regimes": regimes,
            "curve_structures": curve_structures
        }
