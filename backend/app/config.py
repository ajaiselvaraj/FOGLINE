import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./fogline.db")

DEMO_ACCOUNTS = [
    {
        "id": "usr-land-1",
        "username": "land_cmd",
        "display_name": "Col. R. Vance",
        "role": "LAND",
        "domain": "Land Operations",
        "callsign": "SENTINEL-GROUND",
    },
    {
        "id": "usr-air-1",
        "username": "air_cmd",
        "display_name": "Wg Cdr. A. Sterling",
        "role": "AIR",
        "domain": "Air & Space",
        "callsign": "EAGLE-EYE",
    },
    {
        "id": "usr-cyber-1",
        "username": "cyber_cmd",
        "display_name": "Maj. K. Chen",
        "role": "CYBER",
        "domain": "Cyber & EW",
        "callsign": "CIPHER-SIX",
    },
    {
        "id": "usr-inst-1",
        "username": "instructor",
        "display_name": "Brig. M. Thorne",
        "role": "INSTRUCTOR",
        "domain": "Exercise Control (EXCON)",
        "callsign": "EXCON-ACTUAL",
    },
]
