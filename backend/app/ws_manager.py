from typing import Dict, List
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        self.active: Dict[str, List[WebSocket]] = {}

    async def connect(self, exercise_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(exercise_id, []).append(websocket)

    def disconnect(self, exercise_id: str, websocket: WebSocket):
        if exercise_id in self.active and websocket in self.active[exercise_id]:
            self.active[exercise_id].remove(websocket)

    async def broadcast(self, exercise_id: str, message: dict):
        if exercise_id not in self.active:
            return
        dead = []
        for ws in self.active[exercise_id]:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(exercise_id, ws)


ws_manager = ConnectionManager()
