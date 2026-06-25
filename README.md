# AI Video Editing Studio

A Claude Code workspace for editing video through conversation — transcription,
cutting, color grading, motion graphics, and export — set up from
[captainp369/Claude-Video-Editing-Studio](https://github.com/captainp369/Claude-Video-Editing-Studio).

## Workflow

1. Drop source footage in **`raw_media/`**.
2. Ask in chat: *"Edit `<filename>` into a polished video."*
3. The finished cut lands in **`video_projects/<name>/edit/final.mp4`** (full
   composite) or as layered `.mov` overlays for your NLE — the studio asks which
   you want before rendering (see `RENDER_AND_EXPORT_PHILOSOPHY.md`).

## Key files & folders

| Path | Purpose |
|------|---------|
| `CLAUDE.md` | Session guidelines for the AI assistant |
| `MOTION_PHILOSOPHY.md` | Motion-graphics design principles (required reading) |
| `TRIMMING_PHILOSOPHY.md` | Dialogue editing / filler-removal standards (required reading) |
| `RENDER_AND_EXPORT_PHILOSOPHY.md` | Output strategy & wall-time (required reading) |
| `.env.example` | API-key template (`cp .env.example .env`) |
| `raw_media/` | Source footage (read-only) |
| `video_projects/` | Auto-generated per-video project folders |

## Toolchain (this environment)

| Tool | Status |
|------|--------|
| Node.js 22 | ✅ installed |
| Python 3.11 | ✅ installed |
| ffmpeg | ✅ installed (6.1.1) |
| uv | ✅ installed |
| bun | ✅ installed |
| **hyperframes** skill suite (HTML/GSAP → MP4 motion graphics) | ✅ bundled in `.claude/skills/` |
| **video-use** skill (transcription / cutting / grading helpers) | ⚠️ blocked by egress policy — see `CLAUDE.md` |

## API keys

Transcription via ElevenLabs Scribe needs a key. Copy the template and fill it in:

```bash
cp .env.example .env
# then add ELEVENLABS_API_KEY=...
```
