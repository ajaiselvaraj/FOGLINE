import React, { useState, useEffect } from 'react';
import { MessageSquare, Send, AlertCircle } from 'lucide-react';
import type { Account, ExerciseState, TeamMessageItem } from '../types/fogline';
import { apiFetch, formatClock } from '../lib/api';

interface ParticipantProps {
  state: ExerciseState;
  account: Account;
  onRefresh: () => void;
}

export const CommsCenterPage: React.FC<ParticipantProps> = ({ state, account }) => {
  const [messages, setMessages] = useState<TeamMessageItem[]>([]);
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('VHF-TACTICAL');

  const loadMessages = async () => {
    try {
      const res = await apiFetch<{ messages: TeamMessageItem[] }>(`/exercises/${state.exercise.id}/messages`);
      setMessages(res.messages);
    } catch {
      // ignore offline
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
        content: text.trim(),
      }),
    });
    setText('');
    loadMessages();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
        <MessageSquare className="w-6 h-6 text-sky-400" /> Team Alpha Communications Center
      </h1>
      <div className="glass-panel rounded-2xl p-5 h-[500px] flex flex-col">
        <div className="flex-1 overflow-y-auto space-y-2.5 mb-3 pr-1">
          {messages.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-16">No team messages yet.</div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-[#071329] border border-blue-500/20 text-xs">
                <div className="flex justify-between font-mono text-[10px] text-sky-300 mb-1">
                  <span>{m.sender_role} ({m.sender_name})</span>
                  <span className="text-slate-400">{m.channel_name} • {formatClock(m.sim_time_sec)}</span>
                </div>
                <div className="text-slate-100">{m.content}</div>
              </div>
            ))
          )}
        </div>
        <form onSubmit={send} className="flex flex-wrap gap-2">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-xs text-white font-mono"
          >
            {state.channels.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Transmit message to Team Alpha..."
            className="flex-1 min-w-[200px] bg-[#071329] border border-blue-500/35 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
          />
          <button type="submit" className="btn-electric px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};

export const DecisionPage: React.FC<{ state: ExerciseState }> = ({ state }) => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4">
    <h1 className="text-2xl font-bold text-white">Decision History & Immutable Records</h1>
    <div className="space-y-3">
      {state.decisions.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-xs text-slate-400 text-center">
          No decisions recorded yet.
        </div>
      ) : (
        state.decisions.map((d) => (
          <div key={d.id} className="glass-panel rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-sky-300">{d.id} • {d.role} • T+{d.sim_time_sec}s</span>
              <span className={d.is_correct_assessment ? 'text-emerald-400' : 'text-red-400'}>
                Confidence: {d.confidence}% • Quality: {d.decision_quality_score}
              </span>
            </div>
            <div className="text-sm font-semibold text-white">{d.action_taken}</div>
            <div className="text-xs text-slate-300">{d.explanation}</div>
            <div className="text-[11px] font-mono text-amber-300 flex items-center gap-1 pt-1">
              <AlertCircle className="w-3 h-3" /> {d.outcome_note}
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);

export const CommandInterfacePage: React.FC<ParticipantProps> = () => null;
