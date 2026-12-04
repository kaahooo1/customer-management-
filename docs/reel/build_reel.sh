#!/usr/bin/env bash
# リール動画を書き出す: clips/ の7素材 + subtitles.ass (+ narration.mp3 / bgm.mp3) → reel_final.mp4
set -euo pipefail
cd "$(dirname "$0")"
CLIPS=(01_cafe 02_phone 03_mirror 04_mirror_close 05_treatment 06_finish 07_logo)
DURS=(3.0 3.5 3.0 4.5 4.0 5.0 4.0)
FONTSDIR="${FONTSDIR:-}"   # 例: FONTSDIR=/Library/Fonts ./build_reel.sh

args=(); filt=""
for i in "${!CLIPS[@]}"; do
  f=$(ls clips/${CLIPS[$i]}.* 2>/dev/null | head -1) || true
  [ -n "$f" ] || { echo "見つかりません: clips/${CLIPS[$i]}.*"; exit 1; }
  if [[ "$f" =~ \.(png|jpe?g)$ ]]; then args+=(-loop 1 -t "${DURS[$i]}" -i "$f"); else args+=(-i "$f"); fi
  filt+="[$i:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,trim=duration=${DURS[$i]},setpts=PTS-STARTPTS[v$i];"
done
n=${#CLIPS[@]}
for i in $(seq 0 $((n-1))); do filt+="[v$i]"; done
sub="subtitles=subtitles.ass"; [ -n "$FONTSDIR" ] && sub+=":fontsdir=$FONTSDIR"
[ -n "${NO_SUBS:-}" ] && sub="null"   # NO_SUBS=1 で文字なし版
OUT="${OUT:-reel_final.mp4}"
filt+="concat=n=$n:v=1:a=0,$sub,fade=t=out:st=26.4:d=0.6[v]"

amap=(); idx=$n; mix=""
if [ -f narration.mp3 ]; then args+=(-i narration.mp3); mix+="[$idx:a]volume=1.0[na];"; idx=$((idx+1)); fi
if [ -f bgm.mp3 ]; then args+=(-i bgm.mp3); mix+="[$idx:a]volume=0.25,afade=t=out:st=25.5:d=1.5[ba];"; idx=$((idx+1)); fi
if [ -f narration.mp3 ] && [ -f bgm.mp3 ]; then filt+=";${mix}[na][ba]amix=inputs=2:duration=longest[a]"; amap=(-map "[a]")
elif [ -f narration.mp3 ]; then filt+=";${mix%;}"; filt="${filt/\[na\]/[a]}"; amap=(-map "[a]")
elif [ -f bgm.mp3 ]; then filt+=";${mix%;}"; filt="${filt/\[ba\]/[a]}"; amap=(-map "[a]"); fi

ffmpeg -y "${args[@]}" -filter_complex "$filt" -map "[v]" "${amap[@]}" \
  -t 27 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$OUT"
echo "書き出し完了: $(pwd)/$OUT"
