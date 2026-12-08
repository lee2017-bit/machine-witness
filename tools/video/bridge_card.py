"""Turns the real output of tools/robot_bridge/replay_demo.py (bridge-run.txt) into the bridge-log card."""
import html
lines = [l.rstrip('\n') for l in open('bridge-run.txt')][-6:]
items = []
for i, l in enumerate(lines):
    cls = 'hit' if l.startswith('PROTECTIVE') else ('ok' if l.startswith('POST') else '')
    items.append(f'<div class="ln {cls}" style="animation-delay:{0.35 + i * 0.55:.2f}s">{html.escape(l)}</div>')
page = f'''<!doctype html><meta charset="utf-8"><style>*{{margin:0;box-sizing:border-box}}body{{width:1920px;height:1080px;background:#05080B;color:#9FB3C8;font-family:Inter;overflow:hidden;padding:120px 140px}}
.t{{font:600 30px Inter;color:#E6EBF0;margin-bottom:12px}}.s{{font:400 24px Inter;color:#7D8FA3;margin-bottom:48px}}
.cmd{{font:400 30px/1.7 "DejaVu Sans Mono",monospace;color:#E6EBF0}}.ln{{font:400 30px/1.7 "DejaVu Sans Mono",monospace;opacity:0;animation:in .2s forwards}}
.hit{{color:#FF8F73;font-weight:700}}.ok{{color:#4CC38A;font-weight:700}}@keyframes in{{to{{opacity:1}}}}</style>
<div class="t">Robot bridge → live Machine Witness app</div><div class="s">Same detector and HMAC signing as the ROS 2 node · LiDAR ranges replayed for this shot</div>
<div class="cmd">$ python3 tools/robot_bridge/replay_demo.py</div>{''.join(items)}'''
open('cards/bridge-term.html', 'w').write(page)
print('ok')
