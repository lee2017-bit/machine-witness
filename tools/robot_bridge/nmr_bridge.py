#!/usr/bin/env python3
"""ROS 2 node: TurtleBot3 (or any robot with /scan, /odom, /cmd_vel) -> Near-Miss Radar.

Observe-only by default: it watches what the robot is commanded to do and what the LiDAR
sees, and posts a signed protective-stop event when something comes too close in front.
With --enforce-stop it also publishes a zero velocity once (a demo stand-in for a real
safety-rated scanner; it is NOT a safety function).

Usage:
  export NMR_URL=...   # Ingest URL from the app's Setup tab
  export NMR_SECRET=... # Signing secret from the Setup tab
  python3 nmr_bridge.py --device TB3-01 --offset 33 15 [--enforce-stop]
"""
import argparse
import os
import queue
import threading

import rclpy
from geometry_msgs.msg import Twist, TwistStamped
from nav_msgs.msg import Odometry
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import LaserScan

from nmr_core import PlantTransform, ProtectiveStopDetector, post_events


class Bridge(Node):
    def __init__(self, args):
        super().__init__("near_miss_radar_bridge")
        self.detector = ProtectiveStopDetector(device_id=args.device, stop_distance=args.stop_distance)
        self.transform = PlantTransform(offset_x=args.offset[0], offset_y=args.offset[1], rotation_deg=args.rotation)
        self.enforce = args.enforce_stop
        self.linear_x = 0.0
        self.pose = (0.0, 0.0)
        self.outbox: "queue.Queue[dict]" = queue.Queue()
        self.url = os.environ["NMR_URL"]
        self.secret = os.environ["NMR_SECRET"]
        self.create_subscription(LaserScan, "/scan", self.on_scan, qos_profile_sensor_data)
        self.create_subscription(Odometry, "/odom", self.on_odom, 10)
        # Humble TurtleBot3 uses Twist on /cmd_vel; Jazzy setups often use TwistStamped.
        self.stamped = args.twist_stamped
        msg_type = TwistStamped if self.stamped else Twist
        self.create_subscription(msg_type, args.cmd_topic, self.on_cmd, 10)
        self.stop_pub = self.create_publisher(msg_type, args.cmd_topic, 10) if self.enforce else None
        threading.Thread(target=self.sender, daemon=True).start()
        self.get_logger().info(f"Near-Miss Radar bridge running for {args.device} (enforce_stop={self.enforce})")

    def on_cmd(self, msg):
        self.linear_x = (msg.twist if self.stamped else msg).linear.x

    def on_odom(self, msg: Odometry):
        p = msg.pose.pose.position
        self.pose = self.transform.to_plant(p.x, p.y)

    def on_scan(self, msg: LaserScan):
        event = self.detector.update(list(msg.ranges), msg.angle_min, msg.angle_increment, self.linear_x, self.pose)
        if event:
            if self.stop_pub:
                if self.stamped:
                    stop = TwistStamped()
                    stop.header.stamp = self.get_clock().now().to_msg()
                    self.stop_pub.publish(stop)
                else:
                    self.stop_pub.publish(Twist())
            self.get_logger().warn(f"protective stop at {event['location']} ({event['minDistanceM']} m)")
            self.outbox.put(event)

    def sender(self):
        # Network calls stay off the ROS callback thread; failed sends are retried with the same id (idempotent).
        while True:
            event = self.outbox.get()
            for attempt in range(5):
                try:
                    status = post_events(self.url, self.secret, [event])
                    self.get_logger().info(f"sent {event['id']} -> HTTP {status}")
                    break
                except Exception as exc:  # noqa: BLE001
                    self.get_logger().error(f"send failed ({attempt + 1}/5): {exc}")
                    threading.Event().wait(2 ** attempt)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--device", default="TB3-01")
    ap.add_argument("--stop-distance", type=float, default=0.35)
    ap.add_argument("--offset", type=float, nargs=2, default=(33.0, 15.0), help="plant x y (m) of the robot's odom origin")
    ap.add_argument("--rotation", type=float, default=0.0, help="odom-to-plant rotation in degrees")
    ap.add_argument("--enforce-stop", action="store_true")
    ap.add_argument("--cmd-topic", default="/cmd_vel", help="velocity topic to watch (and publish the stop on)")
    ap.add_argument("--twist-stamped", action="store_true", help="velocity messages are geometry_msgs/TwistStamped (e.g. Jazzy)")
    args = ap.parse_args()
    rclpy.init()
    node = Bridge(args)
    try:
        rclpy.spin(node)
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
