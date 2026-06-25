# Video Editing Studio — Session Instructions

This is a Claude Code video-editing workspace. You edit video through
conversation: transcription, cutting, color grading, motion graphics, and
export. Read the three philosophy docs before doing the matching kind of work —
they are the operating manual, not background reading.

- `MOTION_PHILOSOPHY.md` — required before any motion-graphics composition.
- `TRIMMING_PHILOSOPHY.md` — required before any cut on a talking head.
- `RENDER_AND_EXPORT_PHILOSOPHY.md` — required before any render/composite.

## Core tools

- **hyperframes** — renders HTML / GSAP / CSS / Three.js into MP4 motion
  graphics. The full skill suite is bundled in `.claude/skills/` (entry skill:
  `hyperframes`; plus `hyperframes-cli`, `-core`, `-creative`, `-animation`,
  `-media`, `-registry`). Use the `hyperframes` skill first — it routes to the
  right workflow.
- **ffmpeg** — installed (6.1.1). All trimming, extraction, concat, loudness
  normalization, poster/lastframe stills, and final compositing run through it.
- **video-use** — the transcription / smart-cut / color-grade helper suite from
  `browser-use/video-use`. **Not installed in this environment:** cloning it is
  blocked by the organization egress policy (`403` from the agent proxy). See
  "Installation state" below.

## Directory structure

```
raw_media/                    # Read-only source footage — never edit in place
video_projects/<name>/edit/   # Per-video working dir: cuts, renders, overlays
MOTION_PHILOSOPHY.md          # Design standards (required reading)
TRIMMING_PHILOSOPHY.md        # Cutting heuristics (required reading)
RENDER_AND_EXPORT_PHILOSOPHY.md # Delivery modes & wall-time (required reading)
.env                          # API keys (gitignored) — copy from .env.example
```

All session outputs go to `video_projects/<name>/edit/`. Never write inside a
skill directory or into `raw_media/`.

## Workflow

1. Footage lives in `raw_media/`.
2. User asks to edit a file → create `video_projects/<name>/edit/`.
3. Transcribe (ElevenLabs Scribe, word-level) → plan the cut → **confirm the cut
   strategy with the user before executing** → render base cut → motion graphics
   → composite/handoff.
4. Final output: `video_projects/<name>/edit/final.mp4` (Mode A) or layered
   `.mov` overlays (Mode B). Ask which mode and quote the time estimate before
   any long render.

## Universal rules (apply everywhere)

- Subtitles **last** — after the cut is locked and motion graphics are done.
- Per-segment extract + **lossless concat** — never single-pass filtergraph.
- **30 ms audio fades** at every cut boundary.
- Overlay PTS shift when compositing motion graphics over the base cut.
- Every hyperframes sub-composition timeline ends with the Law #11 duration
  anchor (`tl.to({}, { duration: SLOT_DURATION }, 0)`).
- Node 22 is required for hyperframes.
- **Always confirm the cut strategy before execution.**

## Installation state (this environment)

Set up on 2026-06-25. Prerequisites present: Node 22, Python 3.11, ffmpeg 6.1.1,
uv, bun. The hyperframes skill suite is bundled under `.claude/skills/`.

The original studio's `CLAUDE.md` clones two external skills during setup:

```bash
git clone https://github.com/browser-use/video-use.git .claude/skills/video-use
git clone https://github.com/heygen-com/hyperframes.git .claude/skills/hyperframes
```

In this remote environment **both clones are blocked by the egress policy** (the
agent proxy returns `403` for those hosts). hyperframes is unaffected because its
skills are already bundled. `video-use` is genuinely missing — its
transcription/cutting helpers (`transcribe.py`, `helpers/render.py`,
`takes_packed.md`) are not available here.

To complete the `video-use` half, one of:
- run this setup on a machine / environment whose egress policy allows
  `github.com/browser-use/video-use`, then `cd .claude/skills/video-use && uv sync`; or
- vendor the `video-use` skill into the repo by another route (upload / mirror).

Until then, transcription and the smart-cut helpers must be done manually with
ffmpeg + an ElevenLabs Scribe call, following `TRIMMING_PHILOSOPHY.md`. Motion
graphics (hyperframes) and all ffmpeg-based steps work fully.

## API keys

`cp .env.example .env`, then set `ELEVENLABS_API_KEY` (required for
transcription). `.env` is gitignored.
