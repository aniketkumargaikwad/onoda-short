#!/bin/bash
# dev/row.sh <scene> <t1,t2,..> -> out/dev/<scene>.jpg contact strip
cd "$(dirname "$0")/.."; s=$1; T=$2; mkdir -p out/dev/$s; rm -f out/dev/$s/*.jpg
LIMIT=${LIMIT:-95} node dev/shot.mjs film 540 960 out/dev/$s/f.jpg "s=$s&scale=0.5" $T | grep -vE "^f_|^f\.jpg|log t" ; a=(); f=""; n=0; for t in ${T//,/ }; do a+=(-i out/dev/$s/f_$t.jpg); f="$f[$n]scale=400:-1[v$n];"; n=$((n+1)); done; l=""; for ((i=0;i<n;i++)); do l="$l[v$i]"; done
ffmpeg -y -v error "${a[@]}" -filter_complex "$f${l}hstack=$n" out/dev/$s.jpg && echo "$s ok"
