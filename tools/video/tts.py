"""Generates the narration (OpenAI text-to-speech) for each segment in timeline.json into audio/<id>.wav.
Needs OPENAI_API_KEY. The voice is AI-generated; the video and its description say so."""
import json, os, sys, subprocess, urllib.request
VOICE = os.environ.get('NMR_TTS_VOICE', 'ash')
INSTRUCTIONS = ("Calm, confident product-demo narrator. Steady, slightly brisk pace. Serious about workplace safety, never dramatic. "
                "Pronounce 'Rovo' as ROH-voh and 'MCP' as M-C-P; say 'B7' as 'B seven'.")
T = json.load(open('timeline.json'))
os.makedirs('audio', exist_ok=True)
only = sys.argv[1:]
for seg in T['segments']:
    if only and seg['id'] not in only: continue
    body = {'model': 'gpt-4o-mini-tts', 'voice': VOICE, 'input': seg['text'], 'instructions': INSTRUCTIONS, 'response_format': 'wav'}
    req = urllib.request.Request('https://api.openai.com/v1/audio/speech', data=json.dumps(body).encode(),
        headers={'Authorization': 'Bearer ' + os.environ['OPENAI_API_KEY'], 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        open(f"audio/{seg['id']}.wav", 'wb').write(r.read())
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f"audio/{seg['id']}.wav"]).decode())
    print(seg['id'], f'{d:.2f}s audio, planned {seg["dur"]}s', 'OVER' if d + 1.0 > seg['dur'] else '')
