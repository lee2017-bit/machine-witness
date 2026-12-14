"""Builds the silent rough cut and the English SRT from timeline.json and the recorded clips/cards."""
import json, re, subprocess, sys, os
T = json.load(open('timeline.json')); FPS = T['fps']
FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
BG = '0xECF1F8'
os.makedirs('seg', exist_ok=True)

def run(args):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args)
    if r.returncode: sys.exit('ffmpeg failed: ' + ' '.join(args))

ENC = ['-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-an']

def still(img, dur, out, vf='scale=1920:1080'):
    run(['-loop', '1', '-t', str(dur), '-i', img, '-vf', vf] + ENC + [out])

def center(clip, dur, out, start=0, h=1080):
    vf = f"scale=-2:{h},pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color={BG},tpad=stop_mode=clone:stop_duration={dur}"
    run(['-ss', str(start), '-i', clip, '-t', str(dur), '-vf', vf] + ENC + [out])

NAVY = '0x0B1E3F'
BOX_W, BOX_H, BOX_Y = 1728, 972, 92

def esc(t):
    return t.replace('\\', '\\\\').replace(':', '\\:').replace("'", "\u2019").replace('%', '\\%')

def framed(inputs, d, out, head='', live=False, chain='', portrait=False):
    """Real footage inside a navy frame: one-line headline on top, a 'Live in Jira' tag on Jira takes.
    inputs: ffmpeg input args for stream 1; chain: filters applied to the footage before fitting."""
    fit = f"scale=-2:{BOX_H}" if portrait else f"scale={BOX_W}:{BOX_H}:force_original_aspect_ratio=decrease"
    pre = (chain + ',') if chain else ''
    fc = (f"[1:v]{pre}{fit},setsar=1,tpad=stop_mode=clone:stop_duration={d}[v];"
          f"[0:v][v]overlay=x=(W-w)/2:y={BOX_Y}:shortest=0,trim=duration={d}")
    if head:
        fc += f",drawtext=fontfile={FONT}:text='{esc(head)}':fontsize=40:fontcolor=white:x=96:y=27"
    if live:
        reg = FONT.replace('Bold', 'SemiBold')
        fc += (f",drawtext=fontfile={reg}:text='LIVE IN JIRA  ·  DEMO SITE':fontsize=22:fontcolor=0x0B1E3F:box=1:boxcolor=0x7EE2B8:boxborderw=12:"
               f"x=w-tw-108:y=36")
    run(['-f', 'lavfi', '-t', str(d), '-i', f'color=c={NAVY}:s=1920x1080:r={FPS}'] + inputs + ['-filter_complex', fc] + ENC + [out])

def zoom(W, H, cx, cy, Z, t0, t1, ow=1728, oh=972):
    """Video zoom from the full frame to Z around (cx, cy) between t0 and t1 seconds (smoothstep), output ow x oh."""
    p = f"min(max((on/{FPS}-{t0})/{max(t1 - t0, 0.01)},0),1)"
    p = f"({p})*({p})*(3-2*({p}))"
    z = f"1+{Z - 1}*{p}"
    x = f"max(0,min(iw-iw/zoom,(iw/2+({cx}-iw/2)*{p})-iw/zoom/2))"
    y = f"max(0,min(ih-ih/zoom,(ih/2+({cy}-ih/2)*{p})-ih/zoom/2))"
    return f"fps={FPS},zoompan=z='{z}':x='{x}':y='{y}':d=1:s={ow}x{oh}:fps={FPS}"

def kfzoom(keys, ow=1728, oh=972):
    """Camera moves over keyframes [(t, zoom, cx, cy)] in source pixels, smoothstep between them."""
    T = f"(on/{FPS})"
    def piece(i):
        if i == len(keys) - 1:
            return keys[-1][1:]
        (ta, za, xa, ya), (tb, zb, xb, yb) = keys[i], keys[i + 1]
        u = f"min(max(({T}-{ta})/{max(tb - ta, 0.01)},0),1)"
        sm = f"(({u})*({u})*(3-2*({u})))"
        return (f"({za}+({zb - za})*{sm})", f"({xa}+({xb - xa})*{sm})", f"({ya}+({yb - ya})*{sm})")
    def expr(k):
        e = str(piece(len(keys) - 1)[k])
        for i in range(len(keys) - 2, -1, -1):
            e = f"if(lt({T},{keys[i + 1][0]}),{piece(i)[k]},{e})"
        return e
    z, cx, cy = expr(0), expr(1), expr(2)
    x = f"max(0,min(iw-iw/zoom,{cx}-iw/zoom/2))"
    y = f"max(0,min(ih-ih/zoom,{cy}-ih/zoom/2))"
    return f"fps={FPS},zoompan=z='{z}':x='{x}':y='{y}':d=1:s={ow}x{oh}:fps={FPS}"

def cut(clip, start, dur):
    return ['-ss', str(start), '-t', str(dur), '-i', f'clips/{clip}']

def concat(parts, out):
    open('seg/_list.txt', 'w').write(''.join(f"file '{os.path.basename(x)}'\n" for x in parts))
    run(['-f', 'concat', '-safe', '0', '-i', 'seg/_list.txt', '-c', 'copy', out])

def build(seg):
    d, o = seg['dur'], f"seg/{seg['id']}.mp4"
    n = d * FPS
    src, head, live = seg['src'], seg.get('head', ''), seg.get('live', False)
    if src == 'heinrich':
        still('cards/heinrich.png', d, o)
    elif src == 'study':
        run(['-loop', '1', '-i', 'cards/study.png', '-vf', f"scale=3840:2160,zoompan=z='1+0.04*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps={FPS}", '-t', str(d)] + ENC + [o])
    elif src == 'arch':
        still('cards/arch.png', d, o)
    elif src == 'opening':
        # the real board before the simulated shift starts, zooming into the witness gap
        framed(cut('jira-board.mp4', 0, 6.3), d, o, head, live,
               chain=f'tpad=stop_mode=clone:stop_duration={d},' + zoom(1920, 1080, 600, 330, 1.55, 1.0, 9.5))
    elif src == 'robot3':
        # four shots timed to the narration: robot driving, real feet + LiDAR, bridge log, the board in Jira
        A = audio_len(seg) or (d - 2)
        lead = T.get('voice', {}).get('lead', 0.5)
        t1 = lead + A * 51 / 254; t2 = A * 98 / 254; t3 = A * 65 / 254; t4 = d - t1 - t2 - t3
        reg = FONT.replace('Bold', 'Regular')
        def lab(text, top=False):
            return (f"drawtext=fontfile={reg}:text='{text}':fontsize=28:fontcolor=white:box=1:boxcolor=0x0B0F14@0.78:boxborderw=12:"
                    f"x=30:y={'30' if top else 'h-th-30'}")
        framed(['-ss', '104', '-t', f'{t1:.2f}', '-i', 'clips/twinpulse.mp4'], t1, 'seg/s2p1.mp4', head,
               chain='crop=1180:664:20:146,scale=1920:1080,' + lab('My robot on a real run · sped up'))
        speed = 18.0 / t2
        framed(['-ss', '17', '-t', '18', '-i', 'clips/contest-40s.mp4'], t2, 'seg/s2p2.mp4', head,
               chain=f'setpts=PTS/{speed:.4f},scale=1920:1080,' + lab('Real person · my robot’s LiDAR view (right) · sped up', top=True))
        framed(['-i', 'clips/s2-term.webm'], t3, 'seg/s2p3.mp4', head, chain='scale=1920:1080')
        # events start streaming 3.5 s after the click; 1.5x speed keeps them coming every second or so
        framed(cut('jira-board.mp4', 9.6, t4 * 1.5 + 0.5), t4, 'seg/s2p4.mp4', 'Machine events land on the board in Jira, live', True,
               chain='setpts=PTS/1.5,' + zoom(1920, 1080, 980, 700, 1.25, 0.3, 2.0) + ',' + lab('Simulated shift feed · 1.5× speed'))
        concat(['seg/s2p1.mp4', 'seg/s2p2.mp4', 'seg/s2p3.mp4', 'seg/s2p4.mp4'], o)
    elif src == 'portal':
        # phone-size portal take; the form above the floor plan (owner's name and e-mail) is cropped off
        framed(cut('jira-portal.mp4', 1.8, 8.9), 8.9, 'seg/s3a.mp4', head, live, portrait=True,
               chain='crop=860:960:0:620,' + kfzoom([(0, 1.0, 430, 480), (8.9, 1.18, 430, 560)], ow=870, oh=972))
        # zone poster links (crop to the Worker reports card; the ingest URL in the next card stays out of frame)
        framed(cut('jira-posters.mp4', 0.5, d - 8.9), d - 8.9, 'seg/s3b-posters.mp4', head, live, chain='drawbox=x=1188:y=734:w=534:h=82:color=0xF4F5F7@1:t=fill,' + kfzoom([(0, 2.4, 1450, 830), (d - 8.9, 2.65, 1450, 860)]))
        concat(['seg/s3a.mp4', 'seg/s3b-posters.mp4'], o)
    elif src == 'match':
        framed(cut('jira-match.mp4', 0, d), d, o, head, live, chain=zoom(1920, 1080, 430, 560, 1.9, 1.0, 7.5))
    elif src == 'scan':
        # jump cuts skip the waits: the scan running, then the panel loading
        framed(cut('jira-scan.mp4', 2.0, 3.5), 3.5, 'seg/s4a.mp4', head, live, chain='scale=1920:1080')
        framed(cut('jira-scan.mp4', 8.3, 3.7), 3.7, 'seg/s4b.mp4', head, live, chain=zoom(1920, 1080, 560, 330, 1.45, 0.2, 1.4))
        # starts zoomed on the panel: the Details block above it (assignee) never shows
        framed(cut('jira-panel.mp4', 2.0, 4.0), 4.0, 'seg/s4c.mp4', head, live, chain=zoom(3200, 1800, 2600, 1150, 2.2, 0, 0.01))
        framed(cut('jira-panel.mp4', 10.0, d - 11.2), d - 11.2, 'seg/s4d.mp4', head, live,
               chain=kfzoom([(0, 2.2, 2600, 900), (d - 11.2, 2.45, 2600, 1080)]))
        concat(['seg/s4a.mp4', 'seg/s4b.mp4', 'seg/s4c.mp4', 'seg/s4d.mp4'], o)
    elif src == 'verify':
        framed(cut('jira-scan.mp4', 13.5, 4.0), 4.0, 'seg/s5a.mp4', head, live, chain='scale=1920:1080')
        # then the camera visits the two verdicts on the settled lanes: A1 closed (fix worked), C2 reopened
        run(['-v', 'error', '-y', '-ss', '35', '-i', 'clips/jira-scan.mp4', '-frames:v', '1', 'seg/lanes.png'])
        keys = [(0, 1.0, 960, 540), (1.5, 2.0, 1450, 610), (10, 2.2, 1450, 650), (12, 2.0, 330, 820), (19.5, 2.2, 330, 860), (21.5, 1.0, 960, 540)]
        framed(['-loop', '1', '-framerate', str(FPS), '-t', str(d - 4.0), '-i', 'seg/lanes.png'], d - 4.0, 'seg/s5b.mp4', head, live, chain=kfzoom(keys))
        concat(['seg/s5a.mp4', 'seg/s5b.mp4'], o)
    elif src == 'record':
        # reopened C2: the measured fixes, then the next fix is recorded
        framed(cut('jira-record2.mp4', 1.0, 18.6), d, o, head, live, chain='setpts=PTS/1.33,' + kfzoom([(0, 2.2, 2550, 960), (d, 2.3, 2550, 990)]))
    elif src == 'rovo':
        if os.path.exists('clips/owner-rovo.mp4'):
            framed(['-i', 'clips/owner-rovo.mp4'], d, o, head, live, chain='scale=1920:1080')
        else:
            # the card is small on its canvas: crop it and show it 1.4x larger, centred
            run(['-loop', '1', '-i', 'cards/rovo-placeholder.png', '-vf', f"crop=1320:370:300:356,scale=1848:-2,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color={BG},scale=3840:2160,zoompan=z='1+0.03*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps={FPS}", '-t', str(d)] + ENC + [o])
    elif src == 'graph':
        framed(cut('jira-graph.mp4', 10.5, 3.0), 3.0, 'seg/s7ba.mp4', head, live, chain='crop=560:880:1375:120', portrait=True)
        # from after the answer scrolled: the 'Referencing <site URL>' line above it is out of view
        framed(cut('jira-graph.mp4', 64.0, d - 3.0), d - 3.0, 'seg/s7bb.mp4', head, live, chain='crop=560:880:1375:120', portrait=True)
        concat(['seg/s7ba.mp4', 'seg/s7bb.mp4'], o)
    if seg.get('label'):
        tmp = o.replace('.mp4', '-raw.mp4'); os.replace(o, tmp)
        lab = seg['label'].replace(':', '\\:').replace("'", "")
        run(['-i', tmp, '-vf', f"drawtext=fontfile={FONT.replace('Bold','Regular')}:text='{lab}':fontsize=26:fontcolor=white:box=1:boxcolor=0x172B4D@0.75:boxborderw=12:x=36:y=h-th-30"] + ENC + [o])
        os.remove(tmp)
    print('built', o)

def chunks(text, limit=84):
    """Split narration into cues of at most two lines, breaking at sentences, then near commas or the middle."""
    out = []
    for sent in re.split(r'(?<=[.:?!])(?<!U\.S\.)\s+', text.strip()):
        if len(sent) <= limit:
            out.append(sent); continue
        n = -(-len(sent) // limit)
        words = sent.split(' ')
        bounds, pos = [], 0
        for i, w in enumerate(words[:-1]):
            pos += len(w) + 1
            bounds.append((pos, i + 1, w.endswith(',')))
        cuts = []
        for k in range(1, n):
            target = len(sent) * k / n
            best = min(bounds, key=lambda b: abs(b[0] - target) - (12 if b[2] else 0))
            cuts.append(best[1])
        prev = 0
        for c in sorted(set(cuts)) + [len(words)]:
            out.append(' '.join(words[prev:c])); prev = c
    return out

def wrap2(s, width=44):
    if len(s) <= width: return s
    words, best = s.split(), None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        score = max(len(a), len(b))
        if best is None or score < best[0]: best = (score, a, b)
    return best[1] + '\n' + best[2]

def ts(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"

def audio_len(seg):
    f = f"audio/{seg['id']}.wav"
    if not os.path.exists(f): return None
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())

def srt():
    lines, i, t0 = [], 1, 0.0
    lead = T.get('voice', {}).get('lead', 0.5)
    for seg in T['segments']:
        cs = chunks(seg['text']); total = sum(len(c) for c in cs)
        a = audio_len(seg)
        span = a if a else seg['dur'] - 1.0
        t = t0 + lead
        for c in cs:
            dt = span * len(c) / total
            lines.append(f"{i}\n{ts(t)} --> {ts(t + dt - 0.05)}\n{wrap2(c)}\n"); i += 1; t += dt
        t0 += seg['dur']
    open('machine-witness.en.srt', 'w').write('\n'.join(lines))
    print('srt cues', i - 1, 'total', t0, 's')

def narration():
    """One WAV track: each segment's narration starts `lead` seconds into its segment."""
    lead = T.get('voice', {}).get('lead', 0.5)
    parts = []
    for seg in T['segments']:
        out = f"seg/{seg['id']}-a.wav"
        src = f"audio/{seg['id']}.wav"
        if os.path.exists(src):
            run(['-i', src, '-af', f"adelay={int(lead*1000)}:all=1,apad,atrim=0:{seg['dur']},aresample=48000", '-ac', '1', out])
        else:
            run(['-f', 'lavfi', '-t', str(seg['dur']), '-i', 'anullsrc=r=48000:cl=mono', out])
        parts.append(out)
    open('seg/alist.txt', 'w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in parts))
    run(['-f', 'concat', '-safe', '0', '-i', 'seg/alist.txt', '-c', 'pcm_s16le', 'narration.wav'])

if __name__ == '__main__':
    only = sys.argv[1:]
    for seg in T['segments']:
        if not only or seg['id'] in only: build(seg)
    # every scene must match its planned length, or the narration drifts out of sync after it
    for seg in T['segments']:
        got = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f"seg/{seg['id']}.mp4"]).decode())
        if abs(got - seg['dur']) > 0.1: sys.exit(f"seg/{seg['id']}.mp4 is {got:.2f}s, planned {seg['dur']}s: rebuild it")
    srt()
    narration()
    open('seg/list.txt', 'w').write(''.join(f"file '{s['id']}.mp4'\n" for s in T['segments']))
    run(['-f', 'concat', '-safe', '0', '-i', 'seg/list.txt', '-c', 'copy', 'roughcut-nosubs.mp4'])
    style = "Fontname=Inter,Fontsize=13,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=4,Outline=0,Shadow=0,MarginV=22"
    run(['-i', 'roughcut-nosubs.mp4', '-i', 'narration.wav', '-map', '0:v', '-map', '1:a', '-vf', f"subtitles=machine-witness.en.srt:force_style='{style}'",
         '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', 'roughcut-voice-subs.mp4'])
    run(['-i', 'roughcut-nosubs.mp4', '-i', 'narration.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', 'roughcut-voice.mp4'])
    print('done')
