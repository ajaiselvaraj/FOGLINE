import uuid
from sqlalchemy.orm import Session
from app.models import (
    Exercise, ParticipantSession, Decision, Report, DegradationEvent,
    ConfidenceAssessment, TeamMessage, AARReport
)


def generate_aar(db: Session, exercise_id: str) -> dict:
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    sessions = db.query(ParticipantSession).filter(ParticipantSession.exercise_id == exercise_id).all()
    decisions = db.query(Decision).filter(Decision.exercise_id == exercise_id).order_by(Decision.sim_time_sec.asc()).all()
    reports = db.query(Report).filter(Report.exercise_id == exercise_id).all()
    degradations = db.query(DegradationEvent).filter(DegradationEvent.exercise_id == exercise_id).all()
    calibrations = db.query(ConfidenceAssessment).filter(ConfidenceAssessment.exercise_id == exercise_id).all()
    messages = db.query(TeamMessage).filter(TeamMessage.exercise_id == exercise_id).all()

    delivered = sum(1 for r in reports if r.status == "DELIVERED")
    delayed = sum(1 for r in reports if r.status == "DELAYED" or any(t.get("type") == "DELAY" for t in (r.transformation_history or [])))
    dropped = sum(1 for r in reports if r.status == "DROPPED")
    misleading = sum(1 for r in reports if r.is_misleading)

    cal_map = {c.role: c for c in calibrations}
    individual_perf = []
    for s in sessions:
        role_decs = [d for d in decisions if d.role == s.role]
        avg_q = round(sum(d.decision_quality_score or 0 for d in role_decs) / len(role_decs), 2) if role_decs else 0.0
        ca = cal_map.get(s.role)
        individual_perf.append({
            "role": s.role,
            "reports_received": s.reports_received,
            "decisions_submitted": len(role_decs),
            "avg_decision_quality": avg_q,
            "brier_score": ca.brier_score if ca else 0.0,
            "calibration_status": ca.calibration_status if ca else "INSUFFICIENT_DATA",
            "evidence_discrimination": ca.evidence_discrimination if ca else 0.0,
            "messages_sent": sum(1 for m in messages if m.sender_role == s.role),
        })

    summary = {
        "exercise_id": exercise_id,
        "duration_sec": ex.sim_time_sec if ex else 0,
        "status": ex.status if ex else "UNKNOWN",
        "overview": {
            "participants": len(sessions),
            "decisions_submitted": len(decisions),
            "reports_total": len(reports),
            "reports_delivered": delivered,
            "communication_disruptions": len(degradations),
        },
        "individual_performance": individual_perf,
        "team_performance": {
            "total_messages": len(messages),
            "avg_team_quality": round(sum(d.decision_quality_score or 0 for d in decisions) / len(decisions), 2) if decisions else 0.0,
            "conflicting_assessments": sum(1 for d in decisions if not d.is_correct_assessment),
        },
        "information_analysis": {
            "reports_received": delivered,
            "reports_delayed": delayed,
            "reports_dropped": dropped,
            "misleading_reports": misleading,
        },
        "timeline": [
            {
                "id": d.id,
                "sim_time_sec": d.sim_time_sec,
                "role": d.role,
                "action_taken": d.action_taken,
                "confidence": d.confidence,
                "is_correct_assessment": d.is_correct_assessment,
                "decision_quality_score": d.decision_quality_score,
                "outcome_note": d.outcome_note,
            }
            for d in decisions
        ],
    }

    aar = AARReport(
        id=f"aar-{uuid.uuid4().hex[:8]}",
        exercise_id=exercise_id,
        summary=summary,
    )
    db.add(aar)
    db.commit()
    return summary
