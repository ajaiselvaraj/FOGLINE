import uuid
from sqlalchemy.orm import Session
from app.models import Report, ReportLineage, DecisionEvidence, Decision


def add_lineage_stage(
    db: Session,
    report_id: str,
    exercise_id: str,
    stage: str,
    detail: str,
    sim_time_sec: int,
):
    db.add(ReportLineage(
        id=f"lin-{uuid.uuid4().hex[:8]}",
        report_id=report_id,
        exercise_id=exercise_id,
        stage=stage,
        detail=detail,
        sim_time_sec=sim_time_sec,
    ))


def get_report_lineage(db: Session, report_id: str) -> dict | None:
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        return None
    stages = (
        db.query(ReportLineage)
        .filter(ReportLineage.report_id == report_id)
        .order_by(ReportLineage.sim_time_sec.asc(), ReportLineage.timestamp.asc())
        .all()
    )
    evidences = db.query(DecisionEvidence).filter(DecisionEvidence.report_id == report_id).all()
    decision_ids = [e.decision_id for e in evidences]
    decisions = db.query(Decision).filter(Decision.id.in_(decision_ids)).all() if decision_ids else []

    return {
        "report": {
            "id": report.id,
            "title": report.title,
            "original_source": report.original_source,
            "channel_name": report.channel_name,
            "domain": report.domain,
            "intended_recipient": report.intended_recipient,
            "actual_recipient": report.actual_recipient,
            "status": report.status,
            "reliability_label": report.reliability_label,
            "is_misleading": report.is_misleading,
            "is_conflicting": report.is_conflicting,
            "created_sim_sec": report.created_sim_sec,
            "deliver_at_sim_sec": report.deliver_at_sim_sec,
            "transformation_history": report.transformation_history,
        },
        "stages": [
            {
                "id": s.id,
                "stage": s.stage,
                "detail": s.detail,
                "sim_time_sec": s.sim_time_sec,
                "timestamp": s.timestamp.isoformat() if s.timestamp else None,
            }
            for s in stages
        ],
        "referenced_by_decisions": [
            {
                "id": d.id,
                "role": d.role,
                "action_taken": d.action_taken,
                "confidence": d.confidence,
                "sim_time_sec": d.sim_time_sec,
            }
            for d in decisions
        ],
    }
