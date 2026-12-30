import React, { useState, useEffect, useMemo } from 'react';
import {
  GitBranch, Download, History, BarChart3, ArrowRight, ArrowLeft,
  ShieldAlert, CheckCircle2, AlertTriangle, Radio, Clock, FileText,
  Users, Eye, Sparkles, Info
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  Cell, ScatterChart, Scatter, ZAxis, ReferenceLine, PieChart, Pie
} from 'recharts';
import { jsPDF } from 'jspdf';
import type { ExerciseState, LineageResponse, AARSummary, ReplayResponse, PageId } from '../types/fogline';
import { apiFetch, formatClock } from '../lib/api';

const JOURNEY_STEPS = [
  { key: 'ORIGINAL_SOURCE', label: 'Original Source' },
  { key: 'REPORT_CREATION', label: 'Report Generation' },
  { key: 'SIMULATED_TRANSMISSION', label: 'Transmission' },
  { key: 'DELAY_DROPOUT_MODIFICATION', label: 'Comm Disruption' },
  { key: 'RECIPIENT_DELIVERY', label: 'Delivery' },
  { key: 'PARTICIPANT_ASSESSMENT', label: 'Interpretation' },
  { key: 'DECISION_DEPENDENCY', label: 'Decision Dependency' },
];

export const LineagePage: React.FC<{
  state: ExerciseState;
  initialReportId?: string | null;
  onNavigate?: (page: PageId) => void;
}> = ({ state, initialReportId, onNavigate }) => {
  const [selectedId, setSelectedId] = useState<string>(initialReportId || state.reports[0]?.id || '');
  const [lineage, setLineage] = useState<LineageResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const inspect = async (id: string) => {
    setSelectedId(id);
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiFetch<LineageResponse>(`/reports/${id}/lineage`);
      setLineage(res);
    } catch {
      setLineage(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = initialReportId || (selectedId ? selectedId : state.reports[0]?.id);
    if (target) inspect(target);
  }, [initialReportId, state.reports.length]);

  const stageMap = useMemo(() => {
    const map = new Map<string, LineageResponse['stages']>();
    lineage?.stages.forEach((s) => {
      const arr = map.get(s.stage) || [];
      arr.push(s);
      map.set(s.stage, arr);
    });
    return map;
  }, [lineage]);

  const delaySec = lineage
    ? Math.max(0, lineage.report.deliver_at_sim_sec - lineage.report.created_sim_sec)
    : 0;

  return (
    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-cyan-300 mb-1">
            <GitBranch className="w-3.5 h-3.5" /> Signature Innovation • Provenance Traceability
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Information Lineage Explorer</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Trace how every intelligence report originated, degraded in transit, and influenced commander decisions.
          </p>
        </div>
        {onNavigate && (
          <button
            onClick={() => onNavigate('live')}
            className="px-3.5 py-2 rounded-xl glass-subcard text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Live Exercise
          </button>
        )}
      </div>

      {/* Visual Journey Node Pipeline */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 overflow-x-auto">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-3">
          End-to-End Provenance Pipeline
        </div>
        <div className="flex items-center gap-2 min-w-[820px]">
          {JOURNEY_STEPS.map((step, idx) => {
            const matched = stageMap.get(step.key) || [];
            const active = matched.length > 0;
            const isDisruption = step.key === 'DELAY_DROPOUT_MODIFICATION' && active;
            const isMisleadingNode = step.key === 'ORIGINAL_SOURCE' && lineage?.report.is_misleading;

            return (
              <React.Fragment key={step.key}>
                <div
                  className={`flex-1 rounded-xl p-3 border transition-all ${
                    isDisruption || isMisleadingNode
                      ? 'bg-red-950/55 border-red-400/60 shadow-[0_0_20px_-6px_rgba(239,68,68,0.65)]'
                      : active
                      ? 'bg-blue-600/20 border-sky-400/60 shadow-[0_0_18px_-6px_rgba(56,189,248,0.55)]'
                      : 'bg-[#071226]/70 border-blue-500/15 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[9.5px] font-mono text-slate-400">0{idx + 1}</span>
                    {isDisruption || isMisleadingNode ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                    ) : active ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-600" />
                    )}
                  </div>
                  <div className={`text-[11.5px] font-semibold leading-tight ${active ? 'text-white' : 'text-slate-400'}`}>
                    {step.label}
                  </div>
                  <div className="text-[9.5px] font-mono text-slate-400 mt-1 truncate">
                    {active ? `T+${matched[0].sim_time_sec}s` : 'Not reached'}
                  </div>
                </div>
                {idx < JOURNEY_STEPS.length - 1 && (
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-sky-400' : 'text-slate-700'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Main Split: Report Selector + Detailed Provenance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 glass-panel rounded-2xl p-4 flex flex-col max-h-[560px]">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-blue-500/20">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
              Exercise Reports ({state.reports.length})
            </span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {state.reports.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-400">
                No intelligence reports dispatched yet. Start the exercise or trigger an event in Settings.
              </div>
            ) : (
              state.reports.map((r) => {
                const isSel = selectedId === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => inspect(r.id)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      isSel ? 'glass-subcard-active' : 'glass-subcard'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className="text-sky-300 font-semibold">{r.id} • {r.domain}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          r.is_misleading
                            ? 'bg-red-500/20 border-red-400/40 text-red-300'
                            : r.is_conflicting
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                            : r.status === 'DROPPED'
                            ? 'bg-red-500/20 border-red-400/40 text-red-300'
                            : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                        }`}
                      >
                        {r.status === 'DROPPED' ? 'DROPPED' : r.reliability_label}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white line-clamp-2">{r.title}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-1">
                      {r.original_source} → {r.channel_name}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 glass-panel rounded-2xl p-5 space-y-5">
          {loading ? (
            <div className="py-20 text-center text-xs font-mono text-sky-300">Loading lineage graph...</div>
          ) : !lineage ? (
            <div className="py-20 text-center space-y-2">
              <GitBranch className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-sm font-medium text-slate-300">Select a report to trace its full lineage</div>
              <p className="text-xs text-slate-500">Every transformation, delay, spoof flag, and decision dependency is recorded.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-blue-500/20">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 border border-sky-400/35 text-sky-300">
                      {lineage.report.id}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{lineage.report.domain}</span>
                  </div>
                  <h2 className="text-base font-bold text-white">{lineage.report.title}</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {lineage.report.is_misleading && (
                    <span className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-400/45 text-red-200 text-[11px] font-mono font-semibold flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> SPOOFED / MISLEADING
                    </span>
                  )}
                  {lineage.report.is_conflicting && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[11px] font-mono font-semibold">
                      CONFLICTING
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-[#08152d] border border-blue-500/30 text-sky-200 text-[11px] font-mono">
                    {lineage.report.status}
                  </span>
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-[#071329] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">ORIGINAL SOURCE</div>
                  <div className="text-xs font-mono font-semibold text-white mt-1 truncate">{lineage.report.original_source}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#071329] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">CHANNEL</div>
                  <div className="text-xs font-mono font-semibold text-sky-300 mt-1">{lineage.report.channel_name}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#071329] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">DELIVERY DELAY</div>
                  <div className={`text-xs font-mono font-semibold mt-1 ${delaySec > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                    {delaySec > 0 ? `+${delaySec}s delayed` : 'Immediate (0s)'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#071329] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">RECIPIENT</div>
                  <div className="text-xs font-mono font-semibold text-white mt-1">
                    {lineage.report.intended_recipient}
                    {lineage.report.status === 'DROPPED' ? ' (Not delivered)' : ''}
                  </div>
                </div>
              </div>

              {/* Stage-by-stage Timeline */}
              <div>
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-3">
                  Recorded Provenance Log
                </h3>
                <div className="space-y-2.5 border-l-2 border-blue-500/30 pl-4 ml-2">
                  {lineage.stages.map((st) => {
                    const isAlert = st.stage.includes('DELAY_DROPOUT_MODIFICATION');
                    return (
                      <div key={st.id} className="relative">
                        <span
                          className={`absolute -left-[23px] top-3 w-3 h-3 rounded-full border-2 border-[#040b18] ${
                            isAlert ? 'bg-red-400 shadow-[0_0_10px_#ef4444]' : 'bg-sky-400 shadow-[0_0_10px_#38bdf8]'
                          }`}
                        />
                        <div
                          className={`p-3 rounded-xl border text-xs ${
                            isAlert
                              ? 'bg-red-950/35 border-red-500/40'
                              : 'bg-[#08152d]/80 border-blue-500/20'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] mb-0.5">
                            <span className={isAlert ? 'text-red-300 font-semibold' : 'text-sky-300 font-semibold'}>
                              {st.stage}
                            </span>
                            <span className="text-slate-400">T+{st.sim_time_sec}s</span>
                          </div>
                          <div className="text-slate-100">{st.detail}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Decisions Influenced */}
              <div className="pt-2 border-t border-blue-500/20">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Downstream Decisions Influenced ({lineage.referenced_by_decisions.length})
                </h3>
                {lineage.referenced_by_decisions.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    No participant decision has cited this report as evidence yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {lineage.referenced_by_decisions.map((d) => (
                      <div key={d.id} className="p-3 rounded-xl bg-blue-950/40 border border-sky-400/35 text-xs">
                        <div className="flex justify-between font-mono text-[10px] text-sky-300">
                          <span>{d.role} • {d.id}</span>
                          <span>Conf: {d.confidence}%</span>
                        </div>
                        <div className="text-white font-semibold mt-1">{d.action_taken}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const ReplayPage: React.FC<{
  state: ExerciseState;
  onNavigate?: (page: PageId) => void;
}> = ({ state, onNavigate }) => {
  const [decisionId, setDecisionId] = useState(state.decisions[0]?.id || '');
  const [condition, setCondition] = useState('verification_delivered');
  const [replay, setReplay] = useState<ReplayResponse | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!decisionId && state.decisions[0]?.id) {
      setDecisionId(state.decisions[0].id);
    }
  }, [state.decisions, decisionId]);

  const runReplay = async () => {
    if (!decisionId) return;
    setRunning(true);
    try {
      const res = await apiFetch<ReplayResponse>(`/exercises/${state.exercise.id}/replay`, {
        method: 'POST',
        body: JSON.stringify({ decision_id: decisionId, condition }),
      });
      setReplay(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-sky-300 mb-1">
            <History className="w-3.5 h-3.5" /> Counterfactual Analysis Engine
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">What-If Replay</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Compare original decisions against hypothetical verification and recovery conditions without altering historical records.
          </p>
        </div>
        {onNavigate && (
          <button
            onClick={() => onNavigate('live')}
            className="px-3.5 py-2 rounded-xl glass-subcard text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Live Exercise
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
        <div className="md:col-span-5">
          <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1.5">
            Original Participant Decision
          </label>
          <select
            value={decisionId}
            onChange={(e) => setDecisionId(e.target.value)}
            className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            {state.decisions.length === 0 ? (
              <option value="">No decisions submitted yet</option>
            ) : (
              state.decisions.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.role}] {d.action_taken} • {d.confidence}% conf (T+{d.sim_time_sec}s)
                </option>
              ))
            )}
          </select>
        </div>

        <div className="md:col-span-5">
          <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1.5">
            Hypothetical Counterfactual Condition
          </label>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            className="w-full bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            <option value="verification_delivered">Verification Request Delivered</option>
            <option value="communication_restored">Communication Channels Restored</option>
            <option value="delayed_report_earlier">Delayed Report Arrived Earlier</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <button
            onClick={runReplay}
            disabled={!decisionId || running}
            className="btn-electric w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {running ? 'Simulating...' : 'Run Replay'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Warning Notice */}
      <div className="rounded-xl px-4 py-2.5 bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
        <Info className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <strong>Read-Only Counterfactual Sandbox:</strong> Replays never modify original exercise records, participant scores, or AAR history.
        </span>
      </div>

      {/* Comparison */}
      {!replay ? (
        <div className="glass-panel rounded-2xl p-10 text-center space-y-2">
          <History className="w-9 h-9 text-slate-600 mx-auto" />
          <div className="text-sm font-medium text-slate-300">
            {state.decisions.length === 0
              ? 'Submit at least one decision in Live Exercise to run a What-If Replay.'
              : 'Select a decision and counterfactual condition above, then click Run Replay.'}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Actual */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-blue-500/20 pb-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Observed Exercise Record
                </div>
                <h2 className="text-base font-bold text-white mt-0.5">Actual Decision State</h2>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-700/40 border border-slate-500/40 text-[10px] font-mono text-slate-200">
                HISTORICAL
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#071329] border border-blue-500/20">
                <div className="text-[10px] font-mono text-slate-400">
                  {replay.actual.role} • T+{replay.actual.sim_time_sec}s • Confidence: {replay.actual.confidence}%
                </div>
                <div className="text-sm font-semibold text-white mt-1">{replay.actual.action_taken}</div>
                <div className="text-xs text-amber-300 mt-1.5">{replay.actual.outcome}</div>
              </div>

              <div>
                <div className="text-[10px] font-mono uppercase text-slate-400 mb-2">
                  Reports Visible at Decision Time ({replay.actual.available_reports.length})
                </div>
                <div className="space-y-1.5">
                  {replay.actual.available_reports.length === 0 ? (
                    <div className="text-xs text-slate-500">No delivered reports were available.</div>
                  ) : (
                    replay.actual.available_reports.map((r) => (
                      <div key={r.id} className="px-3 py-2 rounded-lg bg-[#09162e] border border-blue-500/15 flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-200 truncate">{r.title}</span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">{r.reliability}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Counterfactual */}
          <div className="glass-panel-strong rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-sky-400/25 pb-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Simulated Alternative Condition
                </div>
                <h2 className="text-base font-bold text-white mt-0.5">Hypothetical Outcome</h2>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/45 text-[10px] font-mono text-cyan-200 font-semibold">
                HYPOTHETICAL
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-blue-950/50 border border-sky-400/35">
                <div className="text-[10px] font-mono text-cyan-300 uppercase mb-1">
                  {replay.counterfactual.label}
                </div>
                <div className="text-sm font-semibold text-white leading-relaxed">
                  {replay.counterfactual.hypothetical_outcome}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-mono uppercase text-emerald-300 mb-2">
                  Newly Available / Restored Intelligence
                </div>
                <div className="space-y-1.5">
                  {replay.counterfactual.added_information.map((info, i) => (
                    <div key={i} className="px-3 py-2 rounded-lg bg-emerald-950/35 border border-emerald-400/35 text-xs text-emerald-100 flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{info}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AARPage: React.FC<{ state: ExerciseState }> = ({ state }) => {
  const [aar, setAar] = useState<AARSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const loadAar = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AARSummary>(`/exercises/${state.exercise.id}/aar`);
      setAar(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAar().catch(() => {});
  }, [state.exercise.id]);

  const exportJson = () => {
    if (!aar) return;
    const blob = new Blob([JSON.stringify(aar, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fogline-aar-${state.exercise.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!aar) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('FOGLINE — AFTER ACTION REVIEW (AAR)', 14, 20);
    doc.setFontSize(10);
    doc.text(`Exercise: ${aar.exercise_id} | Duration: ${formatClock(aar.duration_sec)} | Status: ${aar.status}`, 14, 30);
    doc.text(`Observed Decisions: ${aar.overview.decisions_submitted} | Reports Delivered: ${aar.overview.reports_delivered}/${aar.overview.reports_total}`, 14, 38);
    doc.text(`Comm Disruptions: ${aar.overview.communication_disruptions} | Misleading Reports: ${aar.information_analysis.misleading_reports}`, 14, 46);
    let y = 60;
    doc.setFontSize(12);
    doc.text('Role Performance Summary', 14, y);
    y += 8;
    doc.setFontSize(10);
    aar.individual_performance.forEach((p) => {
      doc.text(`${p.role}: Decisions=${p.decisions_submitted}, AvgQuality=${p.avg_decision_quality}, Brier=${p.brier_score}, Status=${p.calibration_status}`, 14, y);
      y += 8;
    });
    doc.text('Note: All data derived from fictional simulated training exercise Operation Sentinel.', 14, y + 10);
    doc.save(`fogline-aar-${state.exercise.id}.pdf`);
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-sky-300 mb-1">
            <FileText className="w-3.5 h-3.5" /> Instructor Debrief & Accountability
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">After-Action Review (AAR)</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Structured multi-domain debrief distinguishing observed exercise records from analytical assessments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadAar}
            disabled={loading}
            className="btn-electric px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {loading ? 'Refreshing...' : 'Refresh AAR'}
          </button>
          <button
            onClick={exportJson}
            disabled={!aar}
            className="px-3.5 py-2 rounded-xl glass-subcard text-xs text-slate-100 font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" /> Export JSON
          </button>
          <button
            onClick={exportPdf}
            disabled={!aar}
            className="px-3.5 py-2 rounded-xl glass-subcard text-xs text-slate-100 font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" /> Export PDF
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'DURATION', val: formatClock(aar?.duration_sec ?? state.exercise.sim_time_sec), color: 'text-sky-300', sub: 'Observed' },
          { label: 'DECISIONS', val: aar?.overview.decisions_submitted ?? state.decisions.length, color: 'text-white', sub: 'Observed' },
          { label: 'REPORTS DELIVERED', val: `${aar?.overview.reports_delivered ?? state.reports.filter((r) => r.status === 'DELIVERED').length}/${aar?.overview.reports_total ?? state.reports.length}`, color: 'text-emerald-400', sub: 'Observed' },
          { label: 'DISRUPTIONS', val: aar?.overview.communication_disruptions ?? state.degradations.length, color: 'text-amber-400', sub: 'Observed' },
          { label: 'MISLEADING REPORTS', val: aar?.information_analysis.misleading_reports ?? state.reports.filter((r) => r.is_misleading).length, color: 'text-red-400', sub: 'Ground Truth' },
        ].map((k) => (
          <div key={k.label} className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>{k.label}</span>
              <span className="text-[9px] text-slate-500">{k.sub}</span>
            </div>
            <div className={`text-2xl font-mono font-bold mt-1.5 ${k.color}`}>{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Role Performance Chart */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Participant Decision Quality</h2>
              <p className="text-[11px] text-slate-400">Analytical score (0.0 – 1.0) evaluated against info available at decision time</p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 border border-sky-400/35 text-sky-300">
              EVALUATED
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={aar?.individual_performance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.14)" />
                <XAxis dataKey="role" stroke="#8ea4c8" fontSize={11} />
                <YAxis stroke="#8ea4c8" fontSize={11} domain={[0, 1]} />
                <Tooltip contentStyle={{ background: '#071329', border: '1px solid rgba(56,189,248,0.4)', borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="avg_decision_quality" name="Avg Quality" fill="#1f7bff" radius={[6, 6, 0, 0]} />
                <Bar dataKey="evidence_discrimination" name="Evidence Discrim." fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Key Lessons & Findings */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Eye className="w-4 h-4 text-sky-400" /> Analytical Findings & Lessons Learned
          </h2>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#071329] border border-blue-500/20">
              <div className="text-[10px] font-mono text-sky-300 mb-0.5">TEAM COORDINATION</div>
              <div className="text-slate-200">
                {aar?.team_performance.total_messages ?? 0} team coordination message(s) exchanged across degraded channels. Avg team decision quality: <span className="font-mono text-white font-semibold">{aar?.team_performance.avg_team_quality ?? 0}</span>.
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#071329] border border-amber-500/25">
              <div className="text-[10px] font-mono text-amber-300 mb-0.5">INFORMATION RELIABILITY</div>
              <div className="text-slate-200">
                {aar?.information_analysis.reports_delayed ?? 0} report(s) experienced transmission delay, {aar?.information_analysis.reports_dropped ?? 0} dropped, and {aar?.information_analysis.misleading_reports ?? 0} originated from spoofed relays.
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#071329] border border-emerald-500/25">
              <div className="text-[10px] font-mono text-emerald-300 mb-0.5">TRAINING TAKEAWAY</div>
              <div className="text-slate-200">
                Single-source FLASH reports under degraded communications require cross-domain verification via HF-BACKUP or overhead ISR prior to escalation.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Decision Timeline & Disruption Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" /> Decision Timeline (Observed)
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {(aar?.timeline || state.decisions).length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">No decisions recorded yet.</div>
            ) : (
              (aar?.timeline || state.decisions).map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-[#071329] border border-blue-500/20 text-xs">
                  <div className="flex justify-between font-mono text-[10px] mb-1">
                    <span className="text-sky-300">{d.role} • T+{d.sim_time_sec}s</span>
                    <span className={d.is_correct_assessment ? 'text-emerald-400' : 'text-red-400'}>
                      Conf: {d.confidence}% • Q: {d.decision_quality_score ?? '—'}
                    </span>
                  </div>
                  <div className="text-white font-semibold">{d.action_taken}</div>
                  <div className="text-slate-400 mt-0.5">{d.outcome_note}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-amber-400" /> Communication Disruption Log (Observed)
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {state.degradations.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">No disruptions injected yet.</div>
            ) : (
              state.degradations.map((dg) => (
                <div key={dg.id} className="p-3 rounded-xl bg-[#071329] border border-amber-500/25 text-xs">
                  <div className="flex justify-between font-mono text-[10px] mb-0.5">
                    <span className="text-amber-300 font-semibold">{dg.type} • {dg.triggered_by}</span>
                    <span className="text-slate-400">T+{dg.sim_time_sec}s</span>
                  </div>
                  <div className="text-slate-200">{dg.reason}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AnalyticsPage: React.FC<{ state: ExerciseState }> = ({ state }) => {
  const confScatter = useMemo(
    () =>
      state.decisions.map((d, i) => ({
        idx: i + 1,
        confidence: d.confidence,
        outcome: d.is_correct_assessment ? 100 : 0,
        role: d.role,
        action: d.action_taken,
      })),
    [state.decisions]
  );

  const reportBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      Delivered: state.reports.filter((r) => r.status === 'DELIVERED').length,
      Delayed: state.reports.filter((r) => r.status === 'DELAYED').length,
      Dropped: state.reports.filter((r) => r.status === 'DROPPED').length,
      Misleading: state.reports.filter((r) => r.is_misleading).length,
    };
    return [
      { name: 'Delivered', value: counts.Delivered, color: '#10b981' },
      { name: 'Delayed', value: counts.Delayed, color: '#f59e0b' },
      { name: 'Dropped', value: counts.Dropped, color: '#ef4444' },
      { name: 'Misleading', value: counts.Misleading, color: '#8b5cf6' },
    ].filter((x) => x.value > 0);
  }, [state.reports]);

  const channelChart = state.channels.map((c) => ({
    name: c.name.replace('-TACTICAL', '').replace('-ALPHA', '').replace('-BACKUP', ''),
    delay: c.delay_sec,
    dropoutPct: Math.round(c.dropout_rate * 100),
  }));

  return (
    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-sky-300 mb-1">
            <BarChart3 className="w-3.5 h-3.5" /> Signature Innovation • Brier Score Engine
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Trust Calibration & Analytics</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real metrics evaluated directly from submitted exercise decisions and communication logs — zero fabricated statistics.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] font-mono text-emerald-300">
          LIVE EVALUATED DATA ({state.decisions.length} Decisions)
        </span>
      </div>

      {/* Role Calibration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.calibrations.length === 0 ? (
          <div className="md:col-span-3 glass-panel rounded-2xl p-8 text-center space-y-1.5">
            <BarChart3 className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-sm font-medium text-slate-300">Awaiting Decision Submissions</div>
            <p className="text-xs text-slate-500">
              Submit decisions from the Live Exercise Decision Center to compute Brier Score, overconfidence, and evidence discrimination.
            </p>
          </div>
        ) : (
          state.calibrations.map((c) => {
            const badgeCls =
              c.calibration_status === 'WELL_CALIBRATED'
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                : c.calibration_status === 'OVERCONFIDENT'
                ? 'bg-red-500/20 border-red-400/45 text-red-300'
                : c.calibration_status === 'UNDERCONFIDENT'
                ? 'bg-amber-500/20 border-amber-400/45 text-amber-300'
                : 'bg-blue-500/20 border-sky-400/45 text-sky-300';
            return (
              <div key={c.role} className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-400" />
                    <span className="font-mono text-base font-bold text-white">{c.role}</span>
                  </div>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold ${badgeCls}`}>
                    {c.calibration_status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="p-2.5 rounded-xl bg-[#071329] border border-blue-500/15">
                    <div className="text-[9.5px] text-slate-400">BRIER SCORE</div>
                    <div className="text-lg font-bold text-white mt-0.5">{c.brier_score.toFixed(3)}</div>
                    <div className="text-[9px] text-slate-500">Lower = better (0.000)</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#071329] border border-blue-500/15">
                    <div className="text-[9.5px] text-slate-400">EVIDENCE DISCRIM.</div>
                    <div className="text-lg font-bold text-emerald-400 mt-0.5">{Math.round(c.evidence_discrimination * 100)}%</div>
                    <div className="text-[9px] text-slate-500">Reliable evidence share</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#071329] border border-blue-500/15">
                    <div className="text-[9.5px] text-slate-400">OVERCONFIDENCE</div>
                    <div className="text-sm font-bold text-red-400 mt-0.5">{c.overconfidence_index.toFixed(3)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#071329] border border-blue-500/15">
                    <div className="text-[9.5px] text-slate-400">UNDERCONFIDENCE</div>
                    <div className="text-sm font-bold text-amber-400 mt-0.5">{c.underconfidence_index.toFixed(3)}</div>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  Evaluated observations: <span className="text-white">{c.observations_count}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Confidence vs Correctness */}
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-0.5">Confidence vs. Correctness</h2>
          <p className="text-[11px] text-slate-400 mb-3">Each dot is a submitted decision (100 = sound, 0 = miscalibrated)</p>
          <div className="h-56">
            {confScatter.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">No decisions plotted yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.14)" />
                  <XAxis type="number" dataKey="confidence" name="Confidence" unit="%" domain={[0, 100]} stroke="#8ea4c8" fontSize={10} />
                  <YAxis type="number" dataKey="outcome" name="Correctness" domain={[-10, 110]} stroke="#8ea4c8" fontSize={10} />
                  <ZAxis range={[70, 70]} />
                  <ReferenceLine x={50} stroke="#475569" strokeDasharray="4 4" />
                  <Tooltip contentStyle={{ background: '#071329', border: '1px solid rgba(56,189,248,0.4)', borderRadius: '8px', fontSize: '11px' }} />
                  <Scatter data={confScatter} fill="#38bdf8" />
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Channel Degradation Telemetry */}
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-0.5">Channel Degradation State</h2>
          <p className="text-[11px] text-slate-400 mb-3">Simulated delay (s) and dropout rate (%) per comms link</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.14)" />
                <XAxis dataKey="name" stroke="#8ea4c8" fontSize={10} />
                <YAxis stroke="#8ea4c8" fontSize={10} />
                <Tooltip contentStyle={{ background: '#071329', border: '1px solid rgba(56,189,248,0.4)', borderRadius: '8px', fontSize: '11px' }} />
                <Bar dataKey="delay" name="Delay (s)" fill="#f59e0b" radius={[5, 5, 0, 0]} />
                <Bar dataKey="dropoutPct" name="Dropout (%)" fill="#ef4444" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Report Reliability Breakdown */}
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-0.5">Information Reliability Mix</h2>
          <p className="text-[11px] text-slate-400 mb-3">Live distribution of dispatched intelligence reports</p>
          <div className="h-56 flex items-center justify-center">
            {reportBreakdown.length === 0 ? (
              <div className="text-xs text-slate-500">No reports dispatched yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={reportBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {reportBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#071329', border: '1px solid rgba(56,189,248,0.4)', borderRadius: '8px', fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
