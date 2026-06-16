import React from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';
import { Activity, ShieldAlert, AlertTriangle, ChevronRight, Zap, List } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  annotationPlugin
);

export default function TabRegimeAnalysis({ regimeData, regimeHistory, regimeCharacteristics, spreadHistory }) {
  const isInitializing = regimeData?.status === 'initializing';
  
  if (isInitializing || !regimeData) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-obsidian-border border-t-cyber-cyan animate-spin"></div>
        <p className="text-sm font-mono text-slate-400 blink-fast">
          Analysis engines bootstrapping... Downloading 5 years of historical data.
        </p>
      </div>
    );
  }

  const { regime_id, name, confidence, sub_regimes } = regimeData;
  const characteristics = regimeCharacteristics?.characteristics || {};
  const transMatrix = regimeCharacteristics?.transition_matrix || [];

  // Color mapping for regimes
  const regimeColors = {
    0: 'rgba(0, 242, 254, 0.2)', // cyber-cyan
    1: 'rgba(255, 59, 48, 0.2)', // cyber-red
    2: 'rgba(255, 215, 0, 0.2)', // cyber-gold
    3: 'rgba(5, 255, 196, 0.2)', // cyber-green
  };
  const regimeBorderColors = {
    0: '#00f2fe',
    1: '#ff3b30',
    2: '#ffd700',
    3: '#05ffc4',
  };

  const currentBorderColor = regimeBorderColors[regime_id] || '#00f2fe';

  // Prepare Annotations
  const annotations = {};
  if (regimeHistory?.dates && regimeHistory?.regimes) {
    let currentRegimeStart = regimeHistory.dates[0];
    let currentRegimeId = regimeHistory.regimes[0];
    
    for (let i = 1; i < regimeHistory.dates.length; i++) {
      if (regimeHistory.regimes[i] !== currentRegimeId || i === regimeHistory.dates.length - 1) {
        annotations[`box${i}`] = {
          type: 'box',
          xMin: currentRegimeStart,
          xMax: regimeHistory.dates[i],
          backgroundColor: regimeColors[currentRegimeId] || 'rgba(255,255,255,0.05)',
          borderWidth: 0,
        };
        currentRegimeStart = regimeHistory.dates[i];
        currentRegimeId = regimeHistory.regimes[i];
      }
    }
  }

  // Prepare Curve Structure Annotations
  const curveColors = {
    'Deep Backwardation': 'rgba(255, 59, 48, 0.2)', // cyber-red
    'Backwardation': 'rgba(255, 215, 0, 0.2)', // cyber-gold
    'Contango': 'rgba(0, 242, 254, 0.2)', // cyber-cyan
    'Deep Contango': 'rgba(168, 85, 247, 0.2)', // purple
    'Unknown': 'rgba(255, 255, 255, 0.05)'
  };

  const curveAnnotations = {};
  if (spreadHistory?.dates && spreadHistory?.curve_structures) {
    let currentStateStart = spreadHistory.dates[0];
    let currentState = spreadHistory.curve_structures[0];
    
    for (let i = 1; i < spreadHistory.dates.length; i++) {
      if (spreadHistory.curve_structures[i] !== currentState || i === spreadHistory.dates.length - 1) {
        curveAnnotations[`box${i}`] = {
          type: 'box',
          xMin: currentStateStart,
          xMax: spreadHistory.dates[i],
          backgroundColor: curveColors[currentState] || curveColors['Unknown'],
          borderWidth: 0,
        };
        currentStateStart = spreadHistory.dates[i];
        currentState = spreadHistory.curve_structures[i];
      }
    }
  }

  const wtiPrices = spreadHistory?.spreads?.brent_wti_spread ? spreadHistory.spreads.brent_wti_spread.map(v => v + 75) : []; // Proxy for WTI if not explicitly returned, we will use spread history

  const chartData = {
    labels: spreadHistory?.dates || [],
    datasets: [
      {
        label: 'Brent-WTI Spread ($)',
        data: spreadHistory?.spreads?.brent_wti_spread || [],
        borderColor: '#00f2fe',
        borderWidth: 2,
        tension: 0.2,
        pointRadius: 0,
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { color: '#94a3b8', font: { family: 'Outfit', size: 12 } } },
      annotation: { annotations },
      tooltip: {
        backgroundColor: '#0b0f19',
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' },
        borderColor: '#162235',
        borderWidth: 1,
      }
    },
    scales: {
      x: { grid: { color: 'rgba(22, 34, 53, 0.4)' }, ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } } },
      y: { grid: { color: 'rgba(22, 34, 53, 0.6)' }, ticks: { color: '#00f2fe', font: { family: 'JetBrains Mono', size: 10 } } }
    }
  };

  const curveChartData = {
    labels: spreadHistory?.dates || [],
    datasets: [
      {
        label: 'WTI M1-M2 Spread ($)',
        data: spreadHistory?.spreads?.wti_time_spread || [],
        borderColor: '#a855f7',
        borderWidth: 2,
        tension: 0.2,
        pointRadius: 0,
      },
      {
        label: 'WTI M1-M12 Spread ($)',
        data: spreadHistory?.spreads?.wti_time_spread_m1_m12 || [],
        borderColor: '#00f2fe',
        borderDash: [5, 5],
        borderWidth: 2,
        tension: 0.2,
        pointRadius: 0,
      }
    ]
  };

  const curveChartOptions = {
    ...chartOptions,
    plugins: {
      ...chartOptions.plugins,
      annotation: { annotations: curveAnnotations }
    },
    scales: {
      ...chartOptions.scales,
      y: { grid: { color: 'rgba(22, 34, 53, 0.6)' }, ticks: { color: '#a855f7', font: { family: 'JetBrains Mono', size: 10 } } }
    }
  };

  return (
    <div className="space-y-6">
      {/* Current Regime Badge */}
      <div 
        className="glass-panel p-6 flex flex-col md:flex-row items-center justify-between transition-all duration-500"
        style={{ borderLeftWidth: '4px', borderLeftColor: currentBorderColor, boxShadow: `0 0 15px ${regimeColors[regime_id] || 'rgba(0,0,0,0)'}` }}
      >
        <div className="space-y-2">
          <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest">Active Market Regime</span>
          <h2 className="text-3xl font-sans font-bold text-white">{name}</h2>
        </div>
      </div>

      {/* Sub-Regimes Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-4 flex items-center space-x-3">
          <Activity size={20} className="text-cyber-cyan" />
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase">Curve Structure</span>
            <span className="text-sm font-bold text-slate-200">{sub_regimes?.curve_structure || 'N/A'}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-3">
          <AlertTriangle size={20} className="text-cyber-gold" />
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase">Volatility Bucket</span>
            <span className="text-sm font-bold text-slate-200">{sub_regimes?.volatility_bucket || 'N/A'}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-3">
          <List size={20} className="text-cyber-blue" />
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase">Inventory Regime</span>
            <span className="text-sm font-bold text-slate-200">{sub_regimes?.inventory_regime || 'N/A'}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-3">
          <Zap size={20} className="text-cyber-green" />
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase">Seasonal Phase</span>
            <span className="text-sm font-bold text-slate-200">{sub_regimes?.seasonal_phase || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Regime Timeline Chart */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
          <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            Historical Regime Timeline Overlay
          </h3>
        </div>
        <div className="h-96 w-full relative">
          {spreadHistory?.dates ? (
            <Line data={chartData} options={chartOptions} />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-slate-500 font-mono text-sm">Waiting for chart data...</div>
          )}
        </div>
        <div className="flex flex-wrap gap-4 pt-2 justify-center">
          {Object.entries(regimeHistory?.regime_names || {}).map(([id, rname]) => (
            <div key={id} className="flex items-center space-x-2 text-xs font-mono text-slate-400">
              <span className="w-3 h-3 rounded-sm block" style={{ backgroundColor: regimeBorderColors[id] || '#ccc' }}></span>
              <span>{rname}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Curve Structure Timeline Chart */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
          <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            Historical Curve Structure Overlay
          </h3>
        </div>
        <div className="h-96 w-full relative">
          {spreadHistory?.dates ? (
            <Line data={curveChartData} options={curveChartOptions} />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-slate-500 font-mono text-sm">Waiting for chart data...</div>
          )}
        </div>
        <div className="flex flex-wrap gap-4 pt-2 justify-center">
          {Object.entries(curveColors).filter(([k]) => k !== 'Unknown').map(([name, color]) => (
            <div key={name} className="flex items-center space-x-2 text-xs font-mono text-slate-400">
              <span className="w-3 h-3 rounded-sm block" style={{ backgroundColor: color.replace('0.2', '1') }}></span>
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Characteristics Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 space-y-4 overflow-x-auto">
          <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide border-b border-obsidian-border pb-3">
            Regime Characteristics
          </h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="table-header">Regime</th>
                <th className="table-header text-right">Avg Return</th>
                <th className="table-header text-right">Avg Vol</th>
                <th className="table-header text-right">Duration (D)</th>
                <th className="table-header text-right">Obs.</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(characteristics).map(([id, char]) => (
                <tr key={id} className="hover:bg-obsidian-light/35 transition-all">
                  <td className="table-cell font-bold" style={{ color: regimeBorderColors[id] }}>{char.name}</td>
                  <td className="table-cell font-mono text-right">{(char.mean_return * 100).toFixed(2)}%</td>
                  <td className="table-cell font-mono text-right">{(char.mean_volatility * 100).toFixed(1)}%</td>
                  <td className="table-cell font-mono text-right">{char.avg_duration_days.toFixed(0)}</td>
                  <td className="table-cell font-mono text-right">{char.observation_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Note: Transition matrix not available with GMM, rendering empty state or leaving blank */}
        <div className="glass-panel p-5 space-y-4">
           <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide border-b border-obsidian-border pb-3">
            Regime Dynamics Note
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed font-sans mt-4">
            Due to the use of Gaussian Mixture Models (GMM) for robust classification on this environment, explicit state transition probability matrices (Markov chains) are not computed natively. The model classifies each day independently based on the optimal clustering of market features (returns, volatility, inventory, VIX). 
          </p>
        </div>
      </div>
    </div>
  );
}
