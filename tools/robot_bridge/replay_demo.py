"""Replays one approach through the real bridge logic, without a robot.

Two feet walk into the TurtleBot3's front arc while it is commanded forward. The same
ProtectiveStopDetector the ROS 2 node uses decides when that is a protective stop, and the
event is signed and posted to the Near-Miss Radar web trigger exactly as the node would.

The LiDAR ranges are synthetic (generated here); everything after them is the production path.

Usage:
  NMR_URL=<ingest url> NMR_SECRET=<signing secret> python3 replay_demo.py [--plant-x 36 --plant-y 18] [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import time

from nmr_core import PlantTransform, ProtectiveStopDetector, post_events

RAYS = 360  # 1 degree per ray, like the TurtleBot3 LDS


def scan_with_feet(dist: float, spread: float = 0.09, foot_radius: float = 0.045, wall: float = 3.5) -> list[float]:
    """Ranges for an empty room (wall at 3.5 m) with two feet straight ahead at `dist` metres."""
    ranges = [wall] * RAYS
    for side in (-1, 1):
        fx, fy = dist, side * spread
        centre = math.degrees(math.atan2(fy, fx))
        d = math.hypot(fx, fy)
        half = math.degrees(math.asin(min(1.0, foot_radius / d)))
        for a in range(int(math.floor(centre - half)), int(math.ceil(centre + half)) + 1):
            ranges[a % RAYS] = min(ranges[a % RAYS], d - foot_radius * 0.6)
    return ranges


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--plant-x", type=float, default=36.0, help="robot position on the floor plan (metres)")
    ap.add_argument("--plant-y", type=float, default=18.0)
    ap.add_argument("--device", default="TB3-01")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    url, secret = os.environ.get("NMR_URL"), os.environ.get("NMR_SECRET")
    if not a.dry_run and not (url and secret):
        raise SystemExit("Set NMR_URL and NMR_SECRET (Setup → Connect machines), or pass --dry-run.")

    det = ProtectiveStopDetector(device_id=a.device)
    tf = PlantTransform(offset_x=a.plant_x, offset_y=a.plant_y)
    pose = tf.to_plant(0.0, 0.0)
    print(f"bridge: {a.device} driving at 0.12 m/s, plant position {pose}", flush=True)
    for step in range(16):
        dist = 1.50 - step * 0.08
        ranges = scan_with_feet(dist)
        front = det.front_min(ranges, 0.0, math.radians(1))
        ev = det.update(ranges, 0.0, math.radians(1), linear_x=0.12, pose_xy=pose)
        print(f"lidar: front arc min {front:.2f} m", flush=True)
        if ev:
            print(f"PROTECTIVE STOP: {ev['device']['id']} min {ev['minDistanceM']} m, severity {ev['severity']}", flush=True)
            if a.dry_run:
                print("dry run, not sent: " + json.dumps(ev), flush=True)
            else:
                status = post_events(url, secret, [ev])
                print(f"POST signed event (HMAC-SHA256) -> Near-Miss Radar web trigger: HTTP {status}", flush=True)
            return 0
        time.sleep(0.05)
    print("no stop")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
