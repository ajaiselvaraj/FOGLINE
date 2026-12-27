import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_phase1_health_accounts_and_seeding(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    accs = client.get("/api/accounts").json()["accounts"]
    roles = {a["role"] for a in accs}
    assert roles == {"LAND", "AIR", "CYBER", "INSTRUCTOR"}

    ex = client.get("/api/exercises/active").json()
    assert ex["exercise"]["id"]
    assert len(ex["events"]) == 6
    assert len(ex["channels"]) == 4


def test_phase1_exercise_controls(client):
    ex_id = client.post("/api/exercises/reset-demo").json()["exercise_id"]
    for action, expected in [("start", "RUNNING"), ("pause", "PAUSED"), ("resume", "RUNNING"), ("end", "ENDED")]:
        res = client.post(f"/api/exercises/{ex_id}/control/{action}")
        assert res.status_code == 200
        assert res.json()["status"] == expected


def test_phase2_multiplayer_isolation_and_comms(client):
    ex_id = client.post("/api/exercises/reset-demo").json()["exercise_id"]
    ex = client.get("/api/exercises/active").json()
    events = ex["events"]

    # Trigger EVT-01 (LAND) and EVT-02 (AIR)
    evt1 = next(e for e in events if e["event_code"] == "EVT-01")
    evt2 = next(e for e in events if e["event_code"] == "EVT-02")
    client.post(f"/api/exercises/{ex_id}/events/{evt1['id']}/trigger")
    client.post(f"/api/exercises/{ex_id}/events/{evt2['id']}/trigger")

    land_reps = client.get(f"/api/exercises/{ex_id}/reports/LAND").json()["reports"]
    air_reps = client.get(f"/api/exercises/{ex_id}/reports/AIR").json()["reports"]
    cyber_reps = client.get(f"/api/exercises/{ex_id}/reports/CYBER").json()["reports"]

    assert any("MSR-4" in r["title"] for r in land_reps)
    assert not any("Track 4412" in r["title"] for r in land_reps)
    assert any("Track 4412" in r["title"] for r in air_reps)
    assert len(cyber_reps) == 0

    # Participants must not see instructor reliability labels
    assert all(r["reliability_label"] == "UNASSESSED" for r in land_reps)

    # Team message synchronization
    client.post(
        f"/api/exercises/{ex_id}/messages",
        json={
            "sender_role": "LAND",
            "sender_name": "Col. R. Vance",
            "recipient_role": "ALL",
            "channel_name": "VHF-TACTICAL",
            "content": "Requesting AIR SAR sweep on MSR-4.",
        },
    )
    msgs = client.get(f"/api/exercises/{ex_id}/messages").json()["messages"]
    assert len(msgs) >= 1
    assert msgs[-1]["content"] == "Requesting AIR SAR sweep on MSR-4."


def test_phase3_and_4_degradation_and_lineage(client):
    ex_id = client.post("/api/exercises/reset-demo").json()["exercise_id"]
    ex = client.get("/api/exercises/active").json()
    events = ex["events"]

    # Inject 100% dropout on CYBER-MESH
    client.post(
        f"/api/exercises/{ex_id}/degrade",
        json={
            "channel_name": "CYBER-MESH",
            "degradation_type": "DROPOUT",
            "delay_sec": 0,
            "dropout_rate": 1.0,
            "reason": "Test 100% dropout",
        },
    )
    evt3 = next(e for e in events if e["event_code"] == "EVT-03")
    client.post(f"/api/exercises/{ex_id}/events/{evt3['id']}/trigger")

    # Dropped report must NOT be delivered to CYBER
    cyber_reps = client.get(f"/api/exercises/{ex_id}/reports/CYBER").json()["reports"]
    assert len(cyber_reps) == 0

    # Recovery
    client.post(
        f"/api/exercises/{ex_id}/degrade",
        json={"channel_name": "CYBER-MESH", "degradation_type": "RECOVERY"},
    )

    # Trigger EVT-04 (Conflicting + Misleading)
    evt4 = next(e for e in events if e["event_code"] == "EVT-04")
    client.post(f"/api/exercises/{ex_id}/events/{evt4['id']}/trigger")

    active = client.get("/api/exercises/active").json()
    misleading = next(r for r in active["reports"] if r["is_misleading"])
    lineage = client.get(f"/api/reports/{misleading['id']}/lineage").json()
    stages = [s["stage"] for s in lineage["stages"]]
    assert "ORIGINAL_SOURCE" in stages
    assert "SIMULATED_TRANSMISSION" in stages
    assert "DELAY_DROPOUT_MODIFICATION" in stages
    assert lineage["report"]["original_source"] == "UNVERIFIED-RELAY-9"


def test_phase5_6_7_calibration_aar_replay_and_demo(client):
    ex_id = client.post("/api/exercises/reset-demo").json()["exercise_id"]
    ex = client.get("/api/exercises/active").json()
    events = ex["events"]

    # Trigger EVT-01 and EVT-04
    for code in ("EVT-01", "EVT-04"):
        ev = next(e for e in events if e["event_code"] == code)
        client.post(f"/api/exercises/{ex_id}/events/{ev['id']}/trigger")

    land_reps = client.get(f"/api/exercises/{ex_id}/reports/LAND").json()["reports"]
    rep_ids = [r["id"] for r in land_reps]

    # Submit decision 1: Overconfident kinetic escalation on misleading report
    d1 = client.post(
        f"/api/exercises/{ex_id}/decisions",
        json={
            "role": "LAND",
            "action_taken": "Escalate / Authorize Kinetic Engagement",
            "explanation": "Acting on FLASH report.",
            "confidence": 90,
            "evidence_report_ids": rep_ids,
        },
    ).json()
    assert d1["is_correct_assessment"] is False

    # Check calibration (N=1 -> PRELIMINARY)
    active = client.get("/api/exercises/active").json()
    land_cal = next(c for c in active["calibrations"] if c["role"] == "LAND")
    assert land_cal["observations_count"] == 1
    assert "PRELIMINARY" in land_cal["calibration_status"]
    # Brier score for p=0.9, y=0 -> (0.9 - 0)^2 = 0.81
    assert abs(land_cal["brier_score"] - 0.81) < 0.01

    # AAR
    aar = client.get(f"/api/exercises/{ex_id}/aar").json()
    assert aar["overview"]["decisions_submitted"] == 1
    assert aar["information_analysis"]["misleading_reports"] >= 1

    # What-If Replay (must not mutate original decision)
    dec_id = active["decisions"][0]["id"]
    replay = client.post(
        f"/api/exercises/{ex_id}/replay",
        json={"decision_id": dec_id, "condition": "verification_delivered"},
    ).json()
    assert "HYPOTHETICAL" in replay["counterfactual"]["label"]
    assert replay["actual"]["decision_id"] == dec_id

    # Verify original decision unchanged
    active_after = client.get("/api/exercises/active").json()
    assert active_after["decisions"][0]["action_taken"] == "Escalate / Authorize Kinetic Engagement"
