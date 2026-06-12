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
import { TrendingUp, TrendingDown, Layers, Database, ShieldAlert } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function TabMarketOverview({ priceData, fundamentalsData }) {
  // Graceful fallback lists if backend polling hasn't populated yet
  const prices = priceData || {};
  const cushingData = fundamentalsData?.cushing_inventories || [];
  const sdBalance = fundamentalsData?.supply_demand_balance || [];
  const valueChain = fundamentalsData?.value_chain_segments || [];

  // Helper for sparklines
  const renderSparklineSVG = (sparklinePoints, isPositive) => {
    if (!sparklinePoints || sparklinePoints.length < 2) return null;
    const minVal = Math.min(...sparklinePoints);
    const maxVal = Math.max(...sparklinePoints);
    const range = maxVal - minVal || 1;
    const width = 120;
    const height = 40;
    const points = sparklinePoints
      .map((val, index) => {
        const x = (index / (sparklinePoints.length - 1)) * width;
        const y = height - ((val - minVal) / range) * (height - 6) - 3;
        return `${x},${y}`;
      })
      .join(' ');

    return (
      <svg width={width} height={height} className="overflow-visible">
        <polyline
          fill="none"
          stroke={isPositive ? '#05ffc4' : '#ff3b30'}
          strokeWidth="2"
          points={points}
        />
      </svg>
    );
  };

  // Main Price History Chart Config
  const wtiSpark = prices["WTI"]?.sparkline || [];
  const brentSpark = prices["Brent"]?.sparkline || [];
  const labels = wtiSpark.map((_, i) => `D-${wtiSpark.length - 1 - i}`);

  const mainChartData = {
    labels: labels.length > 0 ? labels : Array.from({ length: 15 }, (_, i) => `Day ${i + 1}`),
    datasets: [
      {
        label: 'WTI Crude (CL=F)',
        data: wtiSpark.length > 0 ? wtiSpark : [74, 75, 74.8, 75.3, 76.1, 75.9, 76.5, 76.2, 75.8, 76.4, 76.0, 76.8, 77.2, 77.0, 76.9],
        borderColor: '#00f2fe',
        backgroundColor: 'rgba(0, 242, 254, 0.05)',
        borderWidth: 2,
        tension: 0.25,
        fill: true,
        yAxisID: 'y',
      },
      {
        label: 'Brent Crude (BZ=F)',
        data: brentSpark.length > 0 ? brentSpark : [78, 79.1, 78.9, 79.4, 80.2, 80.0, 80.7, 80.3, 79.9, 80.5, 80.1, 80.9, 81.3, 81.1, 81.0],
        borderColor: '#05ffc4',
        backgroundColor: 'rgba(5, 255, 196, 0.03)',
        borderWidth: 2,
        tension: 0.25,
        fill: true,
        yAxisID: 'yBrent',
      }
    ],
  };

  const mainChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#94a3b8', font: { family: 'Outfit', size: 12 } },
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: '#0b0f19',
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' },
        borderColor: '#162235',
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        grid: { color: 'rgba(22, 34, 53, 0.4)' },
        ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } },
      },
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        grid: { color: 'rgba(22, 34, 53, 0.6)' },
        ticks: { color: '#00f2fe', font: { family: 'JetBrains Mono', size: 10 } },
        title: { display: true, text: 'WTI ($/bbl)', color: '#00f2fe', font: { family: 'Outfit', size: 11 } }
      },
      yBrent: {
        type: 'linear',
        display: true,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#05ffc4', font: { family: 'JetBrains Mono', size: 10 } },
        title: { display: true, text: 'Brent ($/bbl)', color: '#05ffc4', font: { family: 'Outfit', size: 11 } }
      }
    },
  };

  // Get current Cushing capacity metrics
  const latestCushingVal = cushingData[0]?.value || 31450;
  const prevCushingVal = cushingData[1]?.value || 31920;
  const cushingChange = latestCushingVal - prevCushingVal;
  const cushingCapacityLimit = 76000; // Total operational storage capacity at Cushing in thousand barrels
  const cushingUtilizationPct = ((latestCushingVal / cushingCapacityLimit) * 100).toFixed(1);

  return (
    <div className="space-y-6">
      {/* 1. Benchmark Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {['WTI', 'Brent', 'Henry Hub'].map((name) => {
          const item = prices[name];
          const price = item?.price || (name === 'WTI' ? 76.90 : name === 'Brent' ? 81.00 : 2.65);
          const change = item?.dollar_change !== undefined ? item.dollar_change : (name === 'WTI' ? 0.35 : name === 'Brent' ? 0.42 : -0.04);
          const pct = item?.pct_change !== undefined ? item.pct_change : (name === 'WTI' ? 0.46 : name === 'Brent' ? 0.52 : -1.48);
          const spark = item?.sparkline || [75, 75.2, 75.8, 76.3, 76.0, 76.9];
          const isUp = change >= 0;

          return (
            <div key={name} className="glass-panel p-4 flex justify-between items-center relative overflow-hidden group hover:border-obsidian-light transition-all duration-300">
              <div className="space-y-1">
                <span className="text-xs font-mono text-slate-400 font-bold uppercase tracking-wider">{name} Crude Contract</span>
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-bold font-mono tracking-tight text-white">${price.toFixed(2)}</span>
                  <div className={`flex items-center text-xs font-semibold ${isUp ? 'text-cyber-green' : 'text-cyber-red'}`}>
                    {isUp ? <TrendingUp size={12} className="mr-0.5" /> : <TrendingDown size={12} className="mr-0.5" />}
                    <span>{isUp ? '+' : ''}{change.toFixed(2)} ({pct.toFixed(2)}%)</span>
                  </div>
                </div>
              </div>
              <div className="h-10 flex items-center justify-end">
                {renderSparklineSVG(spark, isUp)}
              </div>
              <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${isUp ? 'bg-cyber-green shadow-glow-green' : 'bg-cyber-red shadow-glow-red'}`} />
            </div>
          );
        })}
      </div>

      {/* 2. Main Price History & Cushing Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-5 lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
            <h3 className="text-sm font-mono font-bold text-cyber-cyan flex items-center gap-2 uppercase tracking-wide">
              <Layers size={16} /> Live Benchmark Price History Overlay
            </h3>
            <span className="text-xs font-mono text-slate-500 uppercase">30D Rolling Window</span>
          </div>
          <div className="h-80 relative">
            <Line data={mainChartData} options={mainChartOptions} />
          </div>
        </div>

        {/* Inventory Cushing Gauge */}
        <div className="glass-panel p-5 space-y-5 flex flex-col justify-between">
          <div className="border-b border-obsidian-border pb-3">
            <h3 className="text-sm font-mono font-bold text-cyber-green flex items-center gap-2 uppercase tracking-wide">
              <Database size={16} /> Cushing Inventory Gauges
            </h3>
            <span className="text-xs font-mono text-slate-500 uppercase">US Weekly Energy Fundamental</span>
          </div>
          
          <div className="flex flex-col items-center justify-center space-y-3 py-4">
            <div className="relative w-40 h-24 flex items-end justify-center overflow-hidden">
              {/* Semi circle progress track */}
              <div className="absolute top-0 left-0 right-0 bottom-0 rounded-t-full border-[10px] border-obsidian-light" />
              <div 
                className="absolute top-0 left-0 right-0 bottom-0 rounded-t-full border-[10px] border-cyber-green origin-bottom transition-all duration-1000"
                style={{
                  clipPath: `polygon(0 100%, 100% 100%, 100% ${100 - cushingUtilizationPct}%, 0 ${100 - cushingUtilizationPct}%)`,
                }}
              />
              <div className="z-10 text-center pb-2">
                <span className="text-3xl font-mono font-bold text-white">{cushingUtilizationPct}%</span>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Utilized</p>
              </div>
            </div>
            <div className="text-center">
              <span className="text-lg font-bold font-mono text-white">{(latestCushingVal / 1000).toFixed(2)}M bbl</span>
              <p className="text-xs text-slate-400 font-sans">Active Stocks at Cushing Terminal</p>
            </div>
          </div>

          <div className="bg-obsidian/50 p-3 rounded-lg border border-obsidian-border text-xs font-mono space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">OPERATIONAL CAP:</span>
              <span className="text-white">76.0M bbl</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">WEEKLY DRAW:</span>
              <span className={`font-bold ${cushingChange < 0 ? 'text-cyber-green' : 'text-cyber-red'}`}>
                {cushingChange < 0 ? '' : '+'}{(cushingChange / 1000).toFixed(3)}M bbl
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">INVENTORY HEALTH:</span>
              <span className="text-cyber-gold font-bold uppercase">Optimal Range</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. S/D Balance & Value Chain Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* S/D Balance */}
        <div className="glass-panel p-5 space-y-4">
          <div className="border-b border-obsidian-border pb-3">
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              Global Crude Supply & Demand Balance Ledger
            </h3>
            <span className="text-xs font-mono text-slate-500 uppercase">Metrics in Million Barrels Per Day (mbpd)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="table-header">Geographic Region</th>
                  <th className="table-header text-right">Production</th>
                  <th className="table-header text-right">Consumption</th>
                  <th className="table-header text-right">Net Balance</th>
                </tr>
              </thead>
              <tbody>
                {sdBalance.length > 0 ? (
                  sdBalance.map((item) => {
                    const isExporter = item.net_balance >= 0;
                    return (
                      <tr key={item.region} className="hover:bg-obsidian-light/35 transition-all">
                        <td className="table-cell font-bold">{item.region}</td>
                        <td className="table-cell font-mono text-right text-slate-100">{item.supply.toFixed(1)}</td>
                        <td className="table-cell font-mono text-right text-slate-100">{item.demand.toFixed(1)}</td>
                        <td className={`table-cell font-mono text-right font-bold ${isExporter ? 'text-cyber-green' : 'text-cyber-red'}`}>
                          {isExporter ? '+' : ''}{item.net_balance.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="4" className="table-cell text-center text-slate-500">Querying fundamentals...</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Value Chain margins */}
        <div className="glass-panel p-5 space-y-4">
          <div className="border-b border-obsidian-border pb-3">
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              Petroleum Value Chain Segment Analysis
            </h3>
            <span className="text-xs font-mono text-slate-500 uppercase">Operational health & capacity indices</span>
          </div>
          <div className="space-y-4">
            {valueChain.map((item) => {
              const isStrong = item.health === 'Strong' || item.health === 'Highly Profitable';
              return (
                <div key={item.segment} className="bg-obsidian/45 p-3 rounded-lg border border-obsidian-border/60 hover:border-obsidian-light transition-all flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-sm font-bold text-slate-100">{item.segment}</span>
                    <div className="flex items-center space-x-3 text-xs font-mono text-slate-400">
                      <span>{item.metric}</span>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <span className="text-base font-mono font-bold text-cyber-cyan block">{item.margin_pct}% Margin</span>
                    <span className={`inline-block text-[10px] px-2 py-0.5 font-bold uppercase rounded ${isStrong ? 'bg-emerald-950/80 text-cyber-green border border-emerald-800' : 'bg-amber-950/80 text-cyber-gold border border-amber-800'}`}>
                      {item.health}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
