import React, { useState, useEffect, useCallback } from 'react';
import { X, Send, Users, Radio, MessageSquare } from 'lucide-react';
import type { Account, ExerciseState, TeamMessageItem } from '../types/fogline';
import { apiFetch, formatClock } from '../lib/api';

interface CommsDrawerProps {
  open: boolean;
  onClose: () => void;
  state: ExerciseState;
  account: Account;
}

export const CommsDrawer: React.FC<CommsDrawerProps> = ({ open, onClose, state, account }) => {
  const [messages, setMessages] = useState<TeamMessageItem[]>([]);
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('VHF-TACTICAL');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    try {
      const res = await apiFetch<{ messages: TeamMessageItem[] }>(`/exercises/${state.exercise.id}/messages`);
      setMessages(res.messages);
    } catch {
      // keep existing messages if backend offline
    }
  }, [state.exercise.id]);

  useEffect(() => {
    if (open) loadMessages();
  }, [open, loadMessages, state.exercise.sim_time_sec]);

  if (!open) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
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
      await loadMessages();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          sender_role: account.role,
          sender_name: account.display_name,
          recipient_role: 'ALL',
          channel_name: channel,
          content: text.trim(),
          status: 'LOCAL_PREVIEW',
          sim_time_sec: state.exercise.sim_time_sec,
        },
      ]);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative w-full max-w-md h-full glass-panel-strong flex flex-col border-l border-sky-400/35 animate-fade-in-up">
        <div className="px-5 py-4 border-b border-blue-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Team Alpha Coordination</h2>
              <p className="text-[11px] font-mono text-slate-400">
                {state.sessions.length || 3} Roles Connected • Live Channel Sync
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/60 hover:bg-slate-700/60 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Channel Status Strip */}
        <div className="px-5 py-3 border-b border-blue-500/15 bg-[#040c1b]/60">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <Radio className="w-3 h-3 text-sky-400" /> Active Channels
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(state.channels.length > 0
              ? state.channels
              : [
                  { id: 'c1', name: 'VHF-TACTICAL', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0 },
                  { id: 'c2', name: 'SATCOM-ALPHA', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0 },
                ]
            ).map((ch) => (
              <div
                key={ch.id}
                className="px-2.5 py-1.5 rounded-lg bg-[#09162e] border border-blue-500/15 flex items-center justify-between text-[10px] font-mono"
              >
                <span className="text-slate-200 truncate">{ch.name}</span>
                <span
                  className={
                    ch.status === 'NOMINAL'
                      ? 'text-emerald-400'
                      : ch.status === 'DEGRADED'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }
                >
                  {ch.status === 'NOMINAL' ? 'OK' : ch.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {messages.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-xs text-slate-400">No coordination messages yet.</div>
              <div className="text-[11px] text-slate-500">
                Cross-check conflicting reports with Air, Cyber, and Land commanders.
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.sender_role === account.role;
              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border text-xs ${
                    mine
                      ? 'bg-blue-600/18 border-sky-400/40 ml-4'
                      : 'bg-[#09162e]/80 border-blue-500/15 mr-4'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                    <span className="text-sky-300 font-semibold">
                      {m.sender_role} • {m.sender_name}
                    </span>
                    <span className="text-slate-500">{m.channel_name} • {formatClock(m.sim_time_sec)}</span>
                  </div>
                  <p className="text-slate-100 leading-relaxed">{m.content}</p>
                </div>
              );
            })
          )}
        </div>

        {/* Send Form */}
        <form onSubmit={send} className="p-4 border-t border-blue-500/20 bg-[#040c1b]/80 space-y-2">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="w-full bg-[#08152d] border border-blue-500/30 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono focus:outline-none focus:border-sky-400"
          >
            {(state.channels.length > 0
              ? state.channels
              : [{ id: 'v', name: 'VHF-TACTICAL' }, { id: 's', name: 'SATCOM-ALPHA' }, { id: 'h', name: 'HF-BACKUP' }]
            ).map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Transmit as ${account.role}...`}
              className="flex-1 bg-[#08152d] border border-blue-500/30 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="btn-electric px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
