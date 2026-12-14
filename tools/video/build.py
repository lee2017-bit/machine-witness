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

def build(seg):
    d, o = seg['dur'], f"seg/{seg['id']}.mp4"
    n = d * FPS
    src = seg['src']
    if src in ('opening', 'match'):
        # zoom from the full screen into a focus point recorded by cards.cjs
        f = json.load(open('cards/focus.json'))['radar-open' if src == 'opening' else 'match']
        zmax = 1.15 if src == 'opening' else 0.7
        p = f"min(on/{n*0.6},1)"
        z = f"zoompan=z='1+{zmax}*{p}':x='(1920+({2*f['x']}-1920)*{p})-iw/zoom/2':y='(1080+({2*f['y']}-1080)*{p})-ih/zoom/2':d={n}:s=1920x1080:fps={FPS}"
        vf = f"scale=3840:2160,{z}"
        if src == 'opening':
            vf += f",drawtext=fontfile={FONT}:text='Machines 15   ·   People 1':fontsize=72:fontcolor=white:box=1:boxcolor=0x172B4D@0.85:boxborderw=28:x=(w-tw)/2:y=h*0.12:enable='gte(t,4)'"
        img = 'cards/radar-open.png' if src == 'opening' else 'cards/match.png'
        run(['-loop', '1', '-i', img, '-vf', vf, '-t', str(d)] + ENC + [o])
    elif src == 'heinrich':
        still('cards/heinrich.png', d, o)
    elif src == 'stat':
        still('cards/stat.png', d, o)
    elif src in ('study', 'graph'):
        run(['-loop', '1', '-i', f'cards/{src}.png', '-vf', f"scale=3840:2160,zoompan=z='1+0.04*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps={FPS}", '-t', str(d)] + ENC + [o])
    elif src == 'robot3':
        # four shots timed to the narration: robot driving, real feet + LiDAR, bridge log, radar
        A = audio_len(seg) or (d - 2)
        lead = T.get('voice', {}).get('lead', 0.5)
        t1 = lead + A * 51 / 254; t2 = A * 98 / 254; t3 = A * 65 / 254; t4 = d - t1 - t2 - t3
        reg = FONT.replace('Bold', 'Regular')
        def lab(text):
            return f"drawtext=fontfile={reg}:text='{text}':fontsize=26:fontcolor=white:box=1:boxcolor=0x0B0F14@0.78:boxborderw=12:x=36:y=h-th-30"
        run(['-ss', '104', '-t', f'{t1:.2f}', '-i', 'clips/twinpulse.mp4', '-vf', 'crop=1180:664:20:146,scale=1920:1080,' + lab('My TurtleBot3 on a real run · sped up')] + ENC + ['seg/s2p1.mp4'])
        speed = 18.0 / t2
        run(['-ss', '17', '-t', '18', '-i', 'clips/contest-40s.mp4', '-vf', f'setpts=PTS/{speed:.4f},scale=1920:1080,' + lab('Real person · real TurtleBot3 LiDAR view (right) · sped up').replace('y=h-th-30', 'y=30'), '-t', f'{t2:.2f}'] + ENC + ['seg/s2p2.mp4'])
        run(['-i', 'clips/s2-term.webm', '-t', f'{t3:.2f}', '-vf', 'scale=1920:1080,tpad=stop_mode=clone:stop_duration=5'] + ENC + ['seg/s2p3.mp4'])
        center('clips/s2-live.webm', t4, 'seg/s2p4-raw.mp4', start=4)
        run(['-i', 'seg/s2p4-raw.mp4', '-vf', lab('Witness board in local preview mode · simulated feed')] + ENC + ['seg/s2p4.mp4'])
        open('seg/s2list.txt', 'w').write(''.join(f"file 's2p{i}.mp4'\n" for i in range(1, 5)))
        run(['-f', 'concat', '-safe', '0', '-i', 'seg/s2list.txt', '-c', 'copy', o])
    elif src == 'robot2':
        src_a = 'clips/s2-robot-real.mp4' if os.path.exists('clips/s2-robot-real.mp4') else 'clips/s2-robot.webm'
        center(src_a, 14.5, 'seg/s2a.mp4')
        lab = 'Radar in local preview mode · simulated feed'
        center('clips/s2-live.webm', d - 14.5, 'seg/s2b-raw.mp4', start=4)
        run(['-i', 'seg/s2b-raw.mp4', '-vf', f"drawtext=fontfile={FONT.replace('Bold','Regular')}:text='{lab}':fontsize=26:fontcolor=white:box=1:boxcolor=0x172B4D@0.75:boxborderw=12:x=36:y=h-th-30"] + ENC + ['seg/s2b.mp4'])
        open('seg/s2list.txt', 'w').write("file 's2a.mp4'\nfile 's2b.mp4'\n")
        run(['-f', 'concat', '-safe', '0', '-i', 'seg/s2list.txt', '-c', 'copy', o])
    elif src == 'live':
        center('clips/s2-live.webm', d, o)
    elif src == 'robot':
        fc = (f"[0:v]scale=960:1080[l];[1:v]crop=1120:750:0:290,scale=960:-2,pad=960:1080:0:(oh-ih)/2:color={BG},"
              f"tpad=stop_mode=clone:stop_duration={d}[r];[l][r]hstack=inputs=2,trim=duration={d}")
        run(['-loop', '1', '-t', str(d), '-i', 'cards/robot-placeholder.png', '-i', 'clips/s2-live.webm', '-filter_complex', fc] + ENC + [o])
    elif src == 'portal':
        center('clips/s3-portal.webm', d, o, h=1000)
    elif src == 'scan':
        center('clips/s4-scan.webm', 8, 'seg/s4a.mp4')
        center('clips/s4-panel.webm', d - 8, 'seg/s4b.mp4')
        open('seg/s4list.txt', 'w').write("file 's4a.mp4'\nfile 's4b.mp4'\n")
        run(['-f', 'concat', '-safe', '0', '-i', 'seg/s4list.txt', '-c', 'copy', o])
    elif src == 'verify':
        center('clips/s5-verify.webm', d, o, start=3)
    elif src == 'record':
        center('clips/s6-record.webm', d, o)
    elif src == 'rovo':
        run(['-loop', '1', '-i', 'cards/rovo-placeholder.png', '-vf', f"scale=3840:2160,zoompan=z='1+0.06*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps={FPS}", '-t', str(d)] + ENC + [o])
    elif src == 'arch':
        still('cards/arch.png', d, o)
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
    srt()
    narration()
    open('seg/list.txt', 'w').write(''.join(f"file '{s['id']}.mp4'\n" for s in T['segments']))
    run(['-f', 'concat', '-safe', '0', '-i', 'seg/list.txt', '-c', 'copy', 'roughcut-nosubs.mp4'])
    style = "Fontname=Inter,Fontsize=13,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=4,Outline=0,Shadow=0,MarginV=22"
    run(['-i', 'roughcut-nosubs.mp4', '-i', 'narration.wav', '-map', '0:v', '-map', '1:a', '-vf', f"subtitles=machine-witness.en.srt:force_style='{style}'",
         '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', 'roughcut-voice-subs.mp4'])
    run(['-i', 'roughcut-nosubs.mp4', '-i', 'narration.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', 'roughcut-voice.mp4'])
    print('done')
