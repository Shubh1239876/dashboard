import logging
import time
import threading
from typing import List, Dict

logger = logging.getLogger("petrodesk_backend")

class LiveAlertsEngine:
    def __init__(self, data_store, ts_regime, nlp_engine, signal_generator):
        self.data_store = data_store
        self.ts_regime = ts_regime
        self.nlp_engine = nlp_engine
        self.signal_generator = signal_generator
        self.alerts = []
        self._running = False
        self._thread = None
        self.last_ts_momentum = 0.0

    def start(self):
        self._running = True
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()
        logger.info("Phase 3: Live Alerts Daemon Started.")

    def stop(self):
        self._running = False

    def get_latest_alerts(self, limit: int = 20) -> List[Dict]:
        # Return most recent alerts first
        return sorted(self.alerts, key=lambda x: x["timestamp"], reverse=True)[:limit]

    def _add_alert(self, type_str: str, message: str, level: str = "info"):
        alert = {
            "timestamp": time.time(),
            "type": type_str,
            "message": message,
            "level": level
        }
        self.alerts.append(alert)
        # Keep only the last 100 alerts in memory
        if len(self.alerts) > 100:
            self.alerts = self.alerts[-100:]
            
    def _run_loop(self):
        while self._running:
            try:
                self._evaluate_live_markets()
            except Exception as e:
                logger.error(f"Live alerts engine error: {e}")
            # Poll every 15 seconds for demonstration purposes
            time.sleep(15)

    def _evaluate_live_markets(self):
        # 1. Fetch live prices for prompt and forward to get Term Structure
        prices = self.data_store.get_live_prices()
        if not prices:
            return
            
        m1_price = None
        m6_price = None
        for p in prices:
            if p["symbol"] == "CL=F":
                m1_price = p["price"]
            elif p["symbol"] == "CLF27.NYM" or p["symbol"] == "CLQ26.NYM": # M6 Proxy
                m6_price = p["price"]
        
        # Determine live term structure regime
        if m1_price and m6_price:
            prev_regime = self.ts_regime.current_regime
            new_regime = self.ts_regime.classify_live(m1_price, m6_price)
            
            spread = m1_price - m6_price
            
            # Regime Shift Warning Logic
            if prev_regime != "Unknown" and prev_regime != new_regime:
                self._add_alert(
                    "REGIME_SHIFT", 
                    f"Market shifted from {prev_regime} to {new_regime}. Term spread is now {spread:.2f}.",
                    "warning"
                )
            elif prev_regime == "Basic Contango" and spread > -0.2: # Approaching zero
                self._add_alert(
                    "MOMENTUM_WARNING", 
                    f"Imminent Shift to Backwardation Detected. Spread narrowing to {spread:.2f}.",
                    "warning"
                )
        
        # 2. Evaluate signals for Directional Trade Alerts
        signals = self.signal_generator.get_ranked_signals()
        for sig in signals:
            z = sig.get("z_score", 0)
            conf = sig.get("confidence", "LOW")
            spread_name = sig.get("spread", "Unknown")
            
            if conf in ["HIGH", "MEDIUM"]:
                if z > 1.5:
                    self._add_alert(
                        "TRADE_ALERT",
                        f"Good Short: {spread_name} is fundamentally overvalued (Z-Score: {z:.2f}).",
                        "success"
                    )
                elif z < -1.5:
                    self._add_alert(
                        "TRADE_ALERT",
                        f"Good Long: {spread_name} is fundamentally undervalued (Z-Score: {z:.2f}).",
                        "success"
                    )
