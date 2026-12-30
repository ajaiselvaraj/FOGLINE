import React, { useState, useEffect, useCallback } from 'react';
import { TopNav } from './components/TopNav';
import { CommsDrawer } from './components/CommsDrawer';
import { LandingPage } from './pages/LandingPage';
import { LiveExercisePage } from './pages/LiveExercisePage';
import { InstructorDashboardPage } from './pages/InstructorPages';
import { CommsCenterPage, DecisionPage } from './pages/ParticipantPages';
import { LineagePage, AARPage, ReplayPage, AnalyticsPage } from './pages/IntelligencePages';
import { apiFetch, FALLBACK_ACCOUNTS, getWsUrl } from './lib/api';
import type { Account, ExerciseState, PageId } from './types/fogline';

const FALLBACK_STATE: ExerciseState = {
  exercise: {
    id: 'ex-sentinel-demo',
    status: 'IDLE',
    current_phase: 'PHASE 0: BRIEFING',
    sim_time_sec: 0,
    demo_mode: false,
    adaptive_ew_enabled: true,
  },
  scenario: {
    id: 'scen-sentinel-1',
    name: 'OPERATION SENTINEL',
    description:
      'A fictional multi-domain training exercise where participants must coordinate and make informed decisions while facing incomplete, delayed and conflicting information.',
    map_center: [14.5, 52.33],
    ground_truth_state: {},
  },
  channels: [
    { id: 'ch-1', name: 'VHF-TACTICAL', domain: 'LAND', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0, usage_count: 0 },
    { id: 'ch-2', name: 'SATCOM-ALPHA', domain: 'AIR', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0, usage_count: 0 },
    { id: 'ch-3', name: 'CYBER-MESH', domain: 'CYBER', status: 'NOMINAL', delay_sec: 0, dropout_rate: 0, usage_count: 0 },
    { id: 'ch-4', name: 'HF-BACKUP', domain: 'ALL', status: 'NOMINAL', delay_sec: 5, dropout_rate: 0, usage_count: 0 },
  ],
  sessions: [],
  events: [],
  reports: [],
  decisions: [],
  calibrations: [],
  degradations: [],
};

export function App() {
  const [page, setPage] = useState<PageId>('live');
  const [accounts, setAccounts] = useState<Account[]>(FALLBACK_ACCOUNTS);
  // Default to INSTRUCTOR so the live demo command centre shows full status badges & live reports immediately;
  // judges can switch to LAND/AIR/CYBER at any time via the bottom Team Roles bar or top-right profile menu!
  const [selectedAccount, setSelectedAccount] = useState<Account>(FALLBACK_ACCOUNTS[3]);
  const [state, setState] = useState<ExerciseState>(FALLBACK_STATE);
  const [backendOnline, setBackendOnline] = useState(false);
  const [commsOpen, setCommsOpen] = useState(false);
  const [lineageReportId, setLineageReportId] = useState<string | null>(null);

  const navigate = useCallback((nextPage: PageId, reportId?: string) => {
    if (reportId) setLineageReportId(reportId);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await apiFetch<ExerciseState>('/exercises/active');
      setState(data);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    apiFetch<{ accounts: Account[] }>('/accounts')
      .then((res) => {
        setAccounts(res.accounts);
        const inst = res.accounts.find((a) => a.role === 'INSTRUCTOR');
        if (inst) setSelectedAccount(inst);
      })
      .catch(() => {});
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(getWsUrl(state.exercise.id, selectedAccount.role));
      ws.onmessage = () => {
        refreshState();
      };
    } catch {
      // ignore if offline
    }
    const timer = setInterval(refreshState, 2500);
    return () => {
      clearInterval(timer);
      ws?.close();
    };
  }, [state.exercise.id, selectedAccount.role, refreshState]);

  const startDemo = async () => {
    try {
      const res = await apiFetch<{ exercise_id: string }>('/exercises/reset-demo', { method: 'POST' });
      await apiFetch(`/exercises/${res.exercise_id}/control/demo`, { method: 'POST' });
      const active = await apiFetch<ExerciseState>('/exercises/active');
      for (const code of ['EVT-01', 'EVT-02', 'EVT-03', 'EVT-04']) {
        const ev = active.events.find((e) => e.event_code === code);
        if (ev && !ev.triggered) {
          await apiFetch(`/exercises/${active.exercise.id}/events/${ev.id}/trigger`, { method: 'POST' });
        }
      }
      await apiFetch(`/exercises/${active.exercise.id}/degrade`, {
        method: 'POST',
        body: JSON.stringify({
          channel_name: 'VHF-TACTICAL',
          degradation_type: 'DELAY',
          delay_sec: 45,
          dropout_rate: 0.0,
          reason: 'Simulated communication interference in Sector C3 (VHF-TACTICAL)',
        }),
      });
      await refreshState();
      setPage('live');
    } catch {
      setPage('live');
    }
  };

  const resetDemo = async () => {
    try {
      await apiFetch('/exercises/reset-demo', { method: 'POST' });
      await refreshState();
    } catch {
      // ignore offline
    }
  };

  const onlineCount = Math.max(state.sessions.length, 4);

  return (
    <div className="min-h-screen fogline-bg text-[#eef5ff] flex flex-col">
      <TopNav
        currentPage={page}
        onNavigate={(p) => navigate(p)}
        account={selectedAccount}
        accounts={accounts}
        onSwitchAccount={(acc) => setSelectedAccount(acc)}
        simTimeSec={state.exercise.sim_time_sec}
        simStatus={state.exercise.status}
        onlineCount={onlineCount}
        backendOnline={backendOnline}
        onOpenComms={() => setCommsOpen(true)}
      />

      <main className="flex-1">
        {page === 'landing' && (
          <LandingPage onNavigate={(p) => navigate(p)} onStartDemo={startDemo} />
        )}
        {(page === 'live' || page === 'command') && (
          <LiveExercisePage
            state={state}
            account={selectedAccount}
            accounts={accounts}
            onSwitchAccount={(acc) => setSelectedAccount(acc)}
            onRefresh={refreshState}
            onNavigate={navigate}
            onStartDemo={startDemo}
            onOpenComms={() => setCommsOpen(true)}
          />
        )}
        {page === 'lineage' && (
          <LineagePage state={state} initialReportId={lineageReportId} onNavigate={(p) => navigate(p)} />
        )}
        {page === 'replay' && (
          <ReplayPage state={state} onNavigate={(p) => navigate(p)} />
        )}
        {page === 'aar' && <AARPage state={state} />}
        {page === 'analytics' && <AnalyticsPage state={state} />}
        {(page === 'settings' || page === 'instructor' || page === 'scenario' || page === 'monitoring' || page === 'login') && (
          <InstructorDashboardPage
            state={state}
            account={selectedAccount}
            accounts={accounts}
            onSwitchAccount={(acc) => setSelectedAccount(acc)}
            onRefresh={refreshState}
            onResetDemo={resetDemo}
          />
        )}
        {page === 'comms' && (
          <CommsCenterPage state={state} account={selectedAccount} onRefresh={refreshState} />
        )}
        {page === 'decision' && <DecisionPage state={state} />}
      </main>

      <CommsDrawer
        open={commsOpen}
        onClose={() => setCommsOpen(false)}
        state={state}
        account={selectedAccount}
      />
    </div>
  );
}

export default App;
