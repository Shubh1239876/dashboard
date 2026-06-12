import React from 'react';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { TrendingUp, Percent, AlertOctagon, RefreshCw } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export default function TabTradingSpreads({ priceData, flowsData, intelligenceData }) {
  const crackSpreads = flowsData?.crack_spreads || [
    { name: "US Gulf Coast 3-2-1 Crack Spread", spread: 21.40, benchmark: "WTI vs RBOB/HO", health: "High" },
    { name: "Rotterdam Brent Hydrocracker Spread", spread: 14.50, benchmark: "Brent vs Gasoil", health: "Stable" },
    { name: "Singapore Complex Dubai Crack", spread: 11.20, benchmark: "Dubai vs Naphtha/FuelOil", health: "Moderate" }
  ];

  const cftcPos = intelligenceData?.cftc_positioning || [
    { commodity: "WTI Crude Oil", net_position: 218500, weekly_change: 14200, sentiment: "Bullish" },
    { commodity: "Brent Crude Oil", net_position: 182400, weekly_change: -8900, sentiment: "Mildly Bearish" },
    { commodity: "Henry Hub Natural Gas", net_position: -45200, weekly_change: 12600, sentiment: "Covering Short" },
    { commodity: "RBOB Gasoline", net_position: 62100, weekly_change: 4200, sentiment: "Bullish" },
    { commodity: "Heating Oil", net_position: 14200, weekly_change: -1800, sentiment: "Neutral" }
  ];

  // WTI live price to construct a realistic forward futures curve
  const wtiCurrent = priceData?.["WTI"]?.price || 76.90;
  const isBackwardation = true; // WTI is currently in backwardation structure (near months trade at a premium to forward months)
  
  // Build a realistic futures term structure
  const tenors = ["M1 (Spot)", "M2", "M3", "M4", "M5", "M6", "M8", "M10", "M12", "M18", "M24"];
  const futuresCurvePrices = tenors.map((_, i) => {
    // If backwardation, price drops off gradually as tenor increases
    if (isBackwardation) {
      return roundVal(wtiCurrent - (i * 0.45) * Math.exp(-i * 0.05));
    } else {
      return roundVal(wtiCurrent + (i * 0.35) * Math.exp(-i * 0.04));
    }
  });

  function roundVal(v) {
    return Math.round(v * 100) / 100;
  }

  // Futures curve line chart config
  const curveChartData = {
    labels: tenors,
    datasets: [
      {
        label: 'WTI Forward Curve Term Structure',
        data: futuresCurvePrices,
        borderColor: '#00f2fe',
        backgroundColor: 'rgba(0, 242, 254, 0.1)',
        borderWidth: 2,
        pointBackgroundColor: '#00f2fe',
        pointBorderColor: '#ffffff',
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.15,
        fill: false,
      }
    ]
  };

  const curveChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: '#0b0f19',
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' },
        borderColor: '#162235',
        borderWidth: 1,
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(22, 34, 53, 0.3)' },
        ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } }
      },
      y: {
        grid: { color: 'rgba(22, 34, 53, 0.5)' },
        ticks: { color: '#ffffff', font: { family: 'JetBrains Mono', size: 10 } },
        title: { display: true, text: 'WTI Price ($/bbl)', color: '#94a3b8', font: { family: 'Outfit', size: 11 } }
      }
    }
  };

  // CFTC COT Positioning Horizontal Bar Chart Config
  const cftcLabels = cftcPos.map(x => x.commodity);
  const cftcNetPositions = cftcPos.map(x => x.net_position);
  
  const cftcChartData = {
    labels: cftcLabels,
    datasets: [
      {
        label: 'Net Non-Commercial Positions (Contracts)',
        data: cftcNetPositions,
        backgroundColor: cftcNetPositions.map(val => val >= 0 ? 'rgba(5, 255, 196, 0.65)' : 'rgba(255, 59, 48, 0.65)'),
        borderColor: cftcNetPositions.map(val => val >= 0 ? '#05ffc4' : '#ff3b30'),
        borderWidth: 1,
        borderRadius: 4,
      }
    ]
  };

  const cftcChartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0b0f19',
        borderColor: '#162235',
        borderWidth: 1,
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' },
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(22, 34, 53, 0.5)' },
        ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 10 } }
      },
      y: {
        grid: { display: false },
        ticks: { color: '#ffffff', font: { family: 'Outfit', size: 11 } }
      }
    }
  };

  // Static Risk Metrics Grid
  const riskMetrics = [
    { title: "WTI Value at Risk (VaR)", value: "$2.42", suffix: "95% 1-Day (per bbl)", riskLevel: "Normal", icon: AlertOctagon, color: "text-cyber-green" },
    { title: "Brent Realized Volatility", value: "24.8%", suffix: "Annualized (30D Rolling)", riskLevel: "Elevated", icon: Percent, color: "text-cyber-gold" },
    { title: "Energy Sector Beta (vs SPY)", value: "1.34", suffix: "High-Beta Volatility Index", riskLevel: "High", icon: TrendingUp, color: "text-cyber-red" },
    { title: "Trading Sharpe Ratio", value: "2.12", suffix: "Risk-Adjusted Performance", riskLevel: "Optimal", icon: RefreshCw, color: "text-cyber-green" },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Crack Spread Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {crackSpreads.map((item, idx) => {
          const isHigh = item.health === "High" || item.health === "Highly Profitable";
          return (
            <div key={idx} className="glass-panel p-4 relative overflow-hidden group hover:border-obsidian-light transition-all duration-300">
              <div className="space-y-2">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider block">{item.benchmark} Margin</span>
                <span className="text-sm font-bold text-slate-200 block truncate">{item.name}</span>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-bold font-mono text-white">${item.spread.toFixed(2)}</span>
                  <span className="text-xs text-slate-400 font-mono">/ bbl</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-500 font-mono">STATUS:</span>
                  <span className={`font-mono font-bold uppercase ${isHigh ? 'text-cyber-green' : 'text-cyber-gold'}`}>
                    {item.health} Run Environment
                  </span>
                </div>
              </div>
              <div className={`absolute top-0 bottom-0 left-0 w-[3px] ${isHigh ? 'bg-cyber-green' : 'bg-cyber-gold'}`} />
            </div>
          );
        })}
      </div>

      {/* 2. Curve and CFTC Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Futures Curve */}
        <div className="glass-panel p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
            <div>
              <h3 className="text-sm font-mono font-bold text-cyber-cyan uppercase tracking-wide">
                WTI Forward Price Curve structure
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Physical forward tenors out to 24 Months</p>
            </div>
            <span className="text-xs font-mono px-2.5 py-0.5 border border-emerald-800 text-cyber-green bg-emerald-950/70 rounded-full font-bold uppercase">
              Backwardation
            </span>
          </div>
          <div className="h-72 relative">
            <Line data={curveChartData} options={curveChartOptions} />
          </div>
          <div className="text-xs font-mono text-slate-400 bg-obsidian/40 p-2.5 rounded border border-obsidian-border flex items-center justify-between">
            <span>SPOT PREMIUM M1-M12:</span>
            <span className="text-cyber-cyan font-bold">${(futuresCurvePrices[0] - futuresCurvePrices[8]).toFixed(2)} / bbl</span>
          </div>
        </div>

        {/* CFTC Positioning */}
        <div className="glass-panel p-5 space-y-4">
          <div className="border-b border-obsidian-border pb-3">
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              CFTC Non-Commercial Net Speculative Positioning
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Weekly Commitment of Traders (COT) report logs</p>
          </div>
          <div className="h-72 relative">
            <Bar data={cftcChartData} options={cftcChartOptions} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr>
                  <th className="py-1 px-2 border-b border-obsidian-border text-slate-400">CONTRACT</th>
                  <th className="py-1 px-2 border-b border-obsidian-border text-right text-slate-400">NET LONGS</th>
                  <th className="py-1 px-2 border-b border-obsidian-border text-right text-slate-400">WEEKLY</th>
                  <th className="py-1 px-2 border-b border-obsidian-border text-right text-slate-400">SENTIMENT</th>
                </tr>
              </thead>
              <tbody>
                {cftcPos.map((pos) => {
                  const isPos = pos.weekly_change >= 0;
                  return (
                    <tr key={pos.commodity} className="hover:bg-obsidian-light/20">
                      <td className="py-1 px-2 border-b border-obsidian-border/50 text-slate-200 font-bold">{pos.commodity}</td>
                      <td className="py-1 px-2 border-b border-obsidian-border/50 text-right text-slate-100">{pos.net_position.toLocaleString()}</td>
                      <td className={`py-1 px-2 border-b border-obsidian-border/50 text-right ${isPos ? 'text-cyber-green' : 'text-cyber-red'}`}>
                        {isPos ? '+' : ''}{pos.weekly_change.toLocaleString()}
                      </td>
                      <td className="py-1 px-2 border-b border-obsidian-border/50 text-right">
                        <span className={`inline-block px-1 rounded text-[10px] font-bold ${pos.sentiment === 'Bullish' ? 'bg-emerald-950 text-cyber-green' : pos.sentiment === 'Mildly Bearish' ? 'bg-red-950 text-cyber-red' : 'bg-slate-900 text-slate-400'}`}>
                          {pos.sentiment}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Risk Grid */}
      <div className="space-y-4">
        <h3 className="text-sm font-mono font-bold text-slate-300 uppercase tracking-wide px-1">
          Trading Risk Management Metrics Grid
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {riskMetrics.map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div key={idx} className="glass-panel p-4 space-y-3 flex flex-col justify-between hover:border-obsidian-light transition-all duration-300">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider">{item.title}</span>
                  <IconComp className={`h-4 w-4 ${item.color}`} />
                </div>
                <div>
                  <span className="text-3xl font-bold font-mono text-white block">{item.value}</span>
                  <span className="text-[10px] text-slate-500 font-mono uppercase">{item.suffix}</span>
                </div>
                <div className="border-t border-obsidian-border/60 pt-2 flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-mono">RISK ENVELOPE:</span>
                  <span className={`font-mono font-bold uppercase ${item.riskLevel === 'Normal' || item.riskLevel === 'Optimal' ? 'text-cyber-green' : item.riskLevel === 'Elevated' ? 'text-cyber-gold' : 'text-cyber-red'}`}>
                    {item.riskLevel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
