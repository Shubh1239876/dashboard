import React from 'react';
import { Line, Bar } from 'react-chartjs-2';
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
import { AreaChart, TrendingUp, Sparkles } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function TabMonthlyReports({ priceData, flowsData }) {
  const wtiSpark = priceData?.["WTI"]?.sparkline || [74, 75, 74.8, 75.3, 76.1, 75.9, 76.5, 76.2, 75.8, 76.4, 76.0, 76.8, 77.2, 77.0, 76.9];
  const brentSpark = priceData?.["Brent"]?.sparkline || [78, 79.1, 78.9, 79.4, 80.2, 80.0, 80.7, 80.3, 79.9, 80.5, 80.1, 80.9, 81.3, 81.1, 81.0];
  const labels = wtiSpark.map((_, i) => `D-${wtiSpark.length - 1 - i}`);

  // Calculate Brent-WTI Spread history
  const spreadHistory = wtiSpark.map((wVal, idx) => {
    const bVal = brentSpark[idx] || (wVal + 4.10);
    return Math.round((bVal - wVal) * 100) / 100;
  });

  // Brent-WTI Overlay & Spread Chart Config
  const overlayChartData = {
    labels: labels.length > 0 ? labels : Array.from({ length: 15 }, (_, i) => `Day ${i + 1}`),
    datasets: [
      {
        label: 'Brent-WTI Spread ($/bbl)',
        data: spreadHistory,
        borderColor: '#ffd700',
        backgroundColor: 'rgba(255, 215, 0, 0.05)',
        borderWidth: 2,
        tension: 0.2,
        fill: true,
        type: 'line'
      }
    ]
  };

  const overlayChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#94a3b8', font: { family: 'Outfit', size: 11 } }
      },
      tooltip: {
        backgroundColor: '#0b0f19',
        borderColor: '#162235',
        borderWidth: 1,
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(22, 34, 53, 0.3)' },
        ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 9 } }
      },
      y: {
        grid: { color: 'rgba(22, 34, 53, 0.5)' },
        ticks: { color: '#ffffff', font: { family: 'JetBrains Mono', size: 9 } },
        title: { display: true, text: 'Spread ($/bbl)', color: '#94a3b8', font: { family: 'Outfit', size: 10 } }
      }
    }
  };

  // Gasoil Margin Index Chart (using RBOB/HO/Brent ratios)
  const gasoilLabels = ["Jan", "Feb", "Mar", "Apr", "May (Proj)"];
  const gasoilMargins = [12.40, 13.10, 14.50, 13.90, 15.10]; // Historical margins

  const gasoilChartData = {
    labels: gasoilLabels,
    datasets: [
      {
        label: 'Rotterdam Gasoil Crack ($/bbl)',
        data: gasoilMargins,
        backgroundColor: 'rgba(5, 255, 196, 0.25)',
        borderColor: '#05ffc4',
        borderWidth: 2,
        borderRadius: 3,
      }
    ]
  };

  const gasoilChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0b0f19',
        borderColor: '#162235',
        borderWidth: 1,
        titleFont: { family: 'JetBrains Mono' },
        bodyFont: { family: 'Outfit' }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(22, 34, 53, 0.3)' },
        ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 9 } }
      },
      y: {
        grid: { color: 'rgba(22, 34, 53, 0.5)' },
        ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 9 } },
        title: { display: true, text: 'Crack ($/bbl)', color: '#94a3b8', font: { family: 'Outfit', size: 10 } }
      }
    }
  };

  // Executive KPIs
  const kpiGrids = [
    { label: "OPEC+ Crude Production", value: "34.12 M bpd", desc: "Compliance: 101.4%", trend: "+140k bpd MoM", positive: true },
    { label: "US Strategic Petroleum Reserve (SPR)", value: "367.4 M bbl", desc: "Refill Program Ongoing", trend: "+1.2M bbl MoM", positive: true },
    { label: "Global Refining Runs", value: "82.95 M bpd", desc: "Runs hitting peak season", trend: "+450k bpd MoM", positive: true },
    { label: "OECD Fuel Deliveries", value: "45.10 M bpd", desc: "Stable product draws", trend: "-80k bpd MoM", positive: false }
  ];

  // Commodity Performance Heatmap Master Grid
  const perfData = [
    { symbol: "WTI Crude", ytd: 12.4, m1: 3.5, m2: 2.1, m3: -1.2, m4: 4.8 },
    { symbol: "Brent Crude", ytd: 11.2, m1: 2.8, m2: 1.8, m3: -0.9, m4: 4.2 },
    { symbol: "Natural Gas", ytd: -8.4, m1: 8.5, m2: -14.2, m3: 6.8, m4: -2.4 },
    { symbol: "Heating Oil", ytd: 14.8, m1: 4.1, m2: 3.5, m3: -2.1, m4: 5.6 },
    { symbol: "RBOB Gasoline", ytd: 19.2, m1: 6.2, m2: 5.8, m3: 1.1, m4: 7.2 },
    { symbol: "Newcastle Coal", ytd: -22.5, m1: -4.5, m2: -6.8, m3: -2.1, m4: -3.5 },
    { symbol: "US Ethanol", ytd: 3.2, m1: 1.1, m2: 0.8, m3: -1.5, m4: 1.4 },
    { symbol: "LNG Japan/Korea", ytd: -14.2, m1: -2.8, m2: -5.4, m3: 4.2, m4: -1.8 }
  ];

  const getHeatmapColorClass = (val) => {
    if (val > 5) return 'bg-emerald-950/80 text-cyber-green border border-emerald-800';
    if (val > 0) return 'bg-emerald-950/40 text-emerald-300 border border-emerald-900/50';
    if (val < -10) return 'bg-red-950/80 text-cyber-red border border-red-800';
    if (val < 0) return 'bg-red-950/40 text-red-300 border border-red-900/50';
    return 'bg-slate-900 text-slate-400 border border-slate-800';
  };

  return (
    <div className="space-y-6">
      {/* 1. Monthly Executive KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiGrids.map((kpi, idx) => (
          <div key={idx} className="glass-panel p-4 space-y-2 hover:border-obsidian-light transition-all duration-300">
            <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider block">{kpi.label}</span>
            <span className="text-2xl font-bold font-mono text-white block">{kpi.value}</span>
            <div className="flex justify-between items-center text-xs font-mono pt-1">
              <span className="text-slate-500">{kpi.desc}</span>
              <span className={`font-bold ${kpi.positive ? 'text-cyber-green' : 'text-cyber-red'}`}>
                {kpi.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 2. Spread and Gasoil Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* WTI-Brent Spread History */}
        <div className="glass-panel p-5 lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
            <div>
              <h3 className="text-sm font-mono font-bold text-cyber-gold flex items-center gap-2 uppercase tracking-wide">
                <AreaChart size={16} /> Brent vs WTI Spread historical differential
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Physical sweet-sour logistics spread arbitrage</p>
            </div>
            <span className="text-xs font-mono text-slate-400">Current Spot Spread: ${spreadHistory[spreadHistory.length - 1]?.toFixed(2)}/bbl</span>
          </div>
          <div className="h-72 relative">
            <Line data={overlayChartData} options={overlayChartOptions} />
          </div>
        </div>

        {/* Gasoil Crack spreads */}
        <div className="glass-panel p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
            <div>
              <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
                Rotterdam Gasoil Crack trend
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Refinery middle distillate margin proxy</p>
            </div>
            <TrendingUp size={16} className="text-cyber-green" />
          </div>
          <div className="h-72 relative">
            <Bar data={gasoilChartData} options={gasoilChartOptions} />
          </div>
        </div>
      </div>

      {/* 3. Heatmap Master Table */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-slate-200 flex items-center gap-2 uppercase tracking-wide">
              <Sparkles size={16} className="text-cyber-cyan animate-pulse" /> Energy Commodities Return Heatmap Ledger
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Annualized YTD and consecutive monthly percentage performance returns</p>
          </div>
          <span className="text-[10px] font-mono text-slate-400 font-bold bg-obsidian p-1 px-2 border border-obsidian-border rounded">
            MATRIX ALIGNED
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr>
                <th className="table-header text-left">Energy Asset Class</th>
                <th className="table-header text-right">YTD Performance</th>
                <th className="table-header text-right">M-1 Perf</th>
                <th className="table-header text-right">M-2 Perf</th>
                <th className="table-header text-right">M-3 Perf</th>
                <th className="table-header text-right">M-4 Perf</th>
              </tr>
            </thead>
            <tbody>
              {perfData.map((item) => (
                <tr key={item.symbol} className="hover:bg-obsidian-light/25 transition-all">
                  <td className="table-cell font-bold text-left text-slate-100">{item.symbol}</td>
                  <td className="table-cell text-right">
                    <span className={`inline-block w-16 py-1 font-mono font-bold text-xs rounded text-center ${getHeatmapColorClass(item.ytd)}`}>
                      {item.ytd > 0 ? '+' : ''}{item.ytd.toFixed(1)}%
                    </span>
                  </td>
                  <td className="table-cell text-right">
                    <span className={`inline-block w-16 py-1 font-mono text-xs rounded text-center ${getHeatmapColorClass(item.m1)}`}>
                      {item.m1 > 0 ? '+' : ''}{item.m1.toFixed(1)}%
                    </span>
                  </td>
                  <td className="table-cell text-right">
                    <span className={`inline-block w-16 py-1 font-mono text-xs rounded text-center ${getHeatmapColorClass(item.m2)}`}>
                      {item.m2 > 0 ? '+' : ''}{item.m2.toFixed(1)}%
                    </span>
                  </td>
                  <td className="table-cell text-right">
                    <span className={`inline-block w-16 py-1 font-mono text-xs rounded text-center ${getHeatmapColorClass(item.m3)}`}>
                      {item.m3 > 0 ? '+' : ''}{item.m3.toFixed(1)}%
                    </span>
                  </td>
                  <td className="table-cell text-right">
                    <span className={`inline-block w-16 py-1 font-mono text-xs rounded text-center ${getHeatmapColorClass(item.m4)}`}>
                      {item.m4 > 0 ? '+' : ''}{item.m4.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
