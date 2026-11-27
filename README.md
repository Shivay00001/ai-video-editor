# AI Video Editor — free in-browser video editor

A real video editor that runs entirely in the browser. No signup, no upload —
your media never leaves your device. Built by VisionQuantech.

**Live:** https://apps.visionquantech.com/ai-video-editor/

## What it does (all working, no fake buttons)

- **Upload** video clips, images (stills) and audio/music
- **Timeline** — trim (start/end), split at playhead, reorder, delete
- **Transitions** — hard cut, 0.5s crossfade, dip to black
- **Text overlays** per clip (top / center / bottom)
- **Kinetic subtitles** — word-by-word highlight; SRT import or auto-captions from a pasted script (150 wpm timing estimate)
- **Ken Burns** on stills (zoom in/out, pan left/right)
- **Filters** — grayscale, sepia, vivid, contrast, bright
- **Aspect ratios** — 9:16 vertical, 16:9 landscape, 1:1 square
- **Preview player** — renders the real timeline (trims, transitions, filters, Ken Burns, text, subtitles) on a canvas
- **HTML Scene (HyperFrames-style)** — write a scene in HTML + CSS, add it to the timeline, export renders it to video. Time-driven animations (fade, slide, zoom, pop, reveal) scrub and export frame-perfect. Rasterised client-side via SVG `foreignObject` — no server, no key, $0. Dangerous HTML is rejected (no scripts/iframes/external images); scenes survive Save/Load in full. Inspired by [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0), whose server-side renderer this adapts to the browser.
- **Export** — records the canvas with MediaRecorder (WebM, MP4 where the browser supports it), audio from video + audio-track clips mixed in; real file download
- **AI script → scenes** — offline rule engine by default (works keyless): scenes with durations, suggested visuals, hook + title ideas. Optional free Groq key (llama-3.3-70b) for smarter breakdowns; falls back to the rule engine on any error, and says so
- **Project save/load** (localStorage) — clip settings, text, subtitles and script. Media files are NOT stored; re-add them after loading (stated in the UI, not hidden)

## Sample project

"Load sample project" builds a 3-still, 15-second reel from generated stills — no
files needed — so every feature (including export) can be tried immediately.

## Tests

- `python3 test_sim.py` — node pure-logic suite (117 checks: trim/split/reorder math,
  SRT parse, caption timing, scene breakdown, Ken Burns, aspect, export mime,
  HTML-scene validation/animation/SVG build/templates) +
  node DOM-stub suite (47 checks: init, sample project, select/edit/split/move/delete,
  aspect switch, rule-engine breakdown, auto-captions, HTML-scene add/preview/render/
  save-load, save/clear/load, full export flow with an HTML scene in the timeline
  with a stubbed MediaRecorder producing a download link). **164 sim checks, all passing.**
- `python3 test_live.py` — curl checks on the deployed app: 200, real-app markers,
  hub fallback absent, byte-identical to the local build, hub card + sitemap entry.

## Stack

Single static `index.html` (no build step, no paid dependency, $0). Canvas compositor +
`canvas.captureStream` + MediaRecorder for export. Deployed on Cloudflare Pages
(project `vq-apps`) at `/ai-video-editor/`.

## License

MIT — © 2026 VisionQuantech
