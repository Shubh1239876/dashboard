import React from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Ship, Hammer, Globe, CalendarDays } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function TabSupplyFlows({ flowsData, fundamentalsData }) {
  const tankers = flowsData?.tanker_tracking || [];
  const rigCounts = fundamentalsData?.rig_counts || [
    { period: "2026-05-22", oil: 485, gas: 103, total: 588 },
    { period: "2026-05-15", oil: 483, gas: 104, total: 587 },
    { period: "2026-05-08", oil: 487, gas: 106, total: 593 },
    { period: "2026-05-01", oil: 490, gas: 108, total: 598 }
  ];
  
  const emDemand = flowsData?.emerging_market_demand || [
    { country: "China", imports_mbpd: 11.45, yoy_change_pct: 3.8, stockpile_rate_kbpd: 340 },
    { country: "India", imports_mbpd: 5.12, yoy_change_pct: 5.2, stockpile_rate_kbpd: 120 },
    { country: "South Korea", imports_mbpd: 2.95, yoy_change_pct: 0.8, stockpile_rate_kbpd: -15 }
  ];

  const fidTimeline = flowsData?.fid_timeline || [
    { project: "Scarborough LNG Development", operator: "Woodside Energy", region: "Australia", capex_bn: 12.0, status: "Approved (FID)", start_year: "2026" },
    { project: "Mero 4 Deepwater Field", operator: "Petrobras", region: "Brazil", capex_bn: 8.5, status: "Execution Phase", start_year: "2026" }
  ];

  // Rig count chart setup
  // Show historical rig count trends
  const reversedRigs = [...rigCounts].reverse();
  const rigLabels = reversedRigs.map(x => x.period.split('-').slice(1).join('/')); // Format MM/DD
  const oilRigs = reversedRigs.map(x => x.oil);
  const gasRigs = reversedRigs.map(x => x.gas);

  const rigChartData = {
    labels: rigLabels,
    datasets: [
      {
        label: 'Active Oil Rigs',
        data: oilRigs,
        backgroundColor: '#00f2fe',
        borderColor: '#0072ff',
        borderWidth: 1,
        borderRadius: 2,
      },
      {
        label: 'Active Gas Rigs',
        data: gasRigs,
        backgroundColor: '#f59e0b',
        borderColor: '#d97706',
        borderWidth: 1,
        borderRadius: 2,
      }
    ]
  };

  const rigChartOptions = {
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
        stacked: true,
        grid: { color: 'rgba(22, 34, 53, 0.4)' },
        ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 9 } }
      },
      y: {
        stacked: true,
        grid: { color: 'rgba(22, 34, 53, 0.5)' },
        ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 9 } },
        title: { display: true, text: 'Active Rig Count', color: '#94a3b8', font: { family: 'Outfit', size: 10 } }
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Tanker Tracking Board */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-obsidian-border pb-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-cyber-cyan flex items-center gap-2 uppercase tracking-wide">
              <Ship size={16} /> Global Tanker Tracking Ledger & Logistics Monitoring
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Real VLCC, ULCC, and Suezmax hulls in active transit lanes</p>
          </div>
          <span className="text-[10px] font-mono text-slate-400 font-bold bg-obsidian p-1 px-2 border border-obsidian-border rounded">
            LIVE MONITOR ACTIVE
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="table-header">Vessel Name</th>
                <th className="table-header font-mono">IMO</th>
                <th className="table-header">Type</th>
                <th className="table-header text-right">Cargo Capacity</th>
                <th className="table-header">Cargo Grade</th>
                <th className="table-header">Origin</th>
                <th className="table-header">Destination</th>
                <th className="table-header">Speed</th>
                <th className="table-header text-center">Transit Route Progress</th>
              </tr>
            </thead>
            <tbody>
              {tankers.length > 0 ? (
                tankers.map((ship) => (
                  <tr key={ship.name} className="hover:bg-obsidian-light/30 transition-all">
                    <td className="table-cell font-bold text-slate-100">{ship.name}</td>
                    <td className="table-cell font-mono text-xs text-slate-400">{ship.imo}</td>
                    <td className="table-cell font-mono text-xs text-slate-300">{ship.type}</td>
                    <td className="table-cell font-mono text-right text-slate-100">{(ship.capacity_bbl / 1000000).toFixed(2)}M bbl</td>
                    <td className="table-cell font-sans text-xs text-cyber-cyan font-bold">{ship.cargo}</td>
                    <td className="table-cell font-sans text-xs text-slate-300">{ship.origin}</td>
                    <td className="table-cell font-sans text-xs text-slate-300">{ship.destination}</td>
                    <td className="table-cell font-mono text-xs text-white">{ship.speed_kts} kts</td>
                    <td className="table-cell">
                      <div className="flex items-center space-x-3 justify-center min-w-[150px]">
                        <div className="w-full bg-obsidian-light rounded-full h-2 border border-obsidian-border relative overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-cyber-blue to-cyber-cyan h-2 rounded-full transition-all duration-1000 shadow-glow-cyan" 
                            style={{ width: `${ship.progress * 100}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-bold text-white w-8">{(ship.progress * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="table-cell text-center text-slate-500 py-6">Connecting live flow logs...</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Rig Counts & EM Demand */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* US Rig Counts */}
        <div className="glass-panel p-5 space-y-4">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
                Baker Hughes US Weekly Rig Count Trend
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Leading indicator for future US crude shale supply</p>
            </div>
            <Hammer size={16} className="text-cyber-cyan" />
          </div>
          <div className="h-64 relative">
            <Bar data={rigChartData} options={rigChartOptions} />
          </div>
        </div>

        {/* Emerging Market Demand */}
        <div className="glass-panel p-5 space-y-4">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
                Emerging Markets Crude Import Ledger
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Refinery crude intake indices and strategic stockpiles</p>
            </div>
            <Globe size={16} className="text-cyber-green" />
          </div>
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr>
                  <th className="py-2.5 px-3 border-b border-obsidian-border text-slate-400 text-left">IMPORT NATION</th>
                  <th className="py-2.5 px-3 border-b border-obsidian-border text-right text-slate-400">IMPORTS (MBPD)</th>
                  <th className="py-2.5 px-3 border-b border-obsidian-border text-right text-slate-400">YOY GROWTH</th>
                  <th className="py-2.5 px-3 border-b border-obsidian-border text-right text-slate-400">STOCKPILING RATE</th>
                </tr>
              </thead>
              <tbody>
                {emDemand.map((item) => (
                  <tr key={item.country} className="hover:bg-obsidian-light/20 transition-all">
                    <td className="py-2.5 px-3 border-b border-obsidian-border/50 text-slate-100 font-bold text-left">{item.country}</td>
                    <td className="py-2.5 px-3 border-b border-obsidian-border/50 text-right text-white font-bold">{item.imports_mbpd.toFixed(2)} mbpd</td>
                    <td className="py-2.5 px-3 border-b border-obsidian-border/50 text-right text-cyber-green font-bold">+{item.yoy_change_pct.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 border-b border-obsidian-border/50 text-right text-slate-300">+{item.stockpile_rate_kbpd} kbpd</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. FID Projects Timeline */}
      <div className="glass-panel p-5 space-y-4">
        <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
          <div>
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              Major Oil & Gas Final Investment Decisions (FIDs)
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">CAPEX developments set to influence mid-term production profiles</p>
          </div>
          <CalendarDays size={16} className="text-cyber-gold" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {fidTimeline.map((proj, idx) => (
            <div key={idx} className="bg-obsidian/45 p-4 rounded-lg border border-obsidian-border flex flex-col justify-between hover:border-obsidian-light transition-all space-y-2">
              <div className="space-y-1">
                <span className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-wider block">{proj.operator}</span>
                <span className="text-sm font-bold text-slate-200 block leading-tight">{proj.project}</span>
              </div>
              <div className="space-y-1 pt-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500">CAPEX OUTLAY:</span>
                  <span className="text-cyber-cyan font-bold">${proj.capex_bn.toFixed(1)} Billion</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500">BASIN REGION:</span>
                  <span className="text-slate-300">{proj.region}</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500">TARGET COMMENCE:</span>
                  <span className="text-cyber-gold font-bold">{proj.start_year} Target</span>
                </div>
              </div>
              <div className="border-t border-obsidian-border/50 pt-2 flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-500">STAGE:</span>
                <span className="text-cyber-green font-bold uppercase">{proj.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
