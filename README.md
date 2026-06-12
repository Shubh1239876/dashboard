<div align="center">

# ⛽ PETRODESK Intelligence Terminal

### Professional Energy Market Trading Dashboard

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

*A real-time energy market intelligence platform combining live pricing, regime classification, quantitative modeling, NLP sentiment analysis, and automated trade signal generation.*

</div>

---

## 📸 Screenshots

> *Launch the app and navigate between tabs to explore live WTI/Brent pricing, supply flows, geo-risk maps, regime analysis, and the signal engine.*

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────┐
│              FRONTEND (React + Vite)                 │
│  Dashboard.jsx — 10 tab components, Chart.js,        │
│  react-toastify live alerts, auto-refresh polling    │
└─────────────────────┬────────────────────────────────┘
                      │ HTTP REST (localhost:8000)
                      ▼
┌──────────────────────────────────────────────────────┐
│             BACKEND (FastAPI + Uvicorn)               │
│  main.py — 25+ REST endpoints                        │
│  Engines: Regime, Regression, Signal, NLP, Alerts    │
│  SQLite DB for historical persistence                │
└──────────┬───────────────────────────────────────────┘
           │ External API calls
           ▼
┌──────────────────────────────────────────────────────┐
│           EXTERNAL DATA SOURCES                      │
│  Yahoo Finance · EIA · FRED · Finnhub · NewsAPI      │
│  Local CSV data (model training only)                │
└──────────────────────────────────────────────────────┘
```

---

## 📂 Project Structure

```
petrodesk-dashboard/
├── backend/
│   ├── main.py                    # FastAPI app — all endpoints + startup
│   ├── data_store.py              # SQLite data manager + API connectors
│   ├── regime_engine.py           # GMM-based regime classification
│   ├── regression_engine.py       # Ridge/Lasso/OLS regression pipeline
│   ├── signal_generator.py        # Regime-adjusted fair value signals
│   ├── nlp_engine.py              # VADER sentiment analysis
│   ├── term_structure_regime.py   # Live term structure regime classifier
│   ├── live_alerts_engine.py      # Background alert daemon
│   ├── requirements.txt           # Python dependencies
│   └── petrodesk_data.db          # Auto-generated SQLite (gitignored)
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard.jsx          # Main layout + tab routing
│   │   │   ├── TabMarketOverview.jsx  # Live prices, spreads, fundamentals
│   │   │   ├── TabTradingSpreads.jsx  # Calendar spreads & crack spreads
│   │   │   ├── TabSupplyFlows.jsx     # EIA inventory + supply data
│   │   │   ├── TabIntelligence.jsx    # News feed + sentiment
│   │   │   ├── TabGeoRiskMap.jsx      # Geopolitical risk heatmap
│   │   │   ├── TabMonthlyReports.jsx  # OPEC/IEA report summaries
│   │   │   ├── TabRegimeAnalysis.jsx  # Regime timeline + transitions
│   │   │   ├── TabSignalEngine.jsx    # Signal rankings + analytics
│   │   │   └── TabLiveMarkets.jsx     # Real-time quote stream
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
│
├── data/                          # Historical CSVs (gitignored — see below)
│   └── .gitkeep
│
├── .env.example                   # API key template
├── .gitignore
├── start.bat                      # Windows launcher (double-click)
├── start.sh                       # Linux/Mac launcher
└── README.md                      # This file
```

---

## 🚀 Quick Start

### Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| **Python** | 3.10+ | `python --version` |
| **Node.js** | 18+ | `node --version` |
| **npm** | 9+ | `npm --version` |
| **Git** | any | `git --version` |

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/petrodesk-dashboard.git
cd petrodesk-dashboard
```

### 2. Set Up API Keys

```bash
cp .env.example .env
# Edit .env and add your real API keys
```

You'll need free-tier keys from:
- [FRED](https://fred.stlouisfed.org/docs/api/api_key.html) — Macro indicators
- [EIA](https://www.eia.gov/opendata/) — Inventory data
- [Finnhub](https://finnhub.io/) — Market data (optional, yfinance is primary)
- [NewsAPI](https://newsapi.org/) — News headlines
- [Newsdata.io](https://newsdata.io/) — Additional news source
- [AlphaVantage](https://www.alphavantage.co/) — Backup price source

> **Note:** The dashboard works with Yahoo Finance (no key needed) as the primary price source. API keys enhance the experience but are not all strictly required to run.

### 3. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
cd ..
```

### 4. Install Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

### 5. Launch Both Servers

**Windows** — double-click `start.bat`

**Linux/Mac:**
```bash
chmod +x start.sh
./start.sh
```

**Or manually in two terminals:**

```bash
# Terminal 1 — Backend
cd backend
python main.py
# Runs on http://localhost:8000

# Terminal 2 — Frontend
cd frontend
npm run dev
# Runs on http://localhost:5173
```

### 6. Open the Dashboard

Navigate to **http://localhost:5173** in your browser.

On first launch, the backend will bootstrap ~5 years of historical data from Yahoo Finance, EIA, and FRED. This takes **30–60 seconds**. Subsequent starts use cached data and only fetch daily updates.

---

## 📊 Dashboard Tabs

| # | Tab | Description |
|---|-----|-------------|
| 1 | **Market Overview** | Live WTI/Brent prices, fundamentals, key spreads |
| 2 | **Trading & Spreads** | Calendar spreads, crack spreads, Brent-WTI differential |
| 3 | **Supply Flows** | EIA inventory data, tanker flows, storage |
| 4 | **Intelligence** | Live news feed with NLP sentiment scoring |
| 5 | **Geo Risk Map** | Interactive geopolitical risk heatmap |
| 6 | **Monthly Reports** | OPEC/IEA report summaries |
| 7 | **Regime Analysis** | GMM regime classification, regime timeline, transitions |
| 8 | **Signal Engine** | Ranked trade signals with Z-scores and fair value |
| 9 | **Live Markets** | Real-time streaming quote panel |

---

## 🤖 Backend API Endpoints

All endpoints are served at `http://localhost:8000/api/`. Full interactive docs at `/docs`.

| Endpoint | Description |
|----------|-------------|
| `GET /api/live-prices` | Real-time prices from Yahoo Finance |
| `GET /api/fundamentals` | EIA inventories, FRED macro data |
| `GET /api/intelligence` | News headlines with sentiment scores |
| `GET /api/flows` | Tanker/supply flow estimates |
| `GET /api/regime/current` | Current market regime + confidence |
| `GET /api/regime/history` | Historical regime timeline |
| `GET /api/regime/characteristics` | Regime distribution metrics |
| `GET /api/regime/ts` | Term structure regime (Phase 3) |
| `GET /api/signals/ranked` | Ranked trade opportunity signals |
| `GET /api/regression/models` | Regression model outputs |
| `GET /api/regression/rolling` | Rolling coefficient evolution |
| `GET /api/analytics/feature-importance` | Feature importance rankings |
| `GET /api/analytics/spread-history` | Spread history with regimes |
| `GET /api/alerts/live` | Live alert feed (Phase 3) |
| `GET /api/analysis/status` | Engine initialization status |

---

## 🧠 Quantitative Engines

### Regime Classification Engine
- **Method**: Gaussian Mixture Model (GMM) with BIC-optimized state count (2–4)
- **Features**: 5-day returns, 21-day realized volatility, inventory Z-score, VIX level
- **Sub-Regimes**: Curve structure, volatility bucket, inventory regime, seasonal phase
- **Output**: Regime label, confidence score, primary/secondary drivers

### Regression Pipeline
- **Models**: OLS, Ridge (L2), Lasso (L1) with time-series cross-validation
- **Targets**: Brent-WTI spread, 3-2-1 crack spread, gasoil crack, NG/oil ratio
- **Features**: Macro indicators, inventory data, volatility, yield curve, sentiment
- **Custom Weights**: Factor penalties adjustable via API

### Signal Generator
- Computes regime-adjusted fair value for each spread
- Calculates Z-scores and residuals (Actual - Fair Value)
- Ranks opportunities by statistical significance

### NLP Sentiment Engine
- VADER sentiment analysis on live news headlines
- Compound scores mapped to [-1.0, +1.0]
- Aggregated rolling sentiment as a model input factor

### Live Alerts Daemon
- Background thread evaluating prices every 15 seconds
- Directional trade alerts (Good Long/Short) on ±1.5σ divergence
- Regime shift warnings on term structure momentum changes
- Push notifications via react-toastify in the frontend

---

## 📁 Historical Data (Optional)

The `data/` folder is **gitignored** because the CSV files are ~2.7 GB total. They are used for offline model training and backtesting only — the dashboard runs fine without them using API-sourced data.

If you have the historical tick data files, place them in `data/`:
```
data/
├── CL_data.csv          # WTI Crude futures curve (c1–c14)
├── HO_data.csv          # Heating Oil futures curve (c1–c14)
├── LCO_data.csv         # Brent Crude futures curve (c1–c17)
├── LGO_data.csv         # Gasoil futures curve (c1–c14)
└── wtcl_lco_outrights_1min.csv  # Brent–WTI differential
```

---

## 🛠️ Development

### Backend
```bash
cd backend
python main.py          # Runs on :8000, auto-reloads on save (uvicorn)
```

### Frontend
```bash
cd frontend
npm run dev             # Runs on :5173, hot module replacement
npm run build           # Production build → frontend/dist/
```

---

## 📜 License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
<sub>Built with ❤️ for energy market professionals</sub>
</div>
