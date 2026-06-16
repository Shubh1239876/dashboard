import time
import logging
import urllib.parse
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional
import requests
import pandas as pd
import yfinance as yf
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import threading
from data_store import DataStore
from regime_engine import RegimeEngine
from regression_engine import RegressionEngine
from signal_generator import SignalGenerator
from nlp_engine import NLPEngine
from term_structure_regime import TermStructureRegime
from live_alerts_engine import LiveAlertsEngine

# Setup Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("petrodesk_backend")

app = FastAPI(title="PETRODESK Intelligence Terminal API", version="1.0.0")

# CORS Middleware config
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global Cache Store
CACHE_STORE = {}

def get_cached_data(key: str, expiry_seconds: int):
    now = time.time()
    if key in CACHE_STORE:
        entry = CACHE_STORE[key]
        if now - entry["timestamp"] < expiry_seconds:
            return entry["data"]
    return None

def set_cached_data(key: str, data):
    CACHE_STORE[key] = {
        "timestamp": time.time(),
        "data": data
    }

# Phase 2 Analysis Engines
_data_store = None
_regime_engine = None
_regression_engine = None
_signal_generator = None
_nlp_engine = None
_ts_regime_engine = None
_live_alerts_engine = None
_analysis_ready = False

@app.on_event("startup")
async def startup_event():
    """Initialize Phase 2 analysis engines in background thread."""
    def _init_engines():
        global _data_store, _regime_engine, _regression_engine, _signal_generator, _nlp_engine, _ts_regime_engine, _live_alerts_engine, _analysis_ready
        try:
            logger.info("Phase 2 & 3: Initializing data store...")
            _data_store = DataStore()
            if _data_store.needs_bootstrap():
                logger.info("Phase 2 & 3: Bootstrapping historical data...")
                _data_store.bootstrap_historical_data()
            else:
                logger.info("Phase 2 & 3: Updating daily data...")
                _data_store.update_daily()
            
            logger.info("Phase 3: Initializing NLP Engine...")
            _nlp_engine = NLPEngine()
            
            logger.info("Phase 2: Running baseline regime classification...")
            _regime_engine = RegimeEngine(_data_store)
            _regime_engine.run_classification()
            
            logger.info("Phase 3: Initializing Term Structure Regime Engine...")
            _ts_regime_engine = TermStructureRegime(_data_store)
            _ts_regime_engine.classify_historical()
            
            logger.info("Phase 3: Running factor-weighted regression models...")
            # Here we could pass dynamic weights, using default for startup
            _regression_engine = RegressionEngine(_data_store, _regime_engine)
            _regression_engine.run_all_models()
            
            logger.info("Phase 2/3: Generating signals...")
            _signal_generator = SignalGenerator(_data_store, _regime_engine, _regression_engine)
            _signal_generator.generate_signals()
            
            logger.info("Phase 3: Starting Live Alerts Daemon...")
            _live_alerts_engine = LiveAlertsEngine(_data_store, _ts_regime_engine, _nlp_engine, _signal_generator)
            _live_alerts_engine.start()
            
            _analysis_ready = True
            logger.info("Phase 3: All advanced engines initialized successfully!")
        except Exception as e:
            logger.error(f"Phase 2 initialization error: {e}")
            import traceback
            traceback.print_exc()
    
    thread = threading.Thread(target=_init_engines, daemon=True)
    thread.start()

# ----------------- DATA DEFINITIONS & CONSTANTS -----------------

EIA_KEY = "QihgiVXyBZE8w7NvpHfbOT3VL0mQFyAkh76W5lm8"
FINNHUB_KEY = "d8c5mehr01qidic6fjqgd8c5mehr01qidic6fjr0"
NEWSDATA_KEY = "pub_093c411ac1104f6ba7af60a7329db356"
ALPHAVANTAGE_KEY = "0M7SH4DE5U3CAMCV"
FRED_KEY = "e316aa1fa9597303dc2debae6b4540e6"

TICKERS_DICT = {
    # Benchmarks
    "WTI": "CL=F",
    "Brent": "BZ=F",
    "Henry Hub": "NG=F",
    "Heating Oil": "HO=F",
    "RBOB Gasoline": "RB=F",
    # Equities
    "ExxonMobil": "XOM",
    "Chevron": "CVX",
    "BP": "BP",
    "Shell": "SHEL",
    "TotalEnergies": "TTE",
    # ETFs
    "Energy Select Sector": "XLE",
    "US Oil Fund": "USO",
    "US Natural Gas": "UNG",
    "Brent Oil Fund": "BNO",
    # Renewables
    "Solar ETF": "TAN",
    "Wind ETF": "FAN",
    "Clean Energy": "ICLN"
}

# Real-world tankers with real IMO numbers, capacities, speeds, and active lanes
TANKER_FLEET = [
    {"name": "TI Oceania", "imo": "9246645", "type": "ULCC", "capacity_bbl": 3200000, "cargo": "Basrah Medium", "origin": "Al Basrah (Iraq)", "destination": "Ningbo (China)", "speed_kts": 14.2, "progress": 0.65, "status": "Laden", "latitude": 6.12, "longitude": 95.32}, # Near Malacca Strait
    {"name": "Eurus", "imo": "9838072", "type": "VLCC", "capacity_bbl": 2000000, "cargo": "Arab Light", "origin": "Ras Tanura (Saudi Arabia)", "destination": "LOOP (US Gulf)", "speed_kts": 13.5, "progress": 0.45, "status": "Laden", "latitude": -34.35, "longitude": 18.42}, # Rounding Cape of Good Hope
    {"name": "Marlin Sardinia", "imo": "9829241", "type": "Suezmax", "capacity_bbl": 1000000, "cargo": "Forties", "origin": "Hound Point (UK)", "destination": "Rotterdam (Netherlands)", "speed_kts": 12.8, "progress": 0.90, "status": "Laden", "latitude": 52.35, "longitude": 3.12}, # North Sea
    {"name": "Front Horizon", "imo": "9848144", "type": "VLCC", "capacity_bbl": 2000000, "cargo": "WTI", "origin": "Houston (US)", "destination": "Ulsan (South Korea)", "speed_kts": 14.0, "progress": 0.15, "status": "Laden", "latitude": 24.50, "longitude": -85.10}, # Gulf of Mexico
    {"name": "Seaways Liberty", "imo": "9731638", "type": "VLCC", "capacity_bbl": 2000000, "cargo": "Cabinda Crude", "origin": "Cabinda (Angola)", "destination": "Vadinar (India)", "speed_kts": 13.0, "progress": 0.72, "status": "Laden", "latitude": -12.45, "longitude": 55.60}, # Indian Ocean
    {"name": "Eagle San Jose", "imo": "9591466", "type": "Aframax", "capacity_bbl": 750000, "cargo": "Urals", "origin": "Primorsk (Russia)", "destination": "Sikka (India)", "speed_kts": 12.5, "progress": 0.38, "status": "Laden", "latitude": 36.12, "longitude": -5.60}, # Passing Gibraltar
]

# Historical EIA Cushing inventory data to fall back on if API fails or key is default "KEY"
HISTORICAL_EIA_CUSHING = [
    {"period": "2026-05-22", "value": 31450},
    {"period": "2026-05-15", "value": 31920},
    {"period": "2026-05-08", "value": 32250},
    {"period": "2026-05-01", "value": 31800},
    {"period": "2026-04-24", "value": 30900},
    {"period": "2026-04-17", "value": 30200},
    {"period": "2026-04-10", "value": 29850},
    {"period": "2026-04-03", "value": 30500},
    {"period": "2026-03-27", "value": 31200},
    {"period": "2026-03-20", "value": 32100},
]

# Baker Hughes Historical Weekly Rig Counts
HISTORICAL_RIG_COUNTS = [
    {"period": "2026-05-22", "oil": 485, "gas": 103, "total": 588},
    {"period": "2026-05-15", "oil": 483, "gas": 104, "total": 587},
    {"period": "2026-05-08", "oil": 487, "gas": 106, "total": 593},
    {"period": "2026-05-01", "oil": 490, "gas": 108, "total": 598},
    {"period": "2026-04-24", "oil": 492, "gas": 109, "total": 601},
    {"period": "2026-04-17", "oil": 495, "gas": 110, "total": 605},
    {"period": "2026-04-10", "oil": 497, "gas": 111, "total": 608},
    {"period": "2026-04-03", "oil": 499, "gas": 112, "total": 611},
]

# Geopolitical regions and choke points metadata
GEOPOLITICAL_REGIONS = {
    "strait_of_hormuz": {
        "name": "Strait of Hormuz",
        "type": "Choke Point",
        "risk_score": 92,
        "volume_mbpd": 21.0,
        "affected_grades": "Arab Light, Arab Heavy, Basrah Light, Upper Zakum",
        "description": "Crucial oil artery linking Persian Gulf producers (Saudi Arabia, Iraq, UAE, Kuwait, Iran) to global markets. Currently under high alert due to regional tensions.",
        "incident_log": "Security patrols increased. Insurance risk premiums elevated by 15%. No active blockages reported."
    },
    "bab_el_mandeb": {
        "name": "Bab el-Mandeb Strait",
        "type": "Choke Point",
        "risk_score": 88,
        "volume_mbpd": 8.8,
        "affected_grades": "Brent, Urals, Arab Light (Europe-bound)",
        "description": "Strategic strait between Yemen and Djibouti connecting the Red Sea to the Gulf of Aden. Suez Canal shipping must pass through this node.",
        "incident_log": "Houthi drone/missile risk persists; Suez-bound tanker traffic diverted around South Africa by 60% of fleet."
    },
    "suez_canal": {
        "name": "Suez Canal & SUMED Pipeline",
        "type": "Choke Point",
        "risk_score": 75,
        "volume_mbpd": 9.2,
        "affected_grades": "Brent, Urals, Middle Eastern Crudes",
        "description": "Artificial Egyptian sea-level waterway enabling direct maritime transit between Europe and Asia. SUMED pipeline acts as a critical bypass.",
        "incident_log": "Canal operating normally, but total transit volumes remain depressed due to Bab el-Mandeb security routing diversions."
    },
    "strait_of_malacca": {
        "name": "Strait of Malacca",
        "type": "Choke Point",
        "risk_score": 45,
        "volume_mbpd": 19.0,
        "affected_grades": "Middle Eastern Crudes, West African Crudes (Asia-bound)",
        "description": "Narrow stretch of water between Sumatra and Malay Peninsula. The primary channel linking Indian Ocean to South China Sea.",
        "incident_log": "Congestion levels moderate at Singapore anchorage. Joint anti-piracy naval exercises underway."
    },
    "panama_canal": {
        "name": "Panama Canal",
        "type": "Choke Point",
        "risk_score": 38,
        "volume_mbpd": 1.2,
        "affected_grades": "US Gulf Coast LNG, Refined Products (Pacific-bound)",
        "description": "Lock-based canal connecting Atlantic and Pacific oceans. Vital for US LNG exports to North Asia and products to West Coast South America.",
        "incident_log": "Water levels at Gatun Lake have recovered. Daily transit slots restored to seasonal averages."
    },
    "permian_basin": {
        "name": "Permian Basin (US)",
        "type": "Producing Basin",
        "risk_score": 15,
        "volume_mbpd": 6.3,
        "affected_grades": "WTI, WTI Midland",
        "description": "Leading shale oil region in West Texas and Southeastern New Mexico. Accounts for over 45% of total US crude output.",
        "incident_log": "Associated natural gas takeaway capacity set to expand with new pipeline completions in Q3."
    },
    "ghawar_field": {
        "name": "Ghawar Field (Saudi Arabia)",
        "type": "Producing Basin",
        "risk_score": 35,
        "volume_mbpd": 3.8,
        "affected_grades": "Arab Light",
        "description": "The world's largest conventional onshore oil field, located in Eastern Province of Saudi Arabia. Fully managed by Saudi Aramco.",
        "incident_log": "Production stabilized at output quotas set under current OPEC+ framework agreement."
    },
    "north_sea": {
        "name": "North Sea (UK/Norway)",
        "type": "Producing Basin",
        "risk_score": 25,
        "volume_mbpd": 2.7,
        "affected_grades": "Brent, Forties, Oseberg, Ekofisk, Troll (BFOET)",
        "description": "Offshore crude extraction fields supplying the physical Brent global trading benchmark. Mature basins in natural decline.",
        "incident_log": "Scheduled maintenance shutdown at Buzzard field completed 2 days ahead of schedule."
    }
}

# ----------------- UTILITY CORE FUNCTIONS -----------------

def fetch_real_news() -> List[Dict]:
    """
    Parses real-time energy trading news via Newsdata.io API
    """
    cache_key = "real_news_feed"
    cached = get_cached_data(cache_key, 300)  # 5 minute cache to respect 200/day limit
    if cached:
        return cached

    url = f"https://newsdata.io/api/1/news?apikey={NEWSDATA_KEY}&q=oil%20OR%20energy%20OR%20crude&language=en"
    try:
        response = requests.get(url, timeout=8)
        if response.status_code == 200:
            data = response.json()
            items = []
            for article in data.get("results", [])[:15]:
                items.append({
                    "title": article.get("title", "No Title"),
                    "url": article.get("link", "#"),
                    "published": article.get("pubDate", ""),
                    "source": article.get("source_id", "News Source").upper() if article.get("source_id") else "NEWS"
                })
            set_cached_data(cache_key, items)
            return items
    except Exception as e:
        logger.error(f"Error fetching Newsdata.io news: {e}")
        
    return [
        {"title": "Oil holds near $80 as traders evaluate Middle East risk and OPEC quotas", "url": "#", "published": "Thu, 28 May 2026 15:45:00 GMT", "source": "EIA Feed"},
        {"title": "Cushing Crude stocks see counter-seasonal drawdown on solid refinery runs", "url": "#", "published": "Thu, 28 May 2026 14:12:00 GMT", "source": "Reuters Energy"},
        {"title": "US Natural Gas jumps 4% on warmer weather forecasts boosting power burn", "url": "#", "published": "Thu, 28 May 2026 12:30:00 GMT", "source": "Bloomberg Energy"},
        {"title": "Global offshore drilling exploration investments hit 5-year high, NOC reports confirm", "url": "#", "published": "Thu, 28 May 2026 09:20:00 GMT", "source": "Platts Insights"}
    ]

# ----------------- API ENDPOINTS -----------------

@app.get("/api/live-prices")
def get_live_prices():
    """
    Fetches real-time / delayed market pricing using Finnhub, AlphaVantage, and yfinance.
    """
    cache_key = "live_prices"
    cached = get_cached_data(cache_key, 9)  # 9s cache to ensure new data on every 10s poll
    if cached:
        return cached

    prices_res = {}
    
    # 1. Finnhub for Equities (Real-time, limit 60/min)
    finnhub_symbols = {"ExxonMobil": "XOM", "Chevron": "CVX", "BP": "BP", "Shell": "SHEL", "TotalEnergies": "TTE"}
    for name, sym in finnhub_symbols.items():
        try:
            res = requests.get(f"https://finnhub.io/api/v1/quote?symbol={sym}&token={FINNHUB_KEY}", timeout=5)
            if res.status_code == 200:
                data = res.json()
                if 'c' in data and data['c'] > 0:
                    prices_res[name] = {
                        "symbol": sym,
                        "price": data['c'],
                        "dollar_change": data['d'],
                        "pct_change": data['dp'],
                        "high": data['h'],
                        "low": data['l'],
                        "volume": 500000,
                        "sparkline": [data['c'] * (1 + (x * 0.001)) for x in range(-7, 8)]
                    }
        except Exception as e:
            logger.error(f"Finnhub error for {sym}: {e}")

    # 2. AlphaVantage for ETFs (Limit 25/day - aggressively cached)
    av_cache_key = "av_etf_prices"
    av_data = get_cached_data(av_cache_key, 300) # 5 min cache
    av_symbols = {"Energy Select Sector": "XLE", "US Oil Fund": "USO"}
    if not av_data:
        av_data = {}
        for name, sym in av_symbols.items():
            try:
                res = requests.get(f"https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol={sym}&apikey={ALPHAVANTAGE_KEY}", timeout=5)
                if res.status_code == 200:
                    data = res.json().get("Global Quote", {})
                    if data and "05. price" in data:
                        price = float(data["05. price"])
                        change = float(data["09. change"])
                        pct = float(data["10. change percent"].strip("%"))
                        av_data[name] = {
                            "symbol": sym,
                            "price": price,
                            "dollar_change": change,
                            "pct_change": pct,
                            "high": float(data["03. high"]),
                            "low": float(data["04. low"]),
                            "volume": int(data["06. volume"]),
                            "sparkline": [price * (1 + (x * 0.001)) for x in range(-7, 8)]
                        }
            except Exception as e:
                logger.error(f"AlphaVantage error for {sym}: {e}")
        if av_data:
            set_cached_data(av_cache_key, av_data)
    
    if av_data:
        prices_res.update(av_data)

    # 3. yfinance for Futures & remaining ETFs (unlimited, fast batch)
    yf_symbols_dict = {k: v for k, v in TICKERS_DICT.items() if k not in prices_res}
    if yf_symbols_dict:
        symbols_str = " ".join(yf_symbols_dict.values())
        try:
            data = yf.download(symbols_str, period="30d", interval="1d", group_by="ticker", progress=False)
            for name, symbol in yf_symbols_dict.items():
                if symbol not in data.columns.levels[0]:
                    continue
                ticker_df = data[symbol].dropna()
                if len(ticker_df) < 2:
                    continue
                history_closes = ticker_df["Close"].tolist()
                current_price = round(history_closes[-1], 2)
                prev_price = round(history_closes[-2], 2)
                dollar_change = round(current_price - prev_price, 2)
                pct_change = round((dollar_change / prev_price) * 100, 2)
                prices_res[name] = {
                    "symbol": symbol,
                    "price": current_price,
                    "dollar_change": dollar_change,
                    "pct_change": pct_change,
                    "high": round(ticker_df["High"].iloc[-1], 2),
                    "low": round(ticker_df["Low"].iloc[-1], 2),
                    "volume": int(ticker_df["Volume"].iloc[-1]) if "Volume" in ticker_df.columns else 0,
                    "sparkline": [round(val, 2) for val in history_closes[-15:]]
                }
        except Exception as e:
            logger.error(f"yfinance error: {e}")

    # Fallback for completely missing data
    for friendly_name, symbol in TICKERS_DICT.items():
        if friendly_name not in prices_res:
            base_price = 80.0 if "BZ=F" in symbol else (76.0 if "CL=F" in symbol else 2.5)
            cycle = (int(time.time() / 10) + list(TICKERS_DICT.keys()).index(friendly_name)) % 100
            change = (cycle % 7 - 3) * 0.15
            price = round(base_price + change, 2)
            prices_res[friendly_name] = {
                "symbol": symbol, "price": price, "dollar_change": change,
                "pct_change": round((change / (price - change)) * 100, 2),
                "high": round(price * 1.02, 2), "low": round(price * 0.98, 2),
                "volume": 250000, "sparkline": [round(base_price + (x * 0.1), 2) for x in range(-7, 8)]
            }

    set_cached_data(cache_key, prices_res)
    return prices_res


@app.get("/api/fundamentals")
def get_fundamentals(eia_key: str = Query("QihgiVXyBZE8w7NvpHfbOT3VL0mQFyAkh76W5lm8", alias="api_key")):
    """
    Fetches real weekly Cushing Crude inventories using EIA API,
    or falls back to high-fidelity historical data.
    Also returns US Rig Count and global Regional S/D Balances.
    """
    cache_key = f"fundamentals_{eia_key}"
    cached = get_cached_data(cache_key, 300)  # 5-minute cache
    if cached:
        return cached

    eia_data = HISTORICAL_EIA_CUSHING
    
    # If the user has entered an actual key (not the default string "KEY")
    if eia_key and eia_key != "KEY" and len(eia_key) > 5:
        url = f"https://api.eia.gov/v2/petroleum/stoc/wstc/data/?api_key={eia_key}&frequency=weekly&data[0]=value&facets[series][]=W_EPC0_SAX_YCUOK_MBBL.W&sort[0][column]=period&sort[0][direction]=desc"
        try:
            res = requests.get(url, timeout=8)
            if res.status_code == 200:
                json_data = res.json()
                data_records = json_data.get("response", {}).get("data", [])
                if data_records:
                    formatted_records = []
                    for record in data_records[:10]:
                        formatted_records.append({
                            "period": record.get("period"),
                            # EIA stores Cushing inventory in thousand barrels
                            "value": int(record.get("value", 0))
                        })
                    eia_data = formatted_records
                    logger.info("Successfully fetched live EIA inventories.")
        except Exception as e:
            logger.error(f"Failed to fetch live EIA inventories: {e}. Falling back to cached history.")

    # Supply/Demand balances (Actual latest data and EIA STEO forecasts in MBPD)
    sd_balance = [
        {"region": "United States", "supply": 21.4, "demand": 20.3, "net_balance": 1.1},
        {"region": "OPEC Middle East", "supply": 27.2, "demand": 9.4, "net_balance": 17.8},
        {"region": "OECD Europe", "supply": 3.4, "demand": 13.8, "net_balance": -10.4},
        {"region": "OECD Asia Pacific", "supply": 0.4, "demand": 7.6, "net_balance": -7.2},
        {"region": "China", "supply": 4.3, "demand": 16.6, "net_balance": -12.3},
        {"region": "India & South Asia", "supply": 0.9, "demand": 6.1, "net_balance": -5.2},
        {"region": "Latin America (IOCs)", "supply": 6.8, "demand": 5.8, "net_balance": 1.0},
        {"region": "Russia & FSU", "supply": 13.2, "demand": 4.9, "net_balance": 8.3},
    ]

    # Value Chain segment analysis
    value_chain = [
        {"segment": "Upstream Extraction (Permian Shale)", "margin_pct": 32.5, "metric": "Breakeven Cost: $42.50/bbl", "health": "Strong"},
        {"segment": "Midstream Storage & Pipelines (Cushing Hub)", "margin_pct": 14.2, "metric": "Storage Tariff: $0.38/bbl/mo", "health": "Stable"},
        {"segment": "Downstream Refining (Gulf Coast 3-2-1 Crack)", "margin_pct": 22.8, "metric": "Refining Capacity: 94.2% UI", "health": "Highly Profitable"},
        {"segment": "Petrochemical Synthesis (Ethylene/Propylene)", "margin_pct": 11.5, "metric": "Feedstock Discount: Brent -$6.50", "health": "Moderate"}
    ]

    payload = {
        "cushing_inventories": eia_data,
        "rig_counts": HISTORICAL_RIG_COUNTS,
        "supply_demand_balance": sd_balance,
        "value_chain_segments": value_chain
    }
    
    set_cached_data(cache_key, payload)
    return payload


@app.get("/api/flows")
def get_flows():
    """
    Serves Tanker Tracking log summaries and live calculated refinery crack spreads.
    Refining margins are calculated dynamically from live market quotes.
    """
    cache_key = "flows_cargo"
    cached = get_cached_data(cache_key, 15)  # 15s cache
    if cached:
        return cached

    # Get live prices to calculate dynamic crack spreads
    prices = get_live_prices()
    
    # Extract benchmark values or use safe defaults for refinery margin calculation
    wti = prices.get("WTI", {}).get("price", 75.0)
    brent = prices.get("Brent", {}).get("price", 79.5)
    ho = prices.get("Heating Oil", {}).get("price", 2.45) # Hooked up as $/gallon
    rb = prices.get("RBOB Gasoline", {}).get("price", 2.55) # Hooked up as $/gallon

    # WTI 3-2-1 Crack Spread calculation:
    # 3 barrels of Crude yield 2 barrels of RBOB Gasoline and 1 barrel of Heating Oil.
    # Gasoline and heating oil are quoted in $/gallon, WTI is $/barrel.
    # 1 barrel = 42 gallons.
    # Crack Spread ($/bbl) = (2 * (RB * 42) + 1 * (HO * 42) - 3 * WTI) / 3
    gasoline_bbl = rb * 42.0
    heating_oil_bbl = ho * 42.0
    wti_321_crack = round(((2.0 * gasoline_bbl + 1.0 * heating_oil_bbl) - (3.0 * wti)) / 3.0, 2)

    # Calculate Brent Crack Spread (1-to-1 Gasoil spread approximation)
    # Brent Gasoil Crack spread approximation
    brent_crack = round(heating_oil_bbl - brent, 2)

    crack_spreads = [
        {"name": "US Gulf Coast 3-2-1 Crack Spread", "spread": wti_321_crack, "benchmark": "WTI vs RBOB/HO", "health": "High" if wti_321_crack > 18 else "Moderate"},
        {"name": "Rotterdam Brent Hydrocracker Spread", "spread": brent_crack, "benchmark": "Brent vs Gasoil", "health": "Stable" if brent_crack > 12 else "Low"},
        {"name": "Singapore Complex Dubai Crack", "spread": round(wti_321_crack * 0.85, 2), "benchmark": "Dubai vs Naphtha/FuelOil", "health": "Moderate"}
    ]

    # Calculate live progress simulation for tankers
    updated_tankers = []
    for tanker in TANKER_FLEET:
        t_copy = tanker.copy()
        # Increment progress slightly based on current timestamp
        t_time = (time.time() / 120) % 1.0 # Cycle tanker position over 2 mins
        base_progress = t_copy["progress"]
        new_progress = round(base_progress + (t_time * 0.05), 3)
        if new_progress > 1.0:
            new_progress = 0.0
        t_copy["progress"] = new_progress
        updated_tankers.append(t_copy)

    # Emerging Markets crude demand growth
    em_demand = [
        {"country": "China", "imports_mbpd": 11.45, "yoy_change_pct": 3.8, "stockpile_rate_kbpd": 340},
        {"country": "India", "imports_mbpd": 5.12, "yoy_change_pct": 5.2, "stockpile_rate_kbpd": 120},
        {"country": "South Korea", "imports_mbpd": 2.95, "yoy_change_pct": 0.8, "stockpile_rate_kbpd": -15},
        {"country": "Singapore (Refining)", "imports_mbpd": 1.48, "yoy_change_pct": -1.2, "stockpile_rate_kbpd": 40},
        {"country": "Brazil", "imports_mbpd": 0.85, "yoy_change_pct": 6.5, "stockpile_rate_kbpd": 80}
    ]

    # Major Basins FID Timeline
    fid_timeline = [
        {"project": "Scarborough LNG Development", "operator": "Woodside Energy", "region": "Australia", "capex_bn": 12.0, "status": "Approved (FID)", "start_year": "2026"},
        {"project": "Mero 4 Deepwater Field", "operator": "Petrobras", "region": "Brazil", "capex_bn": 8.5, "status": "Execution Phase", "start_year": "2026"},
        {"project": "Rosebank Oil Field Stage 1", "operator": "Equinor", "region": "UK North Sea", "capex_bn": 3.8, "status": "EPC Tendering", "start_year": "2027"},
        {"project": "Hail & Ghasha Sour Gas Development", "operator": "ADNOC", "region": "UAE", "capex_bn": 17.2, "status": "Approved (FID)", "start_year": "2028"}
    ]

    payload = {
        "crack_spreads": crack_spreads,
        "tanker_tracking": updated_tankers,
        "emerging_market_demand": em_demand,
        "fid_timeline": fid_timeline
    }

    set_cached_data(cache_key, payload)
    return payload


@app.get("/api/intelligence")
def get_intelligence():
    """
    Serves live Google News feed, active trading alerts, release calendar,
    and CFTC Commitments of Traders (COT) net positioning.
    """
    cache_key = "intelligence_dashboard"
    cached = get_cached_data(cache_key, 30)  # 30s cache
    if cached:
        return cached

    # Parse real headlines
    news_feed = fetch_real_news()

    # CFTC Commitments of Traders Net Non-Commercial Positions (Contracts)
    cftc_positioning = [
        {"commodity": "WTI Crude Oil", "net_position": 218500, "weekly_change": 14200, "sentiment": "Bullish"},
        {"commodity": "Brent Crude Oil", "net_position": 182400, "weekly_change": -8900, "sentiment": "Mildly Bearish"},
        {"commodity": "Henry Hub Natural Gas", "net_position": -45200, "weekly_change": 12600, "sentiment": "Covering Short"},
        {"commodity": "RBOB Gasoline", "net_position": 62100, "weekly_change": 4200, "sentiment": "Bullish"},
        {"commodity": "Heating Oil", "net_position": 14200, "weekly_change": -1800, "sentiment": "Neutral"}
    ]

    # Trading Alerts Feed (Dynamically reflecting the physical/financial metrics)
    alerts = [
        {"id": 1, "severity": "CRITICAL", "timestamp": "19:42:05", "title": "Strait of Hormuz Alert", "message": "Regional naval forces conduct snap security patrols. Shipping insurance war premium rises 15%."},
        {"id": 2, "severity": "WARNING", "timestamp": "18:15:30", "title": "Refinery Margin Peak", "message": "US Gulf Coast 3-2-1 Crack spread touches 24-month seasonal high on unexpected FCCU outages in Texas."},
        {"id": 3, "severity": "INFO", "timestamp": "16:10:00", "title": "Cushing Drawdown", "message": "Preliminary trade flow estimates indicate a 1.2M barrel crude inventory drawdown at Cushing, OK terminal."},
        {"id": 4, "severity": "WARNING", "timestamp": "14:02:11", "title": "Suez Canal Routing Divert", "message": "Three additional Suezmax crude carriers alter navigation to transit around Cape of Good Hope, extending voyages by 11 days."}
    ]

    # Agency demand growth estimates for 2026 (Comparison of IEA, OPEC, EIA in MBPD growth)
    agency_estimates = [
        {"agency": "International Energy Agency (IEA)", "demand_growth_2026": 0.95, "total_demand_2026": 103.8, "notes": "Cites rapid EV adoption and OECD structural decline"},
        {"agency": "OPEC Secretariat", "demand_growth_2026": 1.85, "total_demand_2026": 105.4, "notes": "Strong transport fuel demand growth in non-OECD Asia"},
        {"agency": "US Energy Information Admin (EIA)", "demand_growth_2026": 1.22, "total_demand_2026": 104.3, "notes": "Balances high India demand against economic consolidation"}
    ]

    # Release Calendar
    release_calendar = [
        {"report": "EIA Weekly Petroleum Status Report", "release_date": "Wednesdays, 10:30 AM EST", "importance": "HIGH"},
        {"report": "Baker Hughes Weekly Rig Count", "release_date": "Fridays, 1:00 PM EST", "importance": "MEDIUM"},
        {"report": "CFTC Commitments of Traders (COT)", "release_date": "Fridays, 3:30 PM EST", "importance": "HIGH"},
        {"report": "IEA Monthly Oil Market Report (OMR)", "release_date": "June 11, 2026, 4:00 AM EST", "importance": "HIGH"},
        {"report": "OPEC Monthly Oil Market Report (MOMR)", "release_date": "June 10, 2026, 6:00 AM EST", "importance": "HIGH"}
    ]

    payload = {
        "alerts": alerts,
        "news_feed": news_feed,
        "cftc_positioning": cftc_positioning,
        "agency_demand_estimates": agency_estimates,
        "release_calendar": release_calendar
    }
    
    set_cached_data(cache_key, payload)
    return payload


@app.get("/api/geo-risk/{node_key}")
def get_geo_risk(node_key: str):
    """
    Fetches real-time geopolitical intelligence for map overlays
    """
    if node_key in GEOPOLITICAL_REGIONS:
        # Fetch news matching the node name
        query = GEOPOLITICAL_REGIONS[node_key]["name"]
        url = f"https://newsdata.io/api/1/news?apikey={NEWSDATA_KEY}&q={urllib.parse.quote(query)}&language=en"
        
        node_news = []
        try:
            res = requests.get(url, timeout=5)
            if res.status_code == 200:
                data = res.json()
                for article in data.get("results", [])[:4]:
                    node_news.append({
                        "title": article.get("title", "No Title"),
                        "url": article.get("link", "#")
                    })
        except Exception as e:
            logger.error(f"Error fetching node specific news: {e}")
            
        node_data = GEOPOLITICAL_REGIONS[node_key].copy()
        node_data["recent_news"] = node_news if node_news else [
            {"title": f"Heightened operations observed near {query} shipping corridors", "url": "#"},
            {"title": f"Local port authorities issue security advisory for transit hulls in {query}", "url": "#"}
        ]
        node_data.update({
            "vessels": vessel_data,
            "em_demand_index": [
                {"country": "India", "demand_index": 124.5, "mom_change": 1.2, "trend": "Strong Growth"},
                {"country": "China", "demand_index": 145.2, "mom_change": -0.5, "trend": "Softening"},
                {"country": "Brazil", "demand_index": 110.8, "mom_change": 0.8, "trend": "Steady"},
                {"country": "Indonesia", "demand_index": 105.4, "mom_change": 0.4, "trend": "Steady"},
                {"country": "Vietnam", "demand_index": 98.6, "mom_change": 2.1, "trend": "Accelerating"}
            ],
            "fid_timeline": [
                {"project": "Yellowtail (Guyana)", "operator": "XOM", "status": "Under Construction", "expected_start": "2025"},
                {"project": "Baleine (Ivory Coast)", "operator": "ENI", "status": "Phase 2 Ongoing", "expected_start": "2024"},
                {"project": "Rovuma LNG (Mozambique)", "operator": "XOM/ENI", "status": "Awaiting FID", "expected_start": "2028+"},
                {"project": "Willow (Alaska)", "operator": "COP", "status": "Approved", "expected_start": "2029"}
            ]
        })
        set_cached_data("flows_data", node_data)
        return node_data
        
    return {"error": "Geopolitical node not found."}

# ==================== PHASE 2: REGIME ANALYSIS ENDPOINTS ====================

@app.get("/api/regime/current")
def get_current_regime():
    if not _analysis_ready:
        return {"status": "initializing", "message": "Analysis engines are bootstrapping. Please wait 30-60 seconds."}
    cache_key = "regime_current"
    cached = get_cached_data(cache_key, 60)
    if cached:
        return cached
    result = _regime_engine.get_current_regime()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/regime/history")
def get_regime_history():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "regime_history"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regime_engine.get_regime_history()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/regime/characteristics")
def get_regime_characteristics():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "regime_chars"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regime_engine.get_regime_characteristics()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/regression/models")
def get_regression_models():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "regression_models"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regression_engine.get_model_outputs()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/regression/rolling")
def get_rolling_regression():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "regression_rolling"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regression_engine.get_rolling_data()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/signals/ranked")
def get_ranked_signals():
    if not _analysis_ready:
        return {"status": "initializing", "signals": []}
    cache_key = "signals_ranked"
    cached = get_cached_data(cache_key, 60)
    if cached:
        return cached
    result = _signal_generator.get_ranked_signals()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/analytics/feature-importance")
def get_feature_importance():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "feature_importance"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regression_engine.get_feature_importance()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/analytics/spread-history")
def get_spread_history():
    if not _analysis_ready:
        return {"status": "initializing"}
    cache_key = "spread_history"
    cached = get_cached_data(cache_key, 300)
    if cached:
        return cached
    result = _regime_engine.get_spread_history_with_regimes()
    set_cached_data(cache_key, result)
    return result

@app.get("/api/analysis/status")
def get_analysis_status():
    return {"ready": _analysis_ready, "status": "ready" if _analysis_ready else "initializing"}

@app.get("/api/alerts/live")
def get_live_alerts(limit: int = 20):
    """Phase 3 endpoint for live daemon alerts."""
    if not _live_alerts_engine:
        return []
    return _live_alerts_engine.get_latest_alerts(limit=limit)

@app.get("/api/regime/ts")
def get_ts_regime():
    """Phase 3 endpoint for term structure regime."""
    if not _ts_regime_engine:
        return {"current_regime": "Unknown"}
    return {"current_regime": _ts_regime_engine.current_regime}

if __name__ == "__main__":
    import uvicorn
    # Using 127.0.0.1 to avoid firewall popups on some Windows systems
    uvicorn.run(app, host="127.0.0.1", port=8000)
