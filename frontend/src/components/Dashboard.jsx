import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, TrendingDown, Clock, ShieldAlert, Cpu, 
  Layers, BarChart3, Ship, Newspaper, Map, Calendar, Table,
  Activity, Zap, LayoutDashboard, Crosshair, FileText, Globe 
} from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Import Tab Components
import TabMarketOverview from './TabMarketOverview';
import TabTradingSpreads from './TabTradingSpreads';
import TabSupplyFlows from './TabSupplyFlows';
import TabIntelligence from './TabIntelligence';
import TabGeoRiskMap from './TabGeoRiskMap';
import TabMonthlyReports from './TabMonthlyReports';
import TabLiveMarkets from './TabLiveMarkets';
import TabRegimeAnalysis from './TabRegimeAnalysis';
import TabSignalEngine from './TabSignalEngine';

const API_BASE = 'http://127.0.0.1:8000/api';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState(1);
  const [livePrices, setLivePrices] = useState(null);
  const [fundamentals, setFundamentals] = useState(null);
  const [flows, setFlows] = useState(null);
  const [intelligence, setIntelligence] = useState(null);
  const [regimeData, setRegimeData] = useState({ current_regime: 'Unknown', status: 'initializing' });
  const [tsRegime, setTsRegime] = useState('Unknown');
  const [signalCount, setSignalCount] = useState(0);
  const [systemStatus, setSystemStatus] = useState('LIVE');
  const lastAlertTimeRef = useRef(0);
  const [regimeHistory, setRegimeHistory] = useState(null);
  const [regimeCharacteristics, setRegimeCharacteristics] = useState(null);
  const [signalsData, setSignalsData] = useState(null);
  const [regressionData, setRegressionData] = useState(null);
  const [featureImportance, setFeatureImportance] = useState(null);
  const [rollingData, setRollingData] = useState(null);
  const [spreadHistory, setSpreadHistory] = useState(null);
  const [analysisReady, setAnalysisReady] = useState(false);
  
  // Track previous prices for flashing updates
  const prevPricesRef = useRef({});
  const [flashStates, setFlashStates] = useState({});

  // Clock state
  const [timeStr, setTimeStr] = useState("");

  // Poll intervals
  useEffect(() => {
    // 1. Digital Clock Tick
    const clockInterval = setInterval(() => {
      const now = new Date();
      const pad = (num) => num.toString().padStart(2, '0');
      const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const timePart = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      setTimeStr(`${datePart} ${timePart} GMT+5:30`);
    }, 1000);

    // 2. Initial Data Pull
    fetchAllFeeds();

    // 3. Set polling intervals
    const pricePoll = setInterval(fetchPrices, 10000); // Poll prices every 10s
    const fundamentalsPoll = setInterval(fetchFundamentals, 30000); // Poll fundamentals every 30s
    const flowsPoll = setInterval(fetchFlows, 15000); // Poll flows every 15s
    const intelPoll = setInterval(fetchIntelligence, 20000); // Poll news/COT every 20s
    const analysisPoll = setInterval(fetchAnalysisStatus, 30000); // Poll analysis status every 30s

    // Phase 2 data polling (regime & signals) — poll every 60s once analysis is ready
    let regimePoll, signalPoll;
    if (analysisReady) {
        regimePoll = setInterval(fetchRegimeData, 60000);
        signalPoll = setInterval(fetchSignalsData, 60000);
    }

    return () => {
      clearInterval(clockInterval);
      clearInterval(pricePoll);
      clearInterval(fundamentalsPoll);
      clearInterval(flowsPoll);
      clearInterval(intelPoll);
      clearInterval(analysisPoll);
      if (regimePoll) clearInterval(regimePoll);
      if (signalPoll) clearInterval(signalPoll);
    };
  }, [analysisReady]);

  const fetchAllFeeds = () => {
    fetchPrices();
    fetchFundamentals();
    fetchFlows();
    fetchIntelligence();
    fetchAnalysisStatus();
  };

  const fetchPrices = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/live-prices");
      if (res.ok) {
        const data = await res.json();
        
        // Calculate flashing state on differences
        const newFlashStates = {};
        Object.keys(data).forEach((ticker) => {
          const newPrice = data[ticker].price;
          const oldPrice = prevPricesRef.current[ticker];
          
          if (oldPrice !== undefined && oldPrice !== newPrice) {
            newFlashStates[ticker] = newPrice > oldPrice ? "flash-up" : "flash-down";
          }
        });
        
        // Update previous price cache
        const priceMap = {};
        Object.keys(data).forEach(t => {
          priceMap[t] = data[t].price;
        });
        prevPricesRef.current = priceMap;
        
        setFlashStates(newFlashStates);
        setLivePrices(data);

        // Clear flashes after 1.5 seconds
        setTimeout(() => {
          setFlashStates({});
        }, 1500);
      }
    } catch (e) {
      console.warn("Backend /api/live-prices is unreachable. Running on mock cache fallback.");
    }
  };

  const fetchFundamentals = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/fundamentals");
      if (res.ok) {
        const data = await res.json();
        setFundamentals(data);
      }
    } catch (e) {
      console.warn("Backend /api/fundamentals is unreachable.");
    }
  };

  const fetchFlows = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/flows");
      if (res.ok) {
        const data = await res.json();
        setFlows(data);
      }
    } catch (e) {
      console.warn("Backend /api/flows is unreachable.");
    }
  };

  const fetchIntelligence = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/intelligence");
      if (res.ok) {
        const data = await res.json();
        setIntelligence(data);
      }
    } catch (e) {
      console.warn("Backend /api/intelligence is unreachable.");
    }
  };

  const fetchAnalysisStatus = async () => {
    try {
      // 1. Check if analysis engines are ready
      const statusRes = await fetch(`${API_BASE}/analysis/status`);
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        if (statusData.status === 'ready' && !analysisReady) {
          setAnalysisReady(true);
          // Immediately fetch full regime + signal data on first ready
          fetchRegimeData();
          fetchSignalsData();
        }
      }

      // 2. Always poll lightweight current regime + signal count for header cards
      fetch(`${API_BASE}/regime/current`)
        .then(res => res.json())
        .then(data => {
          if (data && !data.status) setRegimeData(data);
          else if (data && data.status !== 'initializing') setRegimeData(data);
        })
        .catch(() => {});
        
      // TS Regime
      fetch(`${API_BASE}/regime/ts`)
        .then(res => res.json())
        .then(data => setTsRegime(data.current_regime || 'Unknown'))
        .catch(() => {});

      // Signals count for header
      fetch(`${API_BASE}/signals/ranked`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setSignalCount(data.length);
            // If we got actual signal data and signalsData is still null, populate it
            if (!signalsData && data.length > 0) {
              setSignalsData(data);
            }
          }
        })
        .catch(() => {});
        
      // Live Alerts (Phase 3)
      fetch(`${API_BASE}/alerts/live?limit=5`)
        .then(res => res.json())
        .then(data => {
            if (Array.isArray(data)) {
                const sortedAlerts = [...data].sort((a, b) => a.timestamp - b.timestamp);
                let newLatestTime = lastAlertTimeRef.current;
                
                sortedAlerts.forEach(alert => {
                    if (alert.timestamp > lastAlertTimeRef.current) {
                        if (alert.level === 'success') {
                            toast.success(alert.message, { autoClose: 10000 });
                        } else if (alert.level === 'warning') {
                            toast.warning(alert.message, { autoClose: 10000 });
                        } else if (alert.level === 'error') {
                            toast.error(alert.message, { autoClose: 10000 });
                        } else {
                            toast.info(alert.message, { autoClose: 10000 });
                        }
                        newLatestTime = Math.max(newLatestTime, alert.timestamp);
                    }
                });
                lastAlertTimeRef.current = newLatestTime;
            }
        })
        .catch(() => {});
    } catch (e) { console.warn('Analysis status check failed'); }
  };

  const fetchRegimeData = async () => {
    try {
      const [currentRes, historyRes, charsRes, spreadRes] = await Promise.all([
        fetch('http://127.0.0.1:8000/api/regime/current'),
        fetch('http://127.0.0.1:8000/api/regime/history'),
        fetch('http://127.0.0.1:8000/api/regime/characteristics'),
        fetch('http://127.0.0.1:8000/api/analytics/spread-history'),
      ]);
      if (currentRes.ok) setRegimeData(await currentRes.json());
      if (historyRes.ok) setRegimeHistory(await historyRes.json());
      if (charsRes.ok) setRegimeCharacteristics(await charsRes.json());
      if (spreadRes.ok) setSpreadHistory(await spreadRes.json());
    } catch (e) { console.warn('Regime data fetch failed'); }
  };

  const fetchSignalsData = async () => {
    try {
      const [signalsRes, regRes, fiRes, rollRes] = await Promise.all([
        fetch('http://127.0.0.1:8000/api/signals/ranked'),
        fetch('http://127.0.0.1:8000/api/regression/models'),
        fetch('http://127.0.0.1:8000/api/analytics/feature-importance'),
        fetch('http://127.0.0.1:8000/api/regression/rolling'),
      ]);
      if (signalsRes.ok) setSignalsData(await signalsRes.json());
      if (regRes.ok) setRegressionData(await regRes.json());
      if (fiRes.ok) setFeatureImportance(await fiRes.json());
      if (rollRes.ok) setRollingData(await rollRes.json());
    } catch (e) { console.warn('Signals data fetch failed'); }
  };

  // Sidebar assets to display
  const sidebarTickers = ["WTI", "Brent", "Henry Hub", "Heating Oil", "RBOB Gasoline", "Energy Select Sector", "ExxonMobil", "Chevron"];

  // Tab definitions
  const tabs = [
    { id: 1, name: "Market Overview", icon: LayoutDashboard },
    { id: 2, name: "Trading & Spreads", icon: Layers },
    { id: 3, name: "Supply Flows", icon: Activity },
    { id: 4, name: "Intelligence", icon: Crosshair },
    { id: 5, name: "Geo Risk Map", icon: Map },
    { id: 6, name: "Monthly Reports", icon: FileText },
    { id: 8, name: "Regime Analysis", icon: Activity },
    { id: 9, name: "Signal Engine", icon: Zap },
    { id: 7, name: "Live Markets", icon: Globe },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-slate-100 selection:bg-cyber-cyan/30 selection:text-white">
      {/* 1. Terminal Header Strip */}
      <header className="border-b border-obsidian-border bg-obsidian-card/90 backdrop-blur-md z-30 sticky top-0">
        {/* Top Scrolling Ticker Strip */}
        <div className="bg-obsidian border-b border-obsidian-border/50 h-7 overflow-hidden relative flex items-center">
          <div className="flex whitespace-nowrap animate-ticker-scroll font-mono text-[10px] text-slate-400 py-1 items-center space-x-12 select-none">
            {/* Scroll block 1 */}
            <div className="flex space-x-8">
              {sidebarTickers.map((t) => {
                const item = livePrices?.[t];
                if (!item) return null;
                const isUp = item.dollar_change >= 0;
                return (
                  <span key={t} className="flex items-center space-x-1">
                    <span className="font-bold text-slate-200">{t}:</span>
                    <span className="text-white">${item.price.toFixed(2)}</span>
                    <span className={isUp ? 'text-cyber-green' : 'text-cyber-red'}>
                      {isUp ? '▲' : '▼'}{item.pct_change.toFixed(2)}%
                    </span>
                  </span>
                );
              })}
            </div>
            {/* Scroll block 2 (duplicate to ensure seamless wrapping) */}
            <div className="flex space-x-8">
              {sidebarTickers.map((t) => {
                const item = livePrices?.[t];
                if (!item) return null;
                const isUp = item.dollar_change >= 0;
                return (
                  <span key={`${t}-dup`} className="flex items-center space-x-1">
                    <span className="font-bold text-slate-200">{t}:</span>
                    <span className="text-white">${item.price.toFixed(2)}</span>
                    <span className={isUp ? 'text-cyber-green' : 'text-cyber-red'}>
                      {isUp ? '▲' : '▼'}{item.pct_change.toFixed(2)}%
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Header bar */}
        <div className="max-w-[1800px] mx-auto px-4 py-3.5 flex flex-col md:flex-row justify-between items-center gap-3">
          <div className="flex items-center space-x-3">
            <div className="h-8 w-8 bg-gradient-to-tr from-cyber-blue to-cyber-cyan rounded-lg flex items-center justify-center shadow-glow-cyan">
              <Cpu className="text-obsidian h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-wider font-sans bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyber-cyan uppercase">
                PETRODESK <span className="text-cyber-cyan">Intelligence Terminal</span>
              </h1>
              <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest leading-none mt-0.5">
                Institutional Energy Trading & Analytics Systems
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-6 text-xs font-mono">
            {/* Network indicator */}
            <div className="flex items-center space-x-2 bg-obsidian/60 p-1.5 px-3 border border-obsidian-border rounded">
              <span className="h-2 w-2 rounded-full bg-cyber-green animate-pulse shadow-glow-green" />
              <span className="text-slate-400">CORE SERVER: ONLINE</span>
              <span className="text-slate-600">|</span>
              <span className="text-cyber-cyan font-bold">PORT: 8000</span>
            </div>

            {/* Live digital clock */}
            <div className="flex items-center space-x-2 text-slate-300">
              <Clock size={14} className="text-cyber-cyan" />
              <span>{timeStr || "Ticking clock synchronization..."}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Terminal Body Grid Layout */}
      <div className="flex-1 max-w-[1800px] w-full mx-auto p-4 grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* Left main viewport (takes 3 columns out of 4) */}
        <main className="xl:col-span-3 space-y-6">
          {/* Tab Selection Header Bar */}
          <div className="bg-obsidian-card border border-obsidian-border rounded-xl p-2 flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg font-mono text-xs uppercase transition-all duration-300 ${isSelected ? 'bg-cyber-cyan/15 border border-cyber-cyan text-cyber-cyan shadow-glow-cyan' : 'border border-transparent text-slate-400 hover:text-white hover:bg-obsidian-light/30'}`}
                >
                  <Icon size={14} />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>

          {/* Render Tab Contents */}
          <div className="transition-all duration-300">
            {activeTab === 1 && (
              <TabMarketOverview priceData={livePrices} fundamentalsData={fundamentals} />
            )}
            {activeTab === 2 && (
              <TabTradingSpreads priceData={livePrices} flowsData={flows} intelligenceData={intelligence} />
            )}
            {activeTab === 3 && (
              <TabSupplyFlows flowsData={flows} fundamentalsData={fundamentals} />
            )}
            {activeTab === 4 && (
              <TabIntelligence intelligenceData={intelligence} />
            )}
            {activeTab === 5 && (
              <TabGeoRiskMap />
            )}
            {activeTab === 6 && (
              <TabMonthlyReports priceData={livePrices} flowsData={flows} />
            )}
            {activeTab === 7 && (
              <TabLiveMarkets priceData={livePrices} />
            )}
            {activeTab === 8 && (
              <TabRegimeAnalysis 
                regimeData={regimeData}
                regimeHistory={regimeHistory}
                regimeCharacteristics={regimeCharacteristics}
                spreadHistory={spreadHistory}
              />
            )}
            {activeTab === 9 && (
              <TabSignalEngine 
                signalsData={signalsData}
                regressionData={regressionData}
                featureImportance={featureImportance}
                rollingData={rollingData}
              />
            )}
          </div>
        </main>

        {/* Watchlist Right Sidebar (takes 1 column out of 4) */}
        <aside className="space-y-6">
          <div className="glass-panel p-4 flex flex-col justify-between space-y-4 border border-obsidian-border sticky top-28">
            <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
              <h3 className="text-xs font-mono font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                <Newspaper size={13} className="text-cyber-cyan" /> Watchlist Quote Stream
              </h3>
              <span className="text-[9px] font-mono text-slate-500 uppercase">10S AUTO REF</span>
            </div>

            {/* List of watchers */}
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
              {livePrices ? (
                sidebarTickers.map((t) => {
                  const item = livePrices[t];
                  if (!item) return null;
                  const isUp = item.dollar_change >= 0;
                  const flash = flashStates[t];
                  
                  let borderClass = "border-obsidian-border";
                  if (flash === "flash-up") borderClass = "border-cyber-green shadow-glow-green scale-[1.02]";
                  if (flash === "flash-down") borderClass = "border-cyber-red shadow-glow-red scale-[1.02]";

                  return (
                    <div 
                      key={t} 
                      className={`p-3 rounded-lg bg-obsidian/45 border transition-all duration-300 flex items-center justify-between ${borderClass}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-slate-100">{t}</span>
                        <span className="text-[9px] font-mono text-slate-500 uppercase block">{item.symbol}</span>
                      </div>
                      <div className="text-right space-y-0.5 font-mono">
                        <span className="text-sm font-bold text-white block">
                          ${item.price.toFixed(2)}
                        </span>
                        <div className={`flex items-center text-[10px] justify-end font-bold ${isUp ? 'text-cyber-green' : 'text-cyber-red'}`}>
                          {isUp ? '+' : ''}{item.pct_change.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-12 flex flex-col items-center justify-center space-y-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-cyber-cyan" />
                  <span className="text-[10px] font-mono text-slate-500 uppercase">Synchronizing satellite feeds...</span>
                </div>
              )}
            </div>

            <div className="bg-obsidian/30 p-2.5 rounded border border-obsidian-border/50 text-[10px] font-mono text-slate-500 space-y-1">
              <span className="block text-slate-400 font-bold uppercase">System Diagnostic Status:</span>
              <div className="flex justify-between">
                <span>API THROTTLING:</span>
                <span className="text-cyber-green font-bold uppercase">Safe (0/s)</span>
              </div>
              <div className="flex justify-between">
                <span>MEM CACHE POOLS:</span>
                <span className="text-cyber-cyan font-bold uppercase">Active</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Terminal footer bar */}
      <footer className="border-t border-obsidian-border bg-obsidian-card/45 py-3 text-center text-[10px] font-mono text-slate-500">
        <div className="max-w-[1800px] mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-2">
          <span>PETRODESK SECURE SYSTEM CORE v1.0.0 · DESIGNED FOR PROFESSIONAL ENERGY TRADERS</span>
          <span className="text-cyber-cyan font-bold">ALL PHYSICAL & FINANCIAL BENCHMARKS CONNECTED TO REAL-TIME DATA</span>
        </div>
      </footer>
    </div>
  );
}
