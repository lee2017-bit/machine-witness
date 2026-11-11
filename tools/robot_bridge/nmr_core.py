"""Near-Miss Radar edge logic, independent of ROS so it can be unit-tested anywhere.

- ProtectiveStopDetector: turns LiDAR ranges + commanded speed into protective-stop events.
- sign()/post_events(): HMAC-signed delivery to the Forge ingest web trigger (stdlib only).
"""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import time
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime, timezone


def sign(secret: str, timestamp: str, body: str) -> str:
    mac = hmac.new(secret.encode(), f"{timestamp}.{body}".encode(), hashlib.sha256)
    return "sha256=" + mac.hexdigest()


def post_events(url: str, secret: str, events: list[dict], fmt: str | None = None, timeout: float = 10.0) -> int:
    body = json.dumps({"events": events}, separators=(",", ":"))
    ts = str(int(time.time()))
    headers = {
        "Content-Type": "application/json",
        "X-NMR-Timestamp": ts,
        "X-NMR-Signature": sign(secret, ts, body),
    }
    if fmt:
        headers["X-NMR-Format"] = fmt
    req = urllib.request.Request(url, data=body.encode(), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 (URL is the configured web trigger)
        return resp.status


@dataclass
class PlantTransform:
    """Maps the robot's odom frame (metres) onto the plant floor plan (metres)."""

    offset_x: float = 30.0
    offset_y: float = 18.0
    rotation_deg: float = 0.0
    flip_y: bool = True  # floor plan y grows downwards

    def to_plant(self, x: float, y: float) -> tuple[float, float]:
        a = math.radians(self.rotation_deg)
        rx = x * math.cos(a) - y * math.sin(a)
        ry = x * math.sin(a) + y * math.cos(a)
        return (round(self.offset_x + rx, 2), round(self.offset_y + (-ry if self.flip_y else ry), 2))


@dataclass
class ProtectiveStopDetector:
    """A close call = robot commanded forward and something enters the front arc closer than stop_distance.

    One event per approach: re-arms only after the arc is clear beyond rearm_distance.
    """

    device_id: str = "TB3-01"
    stop_distance: float = 0.35
    rearm_distance: float = 0.6
    front_arc_deg: float = 30.0
    min_speed: float = 0.02
    armed: bool = True
    seq: int = 0
    _events: list = field(default_factory=list)

    def front_min(self, ranges: list[float], angle_min: float, angle_increment: float) -> float:
        best = math.inf
        half = math.radians(self.front_arc_deg)
        for i, r in enumerate(ranges):
            if not math.isfinite(r) or r <= 0.05:
                continue
            a = angle_min + i * angle_increment
            a = math.atan2(math.sin(a), math.cos(a))  # wrap to [-pi, pi]
            if abs(a) <= half and r < best:
                best = r
        return best

    def update(self, ranges, angle_min, angle_increment, linear_x, pose_xy, now: float | None = None):
        """Returns an nmr.event.v1 dict when a protective stop should be logged, else None."""
        d = self.front_min(ranges, angle_min, angle_increment)
        if not self.armed:
            if d > self.rearm_distance:
                self.armed = True
            return None
        if linear_x > self.min_speed and d < self.stop_distance:
            self.armed = False
            self.seq += 1
            t = now if now is not None else time.time()
            return {
                "schema": "nmr.event.v1",
                "id": f"{self.device_id}:{int(t)}:{self.seq}",
                "occurredAt": datetime.fromtimestamp(t, tz=timezone.utc).isoformat().replace("+00:00", "Z"),
                "source": "machine",
                "type": "protective_stop",
                "device": {"id": self.device_id, "kind": "robot"},
                "location": {"x": pose_xy[0], "y": pose_xy[1]},
                "severity": 3 if d < 0.25 else 2,
                "minDistanceM": round(d, 2),
            }
        return None
