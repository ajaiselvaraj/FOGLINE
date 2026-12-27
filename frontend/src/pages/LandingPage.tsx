import React from 'react';
import { Shield, Radar, Cpu, Radio, ArrowRight, Play, Lock } from 'lucide-react';
import type { PageId } from '../types/fogline';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
  onStartDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onStartDemo }) => {
  const domains = [
    {
      title: 'LAND',
      icon: <Shield className="w-5 h-5 text-[#4A8F72]" />,
      desc: 'Ground maneuver, reconnaissance observations, and sector boundary verification under contested tactical radio.',
      border: 'border-[#4A8F72]/30',
    },
    {
      title: 'AIR',
      icon: <Radar className="w-5 h-5 text-[#5B8DB8]" />,
      desc: 'Airspace corridor monitoring, AWACS track correlation, and SAR sweeps to cross-check surface reports.',
      border: 'border-[#5B8DB8]/30',
    },
    {
      title: 'CYBER',
      icon: <Cpu className="w-5 h-5 text-[#C2974C]" />,
      desc: 'Relay node integrity, authentication telemetry, and distinguishing technical faults from adversary spoofing.',
      border: 'border-[#C2974C]/30',
    },
    {
      title: 'EW',
      icon: <Radio className="w-5 h-5 text-[#B85656]" />,
      desc: 'Simulated electronic warfare degradation, adaptive channel disruption, and information reliability assessment.',
      border: 'border-[#B85656]/30',
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-10">
      <div className="bg-[#101827] border border-slate-800 rounded-xl p-8 md:p-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#5B8DB8]/10 border border-[#5B8DB8]/30 text-[#5B8DB8] text-xs font-mono mb-6">
          MINISTRY OF DEFENCE • MULTI-DOMAIN DECISION TRAINER
        </div>
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-[#E8EEF7] leading-tight max-w-3xl">
          WHEN INFORMATION FAILS, DECISIONS MATTER.
        </h1>
        <p className="mt-4 text-[#8998AC] text-base md:text-lg max-w-2xl leading-relaxed">
          An immersive multi-domain decision-making trainer designed to evaluate trust, coordination and judgment under degraded communication environments.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate('login')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5B8DB8] text-[#080D16] font-semibold text-sm hover:bg-[#5B8DB8]/90 transition"
          >
            Start Exercise <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNavigate('instructor')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#141F30] border border-slate-700 text-[#E8EEF7] font-medium text-sm hover:border-[#5B8DB8]/50 transition"
          >
            <Lock className="w-4 h-4 text-[#5B8DB8]" /> Instructor Login
          </button>
          <button
            onClick={onStartDemo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A8F72]/15 border border-[#4A8F72]/40 text-[#4A8F72] font-medium text-sm hover:bg-[#4A8F72]/25 transition"
          >
            <Play className="w-4 h-4" /> 5-Min Live Demo
          </button>
        </div>
      </div>

      <div>
        <h2 className="text-xs font-mono uppercase tracking-widest text-[#8998AC] mb-4">
          Simulated Operational Domains
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {domains.map((d) => (
            <div key={d.title} className={`bg-[#141F30] border ${d.border} rounded-lg p-5 space-y-3`}>
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-sm text-[#E8EEF7]">{d.title}</span>
                {d.icon}
              </div>
              <p className="text-xs text-[#8998AC] leading-relaxed">{d.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#101827] border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-semibold text-[#E8EEF7] mb-1">Information Lineage</div>
          <p className="text-xs text-[#8998AC] leading-relaxed">
            Trace every report from original sensor through simulated transmission, delay, dropout, or spoofing to final decision dependency.
          </p>
        </div>
        <div className="bg-[#101827] border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-semibold text-[#E8EEF7] mb-1">Trust Calibration</div>
          <p className="text-xs text-[#8998AC] leading-relaxed">
            Measure Brier score, overconfidence, underconfidence, and evidence discrimination strictly against information available at decision time.
          </p>
        </div>
        <div className="bg-[#101827] border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-semibold text-[#E8EEF7] mb-1">What-If Counterfactual Replay</div>
          <p className="text-xs text-[#8998AC] leading-relaxed">
            Compare actual exercise outcomes against hypothetical scenarios where verification arrived or communications were restored.
          </p>
        </div>
      </div>
    </div>
  );
};
