#!/usr/bin/env python3
"""Send signed sample events to the Machine Witness ingest web trigger (no robot needed).

  export NMR_URL=...    # Setup tab -> Ingest URL
  export NMR_SECRET=... # Setup tab -> Signing secret
  python3 tools/send_events.py                 # one AMR protective stop at the B7 corner
  python3 tools/send_events.py --format fleet-webhook
  python3 tools/send_events.py --format proximity-tag --zone C2
  python3 tools/send_events.py --burst 10      # ten events, one every 1.5 s
"""
import argparse
import os
import random
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "robot_bridge"))
from nmr_core import post_events  # noqa: E402

ZONES = {"B7": (33.5, 15.5), "C2": (33.0, 25.0), "A1": (10.0, 8.0), "F1": (12.0, 18.0)}


def now_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def sample(fmt, zone, n):
    x, y = ZONES[zone]
    x += random.uniform(-1, 1)
    y += random.uniform(-1, 1)
    stamp = int(time.time() * 1000)
    if fmt == "fleet-webhook":
        return {"robotId": "AMR-02", "sequence": stamp + n, "event": "SAFETY_FIELD_STOP", "timestamp": now_iso(), "pose": {"x": x, "y": y}, "fieldLevel": "protective", "minDistanceM": 0.4}
    if fmt == "proximity-tag":
        return {"truck": "FL-12", "alert_id": f"{stamp}-{n}", "alert": "PEDESTRIAN_PROXIMITY", "distance_cm": random.randint(60, 180), "zone": zone, "ts": now_iso()}
    return {
        "schema": "nmr.event.v1",
        "id": f"cli-{stamp}-{n}",
        "occurredAt": now_iso(),
        "source": "machine",
        "type": "protective_stop",
        "device": {"id": "AMR-01", "kind": "amr"},
        "location": {"x": round(x, 2), "y": round(y, 2)},
        "severity": 3,
        "minDistanceM": 0.45,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--format", choices=["nmr.event.v1", "fleet-webhook", "proximity-tag"], default="nmr.event.v1")
    ap.add_argument("--zone", choices=sorted(ZONES), default="B7")
    ap.add_argument("--burst", type=int, default=1)
    a = ap.parse_args()
    url, secret = os.environ.get("NMR_URL"), os.environ.get("NMR_SECRET")
    if not url or not secret:
        sys.exit("Set NMR_URL and NMR_SECRET from the app's Setup tab.")
    fmt = None if a.format == "nmr.event.v1" else a.format
    for i in range(a.burst):
        status = post_events(url, secret, [sample(a.format, a.zone, i)], fmt)
        print(f"{i + 1}/{a.burst} HTTP {status}")
        if i + 1 < a.burst:
            time.sleep(1.5)


if __name__ == "__main__":
    main()
