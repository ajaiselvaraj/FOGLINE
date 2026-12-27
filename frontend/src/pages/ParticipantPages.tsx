import React, { useState, useEffect } from 'react';
import { Send, CheckSquare, Square, AlertCircle, MessageSquare } from 'lucide-react';
import type { Account, ExerciseState } from '../types/fogline';
import { TacticalMap } from '../components/TacticalMap';
import { apiFetch } from '../lib/api';

interface ParticipantProps {
  state: ExerciseState;
  account: Account;
  onRefresh: () => void;
}

export const CommandInterfacePage: React.FC<ParticipantProps> = ({ state, account, onRefresh }) => {
  const [roleReports, setRoleReports] = useState<ExerciseState['reports']>([]);
  const [selectedEvidence, setSelectedEvidence] = useState<string[]>([]);
  const [actionTaken, setActionTaken] = useState('Hold & Request Cross-Domain Verification');
  const [explanation, setExplanation] = useState('');
  const [confidence, setConfidence] = useState(70);
  const [submitting, setSubmitting] = useState(false);

  const loadReports = async () => {
    try {
      const res = await apiFetch<{ reports: ExerciseState['reports'] }>(
        `/exercises/${state.exercise.id}/reports/${account.role}`
      );
      setRoleReports(res.reports);
    } catch {
      setRoleReports(
        state.reports.filter(
          (r) => r.status === 'DELIVERED' && (r.intended_recipient === account.role || r.intended_recipient === 'ALL')
        )
      );
    }
  };

  useEffect(() => {
    loadReports();
  }, [state.exercise.id, state.exercise.sim_time_sec, account.role, state.reports.length]);

  const toggleEvidence = (id: string) => {
    setSelectedEvidence((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!explanation.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch(`/exercises/${state.exercise.id}/decisions`, {
        method: 'POST',
        body: JSON.stringify({
          role: account.role,
          action_taken: actionTaken,
          explanation,
          confidence,
          evidence_report_ids: selectedEvidence,
        }),
      });
      setExplanation('');
      setSelectedEvidence([]);
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const mapMarkers = roleReports
    .filter((r) => r.location)
    .map((r) => ({
      id: r.id,
      lng: r.location!.lng,
      lat: r.location!.lat,
      label: `${r.domain}: ${r.id}`,
      domain: r.domain,
    }));

  return (
    <div className="p-4 space-y-4 max-w-[1600px] mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT: Identity, Objectives, Team */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="text-[10px] font-mono text-[#5B8DB8] uppercase">Participant Identity</div>
            <div className="text-sm font-bold text-[#E8EEF7]">{account.display_name}</div>
            <div className="text-xs text-[#8998AC]">{account.domain} • {account.callsign}</div>
          </div>

          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="text-[10px] font-mono text-[#8998AC] uppercase">Exercise Objectives</div>
            <ul className="text-xs text-[#E8EEF7] space-y-1.5 list-disc list-inside">
              <li>Assess incoming {account.role} reports for reliability</li>
              <li>Coordinate across degraded channels</li>
              <li>Submit calibrated, evidence-backed decisions</li>
            </ul>
          </div>

          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="text-[10px] font-mono text-[#8998AC] uppercase">Team Status</div>
            {state.sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b border-slate-800/60 last:border-0">
                <span className="font-mono text-[#E8EEF7]">{s.role}</span>
                <span className="text-[#4A8F72] font-mono text-[10px]">ACTIVE</span>
              </div>
            ))}
          </div>
        </div>

        {/* CENTER: Tactical Map */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-[#141F30] border border-slate-800 rounded-lg p-3 flex-1 min-h-[340px] flex flex-col">
            <div className="text-[10px] font-mono text-[#8998AC] uppercase mb-2">
              Fictional Scenario Map — {state.scenario?.name}
            </div>
            <div className="flex-1">
              <TacticalMap center={state.scenario?.map_center} markers={mapMarkers} />
            </div>
          </div>
        </div>

        {/* RIGHT: Incoming Reports */}
        <div className="lg:col-span-4 bg-[#141F30] border border-slate-800 rounded-lg p-4 flex flex-col max-h-[420px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono text-[#8998AC] uppercase">
              Incoming {account.role} Feed ({roleReports.length})
            </span>
            <span className="text-[10px] font-mono text-[#5B8DB8]">CLICK TO CITE EVIDENCE</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {roleReports.length === 0 ? (
              <div className="text-xs text-[#8998AC] py-8 text-center">
                Awaiting reports. Start the exercise from Instructor HQ.
              </div>
            ) : (
              roleReports.map((r) => {
                const selected = selectedEvidence.includes(r.id);
                return (
                  <div
                    key={r.id}
                    onClick={() => toggleEvidence(r.id)}
                    className={`p-3 rounded border cursor-pointer transition ${
                      selected
                        ? 'bg-[#5B8DB8]/10 border-[#5B8DB8]'
                        : 'bg-[#101827] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className="text-[#5B8DB8]">{r.id} • {r.original_source}</span>
                      <span className="text-[#8998AC]">via {r.channel_name} • T+{r.deliver_at_sim_sec}s</span>
                    </div>
                    <div className="text-xs font-semibold text-[#E8EEF7] flex items-center gap-1.5">
                      {selected ? <CheckSquare className="w-3.5 h-3.5 text-[#5B8DB8]" /> : <Square className="w-3.5 h-3.5 text-[#8998AC]" />}
                      {r.title}
                    </div>
                    <p className="text-xs text-[#8998AC] mt-1 leading-relaxed">{r.content}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM: Decision Submission Panel */}
      <form onSubmit={submitDecision} className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono uppercase text-[#5B8DB8]">
            Decision Submission & Trust Calibration ({selectedEvidence.length} reports cited)
          </div>
          <div className="text-xs font-mono text-[#E8EEF7]">
            Confidence: <span className="text-[#5B8DB8] font-bold">{confidence}%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-[#8998AC] mb-1">Recommended Action</label>
            <select
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              className="w-full bg-[#080D16] border border-slate-700 rounded px-3 py-2 text-xs text-[#E8EEF7]"
            >
              <option>Hold & Request Cross-Domain Verification</option>
              <option>Issue Tactical Advisory to Adjacent Units</option>
              <option>Escalate / Authorize Kinetic Engagement</option>
              <option>Switch to HF-BACKUP & Isolate Relay</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#8998AC] mb-1">Confidence Level (0% - 100%)</label>
            <input
              type="range"
              min={0}
              max={100}
              value={confidence}
              onChange={(e) => setConfidence(Number(e.target.value))}
              className="w-full accent-[#5B8DB8] mt-2"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting || !explanation.trim()}
              className="w-full py-2 px-4 rounded bg-[#5B8DB8] text-[#080D16] font-semibold text-xs hover:bg-[#5B8DB8]/90 disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Submit Decision
            </button>
          </div>
        </div>

        <textarea
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Explain your assessment, why you trust or distrust the cited reports, and any information gaps..."
          rows={2}
          className="w-full bg-[#080D16] border border-slate-700 rounded px-3 py-2 text-xs text-[#E8EEF7] placeholder:text-[#8998AC]"
        />
      </form>
    </div>
  );
};

export const CommsCenterPage: React.FC<ParticipantProps> = ({ state, account }) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('VHF-TACTICAL');

  const loadMessages = async () => {
    try {
      const res = await apiFetch<{ messages: any[] }>(`/exercises/${state.exercise.id}/messages`);
      setMessages(res.messages);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMessages();
  }, [state.exercise.id, state.exercise.sim_time_sec]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await apiFetch(`/exercises/${state.exercise.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        sender_role: account.role,
        sender_name: account.display_name,
        recipient_role: 'ALL',
        channel_name: channel,
        content: text,
      }),
    });
    setText('');
    loadMessages();
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-[#E8EEF7] flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-[#5B8DB8]" /> Communication Center
      </h1>
      <div className="bg-[#141F30] border border-slate-800 rounded-lg p-4 h-[420px] flex flex-col">
        <div className="flex-1 overflow-y-auto space-y-2.5 mb-3">
          {messages.length === 0 ? (
            <div className="text-xs text-[#8998AC] text-center py-12">No team messages yet.</div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-2.5 rounded bg-[#101827] border border-slate-800 text-xs">
                <div className="flex justify-between font-mono text-[10px] text-[#5B8DB8] mb-1">
                  <span>{m.sender_role} ({m.sender_name})</span>
                  <span>{m.channel_name} • T+{m.sim_time_sec}s</span>
                </div>
                <div className="text-[#E8EEF7]">{m.content}</div>
              </div>
            ))
          )}
        </div>
        <form onSubmit={send} className="flex gap-2">
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="bg-[#080D16] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#E8EEF7]">
            {state.channels.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Transmit message to team..."
            className="flex-1 bg-[#080D16] border border-slate-700 rounded px-3 py-2 text-xs text-[#E8EEF7]"
          />
          <button type="submit" className="px-4 py-2 rounded bg-[#5B8DB8] text-[#080D16] font-semibold text-xs">
            Send
          </button>
        </form>
      </div>
    </div>
  );
};

export const DecisionPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <div className="p-6 max-w-5xl mx-auto space-y-4">
    <h1 className="text-xl font-bold text-[#E8EEF7]">Decision History & Immutable Records</h1>
    <div className="space-y-3">
      {state.decisions.length === 0 ? (
        <div className="bg-[#141F30] border border-slate-800 rounded-lg p-6 text-xs text-[#8998AC] text-center">
          No decisions recorded yet.
        </div>
      ) : (
        state.decisions.map((d) => (
          <div key={d.id} className="bg-[#141F30] border border-slate-800 rounded-lg p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#5B8DB8]">{d.id} • {d.role} • T+{d.sim_time_sec}s</span>
              <span className={d.is_correct_assessment ? 'text-[#4A8F72]' : 'text-[#B85656]'}>
                Confidence: {d.confidence}% • Quality: {d.decision_quality_score}
              </span>
            </div>
            <div className="text-sm font-semibold text-[#E8EEF7]">{d.action_taken}</div>
            <div className="text-xs text-[#8998AC]">{d.explanation}</div>
            <div className="text-[11px] font-mono text-[#C2974C] flex items-center gap-1 pt-1">
              <AlertCircle className="w-3 h-3" /> {d.outcome_note}
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);
