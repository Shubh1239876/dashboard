import React, { useState, useEffect } from 'react';
import { ShieldAlert, Calendar, TrendingUp, Newspaper, Clock } from 'lucide-react';

export default function TabIntelligence({ intelligenceData }) {
  const alerts = intelligenceData?.alerts || [];
  const newsFeed = intelligenceData?.news_feed || [];
  const agencyEstimates = intelligenceData?.agency_demand_estimates || [];
  const releaseCalendar = intelligenceData?.release_calendar || [];

  // Countdown timer for next EIA report (typically Wednesdays at 10:30 AM EST)
  const [countdownStr, setCountdownStr] = useState("00:00:00:00");

  useEffect(() => {
    const interval = setInterval(() => {
      // Calculate countdown to next Wednesday 10:30 AM EST
      const now = new Date();
      const nextWednesday = new Date();
      nextWednesday.setUTCDate(now.getUTCDate() + (3 + 7 - now.getUTCDay()) % 7);
      nextWednesday.setUTCHours(14, 30, 0, 0); // 10:30 AM EST is 2:30 PM UTC (or standard UTC offsets)

      if (now > nextWednesday) {
        nextWednesday.setUTCDate(nextWednesday.getUTCDate() + 7);
      }

      const diff = nextWednesday.getTime() - now.getTime();
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const dStr = days.toString().padStart(2, '0');
      const hStr = hours.toString().padStart(2, '0');
      const mStr = minutes.toString().padStart(2, '0');
      const sStr = seconds.toString().padStart(2, '0');

      setCountdownStr(`${dStr}d : ${hStr}h : ${mStr}m : ${sStr}s`);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      {/* 1. Alerts & Countdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Alerts Feed */}
        <div className="glass-panel p-5 lg:col-span-2 space-y-4">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <h3 className="text-sm font-mono font-bold text-cyber-red flex items-center gap-2 uppercase tracking-wide">
              <ShieldAlert size={16} className="blink-fast" /> Trade Intelligence Alerts Feed
            </h3>
            <span className="text-[10px] font-mono text-slate-500 uppercase">Geopolitical & Physical Disruptions</span>
          </div>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {alerts.length > 0 ? (
              alerts.map((alert) => {
                const isCritical = alert.severity === "CRITICAL";
                const isWarning = alert.severity === "WARNING";
                return (
                  <div key={alert.id} className={`p-3.5 rounded-lg border bg-obsidian/45 hover:border-obsidian-light transition-all flex items-start space-x-3 relative overflow-hidden`}>
                    <div className={`mt-0.5 h-2 w-2 rounded-full ${isCritical ? 'bg-cyber-red blink-fast shadow-glow-red' : isWarning ? 'bg-cyber-gold' : 'bg-cyber-cyan'}`} />
                    <div className="space-y-1 w-full">
                      <div className="flex justify-between items-center text-xs font-mono">
                        <span className={`font-bold ${isCritical ? 'text-cyber-red' : isWarning ? 'text-cyber-gold' : 'text-cyber-cyan'}`}>
                          {alert.severity} - {alert.title}
                        </span>
                        <span className="text-slate-500">{alert.timestamp} GMT</span>
                      </div>
                      <p className="text-xs text-slate-300 font-sans leading-relaxed">{alert.message}</p>
                    </div>
                    <div className={`absolute top-0 bottom-0 left-0 w-[3px] ${isCritical ? 'bg-cyber-red' : isWarning ? 'bg-cyber-gold' : 'bg-cyber-cyan'}`} />
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 font-mono">Synthesizing network security alerts...</p>
            )}
          </div>
        </div>

        {/* Report Countdown Clock */}
        <div className="glass-panel p-5 flex flex-col justify-between space-y-4">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              EIA Inventory Countdown
            </h3>
            <Clock size={16} className="text-cyber-cyan" />
          </div>

          <div className="text-center py-6 bg-obsidian/40 border border-obsidian-border rounded-lg space-y-2">
            <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-widest block">
              Time Remaining to Next Release
            </span>
            <div className="text-2xl md:text-3xl font-mono font-bold text-cyber-cyan tracking-tight font-mono">
              {countdownStr}
            </div>
            <span className="text-[10px] font-mono text-cyber-gold uppercase block">
              Wednesday @ 10:30 AM EST
            </span>
          </div>

          <div className="text-xs font-sans text-slate-400 space-y-1 leading-relaxed">
            <p className="font-bold text-slate-200">Weekly Petroleum Status Report:</p>
            <p>Markets expect a crude drawdown of -1.4M barrels, with refinery runs rising to 94.8% utilization ahead of summer demand peaks.</p>
          </div>
        </div>
      </div>

      {/* 2. Agency Estimates & News Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Agency Demand Estimates */}
        <div className="glass-panel p-5 lg:col-span-1 space-y-4 flex flex-col justify-between">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
              Agency Global Demand Outlook
            </h3>
            <TrendingUp size={16} className="text-cyber-green" />
          </div>
          <div className="space-y-4 py-2">
            {agencyEstimates.map((est, idx) => (
              <div key={idx} className="bg-obsidian/45 p-3 rounded border border-obsidian-border/70 text-xs font-mono space-y-2">
                <div className="flex justify-between items-center border-b border-obsidian-border/50 pb-1.5">
                  <span className="font-bold text-slate-200 truncate">{est.agency.split(' ')[0]} forecast</span>
                  <span className="text-cyber-cyan font-bold">+{est.demand_growth_2026.toFixed(2)} MBPD</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>TOTAL TARGET:</span>
                  <span className="text-white font-bold">{est.total_demand_2026.toFixed(1)} mbpd</span>
                </div>
                <p className="text-[10px] text-slate-500 font-sans italic">{est.notes}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Live News Feed RSS */}
        <div className="glass-panel p-5 lg:col-span-2 space-y-4">
          <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
            <h3 className="text-sm font-mono font-bold text-cyber-cyan flex items-center gap-2 uppercase tracking-wide">
              <Newspaper size={16} /> Live Energy RSS News Terminal Feed
            </h3>
            <span className="text-xs font-mono text-slate-500 uppercase">Ticking Global Market Press</span>
          </div>
          <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
            {newsFeed.length > 0 ? (
              newsFeed.map((news, idx) => (
                <a 
                  href={news.url} 
                  target="_blank" 
                  rel="noreferrer" 
                  key={idx} 
                  className="block p-3 rounded bg-obsidian/40 border border-obsidian-border hover:border-cyber-cyan/50 hover:bg-obsidian-light/20 transition-all group"
                >
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-100 group-hover:text-cyber-cyan transition-colors leading-snug">
                      {news.title}
                    </h4>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400">
                      <span className="uppercase text-cyber-gold font-bold">{news.source}</span>
                      <span>{news.published.split(' ').slice(0, 5).join(' ')}</span>
                    </div>
                  </div>
                </a>
              ))
            ) : (
              <p className="text-xs text-slate-500 font-mono py-6 text-center">Parsing public energy RSS nodes...</p>
            )}
          </div>
        </div>
      </div>

      {/* 3. Release Calendar Ledger */}
      <div className="glass-panel p-5 space-y-4">
        <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
          <h3 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wide">
            Key Financial Reports Publication Schedule
          </h3>
          <Calendar size={16} className="text-cyber-gold" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {releaseCalendar.map((item, idx) => {
            const isHigh = item.importance === "HIGH";
            return (
              <div key={idx} className="bg-obsidian/45 p-3 rounded-lg border border-obsidian-border hover:border-obsidian-light transition-all flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <span className={`inline-block text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${isHigh ? 'bg-red-950/85 text-cyber-red border border-red-800' : 'bg-amber-950/85 text-cyber-gold border border-amber-800'}`}>
                    {item.importance} PRIORITY
                  </span>
                  <span className="text-xs font-bold text-slate-200 block truncate pt-1">{item.report}</span>
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  <span className="block text-slate-500">SCHEDULE:</span>
                  <span className="text-white block font-bold mt-0.5 leading-tight">{item.release_date}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
