from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Role(Base):
    __tablename__ = "roles"
    id = Column(String, primary_key=True)
    name = Column(String, unique=True, nullable=False)  # LAND, AIR, CYBER, INSTRUCTOR
    domain = Column(String, nullable=False)
    description = Column(Text, default="")


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True)
    username = Column(String, unique=True, nullable=False)
    display_name = Column(String, nullable=False)
    role_id = Column(String, ForeignKey("roles.id"), nullable=False)
    callsign = Column(String, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class Scenario(Base):
    __tablename__ = "scenarios"
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    map_center = Column(JSON, default=lambda: [14.5, 52.3])
    ground_truth_state = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)


class Exercise(Base):
    __tablename__ = "exercises"
    id = Column(String, primary_key=True)
    scenario_id = Column(String, ForeignKey("scenarios.id"), nullable=False)
    status = Column(String, default="IDLE")  # IDLE, RUNNING, PAUSED, ENDED
    current_phase = Column(String, default="PHASE 0: BRIEFING")
    sim_time_sec = Column(Integer, default=0)
    demo_mode = Column(Boolean, default=False)
    adaptive_ew_enabled = Column(Boolean, default=True)
    started_at = Column(DateTime, nullable=True)
    ended_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class ScenarioEvent(Base):
    __tablename__ = "scenario_events"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    event_code = Column(String, nullable=False)
    title = Column(String, nullable=False)
    domain = Column(String, nullable=False)  # LAND, AIR, CYBER, EW
    sim_time_sec = Column(Integer, nullable=False)
    triggered = Column(Boolean, default=False)
    triggered_at = Column(DateTime, nullable=True)
    ground_truth_fact = Column(Text, nullable=False)
    location = Column(JSON, nullable=True)  # {"lng": float, "lat": float, "label": str}


class CommunicationChannel(Base):
    __tablename__ = "communication_channels"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    name = Column(String, nullable=False)  # SATCOM-ALPHA, VHF-TACTICAL, HF-BACKUP, CYBER-MESH
    domain = Column(String, nullable=False)
    status = Column(String, default="NOMINAL")  # NOMINAL, DEGRADED, JAMMED, OFFLINE
    delay_sec = Column(Integer, default=0)
    dropout_rate = Column(Float, default=0.0)
    usage_count = Column(Integer, default=0)


class DegradationEvent(Base):
    __tablename__ = "degradation_events"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    channel_id = Column(String, ForeignKey("communication_channels.id"), nullable=True)
    degradation_type = Column(String, nullable=False)  # DELAY, DROPOUT, CONFLICT, MANIPULATION, RECOVERY
    parameters = Column(JSON, default=dict)
    reason = Column(Text, default="")
    triggered_by = Column(String, default="INSTRUCTOR")  # INSTRUCTOR, ADAPTIVE_EW
    sim_time_sec = Column(Integer, default=0)
    created_at = Column(DateTime, default=utcnow)


class Report(Base):
    __tablename__ = "reports"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    event_id = Column(String, ForeignKey("scenario_events.id"), nullable=True)
    original_source = Column(String, nullable=False)
    channel_name = Column(String, default="SATCOM-ALPHA")
    domain = Column(String, nullable=False)
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    intended_recipient = Column(String, nullable=False)  # LAND, AIR, CYBER, ALL
    actual_recipient = Column(String, nullable=True)
    status = Column(String, default="QUEUED")  # QUEUED, DELAYED, DELIVERED, DROPPED, MODIFIED
    reliability_label = Column(String, default="VERIFIED")  # VERIFIED, UNVERIFIED, CONFLICTING, MISLEADING
    is_misleading = Column(Boolean, default=False)
    is_conflicting = Column(Boolean, default=False)
    created_sim_sec = Column(Integer, default=0)
    deliver_at_sim_sec = Column(Integer, default=0)
    delivered_at = Column(DateTime, nullable=True)
    location = Column(JSON, nullable=True)
    transformation_history = Column(JSON, default=list)


class ReportLineage(Base):
    __tablename__ = "report_lineage"
    id = Column(String, primary_key=True)
    report_id = Column(String, ForeignKey("reports.id"), nullable=False)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    stage = Column(String, nullable=False)
    detail = Column(Text, nullable=False)
    sim_time_sec = Column(Integer, default=0)
    timestamp = Column(DateTime, default=utcnow)


class ParticipantSession(Base):
    __tablename__ = "participant_sessions"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    role = Column(String, nullable=False)
    connected = Column(Boolean, default=True)
    last_activity = Column(DateTime, default=utcnow)
    reports_received = Column(Integer, default=0)
    decisions_submitted = Column(Integer, default=0)
    current_confidence = Column(Float, default=0.0)


class Decision(Base):
    __tablename__ = "decisions"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    role = Column(String, nullable=False)
    action_taken = Column(String, nullable=False)
    explanation = Column(Text, nullable=False)
    confidence = Column(Float, nullable=False)  # 0 to 100
    sim_time_sec = Column(Integer, default=0)
    scenario_state_snapshot = Column(JSON, default=dict)
    available_report_ids = Column(JSON, default=list)
    is_correct_assessment = Column(Boolean, nullable=True)
    decision_quality_score = Column(Float, nullable=True)
    outcome_note = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)


class DecisionEvidence(Base):
    __tablename__ = "decision_evidence"
    id = Column(String, primary_key=True)
    decision_id = Column(String, ForeignKey("decisions.id"), nullable=False)
    report_id = Column(String, ForeignKey("reports.id"), nullable=False)


class ConfidenceAssessment(Base):
    __tablename__ = "confidence_assessments"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    role = Column(String, nullable=False)
    brier_score = Column(Float, default=0.0)
    calibration_status = Column(String, default="INSUFFICIENT_DATA")
    overconfidence_index = Column(Float, default=0.0)
    underconfidence_index = Column(Float, default=0.0)
    evidence_discrimination = Column(Float, default=0.0)
    observations_count = Column(Integer, default=0)
    updated_at = Column(DateTime, default=utcnow)


class ReplaySession(Base):
    __tablename__ = "replay_sessions"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    decision_id = Column(String, ForeignKey("decisions.id"), nullable=False)
    condition = Column(String, nullable=False)  # verification_delivered, communication_restored, delayed_report_earlier
    actual_snapshot = Column(JSON, default=dict)
    counterfactual_snapshot = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)


class AARReport(Base):
    __tablename__ = "aar_reports"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    summary = Column(JSON, default=dict)
    generated_at = Column(DateTime, default=utcnow)


class TeamMessage(Base):
    __tablename__ = "team_messages"
    id = Column(String, primary_key=True)
    exercise_id = Column(String, ForeignKey("exercises.id"), nullable=False)
    sender_role = Column(String, nullable=False)
    sender_name = Column(String, nullable=False)
    recipient_role = Column(String, default="ALL")
    channel_name = Column(String, default="VHF-TACTICAL")
    content = Column(Text, nullable=False)
    status = Column(String, default="DELIVERED")  # DELIVERED, DELAYED, DROPPED
    sim_time_sec = Column(Integer, default=0)
    created_at = Column(DateTime, default=utcnow)
