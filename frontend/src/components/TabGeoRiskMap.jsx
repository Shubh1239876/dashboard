import React, { useState, useEffect } from 'react';
import { ShieldAlert, Globe, MapPin, Anchor, Flame, AlertCircle } from 'lucide-react';

export default function TabGeoRiskMap() {
  const [selectedNode, setSelectedNode] = useState("strait_of_hormuz");
  const [nodeDetails, setNodeDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  const nodes = [
    { key: "permian_basin", name: "Permian Basin (US)", x: 170, y: 155, type: "basin", icon: Flame },
    { key: "panama_canal", name: "Panama Canal", x: 215, y: 225, type: "choke", icon: Anchor },
    { key: "north_sea", name: "North Sea", x: 420, y: 105, type: "basin", icon: Flame },
    { key: "suez_canal", name: "Suez Canal", x: 495, y: 160, type: "choke", icon: Anchor },
    { key: "bab_el_mandeb", name: "Bab el-Mandeb", x: 512, y: 200, type: "choke", icon: Anchor },
    { key: "strait_of_hormuz", name: "Strait of Hormuz", x: 540, y: 170, type: "choke", icon: Anchor },
    { key: "ghawar_field", name: "Ghawar Field", x: 532, y: 182, type: "basin", icon: Flame },
    { key: "strait_of_malacca", name: "Strait of Malacca", x: 670, y: 235, type: "choke", icon: Anchor },
  ];

  useEffect(() => {
    fetchNodeDetails(selectedNode);
  }, [selectedNode]);

  const fetchNodeDetails = async (nodeKey) => {
    setLoading(true);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/geo-risk/${nodeKey}`);
      if (res.ok) {
        const data = await res.json();
        setNodeDetails(data);
      } else {
        throw new Error("HTTP error");
      }
    } catch (e) {
      console.warn("Could not reach backend geo-risk API. Using mock local data fallback.");
      // Graceful local fallback matching backend specification
      const localFallbacks = {
        strait_of_hormuz: {
          name: "Strait of Hormuz",
          type: "Choke Point",
          risk_score: 92,
          volume_mbpd: 21.0,
          affected_grades: "Arab Light, Arab Heavy, Basrah Light, Upper Zakum",
          description: "Crucial oil artery linking Persian Gulf producers (Saudi Arabia, Iraq, UAE, Kuwait, Iran) to global markets. Currently under high alert due to regional tensions.",
          incident_log: "Security patrols increased. Insurance risk premiums elevated by 15%. No active blockages reported.",
          recent_news: [
            { title: "Strategic patrols intensified near Gulf corridors", url: "#" },
            { title: "Tanker freight rates climb on Hormuz risk premiums", url: "#" }
          ]
        },
        bab_el_mandeb: {
          name: "Bab el-Mandeb Strait",
          type: "Choke Point",
          risk_score: 88,
          volume_mbpd: 8.8,
          affected_grades: "Brent, Urals, Arab Light (Europe-bound)",
          description: "Strategic strait between Yemen and Djibouti connecting the Red Sea to the Gulf of Aden. Suez Canal shipping must pass through this node.",
          incident_log: "Houthi drone/missile risk persists; Suez-bound tanker traffic diverted around South Africa by 60% of fleet.",
          recent_news: [
            { title: "Red Sea diversions hit record highs as freight spikes", url: "#" },
            { title: "VLCC fleet shuns Gulf of Aden routes for Cape path", url: "#" }
          ]
        },
        suez_canal: {
          name: "Suez Canal & SUMED Pipeline",
          type: "Choke Point",
          risk_score: 75,
          volume_mbpd: 9.2,
          affected_grades: "Brent, Urals, Middle Eastern Crudes",
          description: "Artificial Egyptian sea-level waterway enabling direct maritime transit between Europe and Asia. SUMED pipeline acts as a critical bypass.",
          incident_log: "Canal operating normally, but total transit volumes remain depressed due to Bab el-Mandeb security routing diversions.",
          recent_news: [
            { title: "Suez toll revenues slide 40% on shipping drop", url: "#" },
            { title: "SUMED pipeline nominations increase on Red Sea risk", url: "#" }
          ]
        },
        strait_of_malacca: {
          name: "Strait of Malacca",
          type: "Choke Point",
          risk_score: 45,
          volume_mbpd: 19.0,
          affected_grades: "Middle Eastern Crudes, West African Crudes (Asia-bound)",
          description: "Narrow stretch of water between Sumatra and Malay Peninsula. The primary channel linking Indian Ocean to South China Sea.",
          incident_log: "Congestion levels moderate at Singapore anchorage. Joint anti-piracy naval exercises underway.",
          recent_news: [
            { title: "Malacca shipping corridors see normal transit volumes", url: "#" },
            { title: "Singapore bunkering demand peaks on rerouted tankers", url: "#" }
          ]
        },
        panama_canal: {
          name: "Panama Canal",
          type: "Choke Point",
          risk_score: 38,
          volume_mbpd: 1.2,
          affected_grades: "US Gulf Coast LNG, Refined Products (Pacific-bound)",
          description: "Lock-based canal connecting Atlantic and Pacific oceans. Vital for US LNG exports to North Asia and products to West Coast South America.",
          incident_log: "Water levels at Gatun Lake have recovered. Daily transit slots restored to seasonal averages.",
          recent_news: [
            { title: "Panama Canal restores transit drafts to historical norm", url: "#" },
            { title: "LNG tanker slots booked out through Q3, shippers report", url: "#" }
          ]
        },
        permian_basin: {
          name: "Permian Basin (US)",
          type: "Producing Basin",
          risk_score: 15,
          volume_mbpd: 6.3,
          affected_grades: "WTI, WTI Midland",
          description: "Leading shale oil region in West Texas and Southeastern New Mexico. Accounts for over 45% of total US crude output.",
          incident_log: "Associated natural gas takeaway capacity set to expand with new pipeline completions in Q3.",
          recent_news: [
            { title: "Permian crude production ticks up on drilling efficiency", url: "#" },
            { title: "WTI Midland pricing holds premium on export pipeline feed", url: "#" }
          ]
        },
        ghawar_field: {
          name: "Ghawar Field (Saudi Arabia)",
          type: "Producing Basin",
          risk_score: 35,
          volume_mbpd: 3.8,
          affected_grades: "Arab Light",
          description: "The world's largest conventional onshore oil field, located in Eastern Province of Saudi Arabia. Fully managed by Saudi Aramco.",
          incident_log: "Production stabilized at output quotas set under current OPEC+ framework agreement.",
          recent_news: [
            { title: "Saudi Aramco details Ghawar optimization investments", url: "#" },
            { title: "OPEC+ compliance metrics show full Saudi conformity", url: "#" }
          ]
        },
        north_sea: {
          name: "North Sea (UK/Norway)",
          type: "Producing Basin",
          risk_score: 25,
          volume_mbpd: 2.7,
          affected_grades: "Brent, Forties, Oseberg, Ekofisk, Troll (BFOET)",
          description: "Offshore crude extraction fields supplying the physical Brent global trading benchmark. Mature basins in natural decline.",
          incident_log: "Scheduled maintenance shutdown at Buzzard field completed 2 days ahead of schedule.",
          recent_news: [
            { title: "Norway offshore natural gas flows recover from compressor trip", url: "#" },
            { title: "Brent crude loadings schedule reveals mature basin decline", url: "#" }
          ]
        }
      };
      setNodeDetails(localFallbacks[nodeKey] || localFallbacks["strait_of_hormuz"]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 1. SVG Map Canvas Panel */}
      <div className="glass-panel p-5 lg:col-span-2 space-y-4 flex flex-col justify-between">
        <div className="border-b border-obsidian-border pb-3 flex justify-between items-center">
          <div>
            <h3 className="text-sm font-mono font-bold text-cyber-cyan flex items-center gap-2 uppercase tracking-wide">
              <Globe size={16} /> Interactive Geopolitical Risk & Transit Bottlenecks Map
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Click or hover nodes to query localized energy intelligence feeds</p>
          </div>
          <span className="text-[10px] font-mono text-slate-400 font-bold bg-obsidian p-1 px-2 border border-obsidian-border rounded">
            SVG NODE HARMONIZATION
          </span>
        </div>

        {/* SVG Graphic Map Grid */}
        <div className="relative border border-obsidian-border bg-obsidian-card/45 rounded-lg flex items-center justify-center p-2 overflow-hidden h-96">
          <svg 
            viewBox="0 0 800 400" 
            width="100%" 
            height="100%" 
            className="select-none font-sans"
          >
            {/* Cyber world maps grid background dots */}
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#1e293b" opacity="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />

            {/* Stylized continent layout representations */}
            {/* North America */}
            <path d="M 50 80 L 150 70 L 250 110 L 220 180 L 150 170 L 110 200 L 50 120 Z" fill="#1e293b" opacity="0.15" />
            {/* South America */}
            <path d="M 220 220 L 260 230 L 310 290 L 270 370 L 230 350 Z" fill="#1e293b" opacity="0.15" />
            {/* Greenland */}
            <path d="M 330 30 L 380 40 L 350 70 Z" fill="#1e293b" opacity="0.1" />
            {/* Eurasia / Africa */}
            <path d="M 400 80 L 520 60 L 700 80 L 760 180 L 680 260 L 500 240 L 450 360 L 390 320 L 400 210 L 360 160 Z" fill="#1e293b" opacity="0.15" />
            {/* Australia */}
            <path d="M 710 290 L 780 300 L 760 350 L 700 330 Z" fill="#1e293b" opacity="0.15" />

            {/* Ocean transit line indicators */}
            <line x1="170" y1="155" x2="215" y2="225" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="215" y1="225" x2="420" y2="105" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="420" y1="105" x2="495" y2="160" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="495" y1="160" x2="532" y2="182" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="532" y1="182" x2="670" y2="235" stroke="#1e293b" strokeDasharray="3 3" />

            {/* SVG Glowing Node Indicators */}
            {nodes.map((node) => {
              const isSelected = selectedNode === node.key;
              const isChoke = node.type === "choke";
              const glowColor = isChoke ? "#ff3b30" : "#05ffc4";
              
              return (
                <g 
                  key={node.key} 
                  className="cursor-pointer group"
                  onClick={() => setSelectedNode(node.key)}
                >
                  {/* Blinking glow outer circle */}
                  <circle 
                    cx={node.x} 
                    cy={node.y} 
                    r={isSelected ? 10 : 6} 
                    fill={glowColor}
                    opacity={isSelected ? 0.35 : 0.15}
                    className="transition-all duration-300"
                  />
                  {/* Core glowing dot */}
                  <circle 
                    cx={node.x} 
                    cy={node.y} 
                    r="4" 
                    fill={glowColor}
                    className="transition-all duration-300 group-hover:scale-150"
                  />
                  {/* Digital node label */}
                  <text 
                    x={node.x} 
                    y={node.y - 10} 
                    textAnchor="middle" 
                    fill={isSelected ? "#00f2fe" : "#94a3b8"}
                    fontSize={isSelected ? "11px" : "9px"}
                    fontWeight={isSelected ? "bold" : "normal"}
                    fontFamily="JetBrains Mono"
                    className="pointer-events-none transition-all duration-300"
                  >
                    {node.name.split(' (')[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex gap-4 text-xs font-mono text-slate-400 bg-obsidian/30 p-3 rounded-lg border border-obsidian-border">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyber-red" />
            <span>Maritime Choke Point</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyber-green" />
            <span>Key Extraction Basin</span>
          </div>
          <div className="ml-auto text-[10px] text-slate-500">
            SELECTED PINPOINT: <span className="text-cyber-cyan font-bold uppercase">{selectedNode.replace(/_/g, ' ')}</span>
          </div>
        </div>
      </div>

      {/* 2. Geopolitical Intel Side Panel */}
      <div className="glass-panel p-5 flex flex-col justify-between space-y-4">
        {loading || !nodeDetails ? (
          <div className="h-full flex items-center justify-center flex-col space-y-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyber-cyan" />
            <span className="text-xs font-mono text-slate-500 uppercase">Polling Geopolitical Risk Node...</span>
          </div>
        ) : (
          <div className="space-y-4 h-full flex flex-col justify-between">
            {/* Node Title header */}
            <div className="border-b border-obsidian-border pb-3">
              <span className={`inline-block text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${nodeDetails.type === "Choke Point" ? 'bg-red-950/80 text-cyber-red border border-red-800' : 'bg-emerald-950/80 text-cyber-green border border-emerald-800'}`}>
                {nodeDetails.type}
              </span>
              <h3 className="text-lg font-bold text-white mt-1.5 leading-tight">{nodeDetails.name}</h3>
            </div>

            {/* Risk Indicator Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-obsidian/50 p-2.5 rounded border border-obsidian-border text-center space-y-1">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase block">GEO RISK INDEX</span>
                <span className={`text-2xl font-mono font-bold block ${nodeDetails.risk_score > 80 ? 'text-cyber-red' : nodeDetails.risk_score > 40 ? 'text-cyber-gold' : 'text-cyber-green'}`}>
                  {nodeDetails.risk_score} / 100
                </span>
              </div>
              <div className="bg-obsidian/50 p-2.5 rounded border border-obsidian-border text-center space-y-1">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase block">FLOW THRUPUT</span>
                <span className="text-2xl font-mono font-bold text-white block">
                  {nodeDetails.volume_mbpd.toFixed(1)} <span className="text-xs text-slate-400 font-normal">MBPD</span>
                </span>
              </div>
            </div>

            {/* Description Text */}
            <div className="space-y-1 text-xs">
              <span className="text-slate-500 font-mono block">OPERATIONAL PROFILE:</span>
              <p className="text-slate-300 font-sans leading-relaxed">{nodeDetails.description}</p>
            </div>

            {/* Affected Grades */}
            <div className="space-y-1 text-xs bg-obsidian/30 p-2.5 rounded border border-obsidian-border/50">
              <span className="text-slate-400 font-mono block">AFFECTED CRUDE BENCHMARKS:</span>
              <p className="text-cyber-cyan font-mono font-bold leading-normal">{nodeDetails.affected_grades}</p>
            </div>

            {/* Geopolitical Incident log */}
            <div className="space-y-2 text-xs">
              <span className="text-cyber-gold font-mono font-bold flex items-center gap-1.5 uppercase">
                <AlertCircle size={14} /> Critical Incident Log:
              </span>
              <div className="p-2.5 rounded border border-amber-900 bg-amber-950/20 text-slate-300 font-sans leading-relaxed">
                {nodeDetails.incident_log}
              </div>
            </div>

            {/* Localized RSS feeds */}
            <div className="space-y-2 flex-grow overflow-y-auto">
              <span className="text-slate-400 font-mono font-bold flex items-center gap-1.5 uppercase text-xs">
                <ShieldAlert size={14} /> Regional RSS Headline Stream:
              </span>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {nodeDetails.recent_news && nodeDetails.recent_news.length > 0 ? (
                  nodeDetails.recent_news.map((n, idx) => (
                    <a 
                      href={n.url} 
                      target="_blank" 
                      rel="noreferrer" 
                      key={idx} 
                      className="block p-2 rounded bg-obsidian/45 border border-obsidian-border hover:border-cyber-cyan/50 hover:bg-obsidian-light/20 transition-all"
                    >
                      <span className="text-xs text-slate-200 block hover:text-cyber-cyan transition-colors leading-tight">
                        {n.title}
                      </span>
                    </a>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 font-mono">No localized incidents logged today.</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
