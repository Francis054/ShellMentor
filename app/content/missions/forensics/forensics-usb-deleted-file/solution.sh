#!/usr/bin/env bash
# Reference solution for forensics-usb-deleted-file. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
IMG=usb.img
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
echo "evidence_sha256=$(sha256sum "$IMG" | awk '{print $1}')"
echo "volume_label=$(fsstat "$IMG" | sed -n 's/^Volume Label (Boot Sector): *//p' | sed 's/ *$//')"
del=$(fls -rd "$IMG" | grep -v 'OrphanFiles' | head -n1)
inode=$(sed -E 's/^[^*]*\* ([0-9]+):.*/\1/' <<<"$del")
echo "deleted_file=$(cut -f2- <<<"$del")"
echo "flag=$(icat "$IMG" "$inode" | grep -o 'DHGH{[^}]*}')"
pinode=$(fls -r "$IMG" | grep 'PHOTO.JPG' | sed -E 's/^r\/r ([0-9]+):.*/\1/')
icat "$IMG" "$pinode" > "$T/photo.jpg"
echo "photo_artist=$(exiftool -s3 -Artist "$T/photo.jpg")"
