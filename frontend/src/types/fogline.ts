export type RoleType = 'LAND' | 'AIR' | 'CYBER' | 'INSTRUCTOR';

export type PageId =
  | 'landing'
  | 'login'
  | 'instructor'
  | 'scenario'
  | 'command'
  | 'comms'
  | 'decision'
  | 'lineage'
  | 'monitoring'
  | 'aar'
  | 'replay'
  | 'analytics';

export interface Account {
  id: string;
  username: string;
  display_name: string;
  role: RoleType;
  domain: string;
  callsign: string;
}

export interface ExerciseState {
  exercise: {
    id: string;
    status: string;
    current_phase: string;
    sim_time_sec: number;
    demo_mode: boolean;
    adaptive_ew_enabled: boolean;
  };
  scenario: {
    id: string;
    name: string;
    description: string;
    map_center: [number, number];
    ground_truth_state: Record<string, string>;
  } | null;
  channels: Array<{
    id: string;
    name: string;
    domain: string;
    status: string;
    delay_sec: number;
    dropout_rate: number;
    usage_count: number;
  }>;
  sessions: Array<{
    id: string;
    role: string;
    connected: boolean;
    reports_received: number;
    decisions_submitted: number;
    current_confidence: number;
  }>;
  events: Array<{
    id: string;
    event_code: string;
    title: string;
    domain: string;
    sim_time_sec: number;
    triggered: boolean;
    ground_truth_fact: string;
    location: { lng: number; lat: number; label: string } | null;
  }>;
  reports: Array<{
    id: string;
    title: string;
    content: string;
    original_source: string;
    channel_name: string;
    domain: string;
    intended_recipient: string;
    status: string;
    reliability_label: string;
    is_misleading?: boolean;
    is_conflicting?: boolean;
    created_sim_sec: number;
    deliver_at_sim_sec: number;
    location: { lng: number; lat: number; label: string } | null;
  }>;
  decisions: Array<{
    id: string;
    role: string;
    action_taken: string;
    explanation: string;
    confidence: number;
    sim_time_sec: number;
    is_correct_assessment: boolean | null;
    decision_quality_score: number | null;
    outcome_note: string;
  }>;
  calibrations: Array<{
    role: string;
    brier_score: number;
    calibration_status: string;
    overconfidence_index: number;
    underconfidence_index: number;
    evidence_discrimination: number;
    observations_count: number;
  }>;
  degradations: Array<{
    id: string;
    type: string;
    parameters: Record<string, unknown>;
    reason: string;
    triggered_by: string;
    sim_time_sec: number;
  }>;
}
