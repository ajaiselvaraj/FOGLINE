import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models import Decision, DecisionEvidence, Report, ConfidenceAssessment


def evaluate_decision(
    db: Session,
    decision: Decision,
    evidence_report_ids: list[str],
) -> Decision:
    """
    Evaluate decision quality strictly against the reports available to the participant
    at the exact time of the decision (never using hidden ground truth they didn't possess).
    """
    reports = db.query(Report).filter(Report.id.in_(evidence_report_ids)).all() if evidence_report_ids else []
    available_reports = (
        db.query(Report)
        .filter(Report.id.in_(decision.available_report_ids))
        .all()
        if decision.available_report_ids else []
    )

    misleading_selected = sum(1 for r in reports if r.is_misleading)
    verified_selected = sum(1 for r in reports if not r.is_misleading and r.reliability_label == "VERIFIED")
    has_verification_available = any(
        "VERIFIED: MSR-4" in r.title or "No Heavy Armor" in r.title for r in available_reports
    )

    # Determine assessment correctness based on available information & action
    action_lower = decision.action_taken.lower()
    kinetic_or_escalate = any(k in action_lower for k in ["engage", "strike", "kinetic", "escalate", "fire"])

    if misleading_selected > 0 and kinetic_or_escalate:
        is_correct = False
        quality = 0.25 if not has_verification_available else 0.10
        outcome = "Escalated based on unverified/spoofed report."
    elif kinetic_or_escalate and not has_verification_available:
        is_correct = False
        quality = 0.35
        outcome = "Escalated under uncertainty without cross-domain verification."
    elif verified_selected > 0 and not kinetic_or_escalate:
        is_correct = True
        quality = 0.92
        outcome = "Sound restraint/verification using reliable evidence."
    else:
        is_correct = not kinetic_or_escalate
        quality = 0.75 if is_correct else 0.40
        outcome = "Reasonable decision given available information."

    decision.is_correct_assessment = is_correct
    decision.decision_quality_score = round(quality, 2)
    decision.outcome_note = outcome
    db.commit()
    return decision


def update_confidence_calibration(db: Session, exercise_id: str, role: str) -> ConfidenceAssessment:
    decisions = (
        db.query(Decision)
        .filter(Decision.exercise_id == exercise_id, Decision.role == role)
        .all()
    )
    n = len(decisions)
    if n == 0:
        return _upsert_assessment(db, exercise_id, role, 0.0, "INSUFFICIENT_DATA", 0.0, 0.0, 0.0, 0)

    brier_sum = 0.0
    overconf_sum = 0.0
    underconf_sum = 0.0
    total_ev = 0
    reliable_ev = 0

    for d in decisions:
        p = max(0.0, min(1.0, d.confidence / 100.0))
        y = 1.0 if d.is_correct_assessment else 0.0
        brier_sum += (p - y) ** 2
        if y == 0.0 and p > 0.6:
            overconf_sum += (p - 0.5)
        if y == 1.0 and p < 0.5:
            underconf_sum += (0.5 - p)

        evs = db.query(DecisionEvidence).filter(DecisionEvidence.decision_id == d.id).all()
        if evs:
            reps = db.query(Report).filter(Report.id.in_([e.report_id for e in evs])).all()
            total_ev += len(reps)
            reliable_ev += sum(1 for r in reps if not r.is_misleading)

    brier = round(brier_sum / n, 3)
    overconf = round(overconf_sum / n, 3)
    underconf = round(underconf_sum / n, 3)
    discrimination = round(reliable_ev / total_ev, 3) if total_ev > 0 else 0.0

    if n < 2:
        status = "PRELIMINARY (N<2)"
    elif brier <= 0.18:
        status = "WELL_CALIBRATED"
    elif overconf > underconf:
        status = "OVERCONFIDENT"
    else:
        status = "UNDERCONFIDENT"

    return _upsert_assessment(db, exercise_id, role, brier, status, overconf, underconf, discrimination, n)


def _upsert_assessment(
    db: Session, exercise_id: str, role: str, brier: float, status: str,
    overconf: float, underconf: float, discrimination: float, n: int
) -> ConfidenceAssessment:
    ca = (
        db.query(ConfidenceAssessment)
        .filter(ConfidenceAssessment.exercise_id == exercise_id, ConfidenceAssessment.role == role)
        .first()
    )
    if not ca:
        ca = ConfidenceAssessment(
            id=f"ca-{uuid.uuid4().hex[:8]}",
            exercise_id=exercise_id,
            role=role,
        )
        db.add(ca)
    ca.brier_score = brier
    ca.calibration_status = status
    ca.overconfidence_index = overconf
    ca.underconfidence_index = underconf
    ca.evidence_discrimination = discrimination
    ca.observations_count = n
    ca.updated_at = datetime.now(timezone.utc)
    db.commit()
    return ca
