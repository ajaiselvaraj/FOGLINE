export type RoleType = 'LAND' | 'AIR' | 'CYBER' | 'INSTRUCTOR';

export type PageId =
  | 'landing'
  | 'live'
  | 'aar'
  | 'analytics'
  | 'settings'
  | 'lineage'
  | 'replay'
  | 'comms'
  | 'login'
  | 'instructor'
  | 'scenario'
  | 'command'
  | 'decision'
  | 'monitoring';

export interface Account {
  id: string;
  username: string;
  display_name: string;
  role: RoleType;
  domain: string;
  callsign: string;
}

export interface ChannelState {
  id: string;
  name: string;
  domain: string;
  status: string;
  delay_sec: number;
  dropout_rate: number;
  usage_count: number;
}

export interface SessionState {
  id: string;
  role: string;
  connected: boolean;
  reports_received: number;
  decisions_submitted: number;
  current_confidence: number;
}

export interface EventState {
  id: string;
  event_code: string;
  title: string;
  domain: string;
  sim_time_sec: number;
  triggered: boolean;
  ground_truth_fact: string;
  location: { lng: number; lat: number; label: string } | null;
}

export interface ReportState {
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
}

export interface DecisionState {
  id: string;
  role: string;
  action_taken: string;
  explanation: string;
  confidence: number;
  sim_time_sec: number;
  is_correct_assessment: boolean | null;
  decision_quality_score: number | null;
  outcome_note: string;
}

export interface CalibrationState {
  role: string;
  brier_score: number;
  calibration_status: string;
  overconfidence_index: number;
  underconfidence_index: number;
  evidence_discrimination: number;
  observations_count: number;
}

export interface DegradationState {
  id: string;
  type: string;
  parameters: Record<string, unknown>;
  reason: string;
  triggered_by: string;
  sim_time_sec: number;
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
  channels: ChannelState[];
  sessions: SessionState[];
  events: EventState[];
  reports: ReportState[];
  decisions: DecisionState[];
  calibrations: CalibrationState[];
  degradations: DegradationState[];
}

export interface LineageResponse {
  report: {
    id: string;
    title: string;
    original_source: string;
    channel_name: string;
    domain: string;
    intended_recipient: string;
    actual_recipient: string | null;
    status: string;
    reliability_label: string;
    is_misleading: boolean;
    is_conflicting: boolean;
    created_sim_sec: number;
    deliver_at_sim_sec: number;
    transformation_history: Array<{ type: string; detail?: string; channel?: string; delay_sec?: number; at_sim_sec?: number }>;
  };
  stages: Array<{
    id: string;
    stage: string;
    detail: string;
    sim_time_sec: number;
    timestamp: string | null;
  }>;
  referenced_by_decisions: Array<{
    id: string;
    role: string;
    action_taken: string;
    confidence: number;
    sim_time_sec: number;
  }>;
}

export interface TeamMessageItem {
  id: string;
  sender_role: string;
  sender_name: string;
  recipient_role: string;
  channel_name: string;
  content: string;
  status: string;
  sim_time_sec: number;
}

export interface AARSummary {
  exercise_id: string;
  duration_sec: number;
  status: string;
  overview: {
    participants: number;
    decisions_submitted: number;
    reports_total: number;
    reports_delivered: number;
    communication_disruptions: number;
  };
  individual_performance: Array<{
    role: string;
    reports_received: number;
    decisions_submitted: number;
    avg_decision_quality: number;
    brier_score: number;
    calibration_status: string;
    evidence_discrimination: number;
    messages_sent: number;
  }>;
  team_performance: {
    total_messages: number;
    avg_team_quality: number;
    conflicting_assessments: number;
  };
  information_analysis: {
    reports_received: number;
    reports_delayed: number;
    reports_dropped: number;
    misleading_reports: number;
  };
  timeline: Array<{
    id: string;
    sim_time_sec: number;
    role: string;
    action_taken: string;
    confidence: number;
    is_correct_assessment: boolean | null;
    decision_quality_score: number | null;
    outcome_note: string;
  }>;
}

export interface ReplayResponse {
  replay_id: string;
  actual: {
    decision_id: string;
    role: string;
    sim_time_sec: number;
    action_taken: string;
    confidence: number;
    available_reports: Array<{ id: string; title: string; reliability: string }>;
    outcome: string;
  };
  counterfactual: {
    label: string;
    condition: string;
    added_information: string[];
    available_reports: Array<{ id: string; title: string; reliability: string }>;
    hypothetical_outcome: string;
  };
}
