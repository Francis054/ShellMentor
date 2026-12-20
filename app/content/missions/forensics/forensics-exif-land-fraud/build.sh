#!/usr/bin/env bash
# Builds six small JPEG photos with hand-written EXIF metadata, plus a town list.
# Deterministic: pure python3 stdlib, no randomness, no network.
set -euo pipefail
umask 022
mkdir -p photos
python3 - <<'PY'
import struct

# ---------- tiny baseline JPEG encoder (grayscale, one DC value per 8x8 block) ----------
DC_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]
DC_VALS = list(range(12))
AC_BITS = [1] + [0] * 15          # one code of length 1 ...
AC_VALS = [0x00]                  # ... for EOB: every block has no AC coefficients


def huff_codes(bits, vals):
    codes, code, k = {}, 0, 0
    for length in range(1, 17):
        for _ in range(bits[length - 1]):
            codes[vals[k]] = (code, length)
            code += 1
            k += 1
        code <<= 1
    return codes


DC = huff_codes(DC_BITS, DC_VALS)
AC = huff_codes(AC_BITS, AC_VALS)


class BitWriter:
    def __init__(self):
        self.out, self.acc, self.n = bytearray(), 0, 0

    def put(self, value, length):
        for i in range(length - 1, -1, -1):
            self.acc = (self.acc << 1) | ((value >> i) & 1)
            self.n += 1
            if self.n == 8:
                self.out.append(self.acc)
                if self.acc == 0xFF:
                    self.out.append(0x00)
                self.acc, self.n = 0, 0

    def flush(self):
        while self.n:
            self.put(1, 1)
        return bytes(self.out)


def seg(marker, payload):
    return struct.pack(">BBH", 0xFF, marker, len(payload) + 2) + payload


def jpeg(width, height, shade, app1):
    bw = BitWriter()
    prev = 0
    bx, by = width // 8, height // 8
    for y in range(by):
        for x in range(bx):
            v = max(0, min(255, shade(x, y, bx, by)))
            dc = 8 * (v - 128)
            diff, prev = dc - prev, dc
            s = abs(diff).bit_length()
            code, length = DC[s]
            bw.put(code, length)
            if s:
                bw.put(diff if diff > 0 else diff + (1 << s) - 1, s)
            code, length = AC[0x00]
            bw.put(code, length)
    data = bw.flush()
    out = b"\xFF\xD8"
    out += seg(0xE1, app1)
    out += seg(0xDB, bytes([0x00]) + bytes([1] * 64))
    out += seg(0xC0, struct.pack(">BHHB", 8, height, width, 1) + bytes([1, 0x11, 0]))
    out += seg(0xC4, bytes([0x00]) + bytes(DC_BITS) + bytes(DC_VALS))
    out += seg(0xC4, bytes([0x10]) + bytes(AC_BITS) + bytes(AC_VALS))
    out += seg(0xDA, bytes([1, 1, 0x00, 0, 63, 0]))
    return out + data + b"\xFF\xD9"


# ---------- EXIF (little-endian TIFF) ----------
ASCII, SHORT, LONG, RATIONAL, UNDEF, BYTE = 2, 3, 4, 5, 7, 1
SIZE = {BYTE: 1, ASCII: 1, SHORT: 2, LONG: 4, RATIONAL: 8, UNDEF: 1}


def a(s):
    return (ASCII, len(s) + 1, s.encode() + b"\0")


def rat(*pairs):
    return (RATIONAL, len(pairs), b"".join(struct.pack("<II", n, d) for n, d in pairs))


def ifd(entries, offset):
    """entries: {tag: (type, count, raw bytes)}; offset: where this IFD starts in the TIFF."""
    tags = sorted(entries)
    data_off = offset + 2 + 12 * len(tags) + 4
    head, data = struct.pack("<H", len(tags)), b""
    for t in tags:
        typ, count, raw = entries[t]
        if len(raw) <= 4:
            head += struct.pack("<HHI", t, typ, count) + raw.ljust(4, b"\0")
        else:
            if len(data) % 2:
                data += b"\0"
            head += struct.pack("<HHII", t, typ, count, data_off + len(data))
            data += raw
    if len(data) % 2:
        data += b"\0"
    return head + struct.pack("<I", 0) + data


def dms(deg):
    deg = abs(deg)
    d = int(deg)
    m = int((deg - d) * 60)
    s = round(((deg - d) * 60 - m) * 60 * 100)
    return rat((d, 1), (m, 1), (s, 100))


def exif(ifd0, exif_ifd, gps=None):
    ifd0 = dict(ifd0)
    ifd0[0x8769] = (LONG, 1, struct.pack("<I", 0))
    if gps:
        ifd0[0x8825] = (LONG, 1, struct.pack("<I", 0))
    b0 = ifd(ifd0, 8)
    exif_off = 8 + len(b0)
    be = ifd(exif_ifd, exif_off)
    gps_off = exif_off + len(be)
    ifd0[0x8769] = (LONG, 1, struct.pack("<I", exif_off))
    if gps:
        ifd0[0x8825] = (LONG, 1, struct.pack("<I", gps_off))
    b0 = ifd(ifd0, 8)
    tiff = b"II*\0" + struct.pack("<I", 8) + b0 + be
    if gps:
        lat, lon = gps
        g = {
            0x0000: (BYTE, 4, bytes([2, 3, 0, 0])),
            0x0001: a("N" if lat >= 0 else "S"),
            0x0002: dms(lat),
            0x0003: a("E" if lon >= 0 else "W"),
            0x0004: dms(lon),
        }
        tiff += ifd(g, gps_off)
    return b"Exif\0\0" + tiff


def photo(name, make, model, taken, modified, software=None, artist=None, gps=None,
          w=96, h=64, shade=None):
    i0 = {0x0112: (SHORT, 1, struct.pack("<H", 1)), 0x0132: a(modified)}
    if make:
        i0[0x010F] = a(make)
    if model:
        i0[0x0110] = a(model)
    if software:
        i0[0x0131] = a(software)
    if artist:
        i0[0x013B] = a(artist)
    ex = {0x9000: (UNDEF, 4, b"0231")}
    if taken:
        ex[0x9003] = a(taken)
        ex[0x9004] = a(taken)
    with open("photos/" + name, "wb") as f:
        f.write(jpeg(w, h, shade, exif(i0, ex, gps)))


sky = lambda x, y, bx, by: 210 - 12 * y + 3 * x          # bright sky over darker ground
ground = lambda x, y, bx, by: 90 + 14 * y - 2 * x
wall = lambda x, y, bx, by: 150 + (40 if (x // 2 + y) % 2 else -20)
paper = lambda x, y, bx, by: 235 - (60 if x in (2, 3) or y == 4 else 0)

KM = ("Kente Mobile", "KM Spark X7")
photo("plot_front.jpg", *KM, "2026:02:11 16:42:09", "2026:02:11 16:42:09",
      software="KM Camera 7.1", gps=(5.535222, -0.417806), shade=sky)
photo("plot_back.jpg", *KM, "2026:02:11 16:45:31", "2026:02:11 16:45:31",
      software="KM Camera 7.1", gps=(5.535061, -0.417472), shade=ground)
photo("neighbour_house.jpg", *KM, "2026:02:11 16:51:02", "2026:02:11 16:51:02",
      software="KM Camera 7.1", gps=(5.535694, -0.418139), shade=wall)
photo("selfie_with_chief.jpg", "Ananse Phones", "A12 Lite", "2026:02:08 11:03:47",
      "2026:02:08 11:03:47", software="A12 Camera 2.0", gps=(5.637194, -0.156306),
      w=64, h=96, shade=wall)
photo("plot_gate.jpg", "Nyansa Optics", "NX-200", "2019:06:03 09:14:55", "2026:02:11 21:37:10",
      software="PixelForge Studio 4.2", artist="ama.k", shade=sky)
photo("site_plan_scan.jpg", None, None, None, "2026:02:10 14:20:00",
      software="ScanEasy 2.0", w=64, h=96, shade=paper)
PY

cat > towns.csv <<'CSV'
town,latitude,longitude
Amasaman,5.7020,-0.3000
Dodowa,5.8828,-0.0980
East Legon Hills,5.6390,-0.1300
Kasoa,5.5340,-0.4170
Madina,5.6830,-0.1660
Nsawam,5.8080,-0.3500
Prampram,5.7130,0.1130
Tema,5.6698,-0.0166
Weija,5.5600,-0.3360
Winneba,5.3510,-0.6250
CSV
