import asyncio
import uuid
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import Base, engine, SessionLocal, get_db
from app.config import DEMO_ACCOUNTS
from app.models import (
    Exercise, Scenario, ScenarioEvent, Report, CommunicationChannel,
    DegradationEvent, ParticipantSession, Decision, DecisionEvidence,
    ConfidenceAssessment, TeamMessage
)
from app.engines.scenario_engine import seed_database, create_exercise_instance, SENTINEL_EVENTS
from app.engines.degradation_engine import dispatch_report, process_delayed_reports, apply_degradation
from app.engines.lineage_engine import get_report_lineage, add_lineage_stage
from app.engines.calibration_engine import evaluate_decision, update_confidence_calibration
from app.engines.adaptive_ew_engine import evaluate_adaptive_ew
from app.engines.aar_engine import generate_aar
from app.engines.replay_engine import run_what_if_replay
from app.ws_manager import ws_manager


async def simulation_loop():
    while True:
        await asyncio.sleep(1)
        db = SessionLocal()
        try:
            running = db.query(Exercise).filter(Exercise.status == "RUNNING").all()
            for ex in running:
                ex.sim_time_sec += 1
                # Update phase
                if ex.sim_time_sec < 45:
                    ex.current_phase = "PHASE 1: INITIAL DETECTION"
                elif ex.sim_time_sec < 110:
                    ex.current_phase = "PHASE 2: MULTI-DOMAIN CORRELATION"
                elif ex.sim_time_sec < 165:
                    ex.current_phase = "PHASE 3: DEGRADATION & CONFLICT"
                else:
                    ex.current_phase = "PHASE 4: VERIFICATION & RESOLUTION"

                # Trigger due scenario events
                due_events = (
                    db.query(ScenarioEvent)
                    .filter(
                        ScenarioEvent.exercise_id == ex.id,
                        ScenarioEvent.triggered == False,
                        ScenarioEvent.sim_time_sec <= ex.sim_time_sec,
                    )
                    .all()
                )
                for ev in due_events:
                    ev.triggered = True
                    ev.triggered_at = datetime.now(timezone.utc)
                    template = next((t for t in SENTINEL_EVENTS if t["event_code"] == ev.event_code), None)
                    if template:
                        for rep_t in template["reports"]:
                            dispatch_report(
                                db=db,
                                exercise_id=ex.id,
                                event_id=ev.id,
                                original_source=rep_t["original_source"],
                                channel_name=rep_t["channel_name"],
                                domain=rep_t["domain"],
                                title=rep_t["title"],
                                content=rep_t["content"],
                                intended_recipient=rep_t["intended_recipient"],
                                reliability_label=rep_t["reliability_label"],
                                sim_time_sec=ex.sim_time_sec,
                                location=ev.location,
                                is_misleading=rep_t["is_misleading"],
                                is_conflicting=rep_t["is_conflicting"],
                            )

                # Process delayed reports
                process_delayed_reports(db, ex.id, ex.sim_time_sec)
                db.commit()

                await ws_manager.broadcast(ex.id, {
                    "type": "TICK",
                    "sim_time_sec": ex.sim_time_sec,
                    "phase": ex.current_phase,
                    "status": ex.status,
                })
        except Exception:
            pass
        finally:
            db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    task = asyncio.create_task(simulation_loop())
    yield
    task.cancel()


app = FastAPI(title="FogLine Simulation API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DegradationRequest(BaseModel):
    channel_name: str
    degradation_type: str  # DELAY, DROPOUT, CONFLICT, MANIPULATION, RECOVERY
    delay_sec: int = 0
    dropout_rate: float = 0.0
    reason: str = ""
    triggered_by: str = "INSTRUCTOR"


class DecisionRequest(BaseModel):
    role: str
    action_taken: str
    explanation: str
    confidence: float
    evidence_report_ids: list[str]


class MessageRequest(BaseModel):
    sender_role: str
    sender_name: str
    recipient_role: str = "ALL"
    channel_name: str = "VHF-TACTICAL"
    content: str


class ReplayRequest(BaseModel):
    decision_id: str
    condition: str


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "FogLine"}


@app.get("/api/accounts")
def get_accounts():
    return {"accounts": DEMO_ACCOUNTS}


@app.get("/api/exercises/active")
def get_active_exercise(db: Session = Depends(get_db)):
    ex = db.query(Exercise).order_by(Exercise.created_at.desc()).first()
    if not ex:
        ex_id = seed_database(db)
        ex = db.query(Exercise).filter(Exercise.id == ex_id).first()
    scenario = db.query(Scenario).filter(Scenario.id == ex.scenario_id).first()
    channels = db.query(CommunicationChannel).filter(CommunicationChannel.exercise_id == ex.id).all()
    sessions = db.query(ParticipantSession).filter(ParticipantSession.exercise_id == ex.id).all()
    events = db.query(ScenarioEvent).filter(ScenarioEvent.exercise_id == ex.id).order_by(ScenarioEvent.sim_time_sec.asc()).all()
    reports = db.query(Report).filter(Report.exercise_id == ex.id).order_by(Report.created_sim_sec.desc()).all()
    decisions = db.query(Decision).filter(Decision.exercise_id == ex.id).order_by(Decision.sim_time_sec.desc()).all()
    calibrations = db.query(ConfidenceAssessment).filter(ConfidenceAssessment.exercise_id == ex.id).all()
    degradations = db.query(DegradationEvent).filter(DegradationEvent.exercise_id == ex.id).order_by(DegradationEvent.created_at.desc()).all()

    return {
        "exercise": {
            "id": ex.id,
            "status": ex.status,
            "current_phase": ex.current_phase,
            "sim_time_sec": ex.sim_time_sec,
            "demo_mode": ex.demo_mode,
            "adaptive_ew_enabled": ex.adaptive_ew_enabled,
        },
        "scenario": {
            "id": scenario.id,
            "name": scenario.name,
            "description": scenario.description,
            "map_center": scenario.map_center,
            "ground_truth_state": scenario.ground_truth_state,
        } if scenario else None,
        "channels": [
            {
                "id": c.id, "name": c.name, "domain": c.domain,
                "status": c.status, "delay_sec": c.delay_sec,
                "dropout_rate": c.dropout_rate, "usage_count": c.usage_count,
            } for c in channels
        ],
        "sessions": [
            {
                "id": s.id, "role": s.role, "connected": s.connected,
                "reports_received": s.reports_received,
                "decisions_submitted": s.decisions_submitted,
                "current_confidence": s.current_confidence,
            } for s in sessions
        ],
        "events": [
            {
                "id": e.id, "event_code": e.event_code, "title": e.title,
                "domain": e.domain, "sim_time_sec": e.sim_time_sec,
                "triggered": e.triggered, "ground_truth_fact": e.ground_truth_fact,
                "location": e.location,
            } for e in events
        ],
        "reports": [
            {
                "id": r.id, "title": r.title, "content": r.content,
                "original_source": r.original_source, "channel_name": r.channel_name,
                "domain": r.domain, "intended_recipient": r.intended_recipient,
                "status": r.status, "reliability_label": r.reliability_label,
                "is_misleading": r.is_misleading, "is_conflicting": r.is_conflicting,
                "created_sim_sec": r.created_sim_sec, "deliver_at_sim_sec": r.deliver_at_sim_sec,
                "location": r.location,
            } for r in reports
        ],
        "decisions": [
            {
                "id": d.id, "role": d.role, "action_taken": d.action_taken,
                "explanation": d.explanation, "confidence": d.confidence,
                "sim_time_sec": d.sim_time_sec, "is_correct_assessment": d.is_correct_assessment,
                "decision_quality_score": d.decision_quality_score, "outcome_note": d.outcome_note,
            } for d in decisions
        ],
        "calibrations": [
            {
                "role": c.role, "brier_score": c.brier_score,
                "calibration_status": c.calibration_status,
                "overconfidence_index": c.overconfidence_index,
                "underconfidence_index": c.underconfidence_index,
                "evidence_discrimination": c.evidence_discrimination,
                "observations_count": c.observations_count,
            } for c in calibrations
        ],
        "degradations": [
            {
                "id": dg.id, "type": dg.degradation_type,
                "parameters": dg.parameters, "reason": dg.reason,
                "triggered_by": dg.triggered_by, "sim_time_sec": dg.sim_time_sec,
            } for dg in degradations
        ],
    }


@app.post("/api/exercises/{exercise_id}/control/{action}")
async def control_exercise(exercise_id: str, action: str, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    if not ex:
        raise HTTPException(404, "Exercise not found")
    if action == "start":
        ex.status = "RUNNING"
        ex.started_at = ex.started_at or datetime.now(timezone.utc)
    elif action == "pause":
        ex.status = "PAUSED"
    elif action == "resume":
        ex.status = "RUNNING"
    elif action == "end":
        ex.status = "ENDED"
        ex.ended_at = datetime.now(timezone.utc)
    elif action == "demo":
        ex.demo_mode = True
        ex.status = "RUNNING"
        ex.started_at = datetime.now(timezone.utc)
    else:
        raise HTTPException(400, f"Unknown action: {action}")
    db.commit()
    await ws_manager.broadcast(exercise_id, {"type": "STATE_CHANGED", "status": ex.status})
    return {"status": ex.status, "sim_time_sec": ex.sim_time_sec}


@app.post("/api/exercises/reset-demo")
async def reset_demo(db: Session = Depends(get_db)):
    # Create a fresh exercise instance for deterministic 5-minute demo
    new_ex = create_exercise_instance(db, "scen-sentinel-1", demo_mode=True)
    return {"exercise_id": new_ex.id, "status": new_ex.status}


@app.post("/api/exercises/{exercise_id}/events/{event_id}/trigger")
async def trigger_event(exercise_id: str, event_id: str, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    ev = db.query(ScenarioEvent).filter(ScenarioEvent.id == event_id, ScenarioEvent.exercise_id == exercise_id).first()
    if not ex or not ev:
        raise HTTPException(404, "Exercise or event not found")
    ev.triggered = True
    ev.triggered_at = datetime.now(timezone.utc)
    template = next((t for t in SENTINEL_EVENTS if t["event_code"] == ev.event_code), None)
    if template:
        for rep_t in template["reports"]:
            dispatch_report(
                db=db, exercise_id=ex.id, event_id=ev.id,
                original_source=rep_t["original_source"], channel_name=rep_t["channel_name"],
                domain=rep_t["domain"], title=rep_t["title"], content=rep_t["content"],
                intended_recipient=rep_t["intended_recipient"], reliability_label=rep_t["reliability_label"],
                sim_time_sec=ex.sim_time_sec, location=ev.location,
                is_misleading=rep_t["is_misleading"], is_conflicting=rep_t["is_conflicting"],
            )
    db.commit()
    await ws_manager.broadcast(exercise_id, {"type": "EVENT_TRIGGERED", "event_code": ev.event_code})
    return {"triggered": True, "event_code": ev.event_code}


@app.post("/api/exercises/{exercise_id}/degrade")
async def inject_degradation(exercise_id: str, req: DegradationRequest, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    if not ex:
        raise HTTPException(404, "Exercise not found")
    deg = apply_degradation(
        db, exercise_id, req.channel_name, req.degradation_type,
        req.delay_sec, req.dropout_rate, req.reason, req.triggered_by, ex.sim_time_sec
    )
    await ws_manager.broadcast(exercise_id, {"type": "DEGRADATION", "channel": req.channel_name, "degradation_type": req.degradation_type})
    return {"id": deg.id, "type": deg.degradation_type}


@app.get("/api/exercises/{exercise_id}/reports/{role}")
def get_participant_reports(exercise_id: str, role: str, db: Session = Depends(get_db)):
    """Participants only see DELIVERED reports intended for their role or ALL. Never hidden ground truth."""
    q = db.query(Report).filter(Report.exercise_id == exercise_id, Report.status == "DELIVERED")
    if role != "INSTRUCTOR":
        q = q.filter(Report.intended_recipient.in_([role, "ALL"]))
    reps = q.order_by(Report.created_sim_sec.desc()).all()
    return {
        "reports": [
            {
                "id": r.id, "title": r.title, "content": r.content,
                "original_source": r.original_source, "channel_name": r.channel_name,
                "domain": r.domain, "intended_recipient": r.intended_recipient,
                "status": r.status,
                "reliability_label": r.reliability_label if role == "INSTRUCTOR" else "UNASSESSED",
                "created_sim_sec": r.created_sim_sec, "deliver_at_sim_sec": r.deliver_at_sim_sec,
                "location": r.location,
            } for r in reps
        ]
    }


@app.get("/api/reports/{report_id}/lineage")
def report_lineage(report_id: str, db: Session = Depends(get_db)):
    res = get_report_lineage(db, report_id)
    if not res:
        raise HTTPException(404, "Report not found")
    return res


@app.post("/api/exercises/{exercise_id}/decisions")
async def submit_decision(exercise_id: str, req: DecisionRequest, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    if not ex:
        raise HTTPException(404, "Exercise not found")

    # Capture reports available to this participant at this exact moment
    avail = (
        db.query(Report)
        .filter(
            Report.exercise_id == exercise_id,
            Report.status == "DELIVERED",
            Report.intended_recipient.in_([req.role, "ALL"]),
        )
        .all()
    )
    dec = Decision(
        id=f"dec-{uuid.uuid4().hex[:8]}",
        exercise_id=exercise_id,
        user_id=f"usr-{req.role.lower()}-1",
        role=req.role,
        action_taken=req.action_taken,
        explanation=req.explanation,
        confidence=req.confidence,
        sim_time_sec=ex.sim_time_sec,
        scenario_state_snapshot={"phase": ex.current_phase, "sim_time_sec": ex.sim_time_sec},
        available_report_ids=[r.id for r in avail],
    )
    db.add(dec)
    db.flush()

    for rid in req.evidence_report_ids:
        db.add(DecisionEvidence(id=f"dev-{uuid.uuid4().hex[:8]}", decision_id=dec.id, report_id=rid))
        add_lineage_stage(db, rid, exercise_id, "PARTICIPANT_ASSESSMENT", f"Selected as evidence by {req.role}", ex.sim_time_sec)
        add_lineage_stage(db, rid, exercise_id, "DECISION_DEPENDENCY", f"Referenced in decision {dec.id}: {req.action_taken}", ex.sim_time_sec)

    evaluate_decision(db, dec, req.evidence_report_ids)
    update_confidence_calibration(db, exercise_id, req.role)

    sess = db.query(ParticipantSession).filter(ParticipantSession.exercise_id == exercise_id, ParticipantSession.role == req.role).first()
    if sess:
        sess.decisions_submitted += 1
        sess.current_confidence = req.confidence
    db.commit()

    await ws_manager.broadcast(exercise_id, {"type": "DECISION_SUBMITTED", "role": req.role, "decision_id": dec.id})
    return {"id": dec.id, "is_correct_assessment": dec.is_correct_assessment, "quality": dec.decision_quality_score}


@app.get("/api/exercises/{exercise_id}/messages")
def get_messages(exercise_id: str, db: Session = Depends(get_db)):
    msgs = db.query(TeamMessage).filter(TeamMessage.exercise_id == exercise_id).order_by(TeamMessage.created_at.asc()).all()
    return {
        "messages": [
            {
                "id": m.id, "sender_role": m.sender_role, "sender_name": m.sender_name,
                "recipient_role": m.recipient_role, "channel_name": m.channel_name,
                "content": m.content, "status": m.status, "sim_time_sec": m.sim_time_sec,
            } for m in msgs
        ]
    }


@app.post("/api/exercises/{exercise_id}/messages")
async def send_message(exercise_id: str, req: MessageRequest, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    sim_t = ex.sim_time_sec if ex else 0
    msg = TeamMessage(
        id=f"msg-{uuid.uuid4().hex[:8]}",
        exercise_id=exercise_id,
        sender_role=req.sender_role,
        sender_name=req.sender_name,
        recipient_role=req.recipient_role,
        channel_name=req.channel_name,
        content=req.content,
        sim_time_sec=sim_t,
    )
    db.add(msg)
    db.commit()
    await ws_manager.broadcast(exercise_id, {"type": "TEAM_MESSAGE", "sender_role": req.sender_role, "content": req.content})
    return {"id": msg.id}


@app.get("/api/exercises/{exercise_id}/adaptive-ew")
def get_adaptive_ew(exercise_id: str, db: Session = Depends(get_db)):
    return evaluate_adaptive_ew(db, exercise_id)


@app.post("/api/exercises/{exercise_id}/adaptive-ew/toggle")
def toggle_adaptive_ew(exercise_id: str, db: Session = Depends(get_db)):
    ex = db.query(Exercise).filter(Exercise.id == exercise_id).first()
    if not ex:
        raise HTTPException(404, "Exercise not found")
    ex.adaptive_ew_enabled = not ex.adaptive_ew_enabled
    db.commit()
    return {"adaptive_ew_enabled": ex.adaptive_ew_enabled}


@app.get("/api/exercises/{exercise_id}/aar")
def get_aar(exercise_id: str, db: Session = Depends(get_db)):
    return generate_aar(db, exercise_id)


@app.post("/api/exercises/{exercise_id}/replay")
def create_replay(exercise_id: str, req: ReplayRequest, db: Session = Depends(get_db)):
    res = run_what_if_replay(db, exercise_id, req.decision_id, req.condition)
    if not res:
        raise HTTPException(404, "Decision not found")
    return res


@app.websocket("/ws/{exercise_id}/{role}")
async def websocket_endpoint(websocket: WebSocket, exercise_id: str, role: str):
    await ws_manager.connect(exercise_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(exercise_id, websocket)
