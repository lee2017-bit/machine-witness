# Rough-cut pipeline

Builds a silent 3:00 rough cut with burned-in English subtitles from the preview UI, so timing and subtitles can be checked before the real Jira and robot takes exist.

Requirements: Node with Playwright (Chromium), Python 3, ffmpeg with libass, the Inter font.

```bash
# 1. serve the UI preview (in another terminal)
cd static/radar && npm run build && npx vite preview --port 4173
# 2. record clips and render cards
cd tools/video
node rec.cjs            # clips/*.webm from http://localhost:4173/?preview
node cards.cjs          # cards/*.png (stat card, placeholders, architecture)
# 3. build
python3 build.py        # roughcut-subs.mp4, roughcut-nosubs.mp4, near-miss-radar.en.srt
```

`timeline.json` holds the narration and the length of every segment; edit it, rerun `build.py`, and copy the new SRT to `docs/video/`. Placeholder segments (robot, Rovo) are marked on screen and must be replaced with real footage. Generated media is not committed.
