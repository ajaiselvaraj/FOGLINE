from sqlalchemy.orm import Session
from app.models import CommunicationChannel, Exercise


def evaluate_adaptive_ew(db: Session, exercise_id: str) -> dict:
    """
    Rule-based simulated EW opponent.
    Identifies the most relied-upon communication channel and recommends simulated degradation.
    """
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    if not ex or not ex.adaptive_ew_enabled:
        return {
            "enabled": False,
            "recommendation": None,
            "reason": "Adaptive EW Opponent is disabled by Instructor.",
        }

    channels = (
        db.query(CommunicationChannel)
        .filter(CommunicationChannel.exercise_id == exercise_id)
        .order_by(CommunicationChannel.usage_count.desc())
        .all()
    )
    if not channels:
        return {"enabled": True, "recommendation": None, "reason": "No active channels."}

    top = channels[0]
    if top.usage_count == 0:
        return {
            "enabled": True,
            "recommendation": None,
            "reason": "Monitoring channel traffic. Insufficient reliance data to recommend disruption.",
        }

    if top.status == "NOMINAL":
        return {
            "enabled": True,
            "recommendation": {
                "target_channel": top.name,
                "suggested_action": "DELAY",
                "delay_sec": 30,
                "dropout_rate": 0.25,
            },
            "reason": f"Team relies heavily on {top.name} ({top.usage_count} transmissions). Recommend 30s simulated delay to test cross-channel resilience.",
        }

    return {
        "enabled": True,
        "recommendation": {
            "target_channel": top.name,
            "suggested_action": "DROPOUT",
            "delay_sec": top.delay_sec,
            "dropout_rate": 0.5,
        },
        "reason": f"{top.name} is already {top.status} with {top.usage_count} transmissions. Recommend escalating to 50% simulated packet dropout.",
    }
