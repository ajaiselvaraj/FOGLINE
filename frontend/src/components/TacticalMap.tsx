import React, { useState, useRef } from 'react';
import {
  Plus, Minus, Layers, Crosshair, Radio, ShieldAlert,
  Plane, Radar, Shield, X, GitBranch
} from 'lucide-react';
import type { ChannelState, ReportState, EventState } from '../types/fogline';

export interface TacticalMarker {
  id: string;
  lng: number;
  lat: number;
  label: string;
  domain: string;
  detail?: string;
  status?: string;
  reportId?: string;
}

interface TacticalMapProps {
  center?: [number, number];
  markers?: TacticalMarker[];
  channels?: ChannelState[];
  reports?: ReportState[];
  events?: EventState[];
  selectedReportId?: string | null;
  onSelectReport?: (reportId: string) => void;
  onInspectLineage?: (reportId: string) => void;
  compact?: boolean;
}

interface LayerState {
  units: boolean;
  links: boolean;
  hostileZones: boolean;
  uncertainty: boolean;
  radarCones: boolean;
}

// Convert geo coords around AO Sentinel (center ~14.50, 52.33) to SVG 1000x600 space
function project(lng: number, lat: number): { x: number; y: number } {
  const x = 500 + (lng - 14.50) * 1950;
  const y = 310 - (lat - 52.33) * 2400;
  return {
    x: Math.max(70, Math.min(930, x)),
    y: Math.max(60, Math.min(540, y)),
  };
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  markers = [],
  channels = [],
  reports = [],
  events = [],
  selectedReportId,
  onSelectReport,
  onInspectLineage,
  compact = false,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const [layersOpen, setLayersOpen] = useState(false);
  const [terrainError, setTerrainError] = useState(false);
  const [activeEntity, setActiveEntity] = useState<{
    title: string;
    domain: string;
    status: string;
    detail: string;
    reportId?: string;
    x: number;
    y: number;
  } | null>(null);

  const [layers, setLayers] = useState<LayerState>({
    units: true,
    links: true,
    hostileZones: true,
    uncertainty: true,
    radarCones: true,
  });

  const channelByDomain = (domain: string) => {
    const ch = channels.find((c) => c.domain === domain || (domain === 'EW' && c.name === 'VHF-TACTICAL'));
    return ch || { name: domain === 'AIR' ? 'SATCOM-ALPHA' : domain === 'LAND' ? 'VHF-TACTICAL' : 'CYBER-MESH', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0 };
  };

  const hasDegradation = channels.some((c) => c.status !== 'NOMINAL');
  const hasConflict = reports.some((r) => r.is_conflicting);
  const jammedChannel = channels.find((c) => c.status === 'JAMMED' || c.status === 'OFFLINE');
  const degradedChannel = channels.find((c) => c.status === 'DEGRADED');

  const linkStroke = (status: string) => {
    if (status === 'JAMMED' || status === 'OFFLINE') return '#ef4444';
    if (status === 'DEGRADED') return '#f59e0b';
    return '#38bdf8';
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    setZoom((z) => Math.max(0.85, Math.min(2.4, Number((z + delta).toFixed(2)))));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({
      x: Math.max(-220, Math.min(220, dragStart.current.px + dx)),
      y: Math.max(-160, Math.min(160, dragStart.current.py + dy)),
    });
  };

  const handleMouseUp = () => setDragging(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setActiveEntity(null);
  };

  // Fixed tactical anchor positions closely matching the command centre composition
  const objectivePos = { x: 540, y: 318 };
  const airUnitPos = { x: 230, y: 185 };
  const landUnitPos = { x: 222, y: 405 };
  const ewUnitPos = { x: 470, y: 486 };
  const cyberUnitPos = { x: 760, y: 448 };

  const airCh = channelByDomain('AIR');
  const landCh = channelByDomain('LAND');
  const cyberCh = channelByDomain('CYBER');

  // Dynamic event/report markers beyond the 4 core friendly units
  const liveEventMarkers = markers.length > 0
    ? markers.map((m) => ({ ...m, ...project(m.lng, m.lat) }))
    : reports
        .filter((r) => r.location)
        .slice(0, 6)
        .map((r) => ({
          id: r.id,
          lng: r.location!.lng,
          lat: r.location!.lat,
          label: r.location!.label || r.domain,
          domain: r.domain,
          detail: r.title,
          status: r.status,
          reportId: r.id,
          ...project(r.location!.lng, r.location!.lat),
        }));

  const triggeredCount = events.filter((e) => e.triggered).length;

  return (
    <div
      className={`relative w-full h-full ${compact ? 'min-h-[280px]' : 'min-h-[380px] lg:min-h-[430px]'} rounded-2xl overflow-hidden border border-sky-500/35 bg-[#040c1a] select-none shadow-[inset_0_0_50px_rgba(0,0,0,0.65)] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Zoom/Pan World Container */}
      <div
        className="absolute inset-0 transition-transform duration-150 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Aerial Terrain Backdrop */}
        {!terrainError ? (
          <img
            src="/assets/tactical-terrain.jpg"
            alt="Operation Sentinel tactical terrain"
            draggable={false}
            onError={() => setTerrainError(true)}
            className="w-full h-full object-cover opacity-90 brightness-[0.88] contrast-[1.08] saturate-[0.95]"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              backgroundImage:
                'radial-gradient(ellipse at 35% 40%, #1b3228 0%, #0d1d22 45%, #07111e 100%)',
            }}
          />
        )}

        {/* Subtle blue atmospheric vignette matching screenshot */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 52% 52%, transparent 32%, rgba(4, 12, 28, 0.58) 100%), linear-gradient(180deg, rgba(6, 18, 40, 0.25) 0%, transparent 25%, transparent 78%, rgba(4, 11, 26, 0.65) 100%)',
          }}
        />

        {/* Interactive SVG Tactical Overlay */}
        <svg
          viewBox="0 0 1000 600"
          className="absolute inset-0 w-full h-full"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            {/* Hostile Zone gradient */}
            <linearGradient id="hostile-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.18" />
            </linearGradient>
            {/* Air radar cone */}
            <linearGradient id="radar-cone" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.06" />
            </linearGradient>
            {/* Objective green glow */}
            <radialGradient id="obj-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22c55e" stopOpacity="0.42" />
              <stop offset="60%" stopColor="#10b981" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
            {/* Blue unit glow */}
            <radialGradient id="unit-blue-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
            </radialGradient>
            {/* Uncertainty cloud */}
            <radialGradient id="uncertainty-zone" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
              <stop offset="65%" stopColor="#f59e0b" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
            <filter id="glow-blue" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-red" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-green" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Tactical Sector Grid */}
          {layers.uncertainty && (
            <g opacity="0.22">
              {[160, 330, 500, 670, 840].map((x) => (
                <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={600} stroke="#38bdf8" strokeWidth="0.6" strokeDasharray="3 6" />
              ))}
              {[120, 240, 360, 480].map((y) => (
                <line key={`h-${y}`} x1={0} y1={y} x2={1000} y2={y} stroke="#38bdf8" strokeWidth="0.6" strokeDasharray="3 6" />
              ))}
              <text x="172" y="28" fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono, monospace">SEC-B7</text>
              <text x="342" y="28" fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono, monospace">SEC-A4</text>
              <text x="512" y="28" fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono, monospace">MSR-4</text>
              <text x="172" y="576" fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono, monospace">SEC-B6</text>
              <text x="512" y="576" fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono, monospace">SEC-C3</text>
            </g>
          )}

          {/* Disrupted / Uncertainty EW Zone (Amber haze around Sector C3 when degraded) */}
          {layers.uncertainty && (hasDegradation || hasConflict) && (
            <g>
              <circle cx={ewUnitPos.x + 15} cy={ewUnitPos.y - 35} r="108" fill="url(#uncertainty-zone)" />
              <circle
                cx={ewUnitPos.x + 15}
                cy={ewUnitPos.y - 35}
                r="102"
                fill="none"
                stroke={jammedChannel ? '#ef4444' : '#f59e0b'}
                strokeWidth="1.2"
                strokeDasharray="6 6"
                opacity="0.65"
                className="animate-dash-flow"
              />
            </g>
          )}

          {/* Hostile Forces / Contested Red Zone (Upper Right) */}
          {layers.hostileZones && (
            <g>
              <path
                d="M 488 0 L 1000 0 L 1000 282 C 940 278 880 250 832 232 C 770 212 720 198 665 170 C 618 148 560 124 528 84 C 504 54 494 24 488 0 Z"
                fill="url(#hostile-fill)"
                stroke="#f87171"
                strokeWidth="2"
                strokeDasharray="8 6"
                opacity="0.92"
                filter="url(#glow-red)"
              />
              {/* Subtle hatch lines inside hostile area */}
              <path
                d="M 555 22 L 620 88 M 620 12 L 728 120 M 700 8 L 855 162 M 790 8 L 965 182 M 880 8 L 1000 128"
                stroke="#ef4444"
                strokeWidth="1"
                opacity="0.16"
              />
              {/* Hostile Forces Tag */}
              <g
                transform="translate(720, 128)"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveEntity({
                    title: 'Hostile / Contested EW Sector',
                    domain: 'EW',
                    status: hasConflict ? 'ACTIVE SPOOFING' : 'MONITORED',
                    detail: 'Simulated adversary EW origin. Cross-domain verification advised before escalating on FLASH alerts.',
                    x: 72,
                    y: 22,
                  });
                }}
              >
                <polygon
                  points="0,-16 14,-8 14,8 0,16 -14,8 -14,-8"
                  fill="rgba(127, 29, 29, 0.85)"
                  stroke="#f87171"
                  strokeWidth="1.8"
                  filter="url(#glow-red)"
                />
                <circle cx="0" cy="0" r="4" fill="#fca5a5" />
                <circle cx="0" cy="0" r="8" fill="none" stroke="#f87171" strokeWidth="1" opacity="0.7" />
                <rect x="20" y="-13" width="106" height="26" rx="6" fill="rgba(15, 10, 16, 0.88)" stroke="rgba(248, 113, 113, 0.55)" />
                <text x="73" y="4" textAnchor="middle" fill="#fecaca" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
                  Hostile Forces
                </text>
              </g>
            </g>
          )}

          {/* Communication Links */}
          {layers.links && (
            <g>
              {/* Air -> Objective */}
              <line
                x1={airUnitPos.x + 22}
                y1={airUnitPos.y + 18}
                x2={objectivePos.x - 42}
                y2={objectivePos.y - 16}
                stroke={linkStroke(airCh.status)}
                strokeWidth="2"
                strokeDasharray="7 7"
                opacity="0.82"
                className="animate-dash-flow"
              />
              {/* Land -> Objective */}
              <line
                x1={landUnitPos.x + 30}
                y1={landUnitPos.y - 14}
                x2={objectivePos.x - 46}
                y2={objectivePos.y + 12}
                stroke={linkStroke(landCh.status)}
                strokeWidth="2"
                strokeDasharray="7 7"
                opacity="0.82"
                className="animate-dash-flow"
              />
              {/* Land -> EW */}
              <line
                x1={landUnitPos.x + 22}
                y1={landUnitPos.y + 22}
                x2={ewUnitPos.x - 24}
                y2={ewUnitPos.y - 10}
                stroke={linkStroke(landCh.status)}
                strokeWidth="1.6"
                strokeDasharray="5 7"
                opacity="0.7"
                className="animate-dash-flow"
              />
              {/* EW -> Objective */}
              <line
                x1={ewUnitPos.x + 12}
                y1={ewUnitPos.y - 26}
                x2={objectivePos.x - 10}
                y2={objectivePos.y + 42}
                stroke={linkStroke(jammedChannel ? 'JAMMED' : degradedChannel ? 'DEGRADED' : 'NOMINAL')}
                strokeWidth="1.8"
                strokeDasharray="6 6"
                opacity="0.78"
                className="animate-dash-flow"
              />
              {/* Cyber -> Objective */}
              <line
                x1={cyberUnitPos.x - 20}
                y1={cyberUnitPos.y - 18}
                x2={objectivePos.x + 48}
                y2={objectivePos.y + 20}
                stroke={linkStroke(cyberCh.status)}
                strokeWidth="1.6"
                strokeDasharray="5 6"
                opacity="0.68"
                className="animate-dash-flow"
              />
            </g>
          )}

          {/* Air Radar Cone */}
          {layers.radarCones && (
            <g transform={`translate(${airUnitPos.x + 8}, ${airUnitPos.y + 6})`}>
              <path
                d="M 0 0 L 116 -24 A 118 118 0 0 1 88 76 Z"
                fill="url(#radar-cone)"
                stroke="#38bdf8"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              <path
                d="M 55 -11 A 56 56 0 0 1 42 36"
                fill="none"
                stroke="#7dd3fc"
                strokeWidth="0.9"
                strokeOpacity="0.5"
              />
            </g>
          )}

          {/* Pulsing Objective Marker */}
          <g
            transform={`translate(${objectivePos.x}, ${objectivePos.y})`}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              setActiveEntity({
                title: 'Operation Sentinel Objective',
                domain: 'HQ',
                status: `${triggeredCount}/${events.length || 6} EVENTS`,
                detail: 'Maintain coordinated multi-domain situational awareness and verify conflicting reports prior to escalating.',
                x: 54,
                y: 53,
              });
            }}
          >
            <ellipse cx="0" cy="0" rx="88" ry="62" fill="url(#obj-glow)" />
            <ellipse cx="0" cy="0" rx="68" ry="46" fill="none" stroke="#4ade80" strokeWidth="1.6" opacity="0.6" className="animate-pulse-ring" />
            <ellipse cx="0" cy="0" rx="56" ry="37" fill="none" stroke="#a3e635" strokeWidth="2.2" opacity="0.88" filter="url(#glow-green)" />
            <ellipse cx="0" cy="0" rx="34" ry="22" fill="rgba(16, 185, 129, 0.16)" stroke="#4ade80" strokeWidth="1.2" opacity="0.85" />
            {/* Flag pole & flag */}
            <g transform="translate(0, -10)">
              <line x1="0" y1="12" x2="0" y2="-28" stroke="#ecfdf5" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M 0 -27 L 22 -21 L 0 -13 Z" fill="#f8fafc" stroke="#bbf7d0" strokeWidth="0.8" />
              <circle cx="0" cy="12" r="4" fill="#4ade80" />
            </g>
            {/* Label pill */}
            <rect x="-42" y="10" width="84" height="24" rx="7" fill="rgba(7, 26, 20, 0.88)" stroke="rgba(74, 222, 128, 0.72)" strokeWidth="1.2" />
            <text x="0" y="26" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="600" fontFamily="Inter, sans-serif">
              Objective
            </text>
          </g>

          {/* Friendly Units */}
          {layers.units && (
            <g>
              {/* Air Unit (Jet) */}
              <g
                transform={`translate(${airUnitPos.x}, ${airUnitPos.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveEntity({
                    title: 'Air Unit — EAGLE-EYE',
                    domain: 'AIR',
                    status: airCh.status,
                    detail: `Channel: ${airCh.name} • Delay: ${airCh.delay_sec}s • Drop: ${Math.round(airCh.dropout_rate * 100)}%. ISR / AWACS corridor tracking active.`,
                    x: 23,
                    y: 31,
                  });
                }}
              >
                <circle cx="0" cy="0" r="30" fill="url(#unit-blue-glow)" />
                <g filter="url(#glow-blue)" transform="rotate(-22)">
                  <path
                    d="M 22 0 L 6 -5 L -2 -20 L -8 -18 L -4 -4 L -16 -3 L -22 -10 L -26 -9 L -22 0 L -26 9 L -22 10 L -16 3 L -4 4 L -8 18 L -2 20 L 6 5 Z"
                    fill="#93c5fd"
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                  />
                </g>
              </g>

              {/* Land Unit (Armored Vehicle) */}
              <g
                transform={`translate(${landUnitPos.x}, ${landUnitPos.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveEntity({
                    title: 'Land Unit — SENTINEL-GROUND',
                    domain: 'LAND',
                    status: landCh.status,
                    detail: `Channel: ${landCh.name} • Delay: ${landCh.delay_sec}s • Drop: ${Math.round(landCh.dropout_rate * 100)}%. Sector North / MSR-4 ground recon.`,
                    x: 22,
                    y: 67,
                  });
                }}
              >
                <ellipse cx="0" cy="6" rx="34" ry="18" fill="url(#unit-blue-glow)" />
                <g filter="url(#glow-blue)">
                  {/* Barrel */}
                  <rect x="6" y="-8" width="22" height="3.5" rx="1.5" fill="#bae6fd" />
                  {/* Turret */}
                  <path d="M -12 -11 L 10 -11 L 13 -3 L -14 -3 Z" fill="#60a5fa" stroke="#e0f2fe" strokeWidth="1" />
                  {/* Hull */}
                  <rect x="-22" y="-2" width="44" height="10" rx="3" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />
                  {/* Tracks */}
                  <rect x="-24" y="6" width="48" height="7" rx="3.5" fill="#0f294a" stroke="#7dd3fc" strokeWidth="1.2" />
                  {[-16, -8, 0, 8, 16].map((wx) => (
                    <circle key={wx} cx={wx} cy="9.5" r="1.8" fill="#bae6fd" />
                  ))}
                </g>
              </g>

              {/* EW Unit (Radar Dish) */}
              <g
                transform={`translate(${ewUnitPos.x}, ${ewUnitPos.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveEntity({
                    title: 'EW Unit — Sector C3 Relay',
                    domain: 'EW',
                    status: jammedChannel ? 'JAMMED' : degradedChannel ? 'DEGRADED' : 'MONITORING',
                    detail: 'Monitors spectrum interference, channel spoofing indicators, and delayed packet bursts across AO Sentinel.',
                    x: 47,
                    y: 78,
                  });
                }}
              >
                <circle cx="0" cy="0" r="30" fill="url(#unit-blue-glow)" />
                <g filter="url(#glow-blue)">
                  <ellipse cx="0" cy="14" rx="18" ry="6" fill="rgba(14, 165, 233, 0.25)" stroke="#38bdf8" strokeWidth="1.2" />
                  <path d="M -4 14 L 0 -4 L 4 14" fill="none" stroke="#bae6fd" strokeWidth="2.2" strokeLinejoin="round" />
                  <path d="M -14 -8 Q -2 12 16 -6" fill="#38bdf8" fillOpacity="0.65" stroke="#e0f2fe" strokeWidth="1.5" />
                  <line x1="2" y1="-2" x2="13" y2="-13" stroke="#e0f2fe" strokeWidth="1.8" />
                  <circle cx="13" cy="-13" r="2.5" fill="#38bdf8" />
                </g>
              </g>

              {/* Cyber Relay Node */}
              <g
                transform={`translate(${cyberUnitPos.x}, ${cyberUnitPos.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveEntity({
                    title: 'Cyber Node — CIPHER-SIX',
                    domain: 'CYBER',
                    status: cyberCh.status,
                    detail: `Channel: ${cyberCh.name} • Delay: ${cyberCh.delay_sec}s • Drop: ${Math.round(cyberCh.dropout_rate * 100)}%. Relay Node 7 integrity telemetry.`,
                    x: 76,
                    y: 74,
                  });
                }}
              >
                <circle cx="0" cy="0" r="24" fill="rgba(139, 92, 246, 0.26)" />
                <polygon
                  points="0,-13 12,-6 12,6 0,13 -12,6 -12,-6"
                  fill="rgba(30, 20, 68, 0.9)"
                  stroke="#a78bfa"
                  strokeWidth="1.6"
                />
                <circle cx="0" cy="0" r="4" fill="#c4b5fd" />
              </g>
            </g>
          )}

          {/* Live Dynamic Report/Event Pins */}
          {layers.units && liveEventMarkers.map((m) => {
            const isSel = selectedReportId && m.reportId === selectedReportId;
            const color =
              m.domain === 'AIR' ? '#38bdf8' :
              m.domain === 'LAND' ? '#34d399' :
              m.domain === 'CYBER' ? '#a78bfa' : '#f59e0b';
            return (
              <g
                key={m.id}
                transform={`translate(${m.x}, ${m.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (m.reportId && onSelectReport) onSelectReport(m.reportId);
                  setActiveEntity({
                    title: m.label,
                    domain: m.domain,
                    status: m.status || 'REPORT',
                    detail: m.detail || 'Simulated multi-domain report location.',
                    reportId: m.reportId,
                    x: m.x / 10,
                    y: m.y / 6,
                  });
                }}
              >
                <circle cx="0" cy="0" r={isSel ? 13 : 9} fill={color} fillOpacity="0.22" className="animate-pulse-ring" />
                <circle cx="0" cy="0" r={isSel ? 6.5 : 4.5} fill={color} stroke="#ffffff" strokeWidth={isSel ? 1.8 : 1} />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compass North Indicator */}
      <div className="pointer-events-none absolute top-3.5 left-4 flex flex-col items-center text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
        <span className="text-[11px] font-bold tracking-wider">N</span>
        <svg viewBox="0 0 18 22" className="w-4 h-5 -mt-0.5">
          <path d="M9 1L16 20L9 15.5L2 20L9 1Z" fill="#f8fafc" />
        </svg>
      </div>

      {/* Top Status Micro-Badges */}
      <div className="absolute top-3.5 left-12 flex flex-wrap items-center gap-1.5 pointer-events-none">
        {jammedChannel ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-950/80 border border-red-500/50 text-[10px] font-mono text-red-200 backdrop-blur-md">
            <ShieldAlert className="w-3 h-3 text-red-400" />
            {jammedChannel.name}: {jammedChannel.status}
          </div>
        ) : degradedChannel ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-500/50 text-[10px] font-mono text-amber-200 backdrop-blur-md">
            <Radio className="w-3 h-3 text-amber-400" />
            {degradedChannel.name}: DEGRADED ({degradedChannel.delay_sec}s)
          </div>
        ) : null}
      </div>

      {/* Bottom Left AO Tag */}
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#050e20]/80 border border-blue-500/25 backdrop-blur-md text-[10px] font-mono text-slate-300/90 flex items-center gap-2">
        <Crosshair className="w-3 h-3 text-sky-400" />
        AO SENTINEL • SIMULATED GRID • {Math.round(zoom * 100)}%
      </div>

      {/* Right Floating Map Controls (+ / - / Layers) */}
      <div className="absolute bottom-3 right-3 flex flex-col gap-1.5 z-20">
        <div className="flex flex-col rounded-xl overflow-hidden bg-[#061229]/88 border border-blue-500/35 backdrop-blur-md shadow-xl">
          <button
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-blue-500/20 hover:text-white border-b border-blue-500/20 transition cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.2).toFixed(2))))}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-blue-500/20 hover:text-white transition cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={() => setLayersOpen((v) => !v)}
          className={`w-9 h-9 rounded-xl flex items-center justify-center border backdrop-blur-md shadow-xl transition cursor-pointer ${
            layersOpen
              ? 'bg-blue-500/30 border-sky-400/70 text-white'
              : 'bg-[#061229]/88 border-blue-500/35 text-slate-200 hover:bg-blue-500/20 hover:text-white'
          }`}
          title="Map Layers"
        >
          <Layers className="w-4 h-4" />
        </button>

        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            onClick={resetView}
            className="w-9 h-7 rounded-lg bg-[#061229]/88 border border-blue-500/35 text-[9px] font-mono text-sky-300 hover:bg-blue-500/20 transition cursor-pointer"
            title="Reset map view"
          >
            RST
          </button>
        )}
      </div>

      {/* Layers Popover */}
      {layersOpen && (
        <div className="absolute bottom-3 right-14 z-30 w-52 rounded-xl glass-panel-strong p-3 space-y-2 animate-fade-in-up">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-sky-300">
            <span>Map Layers</span>
            <button onClick={() => setLayersOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {([
            { key: 'units', label: 'Unit Markers' },
            { key: 'links', label: 'Comm Links' },
            { key: 'hostileZones', label: 'Hostile / Contested Zone' },
            { key: 'uncertainty', label: 'Uncertainty & Sector Grid' },
            { key: 'radarCones', label: 'Sensor Radar Cones' },
          ] as Array<{ key: keyof LayerState; label: string }>).map((item) => (
            <label key={item.key} className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={layers[item.key]}
                onChange={() => setLayers((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                className="accent-sky-400 w-3.5 h-3.5 rounded"
              />
            </label>
          ))}
        </div>
      )}

      {/* Active Entity Inspection Popover */}
      {activeEntity && (
        <div className="absolute top-3 right-3 z-30 w-64 rounded-xl glass-panel-strong p-3.5 animate-fade-in-up">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5">
              {activeEntity.domain === 'AIR' ? (
                <Plane className="w-3.5 h-3.5 text-sky-400" />
              ) : activeEntity.domain === 'EW' ? (
                <Radar className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="text-xs font-semibold text-white">{activeEntity.title}</span>
            </div>
            <button onClick={() => setActiveEntity(null)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/15 border border-blue-400/30 text-sky-300 mb-1.5">
            {activeEntity.domain} • {activeEntity.status}
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">{activeEntity.detail}</p>
          {activeEntity.reportId && onInspectLineage && (
            <button
              onClick={() => onInspectLineage(activeEntity.reportId!)}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[11px] font-medium hover:bg-cyan-500/25 transition cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" /> Trace Information Lineage
            </button>
          )}
        </div>
      )}
    </div>
  );
};
