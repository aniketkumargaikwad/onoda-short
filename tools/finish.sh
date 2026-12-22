#!/bin/bash
# Join rendered segments, add the mix, export to the reel spec:
# 1080x1920 H.264 High yuv420p, BT.709 limited range, AAC 48 kHz, +faststart, about -14 LUFS / -1 dBTP.
# finish.sh <segment dir> <out.mp4> [first frame]
set -euo pipefail
dir=$1; out=$2; from=${3:-0}; mkdir -p "$(dirname "$out")"; list=$(mktemp)
for f in $(ls "$dir"/seg_*.mp4 | sort); do echo "file '$(realpath "$f")'"; done > "$list"
ss=$(awk "BEGIN{printf \"%.5f\", $from/30}")
I=$(ffmpeg -hide_banner -nostats -i public/mix.wav -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2} END{print v}')
G=$(awk "BEGIN{printf \"%.2f\", -13.6-($I)}"); echo "mix $I LUFS, gain $G dB"
ffmpeg -y -v error -f concat -safe 0 -i "$list" -ss "$ss" -i public/mix.wav -map 0:v -map 1:a -t "$(ffprobe -v error -show_entries format=duration -of csv=p=0 public/mix.wav)" \
  -vf "scale=in_range=auto:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv" \
  -c:v libx264 -profile:v high -preset slow -crf 20 -r 30 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -af "volume=${G}dB,aresample=192000,alimiter=limit=0.79:attack=3:release=60:level=false,aresample=48000" -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$out"
ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,color_range,color_primaries,color_transfer,color_space,sample_rate:format=duration -of compact "$out"
ffmpeg -hide_banner -nostats -i "$out" -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|Peak):" | tail -2
