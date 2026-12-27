import React from 'react';
import {
  Shield, Radio, GitBranch, Target, BarChart3, History,
  Sliders, Users, Activity, FileText, LogIn, Compass
} from 'lucide-react';
import type { Account, PageId } from '../types/fogline';

interface SidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  account: Account | null;
  simTimeSec: number;
  simStatus: string;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ReactNode }> = [
  { id: 'landing', label: 'Overview', icon: <Compass className="w-4 h-4" /> },
  { id: 'login', label: 'Role Selection', icon: <LogIn className="w-4 h-4" /> },
  { id: 'instructor', label: 'Instructor HQ', icon: <Sliders className="w-4 h-4" /> },
  { id: 'scenario', label: 'Scenario Config', icon: <Shield className="w-4 h-4" /> },
  { id: 'command', label: 'Command Interface', icon: <Target className="w-4 h-4" /> },
  { id: 'comms', label: 'Comms Center', icon: <Radio className="w-4 h-4" /> },
  { id: 'decision', label: 'Decision Panel', icon: <FileText className="w-4 h-4" /> },
  { id: 'lineage', label: 'Info Lineage', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'monitoring', label: 'Live Monitoring', icon: <Activity className="w-4 h-4" /> },
  { id: 'aar', label: 'After Action Review', icon: <Users className="w-4 h-4" /> },
  { id: 'replay', label: 'What-If Replay', icon: <History className="w-4 h-4" /> },
  { id: 'analytics', label: 'Trust Analytics', icon: <BarChart3 className="w-4 h-4" /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  account,
  simTimeSec,
  simStatus,
}) => {
  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `T+${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <aside className="w-60 shrink-0 bg-[#101827] border-r border-slate-800/80 flex flex-col h-screen sticky top-0">
      <div className="p-4 border-b border-slate-800/80 flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-[#5B8DB8]/15 border border-[#5B8DB8]/40 flex items-center justify-center">
          <Shield className="w-4 h-4 text-[#5B8DB8]" />
        </div>
        <div>
          <div className="font-semibold tracking-wider text-sm text-[#E8EEF7]">FOGLINE</div>
          <div className="text-[10px] tracking-widest text-[#8998AC] uppercase">MoD Decision Trainer</div>
        </div>
      </div>

      <div className="px-4 py-3 border-b border-slate-800/80 bg-[#080D16]/50">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-[#8998AC]">SIM CLOCK</span>
          <span className="font-mono text-[#5B8DB8] font-semibold">{formatTime(simTimeSec)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#8998AC]">STATUS</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
              simStatus === 'RUNNING'
                ? 'bg-[#4A8F72]/15 text-[#4A8F72]'
                : simStatus === 'PAUSED'
                ? 'bg-[#C2974C]/15 text-[#C2974C]'
                : 'bg-slate-700/40 text-[#8998AC]'
            }`}
          >
            {simStatus}
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#5B8DB8]/15 text-[#5B8DB8] border border-[#5B8DB8]/30'
                  : 'text-[#8998AC] hover:text-[#E8EEF7] hover:bg-[#141F30]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 bg-[#080D16]/60">
        {account ? (
          <div className="text-xs">
            <div className="text-[#E8EEF7] font-medium truncate">{account.display_name}</div>
            <div className="text-[#5B8DB8] font-mono text-[11px]">{account.role} • {account.callsign}</div>
          </div>
        ) : (
          <div className="text-xs text-[#8998AC]">No role selected</div>
        )}
      </div>
    </aside>
  );
};
