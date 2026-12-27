import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { InstructorDashboardPage, ScenarioConfigPage, LiveMonitoringPage } from './pages/InstructorPages';
import { CommandInterfacePage, CommsCenterPage, DecisionPage } from './pages/ParticipantPages';
import { LineagePage, AARPage, ReplayPage, AnalyticsPage } from './pages/IntelligencePages';
import { apiFetch, FALLBACK_ACCOUNTS } from './lib/api';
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
    description: 'Fictional multi-domain training exercise involving uncertain information across land, air, cyber, and EW.',
    map_center: [14.5, 52.33],
    ground_truth_state: {},
  },
  channels: [],
  sessions: [],
  events: [],
  reports: [],
  decisions: [],
  calibrations: [],
  degradations: [],
};

export function App() {
  const [page, setPage] = useState<PageId>('landing');
  const [accounts, setAccounts] = useState<Account[]>(FALLBACK_ACCOUNTS);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(FALLBACK_ACCOUNTS[0]);
  const [state, setState] = useState<ExerciseState>(FALLBACK_STATE);

  const refreshState = useCallback(async () => {
    try {
      const data = await apiFetch<ExerciseState>('/exercises/active');
      setState(data);
    } catch {
      // keep fallback if backend offline
    }
  }, []);

  useEffect(() => {
    apiFetch<{ accounts: Account[] }>('/accounts')
      .then((res) => setAccounts(res.accounts))
      .catch(() => {});
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws/${state.exercise.id}/${selectedAccount?.role || 'INSTRUCTOR'}`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = () => {
        refreshState();
      };
    } catch {
      // ignore if offline
    }
    const timer = setInterval(refreshState, 3000);
    return () => {
      clearInterval(timer);
      ws?.close();
    };
  }, [state.exercise.id, selectedAccount?.role, refreshState]);

  const startDemo = async () => {
    try {
      const res = await apiFetch<{ exercise_id: string }>('/exercises/reset-demo', { method: 'POST' });
      await apiFetch(`/exercises/${res.exercise_id}/control/demo`, { method: 'POST' });
      await refreshState();
      setPage('instructor');
    } catch {
      setPage('instructor');
    }
  };

  const resetDemo = async () => {
    await apiFetch('/exercises/reset-demo', { method: 'POST' });
    await refreshState();
  };

  const activeAccount = selectedAccount || accounts[0];

  return (
    <div className="min-h-screen bg-[#080D16] text-[#E8EEF7] flex">
      <Sidebar
        currentPage={page}
        onNavigate={setPage}
        account={selectedAccount}
        simTimeSec={state.exercise.sim_time_sec}
        simStatus={state.exercise.status}
      />
      <main className="flex-1 overflow-y-auto min-h-screen">
        {page === 'landing' && <LandingPage onNavigate={setPage} onStartDemo={startDemo} />}
        {page === 'login' && (
          <LoginPage
            accounts={accounts}
            selectedAccount={selectedAccount}
            onSelectAccount={setSelectedAccount}
            onNavigate={setPage}
          />
        )}
        {page === 'instructor' && (
          <InstructorDashboardPage state={state} onRefresh={refreshState} onResetDemo={resetDemo} />
        )}
        {page === 'scenario' && <ScenarioConfigPage state={state} />}
        {page === 'monitoring' && <LiveMonitoringPage state={state} />}
        {page === 'command' && (
          <CommandInterfacePage state={state} account={activeAccount} onRefresh={refreshState} />
        )}
        {page === 'comms' && (
          <CommsCenterPage state={state} account={activeAccount} onRefresh={refreshState} />
        )}
        {page === 'decision' && <DecisionPage state={state} />}
        {page === 'lineage' && <LineagePage state={state} />}
        {page === 'aar' && <AARPage state={state} />}
        {page === 'replay' && <ReplayPage state={state} />}
        {page === 'analytics' && <AnalyticsPage state={state} />}
      </main>
    </div>
  );
}

export default App;
