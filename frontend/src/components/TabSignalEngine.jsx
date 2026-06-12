import React, { useState } from 'react';
import { Scatter, Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { ShieldAlert, Zap, BarChart2, TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export default function TabSignalEngine({ signalsData, regressionData, featureImportance, rollingData }) {
  const [selectedSignalId, setSelectedSignalId] = useState(null);

  const isInitializing = signalsData?.status === 'initializing' || !signalsData;

  if (isInitializing) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-obsidian-border border-t-cyber-cyan animate-spin"></div>
        <p className="text-sm font-mono text-slate-400 blink-fast">
          Analysis engines bootstrapping... Downloading 5 years of historical data.
        </p>
      </div>
    );
  }

  const signals = Array.isArray(signalsData) ? signalsData : (signalsData?.signals || []);
  const activeSignalsCount = signals.length;
  const highConfidenceCount = signals.filter(s => s.confidence === 'HIGH').length;
  const currentRegimeName = signals.length > 0 ? signals[0].regime_name : 'Unknown';

  const selectedSignal = signals.find(s => s.signal_id === selectedSignalId) || signals[0];

  // Helper for rolling chart
  const renderRollingChart = () => {
    if (!rollingData) return null;
    
    const datasets = [];
    const colors = ['#00f2fe', '#05ffc4', '#ffd700', '#ff3b30'];
    let labels = [];
    
    Object.keys(rollingData).forEach((spread, i) => {
      if (rollingData[spread]?.dates && rollingData[spread].dates.length > labels.length) {
        labels = rollingData[spread].dates;
      }
      datasets.push({
        label: spread.replace('_', ' ').toUpperCase(),
        data: rollingData[spread]?.r_squared || [],
        borderColor: colors[i % colors.length],
        borderWidth: 1.5,
        tension: 0.2,
        pointRadius: 0,
      });
    });

    const data = { labels, datasets };
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { color: '#94a3b8', font: { family: 'Outfit', size: 10 } } },
        title: { display: true, text: 'Rolling 63-Day R² (Model Fit Quality)', color: '#slate-200', font: { family: 'Outfit' } }
      },
      scales: {
        x: { grid: { color: 'rgba(22, 34, 53, 0.4)' }, ticks: { color: '#64748b', maxTicksLimit: 10, font: { family: 'JetBrains Mono', size: 9 } } },
        y: { grid: { color: 'rgba(22, 34, 53, 0.6)' }, ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 9 } }, min: 0, max: 1 }
      }
    };

    return <Line data={data} options={options} />;
  };

  // Helper for Feature Importance Chart
  const renderFeatureImportanceChart = () => {
    if (!selectedSignal || !featureImportance || !featureImportance[selectedSignal.spread_name.toLowerCase().replace(/ /g, '_')]) return null;
    
    const spreadKey = selectedSignal.spread_name.toLowerCase().replace(/ /g, '_');
    const importances = featureImportance[spreadKey] || [];
    
    const labels = importances.map(f => f.feature);
    const dataValues = importances.map(f => f.importance_score);
    const bgColors = importances.map(f => f.coefficient > 0 ? 'rgba(0, 242, 254, 0.7)' : 'rgba(255, 59, 48, 0.7)');

    const data = {
      labels,
      datasets: [{
        label: 'Relative Importance %',
        data: dataValues,
        backgroundColor: bgColors,
        borderWidth: 1,
        borderColor: '#162235'
      }]
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        title: { display: true, text: 'Feature Importance (Lasso)', color: '#slate-200', font: { family: 'Outfit' } }
      },
      scales: {
        x: { grid: { color: 'rgba(22, 34, 53, 0.4)' }, ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 9 } } },
        y: { grid: { drawOnChartArea: false }, ticks: { color: '#94a3b8', font: { family: 'Outfit', size: 10 } } }
      }
    };

    return <Bar data={data} options={options} />;
  };

  return (
    <div className="space-y-6">
      {/* 1. Scorecard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-panel p-4 flex items-center space-x-4">
          <div className="p-3 bg-obsidian border border-obsidian-border rounded-lg">
            <Zap size={24} className="text-cyber-cyan" />
          </div>
          <div>
            <span className="block text-xs font-mono text-slate-500 uppercase tracking-wide">Active Signals</span>
            <span className="text-2xl font-bold font-mono text-white">{activeSignalsCount}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-4">
          <div className="p-3 bg-obsidian border border-obsidian-border rounded-lg">
            <ShieldAlert size={24} className="text-cyber-gold" />
          </div>
          <div>
            <span className="block text-xs font-mono text-slate-500 uppercase tracking-wide">High Confidence</span>
            <span className="text-2xl font-bold font-mono text-white">{highConfidenceCount}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-4">
          <div className="p-3 bg-obsidian border border-obsidian-border rounded-lg">
            <BarChart2 size={24} className="text-cyber-blue" />
          </div>
          <div>
            <span className="block text-xs font-mono text-slate-500 uppercase tracking-wide">Current Regime</span>
            <span className="text-sm font-bold font-sans text-cyber-blue truncate w-32 block">{currentRegimeName}</span>
          </div>
        </div>
        <div className="glass-panel p-4 flex items-center space-x-4">
           <div className="p-3 bg-obsidian border border-obsidian-border rounded-lg">
            <CheckCircle2 size={24} className="text-cyber-green" />
          </div>
          <div>
            <span className="block text-xs font-mono text-slate-500 uppercase tracking-wide">Model Status</span>
            <span className="text-lg font-bold font-mono text-cyber-green flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyber-green blink-fast"></span> LIVE
            </span>
          </div>
        </div>
      </div>

      {/* 2. Signals Table */}
      <div className="glass-panel overflow-hidden">
        <div className="p-4 border-b border-obsidian-border flex justify-between items-center">
          <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            <TrendingUp size={16} /> Ranked Analytical Opportunities
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="table-header">Spread</th>
                <th className="table-header text-right">Actual</th>
                <th className="table-header text-right">Fair Value</th>
                <th className="table-header text-right">Residual</th>
                <th className="table-header text-right">Z-Score</th>
                <th className="table-header text-center">Confidence</th>
                <th className="table-header text-center">Rank Score</th>
              </tr>
            </thead>
            <tbody>
              {signals.length > 0 ? signals.map((s) => {
                const isSelected = selectedSignal?.signal_id === s.signal_id;
                const residualColor = s.residual > 0 ? 'text-cyber-green' : 'text-cyber-red';
                const absZ = Math.abs(s.z_score);
                const zColor = absZ > 2 ? (s.z_score > 0 ? 'text-cyber-green font-bold' : 'text-cyber-red font-bold') : 
                               absZ > 1.5 ? 'text-cyber-gold' : 'text-slate-300';
                               
                const confColor = s.confidence === 'HIGH' ? 'bg-emerald-950/80 text-cyber-green border-emerald-800' :
                                  s.confidence === 'MEDIUM' ? 'bg-amber-950/80 text-cyber-gold border-amber-800' :
                                  'bg-slate-800/80 text-slate-300 border-slate-700';

                return (
                  <tr 
                    key={s.signal_id} 
                    onClick={() => setSelectedSignalId(s.signal_id)}
                    className={`cursor-pointer transition-all border-b border-obsidian-border/50 ${isSelected ? 'bg-obsidian-light/60' : 'hover:bg-obsidian-light/35'}`}
                  >
                    <td className="table-cell font-bold text-cyber-cyan">{s.spread_name}</td>
                    <td className="table-cell font-mono text-right">{s.current_value.toFixed(2)}</td>
                    <td className="table-cell font-mono text-right text-slate-400">{s.predicted_fair_value.toFixed(2)}</td>
                    <td className={`table-cell font-mono text-right ${residualColor}`}>{s.residual > 0 ? '+' : ''}{s.residual.toFixed(2)}</td>
                    <td className={`table-cell font-mono text-right ${zColor}`}>{s.z_score.toFixed(2)}</td>
                    <td className="table-cell text-center">
                      <span className={`inline-block text-[10px] px-2 py-0.5 font-bold uppercase rounded border ${confColor}`}>
                        {s.confidence}
                      </span>
                    </td>
                    <td className="table-cell text-center w-32">
                      <div className="w-full bg-obsidian-border rounded-full h-2 mt-1">
                        <div className="bg-cyber-blue h-2 rounded-full" style={{ width: `${s.composite_rank_score}%` }}></div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{s.composite_rank_score.toFixed(1)}</span>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="7" className="p-4 text-center text-slate-500 font-mono text-sm">No signals currently generated.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Detail Panel */}
      {selectedSignal && (
        <div className="glass-panel p-5 space-y-4">
           <div className="flex justify-between items-start border-b border-obsidian-border pb-3 mb-4">
             <div>
               <h3 className="text-lg font-mono font-bold text-white uppercase">{selectedSignal.spread_name} Analysis</h3>
               <p className="text-sm font-sans text-slate-400 mt-1">{selectedSignal.explanation}</p>
             </div>
             <div className="text-right">
                <span className="block text-[10px] font-mono text-slate-500 uppercase">Regime R²</span>
                <span className="text-sm font-bold font-mono text-cyber-cyan">{(selectedSignal.regime_r_squared * 100).toFixed(1)}%</span>
             </div>
           </div>
           
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-72">
             {/* Note: In a full app, scatter would plot historical predictions vs actuals. Here we just show feature importance to stay within constraints and keep it reliable. */}
             <div className="h-full bg-obsidian/30 rounded border border-obsidian-border p-2">
                {renderFeatureImportanceChart()}
             </div>
             <div className="h-full bg-obsidian/30 rounded border border-obsidian-border p-2">
               {renderRollingChart()}
             </div>
           </div>
        </div>
      )}
    </div>
  );
}
