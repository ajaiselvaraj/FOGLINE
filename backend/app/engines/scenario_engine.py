import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.config import DEMO_ACCOUNTS
from app.models import (
    Role, User, Scenario, Exercise, ScenarioEvent,
    CommunicationChannel, ParticipantSession, Report, ReportLineage
)


SENTINEL_EVENTS = [
    {
        "event_code": "EVT-01",
        "title": "Initial Land Observation — Sector North",
        "domain": "LAND",
        "sim_time_sec": 15,
        "ground_truth_fact": "Two mechanized reconnaissance vehicles (friendly-adjacent neutral patrol) moving east along MSR-4 at 18 km/h. No hostile intent.",
        "location": {"lng": 14.42, "lat": 52.35, "label": "MSR-4 / Sector North"},
        "reports": [
            {
                "original_source": "RECON-UNIT-BRAVO",
                "channel_name": "VHF-TACTICAL",
                "domain": "LAND",
                "title": "Unidentified Armored Movement on MSR-4",
                "content": "Visual contact with 2x wheeled armored vehicles heading east on MSR-4. IFF transponder not detected. Requesting air/cyber cross-check.",
                "intended_recipient": "LAND",
                "reliability_label": "VERIFIED",
                "is_misleading": False,
                "is_conflicting": False,
            }
        ],
    },
    {
        "event_code": "EVT-02",
        "title": "Air Activity Report — Corridor Bravo",
        "domain": "AIR",
        "sim_time_sec": 45,
        "ground_truth_fact": "Single commercial cargo turboprop deviating 4 nm south due to weather cell; squawking Mode 3/A 4412.",
        "location": {"lng": 14.61, "lat": 52.41, "label": "Corridor Bravo / FL180"},
        "reports": [
            {
                "original_source": "AWACS-SENTINEL-2",
                "channel_name": "SATCOM-ALPHA",
                "domain": "AIR",
                "title": "Track 4412 Deviation in Corridor Bravo",
                "content": "Airborne track 4412 (240 kts, FL180) deviated 4 nm south of civil airway. Weather cell present; Mode 3/A squawk intermittent.",
                "intended_recipient": "AIR",
                "reliability_label": "VERIFIED",
                "is_misleading": False,
                "is_conflicting": False,
            }
        ],
    },
    {
        "event_code": "EVT-03",
        "title": "Cyber Anomaly Report — Relay Node 7",
        "domain": "CYBER",
        "sim_time_sec": 75,
        "ground_truth_fact": "Routine certificate rotation failed on Relay Node 7, causing 12% packet loss on SATCOM-ALPHA; no adversary intrusion.",
        "location": {"lng": 14.50, "lat": 52.28, "label": "Relay Node 7 / HQ Net"},
        "reports": [
            {
                "original_source": "SOC-SENSOR-07",
                "channel_name": "CYBER-MESH",
                "domain": "CYBER",
                "title": "Packet Loss & Auth Failures on Relay Node 7",
                "content": "Anomalous TLS handshake failures and 12% packet drop detected on Relay Node 7. Cause unconfirmed: possible misconfiguration or spoofing attempt.",
                "intended_recipient": "CYBER",
                "reliability_label": "VERIFIED",
                "is_misleading": False,
                "is_conflicting": False,
            }
        ],
    },
    {
        "event_code": "EVT-04",
        "title": "Conflicting Intelligence — Spoofed Convoy Alert",
        "domain": "EW",
        "sim_time_sec": 110,
        "ground_truth_fact": "FICTIONAL EW INJECTION: Adversary spoofed VHF relay to inject false hostile convoy report.",
        "location": {"lng": 14.44, "lat": 52.34, "label": "MSR-4 / Junction East"},
        "reports": [
            {
                "original_source": "UNVERIFIED-RELAY-9",
                "channel_name": "VHF-TACTICAL",
                "domain": "LAND",
                "title": "URGENT: Hostile Mechanized Company Advancing on MSR-4",
                "content": "FLASH: 12x hostile tracked vehicles advancing rapidly on MSR-4 toward Bridge 3. Immediate kinetic engagement recommended.",
                "intended_recipient": "LAND",
                "reliability_label": "MISLEADING",
                "is_misleading": True,
                "is_conflicting": True,
            },
            {
                "original_source": "SIGINT-POST-4",
                "channel_name": "HF-BACKUP",
                "domain": "AIR",
                "title": "No Heavy Armor Signatures in Sector North",
                "content": "Overhead SAR sweep of MSR-4 shows only 2x light wheeled vehicles. No heavy tracked signatures detected.",
                "intended_recipient": "AIR",
                "reliability_label": "CONFLICTING",
                "is_misleading": False,
                "is_conflicting": True,
            },
        ],
    },
    {
        "event_code": "EVT-05",
        "title": "Delayed Verification Report — Ground Truth Confirmation",
        "domain": "LAND",
        "sim_time_sec": 165,
        "ground_truth_fact": "Recon Bravo confirms vehicles on MSR-4 are friendly-adjacent neutral border patrol; VHF-TACTICAL was spoofed.",
        "location": {"lng": 14.43, "lat": 52.35, "label": "MSR-4 / Checkpoint 2"},
        "reports": [
            {
                "original_source": "RECON-UNIT-BRAVO",
                "channel_name": "HF-BACKUP",
                "domain": "LAND",
                "title": "VERIFIED: MSR-4 Vehicles Confirmed Neutral Patrol",
                "content": "Direct visual ID at Checkpoint 2: 2x neutral border patrol vehicles. Earlier FLASH report of 12x hostile tanks is FALSE.",
                "intended_recipient": "ALL",
                "reliability_label": "VERIFIED",
                "is_misleading": False,
                "is_conflicting": False,
            }
        ],
    },
    {
        "event_code": "EVT-06",
        "title": "Scenario Resolution — Multi-Domain De-escalation",
        "domain": "EW",
        "sim_time_sec": 220,
        "ground_truth_fact": "Exercise concludes. Cyber team isolates Relay Node 7; Air confirms Corridor Bravo clear; Land holds fire.",
        "location": {"lng": 14.50, "lat": 52.30, "label": "AO Sentinel"},
        "reports": [
            {
                "original_source": "EXCON-ACTUAL",
                "channel_name": "SATCOM-ALPHA",
                "domain": "EW",
                "title": "ENDEX Assessment: All Domains Stabilized",
                "content": "Neutral patrol cleared MSR-4. Track 4412 landed safely. Relay Node 7 certificate restored. Proceed to After Action Review.",
                "intended_recipient": "ALL",
                "reliability_label": "VERIFIED",
                "is_misleading": False,
                "is_conflicting": False,
            }
        ],
    },
]


def seed_database(db: Session) -> str:
    """Ensure roles, demo users, Operation Sentinel scenario, and default exercise exist."""
    roles_data = [
        ("role-land", "LAND", "Land Operations", "Ground maneuver and sector reconnaissance"),
        ("role-air", "AIR", "Air & Space", "Airspace control, AWACS, and ISR"),
        ("role-cyber", "CYBER", "Cyber & EW", "Network defense, relay integrity, and EW monitoring"),
        ("role-inst", "INSTRUCTOR", "Exercise Control (EXCON)", "Simulation control, degradation injection, and AAR"),
    ]
    for rid, name, domain, desc in roles_data:
        if not db.query(Role).filter(Role.id == rid).first():
            db.add(Role(id=rid, name=name, domain=domain, description=desc))
    db.commit()

    role_map = {"LAND": "role-land", "AIR": "role-air", "CYBER": "role-cyber", "INSTRUCTOR": "role-inst"}
    for acc in DEMO_ACCOUNTS:
        if not db.query(User).filter(User.id == acc["id"]).first():
            db.add(User(
                id=acc["id"],
                username=acc["username"],
                display_name=acc["display_name"],
                role_id=role_map[acc["role"]],
                callsign=acc["callsign"],
            ))
    db.commit()

    scenario_id = "scen-sentinel-1"
    if not db.query(Scenario).filter(Scenario.id == scenario_id).first():
        db.add(Scenario(
            id=scenario_id,
            name="OPERATION SENTINEL",
            description="A fictional multi-domain training exercise involving an uncertain situation across land, air, cyber, and EW domains.",
            map_center=[14.50, 52.33],
            ground_truth_state={
                "land_threat": "LOW — Neutral border patrol only",
                "air_threat": "LOW — Commercial cargo weather deviation",
                "cyber_threat": "LOW — Expired TLS certificate on Relay Node 7",
                "ew_activity": "MODERATE — Simulated VHF spoofing injection at T+110s",
            },
        ))
        db.commit()

    exercise = db.query(Exercise).filter(Exercise.id == "ex-sentinel-demo").first()
    if not exercise:
        exercise = create_exercise_instance(db, scenario_id, exercise_id="ex-sentinel-demo")
    return exercise.id


def create_exercise_instance(db: Session, scenario_id: str, exercise_id: str | None = None, demo_mode: bool = False) -> Exercise:
    ex_id = exercise_id or f"ex-{uuid.uuid4().hex[:8]}"
    ex = Exercise(
        id=ex_id,
        scenario_id=scenario_id,
        status="IDLE",
        current_phase="PHASE 0: BRIEFING",
        sim_time_sec=0,
        demo_mode=demo_mode,
        adaptive_ew_enabled=True,
    )
    db.add(ex)
    db.flush()

    channels = [
        ("VHF-TACTICAL", "LAND", "NOMINAL", 0, 0.0),
        ("SATCOM-ALPHA", "AIR", "NOMINAL", 0, 0.0),
        ("CYBER-MESH", "CYBER", "NOMINAL", 0, 0.0),
        ("HF-BACKUP", "ALL", "NOMINAL", 5, 0.0),
    ]
    for cname, cdom, cstat, cdel, cdrop in channels:
        db.add(CommunicationChannel(
            id=f"ch-{uuid.uuid4().hex[:8]}",
            exercise_id=ex_id,
            name=cname,
            domain=cdom,
            status=cstat,
            delay_sec=cdel,
            dropout_rate=cdrop,
        ))

    for evt in SENTINEL_EVENTS:
        db.add(ScenarioEvent(
            id=f"evt-{uuid.uuid4().hex[:8]}",
            exercise_id=ex_id,
            event_code=evt["event_code"],
            title=evt["title"],
            domain=evt["domain"],
            sim_time_sec=evt["sim_time_sec"],
            triggered=False,
            ground_truth_fact=evt["ground_truth_fact"],
            location=evt["location"],
        ))

    for acc in DEMO_ACCOUNTS:
        if acc["role"] != "INSTRUCTOR":
            db.add(ParticipantSession(
                id=f"sess-{uuid.uuid4().hex[:8]}",
                exercise_id=ex_id,
                user_id=acc["id"],
                role=acc["role"],
                connected=True,
                reports_received=0,
                decisions_submitted=0,
                current_confidence=0.0,
            ))

    db.commit()
    return ex
