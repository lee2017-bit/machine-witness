import math
import subprocess
import unittest
from pathlib import Path

from nmr_core import PlantTransform, ProtectiveStopDetector, sign

ROOT = Path(__file__).resolve().parents[2]


def scan(front, n=360):
    # angle_min 0, 1 degree steps (TurtleBot3 LDS layout): index 0 is straight ahead.
    r = [3.0] * n
    for i in list(range(0, 10)) + list(range(n - 10, n)):
        r[i] = front
    return r


class DetectorTest(unittest.TestCase):
    def test_stop_once_per_approach(self):
        d = ProtectiveStopDetector(device_id="TB3-01")
        inc = math.radians(1)
        self.assertIsNone(d.update(scan(1.0), 0.0, inc, 0.1, (33, 15), now=1000))
        ev = d.update(scan(0.3), 0.0, inc, 0.1, (33, 15), now=1001)
        self.assertEqual(ev["type"], "protective_stop")
        self.assertEqual(ev["minDistanceM"], 0.3)
        self.assertEqual(ev["severity"], 2)
        self.assertTrue(ev["occurredAt"].endswith("Z"))
        self.assertIsNone(d.update(scan(0.2), 0.0, inc, 0.1, (33, 15), now=1002), "no duplicate while still close")
        self.assertIsNone(d.update(scan(1.0), 0.0, inc, 0.1, (33, 15), now=1003))  # re-arms
        ev2 = d.update(scan(0.2), 0.0, inc, 0.1, (33, 15), now=1004)
        self.assertEqual(ev2["severity"], 3)
        self.assertNotEqual(ev["id"], ev2["id"])

    def test_ignores_when_not_moving_or_behind(self):
        d = ProtectiveStopDetector()
        inc = math.radians(1)
        self.assertIsNone(d.update(scan(0.2), 0.0, inc, 0.0, (0, 0)))
        behind = [3.0] * 360
        behind[180] = 0.2
        self.assertIsNone(d.update(behind, 0.0, inc, 0.2, (0, 0)))

    def test_transform(self):
        t = PlantTransform(offset_x=33, offset_y=15)
        self.assertEqual(t.to_plant(1.0, 0.5), (34.0, 14.5))


class SignatureTest(unittest.TestCase):
    def test_matches_javascript_implementation(self):
        body = '{"events":[]}'
        py = sign("s3cret", "1700000000", body)
        js = subprocess.run(
            ["node", "-e", "import('./src/domain/signing.js').then(m=>process.stdout.write(m.sign('s3cret','1700000000',process.argv[1])))", body],
            cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout
        self.assertEqual(py, js)


if __name__ == "__main__":
    unittest.main()
