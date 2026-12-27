import React, { useState } from 'react';
import { GitBranch, Download, History, BarChart3, ArrowRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { jsPDF } from 'jspdf';
import type { ExerciseState } from '../types/fogline';
import { apiFetch } from '../lib/api';

export const LineagePage: React.FC<{ state: ExerciseState }> = ({ state }) => {
  const [selectedId, setSelectedId] = useState<string>(state.reports[0]?.id || '');
  const [lineage, setLineage] = useState<any>(null);

  const inspect = async (id: string) => {
    setSelectedId(id);
    try {
      const res = await apiFetch<any>(`/reports/${id}/lineage`);
      setLineage(res);
    } catch {
      setLineage(null);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-[#E8EEF7] flex items-center gap-2">
        <GitBranch className="w-5 h-5 text-[#5B8DB8]" /> Information Lineage Explorer
      </h1>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2 max-h-[500px] overflow-y-auto">
          <div className="text-[10px] font-mono text-[#8998AC] uppercase mb-2">Select Report to Trace</div>
          {state.reports.map((r) => (
            <button
              key={r.id}
              onClick={() => inspect(r.id)}
              className={`w-full text-left p-2.5 rounded border text-xs transition ${
                selectedId === r.id ? 'bg-[#5B8DB8]/15 border-[#5B8DB8]' : 'bg-[#101827] border-slate-800'
              }`}
            >
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-[#5B8DB8]">{r.id}</span>
                <span className={r.is_misleading ? 'text-[#B85656]' : 'text-[#4A8F72]'}>{r.reliability_label}</span>
              </div>
              <div className="text-[#E8EEF7] font-medium mt-0.5 truncate">{r.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 bg-[#141F30] border border-slate-800 rounded-lg p-5 space-y-4">
          {!lineage ? (
            <div className="text-xs text-[#8998AC] py-12 text-center">Select a report on the left to inspect its full transmission and decision lineage.</div>
          ) : (
            <>
              <div className="flex flex-wrap justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <div className="text-sm font-bold text-[#E8EEF7]">{lineage.report.title}</div>
                  <div className="text-xs font-mono text-[#8998AC]">
                    Source: {lineage.report.original_source} • Channel: {lineage.report.channel_name}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded text-xs font-mono bg-[#080D16] border border-slate-700 text-[#C2974C]">
                  {lineage.report.reliability_label}
                </span>
              </div>

              <div className="space-y-3">
                {lineage.stages.map((st: any, idx: number) => (
                  <div key={st.id} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-[#5B8DB8]/15 border border-[#5B8DB8]/40 text-[#5B8DB8] text-[10px] font-mono flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div className="flex-1 p-2.5 rounded bg-[#101827] border border-slate-800 text-xs">
                      <div className="flex justify-between font-mono text-[10px] text-[#5B8DB8]">
                        <span>{st.stage}</span>
                        <span>T+{st.sim_time_sec}s</span>
                      </div>
                      <div className="text-[#E8EEF7] mt-0.5">{st.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const AARPage: React.FC<{ state: ExerciseState }> = ({ state }) => {
  const [aar, setAar] = useState<any>(null);

  const loadAar = async () => {
    const res = await apiFetch<any>(`/exercises/${state.exercise.id}/aar`);
    setAar(res);
  };

  const exportJson = () => {
    if (!aar) return;
    const blob = new Blob([JSON.stringify(aar, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fogline-aar-${state.exercise.id}.json`;
    a.click();
  };

  const exportPdf = () => {
    if (!aar) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('FOGLINE — AFTER ACTION REVIEW (AAR)', 14, 20);
    doc.setFontSize(10);
    doc.text(`Exercise: ${aar.exercise_id} | Duration: ${aar.duration_sec}s | Status: ${aar.status}`, 14, 30);
    doc.text(`Decisions: ${aar.overview.decisions_submitted} | Reports Delivered: ${aar.overview.reports_delivered}`, 14, 38);
    let y = 50;
    aar.individual_performance.forEach((p: any) => {
      doc.text(`${p.role}: Decisions=${p.decisions_submitted}, AvgQuality=${p.avg_decision_quality}, Brier=${p.brier_score}`, 14, y);
      y += 8;
    });
    doc.save(`fogline-aar-${state.exercise.id}.pdf`);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#E8EEF7]">After Action Review (AAR)</h1>
        <div className="flex gap-2">
          <button onClick={loadAar} className="px-4 py-2 rounded bg-[#5B8DB8] text-[#080D16] text-xs font-semibold">
            Generate AAR Report
          </button>
          {aar && (
            <>
              <button onClick={exportJson} className="px-3 py-2 rounded bg-[#141F30] border border-slate-700 text-xs text-[#E8EEF7] flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <button onClick={exportPdf} className="px-3 py-2 rounded bg-[#141F30] border border-slate-700 text-xs text-[#E8EEF7] flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
            </>
          )}
        </div>
      </div>

      {aar && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono text-[#8998AC]">DURATION</div>
              <div className="text-xl font-mono font-bold text-[#5B8DB8]">{aar.duration_sec}s</div>
            </div>
            <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono text-[#8998AC]">DECISIONS</div>
              <div className="text-xl font-mono font-bold text-[#E8EEF7]">{aar.overview.decisions_submitted}</div>
            </div>
            <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono text-[#8998AC]">DISRUPTIONS</div>
              <div className="text-xl font-mono font-bold text-[#B85656]">{aar.overview.communication_disruptions}</div>
            </div>
            <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4">
              <div className="text-[10px] font-mono text-[#8998AC]">MISLEADING REPORTS</div>
              <div className="text-xl font-mono font-bold text-[#C2974C]">{aar.information_analysis.misleading_reports}</div>
            </div>
          </div>

          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 h-64">
            <div className="text-xs font-mono text-[#8998AC] uppercase mb-2">Individual Decision Quality</div>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={aar.individual_performance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="role" stroke="#8998AC" fontSize={11} />
                <YAxis stroke="#8998AC" fontSize={11} domain={[0, 1]} />
                <Tooltip contentStyle={{ backgroundColor: '#101827', borderColor: '#334155', fontSize: '12px' }} />
                <Bar dataKey="avg_decision_quality" fill="#5B8DB8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

export const ReplayPage: React.FC<{ state: ExerciseState }> = ({ state }) => {
  const [decisionId, setDecisionId] = useState(state.decisions[0]?.id || '');
  const [condition, setCondition] = useState('verification_delivered');
  const [replay, setReplay] = useState<any>(null);

  const runReplay = async () => {
    if (!decisionId) return;
    const res = await apiFetch<any>(`/exercises/${state.exercise.id}/replay`, {
      method: 'POST',
      body: JSON.stringify({ decision_id: decisionId, condition }),
    });
    setReplay(res);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-[#E8EEF7] flex items-center gap-2">
        <History className="w-5 h-5 text-[#5B8DB8]" /> What-If Counterfactual Replay
      </h1>

      <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] text-[#8998AC] mb-1">Select Decision</label>
          <select value={decisionId} onChange={(e) => setDecisionId(e.target.value)} className="w-full bg-[#080D16] border border-slate-700 rounded px-3 py-2 text-xs text-[#E8EEF7]">
            {state.decisions.map((d) => (
              <option key={d.id} value={d.id}>{d.role} • {d.action_taken} (T+{d.sim_time_sec}s)</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] text-[#8998AC] mb-1">Counterfactual Condition</label>
          <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full bg-[#080D16] border border-slate-700 rounded px-3 py-2 text-xs text-[#E8EEF7]">
            <option value="verification_delivered">Verification Request Delivered</option>
            <option value="communication_restored">Communication Restored</option>
            <option value="delayed_report_earlier">Delayed Report Delivered Earlier</option>
          </select>
        </div>
        <button onClick={runReplay} disabled={!decisionId} className="px-4 py-2 rounded bg-[#5B8DB8] text-[#080D16] text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5">
          Run Replay <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {replay && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="text-xs font-mono text-[#8998AC] uppercase">Actual Exercise</div>
            <div className="text-sm font-semibold text-[#E8EEF7]">{replay.actual.action_taken}</div>
            <div className="text-xs text-[#8998AC]">Confidence: {replay.actual.confidence}%</div>
            <div className="text-xs text-[#C2974C]">{replay.actual.outcome}</div>
          </div>
          <div className="bg-[#141F30] border border-[#5B8DB8]/40 rounded-lg p-4 space-y-2">
            <div className="text-xs font-mono text-[#5B8DB8] uppercase">{replay.counterfactual.label}</div>
            <div className="text-sm font-semibold text-[#E8EEF7]">{replay.counterfactual.hypothetical_outcome}</div>
            <div className="text-xs text-[#4A8F72]">
              Added Info: {replay.counterfactual.added_information.join(', ')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AnalyticsPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <div className="p-6 max-w-6xl mx-auto space-y-6">
    <h1 className="text-xl font-bold text-[#E8EEF7] flex items-center gap-2">
      <BarChart3 className="w-5 h-5 text-[#5B8DB8]" /> Trust Calibration Analytics
    </h1>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {state.calibrations.length === 0 ? (
        <div className="col-span-3 bg-[#141F30] border border-slate-800 rounded-lg p-6 text-xs text-[#8998AC] text-center">
          Submit decisions to compute Brier score and trust calibration metrics.
        </div>
      ) : (
        state.calibrations.map((c) => (
          <div key={c.role} className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-mono text-sm font-bold text-[#E8EEF7]">{c.role}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#080D16] text-[#5B8DB8]">{c.calibration_status}</span>
            </div>
            <div className="text-xs text-[#8998AC] space-y-1 font-mono">
              <div>Brier Score: <span className="text-[#E8EEF7]">{c.brier_score}</span></div>
              <div>Evidence Discrimination: <span className="text-[#4A8F72]">{c.evidence_discrimination}</span></div>
              <div>Observations: <span className="text-[#E8EEF7]">{c.observations_count}</span></div>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);
