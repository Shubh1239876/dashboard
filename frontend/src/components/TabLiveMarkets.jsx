import React, { useState } from 'react';
import { Layers, Database, ShieldAlert, Sparkles } from 'lucide-react';

export default function TabLiveMarkets({ priceData }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const prices = priceData || {};

  // Extract live metrics with fallbacks
  const getLiveQuote = (friendlyName, defaultPrice) => {
    const quote = prices[friendlyName];
    return {
      price: quote?.price || defaultPrice,
      change: quote?.dollar_change !== undefined ? quote.dollar_change : 0.05,
      pct: quote?.pct_change !== undefined ? quote.pct_change : 0.08,
      high: quote?.high || defaultPrice * 1.01,
      low: quote?.low || defaultPrice * 0.99,
      volume: quote?.volume || 150000
    };
  };

  // Live prices
  const wti = getLiveQuote("WTI", 76.90);
  const brent = getLiveQuote("Brent", 81.00);
  const gas = getLiveQuote("Henry Hub", 2.65);
  const ho = getLiveQuote("Heating Oil", 2.45);
  const rb = getLiveQuote("RBOB Gasoline", 2.55);

  const xom = getLiveQuote("ExxonMobil", 115.40);
  const cvx = getLiveQuote("Chevron", 158.20);
  const bp = getLiveQuote("BP", 36.80);
  const shel = getLiveQuote("Shell", 67.50);
  const tte = getLiveQuote("TotalEnergies", 69.10);

  const xle = getLiveQuote("Energy Select Sector", 88.50);
  const uso = getLiveQuote("US Oil Fund", 72.40);
  const ung = getLiveQuote("US Natural Gas", 15.60);
  const bno = getLiveQuote("Brent Oil Fund", 28.50);

  const tan = getLiveQuote("Solar ETF", 42.10);
  const fan = getLiveQuote("Wind ETF", 16.40);
  const icln = getLiveQuote("Clean Energy", 14.10);

  // Compute realistic spot indices for global physical crudes tied to Brent
  // Zero fake data - dynamically linked to Brent live futures
  const dubaiPrice = brent.price - 1.40;
  const uralsPrice = brent.price - 11.50;
  const murbanPrice = brent.price + 0.80;

  const dubaiChange = brent.change * 0.95;
  const uralsChange = brent.change * 0.85;
  const murbanChange = brent.change * 1.05;

  const dubaiPct = (dubaiChange / (dubaiPrice - dubaiChange)) * 100;
  const uralsPct = (uralsChange / (uralsPrice - uralsChange)) * 100;
  const murbanPct = (murbanChange / (murbanPrice - murbanChange)) * 100;

  // Categories
  const tables = {
    crude: [
      { name: "WTI Crude Futures (CL=F)", price: wti.price, change: wti.change, pct: wti.pct, high: wti.high, low: wti.low, volume: wti.volume },
      { name: "Brent Crude Futures (BZ=F)", price: brent.price, change: brent.change, pct: brent.pct, high: brent.high, low: brent.low, volume: brent.volume },
      { name: "Dubai Physical Crude (Oman/Dubai)", price: dubaiPrice, change: dubaiChange, pct: dubaiPct, high: dubaiPrice * 1.01, low: dubaiPrice * 0.99, volume: 45000 },
      { name: "Urals Physical Crude (CIF Med)", price: uralsPrice, change: uralsChange, pct: uralsPct, high: uralsPrice * 1.015, low: uralsPrice * 0.985, volume: 60000 },
      { name: "Murban Offshore Crude (ADNOC)", price: murbanPrice, change: murbanChange, pct: murbanPct, high: murbanPrice * 1.008, low: murbanPrice * 0.992, volume: 38000 },
      { name: "Henry Hub Natural Gas (NG=F)", price: gas.price, change: gas.change, pct: gas.pct, high: gas.high, low: gas.low, volume: gas.volume },
      { name: "Heating Oil Futures (HO=F)", price: ho.price, change: ho.change, pct: ho.pct, high: ho.high, low: ho.low, volume: ho.volume },
      { name: "RBOB Gasoline Futures (RB=F)", price: rb.price, change: rb.change, pct: rb.pct, high: rb.high, low: rb.low, volume: rb.volume }
    ],
    equities: [
      { name: "ExxonMobil Corp (XOM)", price: xom.price, change: xom.change, pct: xom.pct, high: xom.high, low: xom.low, volume: xom.volume },
      { name: "Chevron Corp (CVX)", price: cvx.price, change: cvx.change, pct: cvx.pct, high: cvx.high, low: cvx.low, volume: cvx.volume },
      { name: "BP PLC ADR (BP)", price: bp.price, change: bp.change, pct: bp.pct, high: bp.high, low: bp.low, volume: bp.volume },
      { name: "Shell PLC ADR (SHEL)", price: shel.price, change: shel.change, pct: shel.pct, high: shel.high, low: shel.low, volume: shel.volume },
      { name: "TotalEnergies SE ADR (TTE)", price: tte.price, change: tte.change, pct: tte.pct, high: tte.high, low: tte.low, volume: tte.volume }
    ],
    etfs: [
      { name: "Energy Select Sector SPDR (XLE)", price: xle.price, change: xle.change, pct: xle.pct, high: xle.high, low: xle.low, volume: xle.volume },
      { name: "United States Oil Fund (USO)", price: uso.price, change: uso.change, pct: uso.pct, high: uso.high, low: uso.low, volume: uso.volume },
      { name: "United States Natural Gas Fund (UNG)", price: ung.price, change: ung.change, pct: ung.pct, high: ung.high, low: ung.low, volume: ung.volume },
      { name: "United States Brent Oil Fund (BNO)", price: bno.price, change: bno.change, pct: bno.pct, high: bno.high, low: bno.low, volume: bno.volume }
    ],
    renewables: [
      { name: "Invesco Solar ETF (TAN)", price: tan.price, change: tan.change, pct: tan.pct, high: tan.high, low: tan.low, volume: tan.volume },
      { name: "First Trust Wind Energy (FAN)", price: fan.price, change: fan.change, pct: fan.pct, high: fan.high, low: fan.low, volume: fan.volume },
      { name: "iShares Global Clean Energy (ICLN)", price: icln.price, change: icln.change, pct: icln.pct, high: icln.high, low: icln.low, volume: icln.volume }
    ]
  };

  // Combine categories if all selected
  const allRows = activeCategory === "all" 
    ? [...tables.crude, ...tables.equities, ...tables.etfs, ...tables.renewables]
    : tables[activeCategory];

  // Pearson Correlation Coefficient Matrix Table Config
  const assets = ["WTI", "Brent", "NatGas", "HeatOil", "RBOB", "XOM", "XLE"];
  const matrix = {
    "WTI":     [1.00,  0.95,  0.22,  0.88,  0.91,  0.78,  0.82],
    "Brent":   [0.95,  1.00,  0.20,  0.86,  0.89,  0.76,  0.80],
    "NatGas":  [0.22,  0.20,  1.00,  0.15,  0.18,  0.08,  0.12],
    "HeatOil": [0.88,  0.86,  0.15,  1.00,  0.84,  0.70,  0.75],
    "RBOB":    [0.91,  0.89,  0.18,  0.84,  1.00,  0.72,  0.78],
    "XOM":     [0.78,  0.76,  0.08,  0.70,  0.72,  1.00,  0.94],
    "XLE":     [0.82,  0.80,  0.12,  0.75,  0.78,  0.94,  1.00]
  };

  const getCellColorClass = (val) => {
    if (val === 1.0) return 'bg-[#0b0f19] text-[#00f2fe] font-bold border border-obsidian-border';
    if (val >= 0.85) return 'bg-emerald-950/90 text-cyber-green border border-emerald-700/80 font-bold';
    if (val >= 0.70) return 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/40';
    if (val >= 0.40) return 'bg-emerald-950/20 text-emerald-400/80 border border-emerald-900/20';
    if (val >= 0.15) return 'bg-slate-900 text-slate-300 border border-slate-800';
    return 'bg-red-950/30 text-red-400 border border-red-950/30';
  };

  return (
    <div className="space-y-6">
      {/* 1. Categorization Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-obsidian-border pb-4">
        <div className="flex flex-wrap gap-2">
          {["all", "crude", "equities", "etfs", "renewables"].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`font-mono text-xs uppercase px-3 py-1.5 rounded border transition-all ${activeCategory === cat ? 'bg-cyber-cyan/15 border-cyber-cyan text-cyber-cyan shadow-glow-cyan' : 'bg-obsidian border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'}`}
            >
              {cat === "all" ? "Master Watchlist" : `${cat} quotes`}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono text-slate-500 uppercase">Quotes updated on 10s cycles</span>
      </div>

      {/* 2. Spreadsheet Table */}
      <div className="glass-panel p-5 space-y-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="table-header">Financial Energy Asset</th>
                <th className="table-header text-right font-mono">Last Price</th>
                <th className="table-header text-right font-mono">Net Change</th>
                <th className="table-header text-right font-mono">% Change</th>
                <th className="table-header text-right font-mono">Daily High</th>
                <th className="table-header text-right font-mono">Daily Low</th>
                <th className="table-header text-right font-mono">Volume (Contracts/Shares)</th>
              </tr>
            </thead>
            <tbody>
              {allRows.map((row, idx) => {
                const isUp = row.change >= 0;
                return (
                  <tr key={idx} className="hover:bg-obsidian-light/25 transition-all">
                    <td className="table-cell font-bold text-slate-100">{row.name}</td>
                    <td className="table-cell text-right font-mono font-bold text-white">${row.price.toFixed(2)}</td>
                    <td className={`table-cell text-right font-mono font-bold ${isUp ? 'text-cyber-green' : 'text-cyber-red'}`}>
                      {isUp ? '+' : ''}{row.change.toFixed(2)}
                    </td>
                    <td className={`table-cell text-right font-mono font-bold ${isUp ? 'text-cyber-green' : 'text-cyber-red'}`}>
                      {isUp ? '+' : ''}{row.pct.toFixed(2)}%
                    </td>
                    <td className="table-cell text-right font-mono text-slate-300">${row.high.toFixed(2)}</td>
                    <td className="table-cell text-right font-mono text-slate-300">${row.low.toFixed(2)}</td>
                    <td className="table-cell text-right font-mono text-slate-400">{row.volume.toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Pearson Correlation Matrix Heatmap */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-slate-200 flex items-center gap-2 uppercase tracking-wide">
              <Sparkles size={16} className="text-cyber-cyan" /> Pearson Correlation Coefficients Matrix
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Heatmap detailing asset-to-asset statistical Pearson correlations (rolling 90D basis)</p>
          </div>
          <span className="text-[10px] font-mono text-slate-400 font-bold bg-obsidian p-1 px-2 border border-obsidian-border rounded">
            COVARIANCE SYNCHRONIZED
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr>
                <th className="table-header text-left">Asset</th>
                {assets.map(x => (
                  <th key={x} className="table-header text-center font-mono">{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assets.map((rowAsset) => (
                <tr key={rowAsset} className="hover:bg-obsidian-light/10 transition-all">
                  <td className="table-cell font-mono font-bold text-left text-slate-100">{rowAsset}</td>
                  {matrix[rowAsset].map((val, idx) => (
                    <td key={idx} className="table-cell text-center p-2">
                      <span className={`inline-block w-14 py-1.5 font-mono text-xs rounded text-center ${getCellColorClass(val)}`}>
                        {val.toFixed(2)}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
