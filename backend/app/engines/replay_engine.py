import uuid
from sqlalchemy.orm import Session
from app.models import Decision, Report, ReplaySession


def run_what_if_replay(db: Session, exercise_id: str, decision_id: str, condition: str) -> dict | None:
    """
    Counterfactual What-If Replay.
    Does NOT modify original exercise records.
    Supported conditions:
      - verification_delivered
      - communication_restored
      - delayed_report_earlier
    """
    decision = db.query(Decision).filter(Decision.id == decision_id, Decision.exercise_id == exercise_id).first()
    if not decision:
        return None

    all_reports = db.query(Report).filter(Report.exercise_id == exercise_id).all()
    actual_reports = [r for r in all_reports if r.id in (decision.available_report_ids or [])]

    counterfactual_reports = list(actual_reports)
    added_info = []

    if condition == "verification_delivered":
        verif = [r for r in all_reports if "VERIFIED" in r.title and r.id not in (decision.available_report_ids or [])]
        counterfactual_reports.extend(verif)
        added_info = [r.title for r in verif] or ["Hypothetical: Recon Bravo verification confirming neutral patrol"]
        hypothetical_outcome = "With verification delivered, participant could have ruled out the spoofed FLASH report and avoided premature escalation."
    elif condition == "communication_restored":
        dropped_or_delayed = [r for r in all_reports if r.status in ("DROPPED", "DELAYED") and r.id not in (decision.available_report_ids or [])]
        counterfactual_reports.extend(dropped_or_delayed)
        added_info = [r.title for r in dropped_or_delayed] or ["Hypothetical: All dropped/delayed cross-domain reports restored"]
        hypothetical_outcome = "With communications restored, cross-domain SAR and Cyber telemetry would have been visible prior to decision."
    else:  # delayed_report_earlier
        delayed = [r for r in all_reports if r.deliver_at_sim_sec > decision.sim_time_sec]
        counterfactual_reports.extend(delayed)
        added_info = [r.title for r in delayed] or ["Hypothetical: Delayed intelligence arrived 45s earlier"]
        hypothetical_outcome = "Earlier delivery of delayed reports would have surfaced conflicting signatures before commitment."

    actual_snapshot = {
        "decision_id": decision.id,
        "role": decision.role,
        "sim_time_sec": decision.sim_time_sec,
        "action_taken": decision.action_taken,
        "confidence": decision.confidence,
        "available_reports": [{"id": r.id, "title": r.title, "reliability": r.reliability_label} for r in actual_reports],
        "outcome": decision.outcome_note,
    }

    counterfactual_snapshot = {
        "label": "HYPOTHETICAL COUNTERFACTUAL (NOT HISTORICAL FACT)",
        "condition": condition,
        "added_information": added_info,
        "available_reports": [{"id": r.id, "title": r.title, "reliability": r.reliability_label} for r in counterfactual_reports],
        "hypothetical_outcome": hypothetical_outcome,
    }

    replay = ReplaySession(
        id=f"rep-{uuid.uuid4().hex[:8]}",
        exercise_id=exercise_id,
        decision_id=decision.id,
        condition=condition,
        actual_snapshot=actual_snapshot,
        counterfactual_snapshot=counterfactual_snapshot,
    )
    db.add(replay)
    db.commit()

    return {
        "replay_id": replay.id,
        "actual": actual_snapshot,
        "counterfactual": counterfactual_snapshot,
    }
