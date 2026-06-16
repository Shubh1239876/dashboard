import sqlite3
import os
import logging
import pandas as pd
import numpy as np
import yfinance as yf
import requests
from datetime import datetime, timedelta
from fredapi import Fred
import traceback
from csv_data_loader import load_all_csv_data

logger = logging.getLogger("petrodesk_backend")

DB_PATH = os.path.join(os.path.dirname(__file__), "petrodesk_data.db")

# API Keys
EIA_KEY = "QihgiVXyBZE8w7NvpHfbOT3VL0mQFyAkh76W5lm8"
FRED_KEY = "e316aa1fa9597303dc2debae6b4540e6"

class DataStore:
    def __init__(self):
        self.conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        self._create_tables()

    def _create_tables(self):
        with self.conn:
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS price_history (
                    date TEXT,
                    ticker TEXT,
                    open REAL,
                    high REAL,
                    low REAL,
                    close REAL,
                    volume REAL,
                    PRIMARY KEY(date, ticker)
                )
            ''')
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS inventory_data (
                    date TEXT,
                    series_id TEXT,
                    value REAL,
                    weekly_change REAL,
                    PRIMARY KEY(date, series_id)
                )
            ''')
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS macro_indicators (
                    date TEXT,
                    indicator TEXT,
                    value REAL,
                    PRIMARY KEY(date, indicator)
                )
            ''')
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS regime_labels (
                    date TEXT PRIMARY KEY,
                    regime_id INTEGER,
                    regime_name TEXT,
                    confidence REAL,
                    drivers_json TEXT
                )
            ''')
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS spread_history (
                    date TEXT,
                    spread_name TEXT,
                    value REAL,
                    z_score REAL,
                    regime_id INTEGER,
                    PRIMARY KEY(date, spread_name)
                )
            ''')
            self.conn.execute('''
                CREATE TABLE IF NOT EXISTS signals (
                    date TEXT,
                    signal_id TEXT,
                    spread_name TEXT,
                    direction TEXT,
                    z_score REAL,
                    confidence TEXT,
                    regime_id INTEGER,
                    explanation TEXT,
                    PRIMARY KEY(date, signal_id)
                )
            ''')

    def needs_bootstrap(self) -> bool:
        cur = self.conn.cursor()
        cur.execute("SELECT COUNT(*) FROM price_history")
        count = cur.fetchone()[0]
        return count < 100

    def bootstrap_historical_data(self):
        logger.info("Starting historical data bootstrap...")
        
        # STEP 1: Load historical tick data from local CSVs (primary source)
        # This loads CL (WTI), LCO (Brent), HO (Heating Oil), LGO (Gasoil)
        # as daily OHLC from 2021-01-04 to 2026-05-22 (~5+ years)
        try:
            csv_results = load_all_csv_data(self.conn)
            logger.info(f"CSV data loaded: {sum(csv_results.values()):,} total records")
        except Exception as e:
            logger.error(f"Failed to load CSV data (will fall back to yfinance): {e}")
        
        # STEP 2: Supplement with yfinance for tickers NOT in CSVs
        # CSVs already have: CL=F, BZ=F, HO=F, LGO=F
        # yfinance needed for: NG=F, RB=F, XOM, CVX, XLE, USO, ^VIX, DX-Y.NYB, ^TNX
        try:
            self._download_price_history(period='5y')
        except Exception as e:
            logger.error(f"Failed to download supplemental yfinance data: {e}")
        
        # STEP 3: EIA inventories (always from API)
        try:
            self._download_eia_inventories()
        except Exception as e:
            logger.error(f"Failed to bootstrap EIA inventories: {e}")
            
        # STEP 4: FRED macro indicators (always from API)
        try:
            self._download_fred_indicators()
        except Exception as e:
            logger.error(f"Failed to bootstrap FRED indicators: {e}")
            
        # STEP 5: Calendar spreads from yfinance (supplements CSV curve data)
        try:
            self._download_calendar_spreads(period='5y')
        except Exception as e:
            logger.error(f"Failed to bootstrap calendar spreads: {e}")
            
        logger.info("Historical data bootstrap completed.")

    def update_daily(self):
        logger.info("Starting daily data update...")
        try:
            self._download_price_history(period='5d')
        except Exception as e:
            logger.error(f"Failed to update price history: {e}")
            
        try:
            self._download_eia_inventories(length=4)
        except Exception as e:
            logger.error(f"Failed to update EIA inventories: {e}")
            
        try:
            self._download_fred_indicators() # Fred API handles dates internally well or we just rewrite recent
        except Exception as e:
            logger.error(f"Failed to update FRED indicators: {e}")
            
        try:
            self._download_calendar_spreads(period='5d')
        except Exception as e:
            logger.error(f"Failed to update calendar spreads: {e}")
            
        logger.info("Daily data update completed.")

    def _download_price_history(self, period='5y'):
        tickers = ["CL=F", "BZ=F", "NG=F", "HO=F", "RB=F", "XOM", "CVX", "XLE", "USO", "^VIX", "DX-Y.NYB", "^TNX"]
        logger.info(f"Downloading yfinance data for {len(tickers)} tickers (period={period})...")
        data = yf.download(tickers, period=period, interval='1d', group_by='ticker', progress=False)
        
        records = []
        for ticker in tickers:
            if ticker in data.columns.levels[0]:
                df_ticker = data[ticker].dropna(subset=['Close'])
                for index, row in df_ticker.iterrows():
                    date_str = index.strftime('%Y-%m-%d')
                    records.append((
                        date_str, 
                        ticker, 
                        float(row.get('Open', 0)), 
                        float(row.get('High', 0)), 
                        float(row.get('Low', 0)), 
                        float(row.get('Close', 0)), 
                        float(row.get('Volume', 0))
                    ))
        
        with self.conn:
            self.conn.executemany('''
                INSERT OR REPLACE INTO price_history (date, ticker, open, high, low, close, volume)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', records)
        logger.info(f"Saved {len(records)} price history records.")

    def _download_eia_inventories(self, length=260):
        logger.info("Downloading EIA Cushing inventories...")
        url = f"https://api.eia.gov/v2/petroleum/stoc/wstk/data/?api_key={EIA_KEY}&frequency=weekly&data[0]=value&facets[product][]=EPC0&sort[0][column]=period&sort[0][direction]=desc&length={length}"
        res = requests.get(url, timeout=10)
        if res.status_code == 200:
            data = res.json().get('response', {}).get('data', [])
            records = []
            
            # Sort by period ascending to calculate changes
            data = sorted(data, key=lambda x: x.get('period', ''))
            
            prev_value = None
            for item in data:
                period = item.get('period')
                value = float(item.get('value', 0))
                weekly_change = value - prev_value if prev_value is not None else 0
                prev_value = value
                records.append((period, 'W_EPC0_SAX_YCUOK_MBBL.W', value, weekly_change))
                
            with self.conn:
                self.conn.executemany('''
                    INSERT OR REPLACE INTO inventory_data (date, series_id, value, weekly_change)
                    VALUES (?, ?, ?, ?)
                ''', records)
            logger.info(f"Saved {len(records)} EIA inventory records.")
        else:
            logger.error(f"EIA API error: {res.status_code} {res.text}")

    def _download_fred_indicators(self):
        logger.info("Downloading FRED indicators...")
        try:
            fred = Fred(api_key=FRED_KEY)
            indicators = {
                'DTWEXBGS': 'DTWEXBGS',
                'VIXCLS': 'VIXCLS',
                'T10Y2Y': 'T10Y2Y',
                'INDPRO': 'INDPRO',
                'BAMLH0A0HYM2': 'BAMLH0A0HYM2'
            }
            
            start_date = (datetime.now() - timedelta(days=5*365)).strftime('%Y-%m-%d')
            
            records = []
            for name, series_id in indicators.items():
                try:
                    data = fred.get_series(series_id, observation_start=start_date)
                    data = data.dropna()
                    for index, value in data.items():
                        date_str = index.strftime('%Y-%m-%d')
                        records.append((date_str, name, float(value)))
                except Exception as e:
                    logger.warning(f"Could not fetch FRED series {series_id}: {e}")
                    
            with self.conn:
                self.conn.executemany('''
                    INSERT OR REPLACE INTO macro_indicators (date, indicator, value)
                    VALUES (?, ?, ?)
                ''', records)
            logger.info(f"Saved {len(records)} FRED macro records.")
        except Exception as e:
            logger.error(f"FRED API setup failed: {e}")

    def _download_calendar_spreads(self, period='5y'):
        logger.info("Downloading calendar spreads...")
        months = ['F', 'G', 'H', 'J', 'K', 'M', 'N', 'Q', 'U', 'V', 'X', 'Z']
        current_year = datetime.now().year % 100
        years = [current_year, current_year + 1]
        
        tickers = []
        for year in years:
            for m in months:
                tickers.append(f"CL{m}{year}.NYM")
                
        data = yf.download(tickers, period=period, interval='1d', group_by='ticker', progress=False)
        
        records = []
        for ticker in tickers:
            if ticker in data.columns.levels[0]:
                df_ticker = data[ticker].dropna(subset=['Close'])
                for index, row in df_ticker.iterrows():
                    date_str = index.strftime('%Y-%m-%d')
                    records.append((
                        date_str, 
                        ticker, 
                        float(row.get('Open', 0)), 
                        float(row.get('High', 0)), 
                        float(row.get('Low', 0)), 
                        float(row.get('Close', 0)), 
                        float(row.get('Volume', 0))
                    ))
                    
        with self.conn:
            self.conn.executemany('''
                INSERT OR REPLACE INTO price_history (date, ticker, open, high, low, close, volume)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', records)
        logger.info(f"Saved {len(records)} calendar spread records.")

    def get_price_df(self, tickers: list, start: str = None, end: str = None) -> pd.DataFrame:
        placeholders = ','.join(['?'] * len(tickers))
        query = f"SELECT date, ticker, close FROM price_history WHERE ticker IN ({placeholders})"
        params = list(tickers)
        if start:
            query += " AND date >= ?"
            params.append(start)
        if end:
            query += " AND date <= ?"
            params.append(end)
            
        df = pd.read_sql(query, self.conn, params=params)
        if df.empty:
            return pd.DataFrame()
        
        # Pivot so dates are index and tickers are columns
        df = df.pivot(index='date', columns='ticker', values='close')
        df.index = pd.to_datetime(df.index)
        df.sort_index(inplace=True)
        return df

    def get_all_features_df(self) -> pd.DataFrame:
        # Get prices
        query_prices = "SELECT date, ticker, close FROM price_history"
        df_prices = pd.read_sql(query_prices, self.conn)
        if not df_prices.empty:
            df_prices = df_prices.pivot(index='date', columns='ticker', values='close')
            df_prices.index = pd.to_datetime(df_prices.index)
        else:
            df_prices = pd.DataFrame()

        # Get inventory
        query_inv = "SELECT date, value as inv_value, weekly_change as inv_change FROM inventory_data WHERE series_id = 'W_EPC0_SAX_YCUOK_MBBL.W'"
        df_inv = pd.read_sql(query_inv, self.conn)
        if not df_inv.empty:
            df_inv['date'] = pd.to_datetime(df_inv['date'])
            df_inv.set_index('date', inplace=True)
        else:
            df_inv = pd.DataFrame()
            
        # Get macro
        query_macro = "SELECT date, indicator, value FROM macro_indicators"
        df_macro = pd.read_sql(query_macro, self.conn)
        if not df_macro.empty:
            df_macro = df_macro.pivot(index='date', columns='indicator', values='value')
            df_macro.index = pd.to_datetime(df_macro.index)
        else:
            df_macro = pd.DataFrame()
            
        # Merge all, forward-filling lower frequency data
        df_merged = df_prices
        if not df_inv.empty:
            df_merged = df_merged.merge(df_inv, left_index=True, right_index=True, how='outer')
        if not df_macro.empty:
            df_merged = df_merged.merge(df_macro, left_index=True, right_index=True, how='outer')
            
        df_merged.sort_index(inplace=True)
        df_merged.ffill(inplace=True) # Forward fill missing values
        df_merged.bfill(inplace=True) # Backward fill for early dates missing low-freq data
        
        # Drop rows where CL=F is NaN (non-trading days)
        if 'CL=F' in df_merged.columns:
            df_merged.dropna(subset=['CL=F'], inplace=True)
            
        return df_merged

    def get_spread_df(self, spread_name: str) -> pd.DataFrame:
        query = "SELECT * FROM spread_history WHERE spread_name = ?"
        df = pd.read_sql(query, self.conn, params=(spread_name,))
        if not df.empty:
            df['date'] = pd.to_datetime(df['date'])
            df.set_index('date', inplace=True)
            df.sort_index(inplace=True)
        return df

    def save_regime_labels(self, df: pd.DataFrame):
        records = []
        for index, row in df.iterrows():
            date_str = index.strftime('%Y-%m-%d')
            records.append((
                date_str,
                int(row.get('regime_id', 0)),
                str(row.get('regime_name', '')),
                float(row.get('confidence', 1.0)),
                str(row.get('drivers_json', '{}'))
            ))
        with self.conn:
            self.conn.executemany('''
                INSERT OR REPLACE INTO regime_labels (date, regime_id, regime_name, confidence, drivers_json)
                VALUES (?, ?, ?, ?, ?)
            ''', records)

    def save_spread_history(self, df: pd.DataFrame):
        records = []
        for index, row in df.iterrows():
            date_str = index.strftime('%Y-%m-%d')
            records.append((
                date_str,
                str(row.get('spread_name', '')),
                float(row.get('value', 0)),
                float(row.get('z_score', 0)),
                int(row.get('regime_id', 0)) if pd.notna(row.get('regime_id')) else -1
            ))
        with self.conn:
            self.conn.executemany('''
                INSERT OR REPLACE INTO spread_history (date, spread_name, value, z_score, regime_id)
                VALUES (?, ?, ?, ?, ?)
            ''', records)

    def save_signals(self, signals: list):
        records = []
        for s in signals:
            records.append((
                s.get('date', datetime.now().strftime('%Y-%m-%d')),
                str(s.get('signal_id', '')),
                str(s.get('spread_name', '')),
                str(s.get('direction', '')),
                float(s.get('z_score', 0)),
                str(s.get('confidence', '')),
                int(s.get('regime_id', 0)),
                str(s.get('explanation', ''))
            ))
        with self.conn:
            self.conn.executemany('''
                INSERT OR REPLACE INTO signals (date, signal_id, spread_name, direction, z_score, confidence, regime_id, explanation)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', records)

    def close(self):
        self.conn.close()
