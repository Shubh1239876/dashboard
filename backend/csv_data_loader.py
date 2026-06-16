"""
csv_data_loader.py — Loads historical tick CSV data from the data/ folder,
resamples 1-min data to daily OHLC, and inserts into the SQLite database.

Data files:
  CL_data.csv   — WTI Crude futures curve (c1–c14)
  HO_data.csv   — Heating Oil futures curve (c1–c14)
  LCO_data.csv  — Brent Crude futures curve (c1–c17)
  LGO_data.csv  — Gasoil futures curve (c1–c14)
  wtcl_lco_outrights_1min.csv — Brent-WTI differential (c1–c12)

Each CSV has columns: timestamp, c1||contract, c1||weighted_mid, c2||contract, c2||weighted_mid, ...
Rows are 1-minute snapshots of the weighted mid price across the forward curve.

This module:
  1. Reads only c1 (front-month) weighted_mid for each commodity
  2. Resamples from 1-min to daily OHLC (Open=first, High=max, Low=min, Close=last)
  3. Also computes time spreads (c1-c2, c1-c6, c1-c12), butterfly (c1-2*c2+c3),
     and Brent-WTI differential from the raw tick data
  4. Inserts everything into the existing SQLite price_history table
"""

import os
import logging
import sqlite3
import pandas as pd
import numpy as np

logger = logging.getLogger("petrodesk_backend")

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")

# Mapping of CSV files to their Yahoo Finance-compatible ticker symbols
CSV_FILES = {
    "CL_data.csv": "CL=F",       # WTI Crude
    "HO_data.csv": "HO=F",       # Heating Oil
    "LCO_data.csv": "BZ=F",      # Brent Crude (maps to BZ=F in yfinance)
    "LGO_data.csv": "LGO=F",     # Gasoil
}

# Max contract depths per file
CONTRACT_DEPTHS = {
    "CL_data.csv": 14,
    "HO_data.csv": 14,
    "LCO_data.csv": 17,
    "LGO_data.csv": 14,
    "wtcl_lco_outrights_1min.csv": 12,
}


def _read_csv_chunked(filepath: str, usecols: list, chunksize: int = 500_000) -> pd.DataFrame:
    """Read a large CSV in chunks to avoid memory issues."""
    chunks = []
    for chunk in pd.read_csv(filepath, usecols=usecols, comment='#', chunksize=chunksize,
                              low_memory=False):
        chunk['timestamp'] = pd.to_datetime(chunk['timestamp'], utc=True)
        chunks.append(chunk)
    return pd.concat(chunks, ignore_index=True)


def _resample_to_daily_ohlc(df: pd.DataFrame, price_col: str) -> pd.DataFrame:
    """Resample 1-min data to daily OHLC."""
    df = df.dropna(subset=[price_col])
    df = df.set_index('timestamp').sort_index()
    
    daily = df[price_col].resample('1D').agg(
        open='first',
        high='max',
        low='min',
        close='last'
    ).dropna(subset=['close'])
    
    return daily


def load_csv_price_history(conn: sqlite3.Connection) -> int:
    """
    Load all CSV files, resample to daily, and insert into price_history table.
    Returns the total number of records inserted.
    """
    total_records = 0
    
    for csv_file, ticker in CSV_FILES.items():
        filepath = os.path.join(DATA_DIR, csv_file)
        if not os.path.exists(filepath):
            logger.warning(f"CSV file not found: {filepath}")
            continue
        
        logger.info(f"Loading {csv_file} → ticker '{ticker}'...")
        
        try:
            # Read only timestamp and c1 weighted_mid (front month)
            df = _read_csv_chunked(filepath, usecols=['timestamp', 'c1||weighted_mid'])
            df.rename(columns={'c1||weighted_mid': 'price'}, inplace=True)
            
            # Resample to daily
            daily = _resample_to_daily_ohlc(df, 'price')
            
            # Insert into DB
            records = []
            for date_idx, row in daily.iterrows():
                date_str = date_idx.strftime('%Y-%m-%d')
                records.append((
                    date_str, ticker,
                    float(row['open']), float(row['high']),
                    float(row['low']), float(row['close']),
                    0.0  # Volume not available in tick data
                ))
            
            with conn:
                conn.executemany('''
                    INSERT OR REPLACE INTO price_history (date, ticker, open, high, low, close, volume)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                ''', records)
            
            logger.info(f"  → {len(records)} daily records for {ticker} ({daily.index[0].date()} to {daily.index[-1].date()})")
            total_records += len(records)
            
        except Exception as e:
            logger.error(f"Error loading {csv_file}: {e}")
            import traceback
            traceback.print_exc()
    
    return total_records


def load_csv_curve_data(conn: sqlite3.Connection) -> int:
    """
    Load full curve data (c1–cN) from CSVs for spread and butterfly computation.
    Stores c1 through c12 as separate tickers in price_history:
      e.g., CL=F_c2, CL=F_c3, ... CL=F_c12
    Returns total records inserted.
    """
    total_records = 0
    
    for csv_file, base_ticker in CSV_FILES.items():
        filepath = os.path.join(DATA_DIR, csv_file)
        if not os.path.exists(filepath):
            continue
        
        max_depth = min(CONTRACT_DEPTHS.get(csv_file, 12), 12)
        
        # Build column list for c2 through c_max_depth
        cols_to_read = ['timestamp']
        for i in range(2, max_depth + 1):
            cols_to_read.append(f'c{i}||weighted_mid')
        
        logger.info(f"Loading curve data c2–c{max_depth} from {csv_file}...")
        
        try:
            df = _read_csv_chunked(filepath, usecols=cols_to_read)
            
            for i in range(2, max_depth + 1):
                col = f'c{i}||weighted_mid'
                if col not in df.columns:
                    continue
                
                ticker_name = f"{base_ticker}_c{i}"
                df_contract = df[['timestamp', col]].copy()
                df_contract.rename(columns={col: 'price'}, inplace=True)
                
                daily = _resample_to_daily_ohlc(df_contract, 'price')
                
                records = []
                for date_idx, row in daily.iterrows():
                    date_str = date_idx.strftime('%Y-%m-%d')
                    records.append((
                        date_str, ticker_name,
                        float(row['open']), float(row['high']),
                        float(row['low']), float(row['close']),
                        0.0
                    ))
                
                with conn:
                    conn.executemany('''
                        INSERT OR REPLACE INTO price_history (date, ticker, open, high, low, close, volume)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    ''', records)
                
                total_records += len(records)
            
            logger.info(f"  → {total_records} curve records for {base_ticker}")
            
        except Exception as e:
            logger.error(f"Error loading curve data from {csv_file}: {e}")
    
    return total_records


def load_brent_wti_differential(conn: sqlite3.Connection) -> int:
    """Load the Brent-WTI differential from wtcl_lco_outrights_1min.csv."""
    filepath = os.path.join(DATA_DIR, "wtcl_lco_outrights_1min.csv")
    if not os.path.exists(filepath):
        logger.warning("Brent-WTI differential CSV not found.")
        return 0
    
    logger.info("Loading Brent-WTI differential (c1) from wtcl_lco_outrights_1min.csv...")
    
    try:
        df = _read_csv_chunked(filepath, usecols=['timestamp', 'c1||weighted_mid'])
        df.rename(columns={'c1||weighted_mid': 'price'}, inplace=True)
        
        daily = _resample_to_daily_ohlc(df, 'price')
        
        records = []
        for date_idx, row in daily.iterrows():
            date_str = date_idx.strftime('%Y-%m-%d')
            records.append((
                date_str, "BRENT_WTI_DIFF",
                float(row['open']), float(row['high']),
                float(row['low']), float(row['close']),
                0.0
            ))
        
        with conn:
            conn.executemany('''
                INSERT OR REPLACE INTO price_history (date, ticker, open, high, low, close, volume)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', records)
        
        logger.info(f"  → {len(records)} daily Brent-WTI differential records")
        return len(records)
        
    except Exception as e:
        logger.error(f"Error loading Brent-WTI differential: {e}")
        return 0


def compute_and_store_spreads(conn: sqlite3.Connection) -> int:
    """
    Compute time spreads, butterflies, and crack spreads from the loaded curve data
    and store them in the spread_history table.
    """
    logger.info("Computing spreads and butterflies from CSV curve data...")
    
    # Load all curve data we just inserted
    df = pd.read_sql("""
        SELECT date, ticker, close FROM price_history 
        WHERE ticker LIKE '%=F%' OR ticker = 'BRENT_WTI_DIFF'
        ORDER BY date
    """, conn)
    
    if df.empty:
        return 0
    
    pivot = df.pivot(index='date', columns='ticker', values='close')
    pivot.index = pd.to_datetime(pivot.index)
    pivot.sort_index(inplace=True)
    pivot.ffill(inplace=True)
    
    records = []
    
    # --- CL Time Spreads ---
    if 'CL=F' in pivot.columns and 'CL=F_c2' in pivot.columns:
        spread = pivot['CL=F'] - pivot['CL=F_c2']
        for date_idx, val in spread.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'CL_c1_c2', float(val), 0.0, -1))
    
    if 'CL=F' in pivot.columns and 'CL=F_c6' in pivot.columns:
        spread = pivot['CL=F'] - pivot['CL=F_c6']
        for date_idx, val in spread.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'CL_c1_c6', float(val), 0.0, -1))
    
    if 'CL=F' in pivot.columns and 'CL=F_c12' in pivot.columns:
        spread = pivot['CL=F'] - pivot['CL=F_c12']
        for date_idx, val in spread.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'CL_c1_c12', float(val), 0.0, -1))
    
    # --- CL Butterfly: (c1-c2) - (c2-c3) ---
    if all(t in pivot.columns for t in ['CL=F', 'CL=F_c2', 'CL=F_c3']):
        fly = (pivot['CL=F'] - pivot['CL=F_c2']) - (pivot['CL=F_c2'] - pivot['CL=F_c3'])
        for date_idx, val in fly.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'CL_fly_front', float(val), 0.0, -1))
    
    # --- Brent Time Spreads ---
    if 'BZ=F' in pivot.columns and 'BZ=F_c2' in pivot.columns:
        spread = pivot['BZ=F'] - pivot['BZ=F_c2']
        for date_idx, val in spread.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'LCO_c1_c2', float(val), 0.0, -1))
    
    if 'BZ=F' in pivot.columns and 'BZ=F_c6' in pivot.columns:
        spread = pivot['BZ=F'] - pivot['BZ=F_c6']
        for date_idx, val in spread.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'LCO_c1_c6', float(val), 0.0, -1))
    
    # --- Brent Butterfly ---
    if all(t in pivot.columns for t in ['BZ=F', 'BZ=F_c2', 'BZ=F_c3']):
        fly = (pivot['BZ=F'] - pivot['BZ=F_c2']) - (pivot['BZ=F_c2'] - pivot['BZ=F_c3'])
        for date_idx, val in fly.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'LCO_fly_front', float(val), 0.0, -1))
    
    # --- 3-2-1 Crack Spread (from CSV data) ---
    if all(t in pivot.columns for t in ['CL=F', 'HO=F', 'LGO=F']):
        # Crack = (2*RB*42 + HO*42 - 3*CL) / 3
        # We don't have RB in CSV, use: Crack ≈ (2*HO*42 + LGO/7.45 - 3*CL) / 3 as proxy
        # Actually simpler: just use HO and CL for a simpler crack
        crack = (pivot['HO=F'] * 42) - pivot['CL=F']
        for date_idx, val in crack.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'HO_CL_crack', float(val), 0.0, -1))
    
    # --- Gasoil Crack ---
    if all(t in pivot.columns for t in ['BZ=F', 'LGO=F']):
        crack = pivot['LGO=F'] / 7.45 - pivot['BZ=F']  # LGO in $/tonne, convert to bbl
        for date_idx, val in crack.dropna().items():
            records.append((date_idx.strftime('%Y-%m-%d'), 'LGO_BZ_crack', float(val), 0.0, -1))
    
    # Store
    with conn:
        conn.executemany('''
            INSERT OR REPLACE INTO spread_history (date, spread_name, value, z_score, regime_id)
            VALUES (?, ?, ?, ?, ?)
        ''', records)
    
    logger.info(f"  → {len(records)} spread/butterfly/crack records computed and stored")
    return len(records)


def load_all_csv_data(conn: sqlite3.Connection) -> dict:
    """
    Master function: load all CSV data into the database.
    Called from data_store.py during bootstrap.
    """
    logger.info("=" * 60)
    logger.info("LOADING HISTORICAL CSV DATA FROM data/ FOLDER")
    logger.info("=" * 60)
    
    results = {}
    
    # 1. Front-month prices (c1) for each commodity
    results['prices'] = load_csv_price_history(conn)
    
    # 2. Full curve data (c2–c12) for spread/butterfly computation
    results['curve'] = load_csv_curve_data(conn)
    
    # 3. Brent-WTI differential
    results['brent_wti'] = load_brent_wti_differential(conn)
    
    # 4. Compute and store spreads, butterflies, cracks
    results['spreads'] = compute_and_store_spreads(conn)
    
    logger.info("=" * 60)
    logger.info(f"CSV DATA LOAD COMPLETE: {sum(results.values()):,} total records")
    logger.info(f"  Prices: {results['prices']:,}")
    logger.info(f"  Curve:  {results['curve']:,}")
    logger.info(f"  BW Diff: {results['brent_wti']:,}")
    logger.info(f"  Spreads: {results['spreads']:,}")
    logger.info("=" * 60)
    
    return results
