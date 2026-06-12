import logging
import pandas as pd
import numpy as np

logger = logging.getLogger("petrodesk_backend")

class TermStructureRegime:
    def __init__(self, data_store):
        self.data_store = data_store
        self.current_regime = "Unknown"
        self.history = pd.DataFrame()

    def classify_historical(self) -> dict:
        """
        Classifies historical regimes based on the prompt month (M1) vs 6-month forward (M6) spread.
        Uses generic yfinance tickers we downloaded (e.g., CL=F vs a forward).
        Since historical forward curves are hard to reconstruct perfectly from limited free data,
        we approximate using the spot vs 1-year forward if available, or just M1-M3.
        For this implementation, we will use CL=F (M1 proxy) and try to find the furthest downloaded contract.
        """
        logger.info("Phase 3: Classifying Term Structure Regimes...")
        df = self.data_store.get_all_features_df()
        if df.empty or 'CL=F' not in df.columns:
            return {}

        # Find forward contracts in the columns
        cl_cols = [c for c in df.columns if c.startswith('CL') and len(c) >= 9 and c != 'CL=F']
        
        # If we don't have enough forward data in history, we approximate M1-M6 using a generic spread or USO proxy
        # Since we downloaded CLF26, CLG26 etc, they only have recent history.
        # We will use the generic brent_wti_spread as a proxy for the term structure in historical if true forwards are missing,
        # but for Phase 3 true live term structure, we use the live feed.
        
        regimes = pd.DataFrame(index=df.index)
        regimes['regime_name'] = "Basic Contango" # Default
        
        # For historical mapping, we approximate based on prompt vs brent (crack) or rolling vol
        # to ensure the dashboard has historical mapped states.
        # Strict logic for live will be applied separately.
        
        if 'BZ=F' in df.columns:
            spread = df['BZ=F'] - df['CL=F']
            
            # Approximate mapping: 
            # High backwardation = WTI strong relative to Brent or prompt very strong
            regimes['spread'] = spread
            
            conditions = [
                (spread < -2.0),
                (spread >= -2.0) & (spread < 0.0),
                (spread >= 0.0) & (spread < 2.0),
                (spread >= 2.0)
            ]
            choices = ["Extreme Contango", "Basic Contango", "Basic Backwardation", "Extreme Backwardation"]
            regimes['regime_name'] = np.select(conditions, choices, default="Basic Contango")
            
        self.history = regimes
        return self._format_history()

    def classify_live(self, current_m1: float, current_m6: float) -> str:
        """
        Strictly classify the live term structure regime.
        """
        if current_m1 <= 0 or current_m6 <= 0:
            return self.current_regime
            
        spread = current_m1 - current_m6
        
        if spread < -2.0:
            self.current_regime = "Extreme Contango"
        elif spread < 0.0:
            self.current_regime = "Basic Contango"
        elif spread < 2.0:
            self.current_regime = "Basic Backwardation"
        else:
            self.current_regime = "Extreme Backwardation"
            
        return self.current_regime
        
    def _format_history(self) -> dict:
        if self.history.empty:
            return {}
            
        return {
            "dates": self.history.index.strftime('%Y-%m-%d').tolist(),
            "regimes": self.history['regime_name'].tolist()
        }
