#!/usr/bin/env python3
"""Run app operations against a development install, signed with the operator secret.

  export NMR_OPS_URL=...     # forge webtrigger create -f ops -e development
  export NMR_OPS_SECRET=...  # the value set with: forge variables set --encrypt -e development NMR_OPS_SECRET ...
  python3 tools/ops.py status
  python3 tools/ops.py install-demo --project PS
  python3 tools/ops.py scan
  python3 tools/ops.py record-action --issue PS-3 --text "Installed a convex mirror"
  python3 tools/ops.py brief | hotspots | zone --zone B7 | check --issue PS-3

Results are written to the app log (forge logs -e development), not returned over HTTP.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "robot_bridge"))
from nmr_core import sign  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("op", choices=["status", "install-demo", "scan", "record-action", "brief", "hotspots", "zone", "check", "set-portal"])
    ap.add_argument("--project")
    ap.add_argument("--issue")
    ap.add_argument("--text")
    ap.add_argument("--zone")
    ap.add_argument("--days", type=int)
    ap.add_argument("--portal", help="JSON for set-portal: serviceDeskId, projectKey, requestTypeId, requestTypeName, portalId")
    a = ap.parse_args()
    url, secret = os.environ.get("NMR_OPS_URL"), os.environ.get("NMR_OPS_SECRET")
    if not url or not secret:
        sys.exit("Set NMR_OPS_URL and NMR_OPS_SECRET.")
    payload = {"op": a.op, "project": a.project, "issueKey": a.issue, "actionText": a.text, "zone": a.zone, "days": a.days, "portal": json.loads(a.portal) if a.portal else None}
    body = json.dumps({k: v for k, v in payload.items() if v is not None}, separators=(",", ":"))
    ts = str(int(time.time()))
    req = urllib.request.Request(
        url,
        data=body.encode(),
        method="POST",
        headers={"Content-Type": "application/json", "X-NMR-Timestamp": ts, "X-NMR-Signature": sign(secret, ts, body)},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310
            print(r.status, r.read().decode())
    except urllib.error.HTTPError as e:
        print(e.code, e.read().decode())
        sys.exit(1)


if __name__ == "__main__":
    main()
