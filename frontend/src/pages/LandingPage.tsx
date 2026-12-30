import React from 'react';
import {
  ArrowRight, Play, Shield, Plane, ShieldAlert, Radio,
  GitBranch, BarChart3, History
} from 'lucide-react';
import type { PageId } from '../types/fogline';
import { FogLineLogo } from '../components/TopNav';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
  onStartDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onStartDemo }) => {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Hero */}
      <section className="glass-panel-strong rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
          <div className="flex items-center gap-3">
            <FogLineLogo className="w-11 h-11" />
            <div>
              <div className="text-2xl font-bold text-white tracking-tight leading-none">FogLine 2.0</div>
              <div className="text-[11px] font-mono text-sky-300 uppercase tracking-widest mt-1">
                Multi-Domain Decision Intelligence Trainer
              </div>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.1]">
            Existing exercises largely assume you can believe your screen.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-blue-400 to-cyan-300">
              FogLine trains you for when you can’t.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            An immersive fictional multi-domain training platform for degraded communication environments — modeling delayed reports, packet dropouts, spoofed intelligence, provenance lineage, trust calibration, and counterfactual What-If replay.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => onNavigate('live')}
              className="btn-electric px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              Open Live Command Centre <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onStartDemo}
              className="px-5 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-emerald-300" /> Start 5-Min Live Demo
            </button>
          </div>
        </div>

        {/* Hero Visual Preview */}
        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[420px] border-t lg:border-t-0 lg:border-l border-blue-500/25">
          <img
            src="/assets/tactical-terrain.jpg"
            alt="Operation Sentinel preview"
            className="w-full h-full object-cover brightness-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040c1b] via-[#040c1b]/25 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061329]/75 via-transparent to-transparent" />

          {/* Floating Hero HUD Badges */}
          <div className="absolute top-5 right-5 px-3 py-1.5 rounded-xl bg-red-950/80 border border-red-400/50 text-red-200 text-[11px] font-mono backdrop-blur-md">
            ● VHF-TACTICAL DEGRADED
          </div>
          <div className="absolute bottom-5 left-5 right-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: 'LAND', icon: <Shield className="w-4 h-4 text-emerald-400" />, text: 'Sector North' },
              { label: 'AIR', icon: <Plane className="w-4 h-4 text-sky-400" />, text: 'Corridor Bravo' },
              { label: 'CYBER', icon: <ShieldAlert className="w-4 h-4 text-violet-400" />, text: 'Relay Node 7' },
              { label: 'EW', icon: <Radio className="w-4 h-4 text-amber-400" />, text: 'Spoof Detect' },
            ].map((d) => (
              <div key={d.label} className="rounded-xl bg-[#061329]/85 border border-blue-400/30 backdrop-blur-md px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-white">
                  {d.icon} {d.label}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{d.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Signature Differentiators */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => onNavigate('lineage')}
          className="glass-panel rounded-2xl p-6 text-left hover:border-cyan-400/50 transition group cursor-pointer space-y-2.5"
        >
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center">
            <GitBranch className="w-5 h-5 text-cyan-300" />
          </div>
          <h2 className="text-base font-bold text-white group-hover:text-cyan-200 transition">Information Lineage</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Trace every report from original source through transmission, delay, spoofing injection, delivery, and downstream decision dependency.
          </p>
        </button>

        <button
          onClick={() => onNavigate('analytics')}
          className="glass-panel rounded-2xl p-6 text-left hover:border-sky-400/50 transition group cursor-pointer space-y-2.5"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-sky-300" />
          </div>
          <h2 className="text-base font-bold text-white group-hover:text-sky-200 transition">Trust Calibration</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Measure Brier score, overconfidence, underconfidence, and evidence discrimination strictly against data available at decision time.
          </p>
        </button>

        <button
          onClick={() => onNavigate('replay')}
          className="glass-panel rounded-2xl p-6 text-left hover:border-blue-400/50 transition group cursor-pointer space-y-2.5"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/35 flex items-center justify-center">
            <History className="w-5 h-5 text-blue-300" />
          </div>
          <h2 className="text-base font-bold text-white group-hover:text-blue-200 transition">What-If Replay</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Compare historical decisions against hypothetical verification and recovery scenarios in a read-only counterfactual sandbox.
          </p>
        </button>
      </section>
    </div>
  );
};
