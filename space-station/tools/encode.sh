#!/bin/sh
# Usage: encode.sh WAVDIR   writes MP3 files into ../assets
cd "$1" && for f in *.wav; do n=${f%.wav}; case $n in score_*) r=112k;; air) r=80k;; *) r=72k;; esac; ffmpeg -loglevel error -y -i "$f" -b:a $r "$OLDPWD/$(dirname "$0")/../assets/$n.mp3"; done
