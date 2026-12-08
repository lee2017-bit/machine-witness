# Rough-cut pipeline

Builds the demo video (about 2:24) with AI narration and burned-in English subtitles. Preview-UI clips stand in for the real Jira and robot takes until those are recorded; replace `clips/*.webm` with the real recordings (same scene names) and rebuild.

Requirements: Node with Playwright (Chromium), Python 3, ffmpeg with libass, the Inter font.

```bash
# 1. serve the UI preview (in another terminal)
cd static/radar && npm run build && npx vite preview --port 4173
# 2. record clips and render cards
cd tools/video
node rec.cjs            # clips/*.webm from http://localhost:4173/?preview
node ../video/graphdoc.mjs   # cards/graph-doc.json: the B7 zone document for the Teamwork Graph card
node cards.cjs          # cards/*.png (cards, opening and match screenshots, cards/focus.json)
# 3. narration (OpenAI text-to-speech, needs OPENAI_API_KEY; paid)
python3 tts.py          # audio/<segment>.wav
# 4. build
python3 build.py        # roughcut-voice-subs.mp4 (upload this), roughcut-voice.mp4, machine-witness.en.srt
```

`timeline.json` holds the narration and the length of every segment; edit it, rerun `build.py`, and copy the new SRT to `docs/video/`. Placeholder segments (robot, Rovo) are marked on screen and must be replaced with real footage. Generated media is not committed. `cards/admin-connected.png` (the Teamwork Graph card) is a crop of a real screenshot of the demo site's Atlassian Administration page and must be supplied by hand.

The narration is an AI-generated voice (OpenAI `gpt-4o-mini-tts`). The video's end card and the YouTube description say so, as OpenAI's usage policies require.
