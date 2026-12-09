#!/usr/bin/env bash
# Full build: frames → audio → master → mux. Usage: ./build.sh <workdir>
set -euo pipefail
cd "$(dirname "$0")"; W=${1:-/tmp/aurae}; mkdir -p "$W/frames"
node capture.js "$W/frames" 0-299
python3 audio.py "$W/audio_raw.wav"
J=$(ffmpeg -hide_banner -i "$W/audio_raw.wav" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -hide_banner -loglevel error -i "$W/audio_raw.wav" -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,volume=0.6dB,aresample=48000" -ar 48000 -c:a pcm_s16le "$W/audio_master.wav"
ffmpeg -y -hide_banner -loglevel error -framerate 30 -i "$W/frames/f%04d.png" -i "$W/audio_master.wav" \
  -c:v libx264 -preset slow -crf 18 -tune grain -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 320k -ar 48000 -ac 2 -t 10 -movflags +faststart ../video.mp4
