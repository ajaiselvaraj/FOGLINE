import React, { useState } from 'react';
import {
  Crosshair, ShieldCheck, BarChart3, Settings, Users,
  GitBranch, History, Menu, X, Compass, LogOut, Radio
} from 'lucide-react';
import type { Account, PageId } from '../types/fogline';
import { formatClock, getInitials } from '../lib/api';

interface TopNavProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  account: Account;
  accounts: Account[];
  onSwitchAccount: (acc: Account) => void;
  simTimeSec: number;
  simStatus: string;
  onlineCount: number;
  backendOnline: boolean;
  onOpenComms: () => void;
}

const PRIMARY_TABS: Array<{ id: PageId; label: string; icon: React.ReactNode }> = [
  { id: 'live', label: 'Live Exercise', icon: <Crosshair className="w-4 h-4" /> },
  { id: 'aar', label: 'AAR', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

export const FogLineLogo: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="fl-left" x1="10" y1="6" x2="20" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
      <linearGradient id="fl-right" x1="30" y1="6" x2="20" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#0EA5E9" />
      </linearGradient>
      <filter id="fl-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    <g filter="url(#fl-glow)">
      <path d="M20 4L5 34L15.2 28.4L20 15.8L20 4Z" fill="url(#fl-left)" />
      <path d="M20 4L35 34L24.8 28.4L20 15.8L20 4Z" fill="url(#fl-right)" />
      <path d="M20 20L14.5 31L20 28.2L25.5 31L20 20Z" fill="#040B18" opacity="0.85" />
    </g>
  </svg>
);

export const TopNav: React.FC<TopNavProps> = ({
  currentPage,
  onNavigate,
  account,
  accounts,
  onSwitchAccount,
  simTimeSec,
  simStatus,
  onlineCount,
  backendOnline,
  onOpenComms,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLiveGroup = currentPage === 'live' || currentPage === 'command' || currentPage === 'lineage' || currentPage === 'replay' || currentPage === 'comms';

  const statusDotClass =
    simStatus === 'RUNNING'
      ? 'bg-emerald-400 shadow-[0_0_10px_#10b981]'
      : simStatus === 'PAUSED'
      ? 'bg-amber-400 shadow-[0_0_10px_#f59e0b]'
      : simStatus === 'ENDED'
      ? 'bg-rose-400 shadow-[0_0_10px_#ef4444]'
      : 'bg-sky-400 shadow-[0_0_10px_#38bdf8]';

  const statusLabel =
    simStatus === 'RUNNING'
      ? 'Session Active'
      : simStatus === 'PAUSED'
      ? 'Session Paused'
      : simStatus === 'ENDED'
      ? 'Session Ended'
      : 'Ready to Launch';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-blue-500/20 bg-[#040a16]/90 backdrop-blur-xl">
      <div className="max-w-[1920px] mx-auto px-3 sm:px-5 h-[68px] flex items-center justify-between gap-3">
        {/* Left: Brand */}
        <button
          onClick={() => onNavigate('live')}
          className="flex items-center gap-2.5 text-left shrink-0 group focus:outline-none"
          title="Return to Live Exercise Command Centre"
        >
          <FogLineLogo className="w-9 h-9 transition-transform group-hover:scale-105" />
          <div className="leading-tight">
            <div className="text-[22px] font-bold tracking-tight text-white flex items-center gap-2">
              FogLine
              {!backendOnline && (
                <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-300">
                  Preview
                </span>
              )}
            </div>
            <div className="hidden sm:block text-[11px] text-slate-400 tracking-wide -mt-0.5">
              Decision-Making Under Information Uncertainty
            </div>
          </div>
        </button>

        {/* Center: Primary Navigation Tabs */}
        <nav className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-[#071124]/85 border border-blue-500/25 shadow-[inset_0_1px_0_rgba(125,211,252,0.08)]">
          {PRIMARY_TABS.map((tab) => {
            const active =
              tab.id === 'live'
                ? isLiveGroup
                : tab.id === 'settings'
                ? currentPage === 'settings' || currentPage === 'instructor' || currentPage === 'scenario' || currentPage === 'monitoring'
                : currentPage === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'text-white bg-gradient-to-b from-blue-500/30 to-blue-700/25 border border-sky-400/60 shadow-[0_0_18px_-4px_rgba(56,189,248,0.55),inset_0_1px_0_rgba(186,230,253,0.28)]'
                    : 'text-slate-300/85 hover:text-white hover:bg-blue-500/10 border border-transparent'
                }`}
              >
                <span className={active ? 'text-sky-300' : 'text-slate-400'}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Session Status + Team Alpha + Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Quick access pills on xl */}
          <div className="hidden xl:flex items-center gap-1.5 mr-1">
            <button
              onClick={() => onNavigate('lineage')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition flex items-center gap-1.5 cursor-pointer ${
                currentPage === 'lineage'
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-blue-500/20 bg-[#08142b]/80 text-slate-300 hover:border-sky-400/40 hover:text-white'
              }`}
              title="Open Information Lineage Explorer"
            >
              <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
              Lineage
            </button>
            <button
              onClick={() => onNavigate('replay')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition flex items-center gap-1.5 cursor-pointer ${
                currentPage === 'replay'
                  ? 'border-blue-400/60 bg-blue-500/15 text-blue-200'
                  : 'border-blue-500/20 bg-[#08142b]/80 text-slate-300 hover:border-sky-400/40 hover:text-white'
              }`}
              title="Open What-If Counterfactual Replay"
            >
              <History className="w-3.5 h-3.5 text-blue-400" />
              Replay
            </button>
          </div>

          {/* Session Timer */}
          <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#071329]/85 border border-blue-500/25">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass} ${simStatus === 'RUNNING' ? 'animate-pulse' : ''}`} />
            <div className="leading-tight">
              <div className="text-[10px] text-slate-400 font-medium">{statusLabel}</div>
              <div className="text-[14px] font-mono font-bold text-white tracking-wider">
                {formatClock(simTimeSec)}
              </div>
            </div>
          </div>

          {/* Team Alpha Button */}
          <button
            onClick={onOpenComms}
            className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-[#071329]/85 border border-blue-500/25 hover:border-sky-400/50 transition text-[13px] font-medium text-slate-100 cursor-pointer"
            title="Open Team Alpha coordination & comms"
          >
            <Users className="w-4 h-4 text-sky-400" />
            <span>Team Alpha</span>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 rounded">
              {onlineCount}
            </span>
          </button>

          {/* Profile / Role Switcher */}
          <div className="relative">
            <button
              onClick={() => setProfileOpen((v) => !v)}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-blue-500/30 to-slate-900 border border-sky-400/50 flex items-center justify-center text-xs font-bold tracking-wider text-white shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)] hover:border-sky-300 transition cursor-pointer"
              title={`${account.display_name} (${account.role})`}
            >
              {getInitials(account.display_name)}
            </button>
            {profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 rounded-xl glass-panel-strong p-3 z-50 animate-fade-in-up">
                  <div className="pb-2.5 mb-2.5 border-b border-blue-500/20">
                    <div className="text-xs font-semibold text-white">{account.display_name}</div>
                    <div className="text-[11px] font-mono text-sky-400">
                      {account.role} • {account.callsign}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                    Switch Exercise Role
                  </div>
                  <div className="space-y-1">
                    {accounts.map((acc) => {
                      const selected = acc.id === account.id;
                      return (
                        <button
                          key={acc.id}
                          onClick={() => {
                            onSwitchAccount(acc);
                            setProfileOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition flex items-center justify-between cursor-pointer ${
                            selected
                              ? 'bg-blue-500/20 border border-sky-400/50 text-white'
                              : 'hover:bg-blue-500/10 border border-transparent text-slate-300'
                          }`}
                        >
                          <div>
                            <div className="font-medium">{acc.display_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{acc.role} • {acc.callsign}</div>
                          </div>
                          {selected && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 pt-2.5 border-t border-blue-500/20 flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        onNavigate('landing');
                        setProfileOpen(false);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] text-slate-300 hover:text-white bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/50 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" /> Mission Brief
                    </button>
                    <button
                      onClick={() => {
                        onNavigate('settings');
                        setProfileOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-sky-300 hover:text-white bg-blue-500/15 border border-blue-500/30 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" /> EXCON
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden w-10 h-10 rounded-xl bg-[#071329]/85 border border-blue-500/25 flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-blue-500/20 bg-[#050c1b]/95 backdrop-blur-xl px-4 py-3 space-y-2 animate-fade-in-up">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-blue-500/15">
            <span className="flex items-center gap-2 text-slate-300">
              <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
              {statusLabel}
            </span>
            <span className="font-mono font-bold text-white">{formatClock(simTimeSec)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              ...PRIMARY_TABS,
              { id: 'lineage' as PageId, label: 'Info Lineage', icon: <GitBranch className="w-4 h-4" /> },
              { id: 'replay' as PageId, label: 'What-If Replay', icon: <History className="w-4 h-4" /> },
              { id: 'comms' as PageId, label: 'Team Comms', icon: <Radio className="w-4 h-4" /> },
              { id: 'landing' as PageId, label: 'Mission Brief', icon: <Compass className="w-4 h-4" /> },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border ${
                  currentPage === item.id
                    ? 'bg-blue-500/20 border-sky-400/50 text-white'
                    : 'bg-[#08152d]/80 border-blue-500/15 text-slate-300'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
