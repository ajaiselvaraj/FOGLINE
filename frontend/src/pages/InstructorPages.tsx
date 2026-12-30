import React, { useState, useEffect } from 'react';
import {
  Play, Pause, Square, RotateCcw, Zap, Radio, AlertTriangle,
  CheckCircle2, ShieldAlert, Settings, Users, Lock
} from 'lucide-react';
import type { Account, ExerciseState } from '../types/fogline';
import { apiFetch, API_BASE } from '../lib/api';

interface InstructorProps {
  state: ExerciseState;
  account?: Account;
  accounts?: Account[];
  onSwitchAccount?: (acc: Account) => void;
  onRefresh: () => void;
  onResetDemo: () => void;
}

export const InstructorDashboardPage: React.FC<InstructorProps> = ({
  state,
  account,
  accounts = [],
  onSwitchAccount,
  onRefresh,
  onResetDemo,
}) => {
  const [channel, setChannel] = useState('VHF-TACTICAL');
  const [degType, setDegType] = useState('DELAY');
  const [delaySec, setDelaySec] = useState(30);
  const [dropoutRate, setDropoutRate] = useState(0.5);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [adaptiveEw, setAdaptiveEw] = useState<{
    enabled: boolean;
    recommendation: { target_channel: string; suggested_action: string; delay_sec: number; dropout_rate: number } | null;
    reason: string;
  } | null>(null);

  const ex = state.exercise;
  const isInstructor = !account || account.role === 'INSTRUCTOR';

  const fetchAdaptive = async () => {
    try {
      const res = await apiFetch<NonNullable<typeof adaptiveEw>>(`/exercises/${ex.id}/adaptive-ew`);
      setAdaptiveEw(res);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    fetchAdaptive();
  }, [ex.id, ex.sim_time_sec]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);

  const control = async (action: string) => {
    setBusy(action);
    try {
      await apiFetch(`/exercises/${ex.id}/control/${action}`, { method: 'POST' });
      setMsg(`Exercise state updated: ${action.toUpperCase()}`);
      onRefresh();
    } finally {
      setBusy(null);
    }
  };

  const injectDegradation = async () => {
    setBusy('degrade');
    try {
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
      setMsg(`Applied ${degType} to ${channel}`);
      onRefresh();
    } finally {
      setBusy(null);
    }
  };

  const triggerEvent = async (eventId: string, code: string) => {
    setBusy(eventId);
    try {
      await apiFetch(`/exercises/${ex.id}/events/${eventId}/trigger`, { method: 'POST' });
      setMsg(`Triggered event ${code}`);
      onRefresh();
    } finally {
      setBusy(null);
    }
  };

  const toggleAdaptive = async () => {
    await apiFetch(`/exercises/${ex.id}/adaptive-ew/toggle`, { method: 'POST' });
    fetchAdaptive();
    onRefresh();
  };

  const loadShowcaseWave = async () => {
    setBusy('showcase');
    try {
      await apiFetch(`/exercises/${ex.id}/control/demo`, { method: 'POST' });
      const pending = state.events.filter((ev) => ['EVT-01', 'EVT-02', 'EVT-03', 'EVT-04'].includes(ev.event_code) && !ev.triggered);
      for (const ev of pending) {
        await apiFetch(`/exercises/${ex.id}/events/${ev.id}/trigger`, { method: 'POST' });
      }
      await apiFetch(`/exercises/${ex.id}/degrade`, {
        method: 'POST',
        body: JSON.stringify({
          channel_name: 'VHF-TACTICAL',
          degradation_type: 'DELAY',
          delay_sec: 45,
          dropout_rate: 0.0,
          reason: 'Simulated EW interference on Sector C3 (VHF-TACTICAL)',
        }),
      });
      setMsg('Loaded showcase wave: 4 multi-domain events + 45s VHF-TACTICAL delay.');
      onRefresh();
    } finally {
      setBusy(null);
    }
  };

  const delivered = state.reports.filter((r) => r.status === 'DELIVERED').length;
  const delayed = state.reports.filter((r) => r.status === 'DELAYED').length;
  const dropped = state.reports.filter((r) => r.status === 'DROPPED').length;
  const conflicting = state.reports.filter((r) => r.is_conflicting).length;

  return (
    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-sky-300 mb-1">
            <Settings className="w-3.5 h-3.5" /> Exercise Control (EXCON) & Scenario Settings
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Settings & Simulation Control</h1>
          <p className="text-xs font-mono text-slate-400 mt-0.5">
            {state.scenario?.name || 'OPERATION SENTINEL'} • {ex.current_phase} • API: {API_BASE}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => control('start')}
            disabled={busy === 'start'}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/90 hover:bg-emerald-400 text-[#03120b] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Start
          </button>
          <button
            onClick={() => control('pause')}
            disabled={busy === 'pause'}
            className="px-3.5 py-2 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-[#181002] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
          <button
            onClick={() => control('resume')}
            disabled={busy === 'resume'}
            className="px-3.5 py-2 rounded-xl bg-sky-500/90 hover:bg-sky-400 text-[#04111f] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Resume
          </button>
          <button
            onClick={() => control('end')}
            disabled={busy === 'end'}
            className="px-3.5 py-2 rounded-xl bg-red-500/90 hover:bg-red-400 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" /> End
          </button>
          <button
            onClick={loadShowcaseWave}
            disabled={busy === 'showcase'}
            className="btn-electric px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Zap className="w-3.5 h-3.5" /> {busy === 'showcase' ? 'Loading...' : 'Load Showcase Wave'}
          </button>
          <button
            onClick={onResetDemo}
            className="px-3.5 py-2 rounded-xl glass-subcard text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" /> Reset Demo
          </button>
        </div>
      </div>

      {msg && (
        <div className="px-4 py-2 rounded-xl bg-emerald-950/60 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2 animate-fade-in-up">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {msg}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: 'DURATION', val: `${ex.sim_time_sec}s`, color: 'text-sky-300' },
          { label: 'PARTICIPANTS', val: state.sessions.length, color: 'text-white' },
          { label: 'DELIVERED', val: delivered, color: 'text-emerald-400' },
          { label: 'DELAYED', val: delayed, color: 'text-amber-400' },
          { label: 'DROPPED', val: dropped, color: 'text-red-400' },
          { label: 'CONFLICTING', val: conflicting, color: 'text-violet-400' },
        ].map((m) => (
          <div key={m.label} className="glass-panel rounded-2xl p-3.5">
            <div className="text-[10px] font-mono text-slate-400">{m.label}</div>
            <div className={`text-2xl font-bold font-mono mt-1 ${m.color}`}>{m.val}</div>
          </div>
        ))}
      </div>

      {/* Role Switcher + Comms Degradation + Adaptive EW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Participant / Role Switcher */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" /> Participant Roles & Access
          </h2>
          <div className="space-y-2">
            {(accounts.length > 0 ? accounts : []).map((acc) => {
              const sess = state.sessions.find((s) => s.role === acc.role);
              const selected = account?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  onClick={() => onSwitchAccount && onSwitchAccount(acc)}
                  className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                    selected ? 'glass-subcard-active' : 'glass-subcard'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-white">{acc.display_name}</div>
                    <div className="text-[10.5px] font-mono text-sky-300">
                      {acc.role} • {acc.callsign}
                    </div>
                    {sess && (
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        Reports: {sess.reports_received} • Decisions: {sess.decisions_submitted}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" /> {selected ? 'ACTIVE' : 'ONLINE'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Degradation Injection */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Radio className="w-4 h-4 text-red-400" /> Communication Degradation
          </h2>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
              >
                {state.channels.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Condition</label>
              <select
                value={degType}
                onChange={(e) => setDegType(e.target.value)}
                className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
              >
                <option value="DELAY">Message Delay</option>
                <option value="DROPOUT">Message Dropout</option>
                <option value="MANIPULATION">Information Manipulation</option>
                <option value="RECOVERY">Communication Recovery</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-400 mb-1">Delay (sec)</label>
                <input
                  type="number"
                  value={delaySec}
                  onChange={(e) => setDelaySec(Number(e.target.value))}
                  className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Dropout (0–1)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="1"
                  value={dropoutRate}
                  onChange={(e) => setDropoutRate(Number(e.target.value))}
                  className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>
            <button
              onClick={injectDegradation}
              disabled={busy === 'degrade'}
              className="w-full py-2.5 rounded-xl bg-red-500/20 border border-red-400/50 text-red-200 font-semibold hover:bg-red-500/30 transition cursor-pointer"
            >
              Apply Degradation
            </button>
          </div>
        </div>

        {/* Adaptive EW Opponent */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" /> Adaptive EW Opponent
            </h2>
            <button
              onClick={toggleAdaptive}
              className={`text-[10px] font-mono px-2.5 py-1 rounded-lg border cursor-pointer ${
                ex.adaptive_ew_enabled
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-slate-700/30 border-slate-600 text-slate-400'
              }`}
            >
              {ex.adaptive_ew_enabled ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {adaptiveEw?.reason || 'Monitoring channel traffic for single-channel over-reliance...'}
          </p>
          {adaptiveEw?.recommendation && (
            <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-400/40 text-xs space-y-2.5">
              <div className="font-mono text-amber-300 font-semibold">
                TARGET: {adaptiveEw.recommendation.target_channel} ({adaptiveEw.recommendation.suggested_action})
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/exercises/${ex.id}/degrade`, {
                    method: 'POST',
                    body: JSON.stringify({
                      channel_name: adaptiveEw.recommendation!.target_channel,
                      degradation_type: adaptiveEw.recommendation!.suggested_action,
                      delay_sec: adaptiveEw.recommendation!.delay_sec,
                      dropout_rate: adaptiveEw.recommendation!.dropout_rate,
                      reason: adaptiveEw.reason,
                      triggered_by: 'ADAPTIVE_EW',
                    }),
                  });
                  setMsg(`Executed Adaptive EW recommendation on ${adaptiveEw.recommendation!.target_channel}`);
                  onRefresh();
                }}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#181002] font-bold transition cursor-pointer"
              >
                Execute EW Recommendation
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Deterministic Scenario Event Timeline */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Zap className="w-4 h-4 text-sky-400" /> Deterministic Scenario Event Timeline (Manual or Auto)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.events.map((ev) => (
            <div
              key={ev.id}
              className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                ev.triggered
                  ? 'bg-emerald-950/25 border-emerald-500/35'
                  : 'bg-[#071329] border-blue-500/20'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[10.5px] font-mono">
                  <span className="text-sky-300 font-semibold">
                    {ev.event_code} • T+{ev.sim_time_sec}s • {ev.domain}
                  </span>
                  <span className={ev.triggered ? 'text-emerald-400' : 'text-slate-400'}>
                    {ev.triggered ? 'TRIGGERED' : 'PENDING'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white mt-1">{ev.title}</div>
                {isInstructor && (
                  <div className="text-[10.5px] text-slate-400 mt-1 line-clamp-2">
                    {ev.ground_truth_fact}
                  </div>
                )}
              </div>
              {!ev.triggered && (
                <button
                  onClick={() => triggerEvent(ev.id, ev.event_code)}
                  disabled={busy === ev.id}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/20 border border-sky-400/45 text-sky-200 text-[11px] font-semibold hover:bg-blue-500/30 transition cursor-pointer"
                >
                  Trigger Now
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Ground Truth (Instructor-restricted) */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
            {isInstructor ? <AlertTriangle className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            Scenario Ground Truth State
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
            {isInstructor ? 'EXCON VISIBLE' : 'RESTRICTED TO INSTRUCTOR'}
          </span>
        </div>
        {isInstructor ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {state.scenario?.ground_truth_state &&
              Object.entries(state.scenario.ground_truth_state).map(([k, v]) => (
                <div key={k} className="p-3 rounded-xl bg-[#071329] border border-blue-500/20 text-xs">
                  <span className="font-mono text-sky-300 uppercase">{k.replace(/_/g, ' ')}: </span>
                  <span className="text-slate-100">{v}</span>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-xs text-slate-400">
            Ground truth is hidden while viewing as a participant role ({account?.role}) to preserve realistic decision-making under uncertainty. Switch to <strong className="text-white">Brig. M. Thorne (INSTRUCTOR)</strong> above to inspect EXCON ground truth.
          </div>
        )}
      </div>
    </div>
  );
};

export const ScenarioConfigPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <InstructorDashboardPage state={state} onRefresh={() => {}} onResetDemo={() => {}} />
);

export const LiveMonitoringPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <InstructorDashboardPage state={state} onRefresh={() => {}} onResetDemo={() => {}} />
);
