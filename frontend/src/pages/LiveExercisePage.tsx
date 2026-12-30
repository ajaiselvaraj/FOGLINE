import React, { useState, useMemo, useEffect } from 'react';
import {
  Plane, Radio, Shield, ShieldAlert, AlertCircle, Brain,
  Compass, ArrowRight, Play, History, FileText, Users,
  GitBranch, X, CheckCircle2, Laptop, Radar, Sliders,
  AlertTriangle, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts';
import type { Account, ExerciseState, PageId, ReportState } from '../types/fogline';
import { TacticalMap } from '../components/TacticalMap';
import { apiFetch, formatClock } from '../lib/api';

interface LiveExercisePageProps {
  state: ExerciseState;
  account: Account;
  accounts: Account[];
  onSwitchAccount: (acc: Account) => void;
  onRefresh: () => void;
  onNavigate: (page: PageId, reportId?: string) => void;
  onStartDemo: () => void;
  onOpenComms: () => void;
}

const DECISION_OPTIONS = [
  {
    id: 'recon_north',
    label: 'Deploy recon unit (North)',
    action: 'Deploy recon unit (North) & verify MSR-4',
    summary: 'Send visual verification forward without escalating.',
  },
  {
    id: 'hold_position',
    label: 'Hold position',
    action: 'Hold & Request Cross-Domain Verification',
    summary: 'Maintain defensive posture while awaiting corroboration.',
  },
  {
    id: 'request_intel',
    label: 'Request more intel',
    action: 'Request more intel across Air, Cyber & HF-BACKUP',
    summary: 'Task multi-domain sensors to resolve conflicting reports.',
  },
  {
    id: 'escalate',
    label: 'Authorize escalation',
    action: 'Escalate / Authorize Kinetic Engagement',
    summary: 'High-risk action under uncertainty (tests calibration).',
  },
];

function getDomainMeta(domain: string) {
  switch (domain.toUpperCase()) {
    case 'AIR':
      return {
        label: 'Air Unit',
        border: 'border-l-[#38bdf8]',
        iconColor: 'text-sky-400',
        icon: <Plane className="w-5 h-5 text-sky-400" />,
        bg: 'hover:bg-sky-500/8',
      };
    case 'EW':
      return {
        label: 'EW Unit',
        border: 'border-l-[#f59e0b]',
        iconColor: 'text-amber-400',
        icon: <Radio className="w-5 h-5 text-amber-400" />,
        bg: 'hover:bg-amber-500/8',
      };
    case 'LAND':
      return {
        label: 'Land Unit',
        border: 'border-l-[#10b981]',
        iconColor: 'text-emerald-400',
        icon: <Shield className="w-5 h-5 text-emerald-400" />,
        bg: 'hover:bg-emerald-500/8',
      };
    default:
      return {
        label: 'Cyber Unit',
        border: 'border-l-[#a78bfa]',
        iconColor: 'text-violet-400',
        icon: <ShieldAlert className="w-5 h-5 text-violet-400" />,
        bg: 'hover:bg-violet-500/8',
      };
  }
}

function getStatusBadge(report: ReportState, isInstructor: boolean) {
  if (report.status === 'DROPPED') {
    return { text: 'Dropped', cls: 'bg-red-500/20 text-red-300 border-red-500/40' };
  }
  if (report.status === 'DELAYED') {
    return { text: 'Delayed', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  if (!isInstructor) {
    return { text: 'Unassessed', cls: 'bg-slate-600/30 text-slate-300 border-slate-500/40' };
  }
  if (report.is_misleading || report.reliability_label === 'MISLEADING') {
    return { text: 'Conflicting', cls: 'bg-red-500/20 text-red-300 border-red-500/40' };
  }
  if (report.is_conflicting || report.reliability_label === 'CONFLICTING') {
    return { text: 'Degraded', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  if (report.reliability_label === 'UNVERIFIED') {
    return { text: 'Uncertain', cls: 'bg-violet-500/20 text-violet-300 border-violet-500/40' };
  }
  if (report.domain === 'AIR') {
    return { text: 'Reliable', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' };
  }
  return { text: 'Verified', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' };
}

export const LiveExercisePage: React.FC<LiveExercisePageProps> = ({
  state,
  account,
  accounts,
  onSwitchAccount,
  onRefresh,
  onNavigate,
  onStartDemo,
  onOpenComms,
}) => {
  const isInstructor = account.role === 'INSTRUCTOR';
  const [roleReports, setRoleReports] = useState<ReportState[]>([]);
  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);
  const [selectedOption, setSelectedOption] = useState('recon_north');
  const [confidence, setConfidence] = useState(68);
  const [explanation, setExplanation] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rationaleOpen, setRationaleOpen] = useState(false);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string>('ALL');

  // Load role-isolated reports from backend (keeps participant isolation intact)
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ reports: ReportState[] }>(
          `/exercises/${state.exercise.id}/reports/${account.role}`
        );
        if (active) setRoleReports(res.reports);
      } catch {
        if (active) {
          setRoleReports(
            state.reports.filter((r) =>
              isInstructor
                ? true
                : r.status === 'DELIVERED' && (r.intended_recipient === account.role || r.intended_recipient === 'ALL')
            )
          );
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [state.exercise.id, state.exercise.sim_time_sec, state.reports, account.role, isInstructor]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const visibleReports = useMemo(() => {
    const base = isInstructor ? state.reports : roleReports;
    if (domainFilter === 'ALL') return base;
    return base.filter((r) => r.domain.toUpperCase() === domainFilter);
  }, [isInstructor, state.reports, roleReports, domainFilter]);

  // Keep feed rich with live data; when 0 live reports yet, show standby notice (no fake fabricated telemetry)
  const degradedChannels = state.channels.filter((c) => c.status !== 'NOMINAL');
  const maxDelay = state.channels.reduce((acc, c) => Math.max(acc, c.delay_sec || 0), 0);
  const conflictingCount = visibleReports.filter((r) => r.is_conflicting || r.is_misleading).length;
  const delayedCount = state.reports.filter((r) => r.status === 'DELAYED').length;
  const droppedCount = state.reports.filter((r) => r.status === 'DROPPED').length;

  // Compute live operational risk score strictly from simulation state
  const riskScore = useMemo(() => {
    const channelPenalty = degradedChannels.length * 14;
    const delayPenalty = Math.min(20, Math.round(maxDelay * 0.4));
    const conflictPenalty = Math.min(24, conflictingCount * 12);
    const dropoutPenalty = Math.min(18, droppedCount * 9);
    const raw = 22 + channelPenalty + delayPenalty + conflictPenalty + dropoutPenalty;
    return Math.min(98, Math.max(12, raw));
  }, [degradedChannels.length, maxDelay, conflictingCount, droppedCount]);

  const riskLabel = riskScore >= 75 ? 'High' : riskScore >= 45 ? 'Medium' : 'Low';
  const riskColor = riskScore >= 75 ? '#ef4444' : riskScore >= 45 ? '#f59e0b' : '#10b981';

  // Sparkline points derived from sim events & degradations
  const riskTrendData = useMemo(() => {
    const points = [
      { t: 'T+0', risk: 22 },
      { t: 'T+30', risk: Math.max(20, riskScore - 26) },
      { t: 'T+60', risk: Math.max(24, riskScore - 18) },
      { t: 'T+90', risk: Math.max(28, riskScore - 10) },
      { t: 'T+120', risk: Math.max(30, riskScore - 4) },
      { t: 'Now', risk: riskScore },
    ];
    return points;
  }, [riskScore]);

  // AI-assisted recommendation (explicitly uncertainty-aware, never claims ground truth)
  const aiRecommendation = useMemo(() => {
    if (degradedChannels.length > 0 && conflictingCount > 0) {
      return {
        text: `Verify MSR-4 via Recon & HF-BACKUP before acting. ${degradedChannels[0].name} is ${degradedChannels[0].status.toLowerCase()}.`,
        confidenceLabel: 'Low–Moderate Confidence',
        caveat: 'Advisory only — derived from incomplete, delayed and conflicting reports. Not ground truth.',
      };
    }
    if (degradedChannels.length > 0) {
      return {
        text: `Monitor ${degradedChannels[0].name} delay (${degradedChannels[0].delay_sec}s). Cross-check Land and Air feeds before escalating.`,
        confidenceLabel: 'Moderate Confidence',
        caveat: 'Advisory only — communication degradation increases uncertainty window.',
      };
    }
    if (visibleReports.length === 0) {
      return {
        text: 'Stand by for initial multi-domain telemetry. Prepare to corroborate Land, Air, and Cyber feeds.',
        confidenceLabel: 'Awaiting Data',
        caveat: 'Start the exercise or trigger an event to receive live intelligence reports.',
      };
    }
    return {
      text: 'Secure the northern ridge observation and cross-check available feeds for 30s before committing.',
      confidenceLabel: 'Moderate Confidence',
      caveat: 'Advisory only — always treat single-source reports as unverified until corroborated.',
    };
  }, [degradedChannels, conflictingCount, visibleReports.length]);

  const toggleSelectReport = (id: string) => {
    setSelectedReportIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = DECISION_OPTIONS.find((o) => o.id === selectedOption) || DECISION_OPTIONS[0];
    const autoEvidence =
      selectedReportIds.length > 0
        ? selectedReportIds
        : visibleReports.slice(0, 2).map((r) => r.id);

    const note =
      explanation.trim() ||
      `Selected "${chosen.label}" at ${confidence}% confidence given ${visibleReports.length} visible report(s) and ${degradedChannels.length} degraded channel(s).`;

    setSubmitting(true);
    try {
      const res = await apiFetch<{ id: string; is_correct_assessment: boolean; quality: number }>(
        `/exercises/${state.exercise.id}/decisions`,
        {
          method: 'POST',
          body: JSON.stringify({
            role: account.role === 'INSTRUCTOR' ? 'LAND' : account.role,
            action_taken: chosen.action,
            explanation: note,
            confidence,
            evidence_report_ids: autoEvidence,
          }),
        }
      );
      setExplanation('');
      setSelectedReportIds([]);
      setToast({
        type: 'ok',
        text: `Decision recorded (${res.id}) • Quality: ${Math.round((res.quality || 0) * 100)}% • Confidence: ${confidence}%`,
      });
      onRefresh();
    } catch (err) {
      setToast({
        type: 'err',
        text: `Could not reach backend: ${err instanceof Error ? err.message : 'offline'}. Start the API server to persist decisions.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Team role card definitions matching screenshot
  const roleCards = [
    {
      id: 'LAND',
      label: 'Commander',
      sub: account.role === 'LAND' || account.role === 'INSTRUCTOR' ? '(You)' : 'Land Ops',
      icon: <Shield className="w-6 h-6" />,
      active: account.role === 'LAND' || account.role === 'INSTRUCTOR',
      online: true,
      targetRole: 'LAND',
    },
    {
      id: 'AIR',
      label: 'Air Support',
      sub: account.role === 'AIR' ? '(You)' : 'ISR / AWACS',
      icon: <Plane className="w-6 h-6" />,
      active: account.role === 'AIR',
      online: true,
      targetRole: 'AIR',
    },
    {
      id: 'CYBER',
      label: 'Cyber Ops',
      sub: account.role === 'CYBER' ? '(You)' : 'Net Defense',
      icon: <Laptop className="w-6 h-6" />,
      active: account.role === 'CYBER',
      online: true,
      targetRole: 'CYBER',
    },
    {
      id: 'EW',
      label: 'EW Specialist',
      sub: state.exercise.adaptive_ew_enabled ? 'Adaptive EW' : 'Spectrum Ops',
      icon: <Radar className="w-6 h-6" />,
      active: false,
      online: true,
      targetRole: 'INSTRUCTOR',
    },
  ];

  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (riskScore / 100) * ringCirc;

  const isRunning = state.exercise.status === 'RUNNING';

  return (
    <div className="max-w-[1920px] mx-auto px-3 sm:px-5 py-3.5 space-y-3.5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-xs font-medium flex items-center gap-2.5 animate-fade-in-up ${
            toast.type === 'ok'
              ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-100'
              : 'bg-red-950/90 border-red-400/50 text-red-100'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MAIN 3-COLUMN COMMAND GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* LEFT PANEL — INTELLIGENCE FEED */}
        <section className="lg:col-span-3 glass-panel rounded-2xl p-3.5 flex flex-col justify-between min-h-[420px] lg:max-h-[560px]">
          <div className="flex flex-col min-h-0 flex-1">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-blue-500/20">
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold tracking-tight text-white">Intelligence Feed</h2>
              </div>
              <span className="min-w-[24px] h-6 px-1.5 rounded-md bg-red-500 text-white text-xs font-bold flex items-center justify-center shadow-[0_0_14px_rgba(239,68,68,0.65)]">
                {visibleReports.length}
              </span>
            </div>

            {/* Subtle Filter Chips */}
            <div className="flex items-center gap-1 mb-2.5 overflow-x-auto pb-0.5">
              {['ALL', 'AIR', 'EW', 'LAND', 'CYBER'].map((dom) => (
                <button
                  key={dom}
                  onClick={() => setDomainFilter(dom)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono transition cursor-pointer shrink-0 border ${
                    domainFilter === dom
                      ? 'bg-blue-500/25 border-sky-400/60 text-sky-200'
                      : 'bg-[#08152d]/60 border-blue-500/15 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>

            {/* Report List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {visibleReports.length === 0 ? (
                <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-center px-3 py-6 rounded-xl bg-[#071329]/60 border border-dashed border-blue-500/25 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-blue-500/15 border border-sky-400/30 flex items-center justify-center">
                    <Radio className="w-5 h-5 text-sky-400" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">Awaiting Incoming Reports</div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {isRunning
                        ? 'Operation Sentinel is active. First report arrives at T+00:15.'
                        : 'Launch the live exercise to begin receiving multi-domain reports.'}
                    </p>
                  </div>
                  {!isRunning && (
                    <button
                      onClick={onStartDemo}
                      className="btn-electric px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Start 5-Min Demo
                    </button>
                  )}
                </div>
              ) : (
                visibleReports.map((rep) => {
                  const meta = getDomainMeta(rep.domain);
                  const badge = getStatusBadge(rep, isInstructor);
                  const selected = selectedReportIds.includes(rep.id);
                  return (
                    <article
                      key={rep.id}
                      onClick={() => toggleSelectReport(rep.id)}
                      className={`group relative rounded-xl border border-l-[3.5px] ${meta.border} p-2.5 cursor-pointer transition-all ${
                        selected
                          ? 'bg-blue-600/20 border-sky-400/60 shadow-[0_0_16px_-6px_rgba(56,189,248,0.6)]'
                          : `bg-[#0a1833]/85 border-blue-500/18 ${meta.bg}`
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 shrink-0">{meta.icon}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold text-white truncate">
                              {meta.label}
                            </span>
                            <span className="text-[10.5px] font-mono text-slate-400 shrink-0">
                              {formatClock(rep.deliver_at_sim_sec)}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-slate-300 leading-snug mt-0.5 line-clamp-2">
                            {rep.title}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${badge.cls}`}>
                              {badge.text}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate('lineage', rep.id);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-mono text-cyan-300/90 hover:text-cyan-200 opacity-80 group-hover:opacity-100 transition cursor-pointer"
                              title="Trace Information Lineage"
                            >
                              <GitBranch className="w-3 h-3" /> Lineage
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom Information Delay Alert */}
          <div
            className={`mt-3 rounded-xl p-2.5 border flex items-center gap-2.5 ${
              degradedChannels.length > 0 || delayedCount > 0 || droppedCount > 0
                ? 'bg-gradient-to-r from-red-950/75 to-red-900/30 border-red-500/45 shadow-[0_0_20px_-8px_rgba(239,68,68,0.65)]'
                : 'bg-[#08162d]/80 border-blue-500/20'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                degradedChannels.length > 0 || delayedCount > 0 || droppedCount > 0
                  ? 'bg-red-500 text-white'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35'
              }`}
            >
              {degradedChannels.length > 0 || delayedCount > 0 || droppedCount > 0 ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <div
                className={`text-xs font-semibold ${
                  degradedChannels.length > 0 || delayedCount > 0 || droppedCount > 0
                    ? 'text-red-300'
                    : 'text-emerald-300'
                }`}
              >
                {degradedChannels.length > 0 || delayedCount > 0 || droppedCount > 0
                  ? 'Information Delay'
                  : 'Channels Nominal'}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {degradedChannels.length > 0
                  ? `${degradedChannels[0].name} • Next update in ~${Math.max(15, degradedChannels[0].delay_sec || 30)}s`
                  : delayedCount > 0
                  ? `${delayedCount} report(s) delayed in transit`
                  : 'No simulated disruptions active'}
              </div>
            </div>
          </div>
        </section>

        {/* CENTER PANEL — LIVE OPERATIONAL MAP */}
        <section className="lg:col-span-6 flex flex-col min-h-[380px] lg:min-h-[500px] lg:max-h-[560px]">
          <TacticalMap
            center={state.scenario?.map_center}
            channels={state.channels}
            reports={visibleReports}
            events={state.events}
            selectedReportId={selectedReportIds[0] || null}
            onSelectReport={(id) => {
              if (!selectedReportIds.includes(id)) toggleSelectReport(id);
            }}
            onInspectLineage={(id) => onNavigate('lineage', id)}
          />
        </section>

        {/* RIGHT PANEL — DECISION CENTER */}
        <section className="lg:col-span-3 glass-panel rounded-2xl p-3.5 flex flex-col justify-between min-h-[420px] lg:max-h-[560px]">
          <form onSubmit={handleSubmitDecision} className="flex flex-col h-full justify-between gap-3">
            <div className="space-y-3 overflow-y-auto pr-0.5">
              {/* Header */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-blue-500/20">
                <div className="flex items-center gap-2">
                  <Brain className="w-5 h-5 text-sky-400" />
                  <h2 className="text-[16px] font-semibold tracking-tight text-white">Decision Center</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-400/45 text-emerald-300">
                  AI Assistant
                </span>
              </div>

              {/* Recommendation Card */}
              <div className="rounded-xl p-3.5 bg-gradient-to-b from-blue-600/22 to-[#091a38]/85 border border-sky-400/40 shadow-[0_0_24px_-10px_rgba(56,189,248,0.55)] space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-300/45 flex items-center justify-center shrink-0">
                    <Compass className="w-4.5 h-4.5 text-sky-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-white">Recommendation</div>
                    <p className="text-[11.5px] text-slate-200/90 leading-relaxed mt-1">
                      {aiRecommendation.text}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10px] font-mono text-sky-300/85">
                    {aiRecommendation.confidenceLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRationaleOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/25 hover:bg-blue-500/35 border border-sky-400/45 text-[11px] font-medium text-white transition cursor-pointer"
                  >
                    View Rationale <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Your Decision Radio Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold text-white">Your Decision</span>
                  {selectedReportIds.length > 0 && (
                    <span className="text-[10px] font-mono text-cyan-300">
                      {selectedReportIds.length} report(s) cited
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {DECISION_OPTIONS.slice(0, showAdvanced ? 4 : 3).map((opt) => {
                    const active = selectedOption === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedOption(opt.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition cursor-pointer ${
                          active ? 'glass-subcard-active' : 'glass-subcard'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active ? 'border-sky-300' : 'border-slate-500'
                          }`}
                        >
                          {active && <span className="w-2 h-2 rounded-full bg-sky-300 shadow-[0_0_8px_#38bdf8]" />}
                        </span>
                        <span className={`text-[12.5px] font-medium ${active ? 'text-white' : 'text-slate-200'}`}>
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Confidence Slider */}
                <div className="pt-1.5 px-1">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Confidence Assessment</span>
                    <span className="font-mono font-bold text-sky-300">{confidence}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value))}
                    className="w-full fog-slider"
                  />
                </div>

                {/* Expandable Rationale Note & Escalation Option */}
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full flex items-center justify-between text-[10.5px] font-mono text-slate-400 hover:text-sky-300 pt-0.5 cursor-pointer"
                >
                  <span>{showAdvanced ? 'Hide' : 'Add'} rationale note / escalation option</span>
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {showAdvanced && (
                  <textarea
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    rows={2}
                    placeholder="Why do you trust or distrust the available reports?"
                    className="w-full rounded-lg bg-[#061126] border border-blue-500/30 px-2.5 py-2 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                )}
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="btn-electric w-full py-3 rounded-xl text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
            >
              {submitting ? 'Submitting...' : 'Submit Decision'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>

      {/* BOTTOM 4-CARD COMMAND STRIP */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5">
        {/* 1. Team Roles */}
        <div className="xl:col-span-5 glass-panel rounded-2xl p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" />
              <h3 className="text-[13.5px] font-semibold text-white">Team Roles</h3>
            </div>
            <button
              onClick={onOpenComms}
              className="text-[10.5px] font-mono text-sky-400 hover:text-sky-200 cursor-pointer"
            >
              Open Comms →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {roleCards.map((rc) => {
              const sess = state.sessions.find((s) => s.role === rc.id);
              return (
                <button
                  key={rc.id}
                  onClick={() => {
                    const target = accounts.find((a) => a.role === rc.targetRole);
                    if (target) onSwitchAccount(target);
                  }}
                  className={`rounded-xl p-3 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition ${
                    rc.active ? 'glass-subcard-active' : 'glass-subcard'
                  }`}
                  title={sess ? `Reports: ${sess.reports_received} • Decisions: ${sess.decisions_submitted}` : rc.sub}
                >
                  <div className={rc.active ? 'text-sky-200' : 'text-slate-300'}>{rc.icon}</div>
                  <div className="leading-tight">
                    <div className="text-[12px] font-semibold text-white">{rc.label}</div>
                    <div className="text-[10px] text-slate-400">{rc.sub}</div>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
                    Online
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Scenario Overview */}
        <div
          onClick={() => setScenarioOpen(true)}
          className="xl:col-span-3 glass-panel rounded-2xl p-3.5 cursor-pointer hover:border-sky-400/50 transition group"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-400" />
              <h3 className="text-[13.5px] font-semibold text-white">Scenario Overview</h3>
            </div>
            <Sliders className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-300 transition" />
          </div>
          <div className="flex items-center gap-3">
            <img
              src="/assets/sentinel-thumb.jpg"
              alt="Operation Sentinel"
              className="w-[104px] h-[82px] object-cover rounded-xl border border-blue-500/30 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[13.5px] font-semibold text-white truncate">Operation Sentinel</div>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                A multi-domain operation under degraded communication conditions.
              </p>
              <div className="flex flex-wrap gap-1 pt-0.5">
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">Land</span>
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-sky-500/15 border border-sky-500/35 text-sky-300">Air</span>
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-amber-500/15 border border-amber-500/35 text-amber-300">Cyber</span>
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-violet-500/15 border border-violet-500/35 text-violet-300">EW</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Risk Assessment */}
        <div
          onClick={() => onNavigate('analytics')}
          className="xl:col-span-2 glass-panel rounded-2xl p-3.5 cursor-pointer hover:border-sky-400/50 transition flex flex-col justify-between"
        >
          <div className="flex items-center gap-2 mb-1.5">
            <ShieldAlert className="w-4 h-4 text-sky-400" />
            <h3 className="text-[13.5px] font-semibold text-white">Risk Assessment</h3>
          </div>
          <div className="flex items-center gap-3">
            {/* Donut Gauge */}
            <div className="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 92 92">
                <circle cx="46" cy="46" r={ringRadius} fill="none" stroke="rgba(59,130,246,0.16)" strokeWidth="8" />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke={riskColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  style={{ filter: `drop-shadow(0 0 6px ${riskColor})` }}
                />
              </svg>
              <span className="absolute text-[17px] font-bold font-mono text-white">{riskScore}%</span>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11.5px] font-semibold leading-tight" style={{ color: riskColor }}>
                Mission Risk
                <br />({riskLabel})
              </div>
              <div className="h-[34px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={riskTrendData}>
                    <defs>
                      <linearGradient id="riskSpark" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <Tooltip
                      contentStyle={{ background: '#071329', border: '1px solid rgba(56,189,248,0.4)', fontSize: '10px', borderRadius: '6px' }}
                    />
                    <Area type="monotone" dataKey="risk" stroke="#38bdf8" strokeWidth={1.8} fill="url(#riskSpark)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* 4. What-If Replay */}
        <div className="xl:col-span-2 glass-panel rounded-2xl p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-sky-400" />
            <h3 className="text-[13.5px] font-semibold text-white">What-If Replay</h3>
          </div>
          <button
            onClick={() => onNavigate('replay')}
            className="w-full py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/45 border border-sky-400/45 text-[11.5px] font-semibold text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Play className="w-3 h-3 fill-sky-300 text-sky-300" /> Replay Scenario
          </button>
          <button
            onClick={() => onNavigate('replay')}
            className="relative h-[56px] w-full rounded-xl overflow-hidden border border-blue-500/30 group cursor-pointer"
            title="Open What-If Counterfactual Replay"
          >
            <img
              src="/assets/tactical-terrain.jpg"
              alt="Replay preview"
              className="w-full h-full object-cover brightness-75 group-hover:scale-105 transition-transform duration-300"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition">
              <span className="w-8 h-8 rounded-full bg-[#061229]/80 border border-white/60 flex items-center justify-center shadow-lg">
                <Play className="w-3.5 h-3.5 text-white fill-white ml-0.5" />
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Explainable AI Rationale Modal */}
      {rationaleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setRationaleOpen(false)} />
          <div className="relative w-full max-w-lg glass-panel-strong rounded-2xl p-5 space-y-4 animate-fade-in-up">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-blue-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
                  <Sparkles className="w-4.5 h-4.5 text-sky-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">AI-Assisted Decision Rationale</h3>
                  <p className="text-[11px] font-mono text-amber-300">Uncertainty-Aware Advisory — Not Ground Truth</p>
                </div>
              </div>
              <button onClick={() => setRationaleOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
              <div className="p-3 rounded-xl bg-blue-950/50 border border-sky-400/30">
                <div className="text-[10px] font-mono text-sky-300 uppercase mb-1">Recommended Posture</div>
                <div className="font-semibold text-white">{aiRecommendation.text}</div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Visible Reports</div>
                  <div className="text-lg font-mono font-bold text-white mt-0.5">{visibleReports.length}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Degraded Channels</div>
                  <div className="text-lg font-mono font-bold text-amber-400 mt-0.5">{degradedChannels.length}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-amber-100 text-[11.5px]">
                <strong>Disclaimer:</strong> {aiRecommendation.caveat} FogLine intentionally flags when communication channels degrade so commanders verify single-source alerts rather than trusting screens blindly.
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setRationaleOpen(false);
                  onNavigate('lineage');
                }}
                className="px-3.5 py-2 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-xs font-medium cursor-pointer"
              >
                Inspect Info Lineage
              </button>
              <button
                onClick={() => setRationaleOpen(false)}
                className="btn-electric px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scenario Overview Modal */}
      {scenarioOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setScenarioOpen(false)} />
          <div className="relative w-full max-w-2xl glass-panel-strong rounded-2xl overflow-hidden animate-fade-in-up">
            <div className="relative h-40 w-full">
              <img src="/assets/sentinel-thumb.jpg" alt="Operation Sentinel" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071329] via-[#071329]/55 to-transparent" />
              <button
                onClick={() => setScenarioOpen(false)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-5">
                <div className="text-[10px] font-mono text-sky-300 uppercase tracking-widest">Multi-Domain Exercise</div>
                <h3 className="text-xl font-bold text-white">{state.scenario?.name || 'OPERATION SENTINEL'}</h3>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                {state.scenario?.description ||
                  'A fictional multi-domain training exercise where participants must coordinate and make informed decisions while facing incomplete, delayed and conflicting information.'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">PHASE</div>
                  <div className="text-[11px] font-semibold text-white mt-0.5 truncate">{state.exercise.current_phase.split(':')[0]}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">EVENTS</div>
                  <div className="text-sm font-mono font-bold text-sky-300 mt-0.5">
                    {state.events.filter((e) => e.triggered).length}/{state.events.length || 6}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">DECISIONS</div>
                  <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">{state.decisions.length}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#08152d] border border-blue-500/20">
                  <div className="text-[10px] font-mono text-slate-400">DISRUPTIONS</div>
                  <div className="text-sm font-mono font-bold text-amber-400 mt-0.5">{state.degradations.length}</div>
                </div>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-blue-500/20">
                <span className="text-[10px] font-mono text-slate-400">
                  All scenarios use fictional training data only.
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setScenarioOpen(false);
                      onNavigate('settings');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#0b1f40] border border-blue-400/35 text-xs font-medium text-sky-200 cursor-pointer"
                  >
                    EXCON / Reset Controls
                  </button>
                  <button
                    onClick={() => setScenarioOpen(false)}
                    className="btn-electric px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Return to Command
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
