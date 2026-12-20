#!/usr/bin/env bash
# Reference solution for forensics-exif-land-fraud. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
cd photos
echo "camera_model=$(exiftool -s3 -Model plot_front.jpg)"
echo "original_time=$(exiftool -s3 -DateTimeOriginal plot_front.jpg)"
echo "gps_photo_count=$(exiftool -T -n -GPSPosition ./*.jpg | grep -vc '^-$')"
pos=$(exiftool -s3 -n -GPSPosition plot_front.jpg)
town=$(awk -F, -v pos="$pos" 'BEGIN{split(pos,p," ")} NR>1{d=($2-p[1])^2+($3-p[2])^2; print d","$1}' ../towns.csv | sort -t, -k1,1g | head -n1 | cut -d, -f2)
echo "plot_town=$town"
echo "recycled_photo=$(exiftool -T -FileName -DateTimeOriginal ./*.jpg | awk -F'\t' '$2 != "-" && $2 !~ /^2026/ {print $1}')"
