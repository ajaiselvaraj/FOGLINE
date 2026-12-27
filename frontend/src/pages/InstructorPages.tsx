import React, { useState, useEffect } from 'react';
import {
  Play, Pause, Square, RotateCcw, Zap, Radio, AlertTriangle, CheckCircle2, ShieldAlert
} from 'lucide-react';
import type { ExerciseState } from '../types/fogline';
import { apiFetch } from '../lib/api';

interface InstructorProps {
  state: ExerciseState;
  onRefresh: () => void;
  onResetDemo: () => void;
}

export const InstructorDashboardPage: React.FC<InstructorProps> = ({ state, onRefresh, onResetDemo }) => {
  const [channel, setChannel] = useState('VHF-TACTICAL');
  const [degType, setDegType] = useState('DELAY');
  const [delaySec, setDelaySec] = useState(30);
  const [dropoutRate, setDropoutRate] = useState(0.5);
  const [adaptiveEw, setAdaptiveEw] = useState<{ enabled: boolean; recommendation: any; reason: string } | null>(null);

  const ex = state.exercise;

  const fetchAdaptive = async () => {
    try {
      const res = await apiFetch<any>(`/exercises/${ex.id}/adaptive-ew`);
      setAdaptiveEw(res);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    fetchAdaptive();
  }, [ex.id, ex.sim_time_sec]);

  const control = async (action: string) => {
    await apiFetch(`/exercises/${ex.id}/control/${action}`, { method: 'POST' });
    onRefresh();
  };

  const injectDegradation = async () => {
    await apiFetch(`/exercises/${ex.id}/degrade`, {
      method: 'POST',
      body: JSON.stringify({
        channel_name: channel,
        degradation_type: degType,
        delay_sec: delaySec,
        dropout_rate: dropoutRate,
        reason: `Instructor injected ${degType} on ${channel}`,
      }),
    });
    onRefresh();
  };

  const triggerEvent = async (eventId: string) => {
    await apiFetch(`/exercises/${ex.id}/events/${eventId}/trigger`, { method: 'POST' });
    onRefresh();
  };

  const toggleAdaptive = async () => {
    await apiFetch(`/exercises/${ex.id}/adaptive-ew/toggle`, { method: 'POST' });
    fetchAdaptive();
    onRefresh();
  };

  const delivered = state.reports.filter((r) => r.status === 'DELIVERED').length;
  const delayed = state.reports.filter((r) => r.status === 'DELAYED').length;
  const dropped = state.reports.filter((r) => r.status === 'DROPPED').length;
  const conflicting = state.reports.filter((r) => r.is_conflicting).length;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#E8EEF7]">Instructor Dashboard — EXCON</h1>
          <p className="text-xs text-[#8998AC] font-mono">
            {state.scenario?.name} • {ex.current_phase}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => control('start')} className="px-3 py-1.5 rounded bg-[#4A8F72] text-[#080D16] text-xs font-semibold flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" /> Start
          </button>
          <button onClick={() => control('pause')} className="px-3 py-1.5 rounded bg-[#C2974C] text-[#080D16] text-xs font-semibold flex items-center gap-1.5">
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
          <button onClick={() => control('resume')} className="px-3 py-1.5 rounded bg-[#5B8DB8] text-[#080D16] text-xs font-semibold flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" /> Resume
          </button>
          <button onClick={() => control('end')} className="px-3 py-1.5 rounded bg-[#B85656] text-[#080D16] text-xs font-semibold flex items-center gap-1.5">
            <Square className="w-3.5 h-3.5" /> End
          </button>
          <button onClick={onResetDemo} className="px-3 py-1.5 rounded bg-[#141F30] border border-slate-700 text-[#E8EEF7] text-xs font-medium flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: 'DURATION', val: `${ex.sim_time_sec}s`, color: 'text-[#5B8DB8]' },
          { label: 'PARTICIPANTS', val: state.sessions.length, color: 'text-[#E8EEF7]' },
          { label: 'DELIVERED', val: delivered, color: 'text-[#4A8F72]' },
          { label: 'DELAYED', val: delayed, color: 'text-[#C2974C]' },
          { label: 'DROPPED', val: dropped, color: 'text-[#B85656]' },
          { label: 'CONFLICTING', val: conflicting, color: 'text-[#C2974C]' },
        ].map((m) => (
          <div key={m.label} className="bg-[#141F30] border border-slate-800 rounded-lg p-3.5">
            <div className="text-[10px] font-mono text-[#8998AC]">{m.label}</div>
            <div className={`text-xl font-bold font-mono mt-1 ${m.color}`}>{m.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Participant Status */}
        <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#8998AC]">Participant Status</h2>
          <div className="space-y-2">
            {state.sessions.map((s) => (
              <div key={s.id} className="p-3 rounded bg-[#101827] border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-[#E8EEF7]">{s.role} COMMANDER</div>
                  <div className="text-[11px] text-[#8998AC] font-mono">
                    Reports: {s.reports_received} • Decisions: {s.decisions_submitted}
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#4A8F72]">
                    <CheckCircle2 className="w-3 h-3" /> ONLINE
                  </span>
                  <div className="text-[11px] font-mono text-[#5B8DB8]">Conf: {s.current_confidence}%</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Degradation Injection */}
        <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#8998AC] flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-[#B85656]" /> Communication Degradation
          </h2>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block text-[#8998AC] mb-1">Channel</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="w-full bg-[#080D16] border border-slate-700 rounded px-2.5 py-1.5 text-[#E8EEF7]">
                {state.channels.map((c) => (
                  <option key={c.id} value={c.name}>{c.name} ({c.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#8998AC] mb-1">Condition</label>
              <select value={degType} onChange={(e) => setDegType(e.target.value)} className="w-full bg-[#080D16] border border-slate-700 rounded px-2.5 py-1.5 text-[#E8EEF7]">
                <option value="DELAY">Message Delay</option>
                <option value="DROPOUT">Message Dropout</option>
                <option value="MANIPULATION">Information Manipulation</option>
                <option value="RECOVERY">Communication Recovery</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[#8998AC] mb-1">Delay (sec)</label>
                <input type="number" value={delaySec} onChange={(e) => setDelaySec(Number(e.target.value))} className="w-full bg-[#080D16] border border-slate-700 rounded px-2.5 py-1.5 text-[#E8EEF7]" />
              </div>
              <div>
                <label className="block text-[#8998AC] mb-1">Dropout (0-1)</label>
                <input type="number" step="0.1" min="0" max="1" value={dropoutRate} onChange={(e) => setDropoutRate(Number(e.target.value))} className="w-full bg-[#080D16] border border-slate-700 rounded px-2.5 py-1.5 text-[#E8EEF7]" />
              </div>
            </div>
            <button onClick={injectDegradation} className="w-full py-2 rounded bg-[#B85656]/20 border border-[#B85656]/50 text-[#B85656] font-semibold hover:bg-[#B85656]/30 transition">
              Apply Degradation
            </button>
          </div>
        </div>

        {/* Adaptive EW Opponent */}
        <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#8998AC] flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-[#C2974C]" /> Adaptive EW Opponent
            </h2>
            <button onClick={toggleAdaptive} className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#080D16] border border-slate-700 text-[#5B8DB8]">
              {ex.adaptive_ew_enabled ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>
          <p className="text-xs text-[#8998AC] leading-relaxed">
            {adaptiveEw?.reason || 'Monitoring channel reliance...'}
          </p>
          {adaptiveEw?.recommendation && (
            <div className="p-3 rounded bg-[#101827] border border-[#C2974C]/30 text-xs space-y-2">
              <div className="font-mono text-[#C2974C]">
                TARGET: {adaptiveEw.recommendation.target_channel} ({adaptiveEw.recommendation.suggested_action})
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/exercises/${ex.id}/degrade`, {
                    method: 'POST',
                    body: JSON.stringify({
                      channel_name: adaptiveEw.recommendation.target_channel,
                      degradation_type: adaptiveEw.recommendation.suggested_action,
                      delay_sec: adaptiveEw.recommendation.delay_sec,
                      dropout_rate: adaptiveEw.recommendation.dropout_rate,
                      reason: adaptiveEw.reason,
                      triggered_by: 'ADAPTIVE_EW',
                    }),
                  });
                  onRefresh();
                }}
                className="w-full py-1.5 rounded bg-[#C2974C] text-[#080D16] font-semibold"
              >
                Execute EW Recommendation
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Scenario Event Injection */}
      <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-[#8998AC] flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-[#5B8DB8]" /> Scenario Event Timeline (Manual or Auto)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.events.map((ev) => (
            <div key={ev.id} className="p-3 rounded bg-[#101827] border border-slate-800 flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#5B8DB8]">{ev.event_code} • T+{ev.sim_time_sec}s</span>
                  <span className={ev.triggered ? 'text-[#4A8F72]' : 'text-[#8998AC]'}>
                    {ev.triggered ? 'TRIGGERED' : 'PENDING'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#E8EEF7] mt-1">{ev.title}</div>
              </div>
              {!ev.triggered && (
                <button
                  onClick={() => triggerEvent(ev.id)}
                  className="px-2.5 py-1 rounded bg-[#5B8DB8]/15 border border-[#5B8DB8]/40 text-[#5B8DB8] text-[11px] font-semibold hover:bg-[#5B8DB8]/25"
                >
                  Trigger Now
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ScenarioConfigPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <div className="p-6 max-w-5xl mx-auto space-y-6">
    <h1 className="text-xl font-bold text-[#E8EEF7]">Scenario Configuration — {state.scenario?.name}</h1>
    <div className="bg-[#141F30] border border-slate-800 rounded-lg p-5 space-y-3">
      <p className="text-sm text-[#8998AC]">{state.scenario?.description}</p>
      <div className="pt-3 border-t border-slate-800">
        <div className="text-xs font-mono text-[#C2974C] mb-2 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" /> GROUND TRUTH STATE (HIDDEN FROM PARTICIPANTS)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {state.scenario?.ground_truth_state &&
            Object.entries(state.scenario.ground_truth_state).map(([k, v]) => (
              <div key={k} className="p-2.5 rounded bg-[#080D16] border border-slate-800 text-xs">
                <span className="font-mono text-[#5B8DB8] uppercase">{k}: </span>
                <span className="text-[#E8EEF7]">{v}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  </div>
);

export const LiveMonitoringPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <div className="p-6 max-w-6xl mx-auto space-y-6">
    <h1 className="text-xl font-bold text-[#E8EEF7]">Live Exercise Monitoring</h1>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
        <h2 className="text-xs font-mono text-[#8998AC] uppercase">Channel Health</h2>
        {state.channels.map((c) => (
          <div key={c.id} className="flex items-center justify-between p-2.5 rounded bg-[#101827] text-xs">
            <span className="font-mono text-[#E8EEF7]">{c.name}</span>
            <span className="font-mono text-[#8998AC]">Delay: {c.delay_sec}s • Drop: {Math.round(c.dropout_rate * 100)}%</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${c.status === 'NOMINAL' ? 'bg-[#4A8F72]/15 text-[#4A8F72]' : 'bg-[#B85656]/15 text-[#B85656]'}`}>
              {c.status}
            </span>
          </div>
        ))}
      </div>
      <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2 max-h-96 overflow-y-auto">
        <h2 className="text-xs font-mono text-[#8998AC] uppercase">All Dispatched Reports</h2>
        {state.reports.map((r) => (
          <div key={r.id} className="p-2.5 rounded bg-[#101827] border border-slate-800 text-xs">
            <div className="flex justify-between font-mono text-[10px]">
              <span className="text-[#5B8DB8]">{r.id} • {r.intended_recipient}</span>
              <span className={r.status === 'DELIVERED' ? 'text-[#4A8F72]' : 'text-[#B85656]'}>{r.status}</span>
            </div>
            <div className="text-[#E8EEF7] font-medium mt-0.5">{r.title}</div>
          </div>
        ))}
      </div>
    </div>
  </div>
);
