import uuid
import hashlib
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models import (
    Report, ReportLineage, CommunicationChannel, DegradationEvent, ParticipantSession
)
from app.engines.lineage_engine import add_lineage_stage


def _deterministic_drop(report_id: str, dropout_rate: float) -> bool:
    if dropout_rate <= 0.0:
        return False
    if dropout_rate >= 1.0:
        return True
    digest = int(hashlib.sha256(report_id.encode()).hexdigest()[:8], 16)
    return (digest / 0xFFFFFFFF) < dropout_rate


def dispatch_report(
    db: Session,
    exercise_id: str,
    event_id: str | None,
    original_source: str,
    channel_name: str,
    domain: str,
    title: str,
    content: str,
    intended_recipient: str,
    reliability_label: str,
    sim_time_sec: int,
    location: dict | None = None,
    is_misleading: bool = False,
    is_conflicting: bool = False,
) -> Report:
    channel = (
        db.query(CommunicationChannel)
        .filter(CommunicationChannel.exercise_id == exercise_id, CommunicationChannel.name == channel_name)
        .first()
    )

    rep_id = f"REP-{uuid.uuid4().hex[:6].upper()}"
    delay = channel.delay_sec if channel else 0
    dropout_rate = channel.dropout_rate if channel else 0.0
    if channel:
        channel.usage_count += 1

    dropped = _deterministic_drop(rep_id, dropout_rate)
    transformations = []

    if dropped:
        status = "DROPPED"
        deliver_at = sim_time_sec
        transformations.append({"type": "DROPOUT", "channel": channel_name, "at_sim_sec": sim_time_sec})
    elif delay > 0:
        status = "DELAYED"
        deliver_at = sim_time_sec + delay
        transformations.append({"type": "DELAY", "delay_sec": delay, "channel": channel_name, "at_sim_sec": sim_time_sec})
    else:
        status = "DELIVERED"
        deliver_at = sim_time_sec

    if is_misleading:
        transformations.append({"type": "MANIPULATION", "detail": "Fictional spoofed injection", "at_sim_sec": sim_time_sec})

    rep = Report(
        id=rep_id,
        exercise_id=exercise_id,
        event_id=event_id,
        original_source=original_source,
        channel_name=channel_name,
        domain=domain,
        title=title,
        content=content,
        intended_recipient=intended_recipient,
        actual_recipient=intended_recipient if not dropped else None,
        status=status,
        reliability_label=reliability_label,
        is_misleading=is_misleading,
        is_conflicting=is_conflicting,
        created_sim_sec=sim_time_sec,
        deliver_at_sim_sec=deliver_at,
        delivered_at=datetime.now(timezone.utc) if status == "DELIVERED" else None,
        location=location,
        transformation_history=transformations,
    )
    db.add(rep)
    db.flush()

    # Lineage stages
    add_lineage_stage(db, rep.id, exercise_id, "ORIGINAL_SOURCE", f"Originated from {original_source} ({domain})", sim_time_sec)
    add_lineage_stage(db, rep.id, exercise_id, "REPORT_CREATION", f"Report '{title}' created at T+{sim_time_sec}s", sim_time_sec)
    add_lineage_stage(db, rep.id, exercise_id, "SIMULATED_TRANSMISSION", f"Transmitted via {channel_name} to {intended_recipient}", sim_time_sec)

    if dropped:
        add_lineage_stage(db, rep.id, exercise_id, "DELAY_DROPOUT_MODIFICATION", f"DROPPED on {channel_name} (dropout rate {int(dropout_rate*100)}%)", sim_time_sec)
    elif delay > 0:
        add_lineage_stage(db, rep.id, exercise_id, "DELAY_DROPOUT_MODIFICATION", f"DELAYED by {delay}s on {channel_name}; scheduled for T+{deliver_at}s", sim_time_sec)
    elif is_misleading:
        add_lineage_stage(db, rep.id, exercise_id, "DELAY_DROPOUT_MODIFICATION", "MODIFIED / SPOOFED injection detected in ground truth", sim_time_sec)

    if status == "DELIVERED":
        add_lineage_stage(db, rep.id, exercise_id, "RECIPIENT_DELIVERY", f"Delivered to {intended_recipient} at T+{sim_time_sec}s", sim_time_sec)
        _increment_session_reports(db, exercise_id, intended_recipient)

    db.commit()
    return rep


def _increment_session_reports(db: Session, exercise_id: str, recipient: str):
    q = db.query(ParticipantSession).filter(ParticipantSession.exercise_id == exercise_id)
    if recipient != "ALL":
        q = q.filter(ParticipantSession.role == recipient)
    for sess in q.all():
        sess.reports_received += 1


def process_delayed_reports(db: Session, exercise_id: str, current_sim_sec: int) -> list[Report]:
    due = (
        db.query(Report)
        .filter(
            Report.exercise_id == exercise_id,
            Report.status == "DELAYED",
            Report.deliver_at_sim_sec <= current_sim_sec,
        )
        .all()
    )
    delivered = []
    for rep in due:
        rep.status = "DELIVERED"
        rep.actual_recipient = rep.intended_recipient
        rep.delivered_at = datetime.now(timezone.utc)
        add_lineage_stage(
            db, rep.id, exercise_id, "RECIPIENT_DELIVERY",
            f"Delayed report delivered to {rep.intended_recipient} at T+{current_sim_sec}s",
            current_sim_sec,
        )
        _increment_session_reports(db, exercise_id, rep.intended_recipient)
        delivered.append(rep)
    if delivered:
        db.commit()
    return delivered


def apply_degradation(
    db: Session,
    exercise_id: str,
    channel_name: str,
    degradation_type: str,
    delay_sec: int = 0,
    dropout_rate: float = 0.0,
    reason: str = "",
    triggered_by: str = "INSTRUCTOR",
    sim_time_sec: int = 0,
) -> DegradationEvent:
    channel = (
        db.query(CommunicationChannel)
        .filter(CommunicationChannel.exercise_id == exercise_id, CommunicationChannel.name == channel_name)
        .first()
    )
    if channel:
        if degradation_type == "RECOVERY":
            channel.status = "NOMINAL"
            channel.delay_sec = 0
            channel.dropout_rate = 0.0
        elif degradation_type == "DELAY":
            channel.status = "DEGRADED"
            channel.delay_sec = delay_sec
        elif degradation_type == "DROPOUT":
            channel.status = "JAMMED" if dropout_rate >= 0.5 else "DEGRADED"
            channel.dropout_rate = dropout_rate
        elif degradation_type in ("CONFLICT", "MANIPULATION"):
            channel.status = "DEGRADED"

    evt = DegradationEvent(
        id=f"deg-{uuid.uuid4().hex[:8]}",
        exercise_id=exercise_id,
        channel_id=channel.id if channel else None,
        degradation_type=degradation_type,
        parameters={"channel": channel_name, "delay_sec": delay_sec, "dropout_rate": dropout_rate},
        reason=reason or f"{degradation_type} applied to {channel_name}",
        triggered_by=triggered_by,
        sim_time_sec=sim_time_sec,
    )
    db.add(evt)
    db.commit()
    return evt
