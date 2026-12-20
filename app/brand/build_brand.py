"""Builds the ShellMentor logo files (SVG, text converted to outlines so no
font is needed to display them). Run: python3 brand/build_brand.py"""
import math
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).parent
OUT = HERE / "logo"
OUT.mkdir(exist_ok=True)

C = {
    "ink": "#0B0F0C", "tile": "#0F1A14", "green": "#006B3F", "term": "#35C47C",
    "gold": "#FCD116", "red": "#CE1126", "paper": "#FBF8F1", "white": "#FFFFFF",
}


def font(name, wght):
    f = TTFont(HERE / "fonts" / name)
    return instantiateVariableFont(f, {"wght": wght})


GROTESK = font("spacegrotesk-SpaceGrotesk[wght].ttf", 700)
GROTESK_MED = font("spacegrotesk-SpaceGrotesk[wght].ttf", 500)


def text_path(fnt, text, size, x, y, tracking=0.0):
    """SVG path data for `text` with its baseline at (x, y); returns (d, width)."""
    gs = fnt.getGlyphSet()
    cmap = fnt.getBestCmap()
    upm = fnt["head"].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs)
    cx = 0.0
    for ch in text:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x + cx, y))
        gs[g].draw(tp)
        cx += gs[g].width * s + tracking * size
    return pen.getCommands(), cx - tracking * size


def star(cx, cy, r, rot=-90):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.42
        a = math.radians(rot + i * 36)
        pts.append(f"{cx + rr * math.cos(a):.2f},{cy + rr * math.sin(a):.2f}")
    return "M" + " L".join(pts) + " Z"


def mark(x=0, y=0, size=512, mono=None, stripe=True, star_on=True, fg=None):
    """The tile: terminal prompt '>' + gold cursor + guiding star + flag stripe."""
    k = size / 512
    t = lambda v: v * k
    fill_tile = mono or C["tile"]
    chev = (fg or C["white"]) if mono else C["term"]
    cur = (fg or C["white"]) if mono else C["gold"]
    parts = [f'<g transform="translate({x},{y})">']
    if mono:
        parts.append(f'<rect width="{t(512)}" height="{t(512)}" rx="{t(112)}" fill="{fill_tile}"/>')
    else:
        parts.append(f'<rect width="{t(512)}" height="{t(512)}" rx="{t(112)}" fill="{C["tile"]}"/>')
        parts.append(f'<rect x="{t(6)}" y="{t(6)}" width="{t(500)}" height="{t(500)}" rx="{t(106)}" fill="none" stroke="#1F3B2B" stroke-width="{t(4)}"/>')
    # chevron '>' : thick rounded polyline
    parts.append(
        f'<path d="M{t(118)} {t(150)} L{t(246)} {t(256)} L{t(118)} {t(362)}" fill="none" stroke="{chev}" '
        f'stroke-width="{t(62)}" stroke-linecap="round" stroke-linejoin="round"/>')
    # cursor '_'
    parts.append(f'<rect x="{t(282)}" y="{t(330)}" width="{t(126)}" height="{t(52)}" rx="{t(14)}" fill="{cur}"/>')
    if star_on:
        parts.append(f'<path d="{star(t(378), t(150), t(58))}" fill="{cur}"/>')
    if stripe and not mono:
        # flag stripe along the bottom, clipped to the tile's rounded corners
        cid = f"clip{size}{x}{y}"
        parts.append(f'<clipPath id="{cid}"><rect width="{t(512)}" height="{t(512)}" rx="{t(112)}"/></clipPath>')
        h = t(30)
        w = t(512) / 3
        parts.append(f'<g clip-path="url(#{cid})">'
                     f'<rect x="0" y="{t(512) - h}" width="{w}" height="{h}" fill="{C["red"]}"/>'
                     f'<rect x="{w}" y="{t(512) - h}" width="{w}" height="{h}" fill="{C["gold"]}"/>'
                     f'<rect x="{2 * w}" y="{t(512) - h}" width="{w + 1}" height="{h}" fill="{C["green"]}"/></g>')
    parts.append("</g>")
    return "".join(parts)


def svg(w, h, body, bg=None):
    rect = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<title>ShellMentor</title>{rect}{body}</svg>\n')


def lockup(theme, tagline=True):
    """theme: light (ink + forest green), dark (white + terminal green) or green (white + gold, on #006B3F)."""
    """Horizontal logo: mark + 'ShellMentor' (+ tagline)."""
    size = 200
    shell_c = C["ink"] if theme == "light" else C["white"]
    mentor_c = {"light": C["green"], "dark": C["term"], "green": C["gold"]}[theme]
    tag_c = {"light": "#4A5A50", "dark": "#A9C4B4", "green": "#D7EBDD"}[theme]
    fs = 128
    x0 = size + 56
    base = 128 if tagline else 140
    d1, w1 = text_path(GROTESK, "Shell", fs, x0, base, tracking=-0.02)
    gap = fs * 0.05
    d2, w2 = text_path(GROTESK, "Mentor", fs, x0 + w1 + gap, base, tracking=-0.02)
    body = mark(0, 0, size) + f'<path d="{d1}" fill="{shell_c}"/><path d="{d2}" fill="{mentor_c}"/>'
    width = x0 + w1 + gap + w2 + 8
    if tagline:
        d3, w3 = text_path(GROTESK_MED, "YOUR SHELL · YOUR AI MENTOR", 30, x0 + 4, 186, tracking=0.16)
        body += f'<path d="{d3}" fill="{tag_c}"/>'
        width = max(width, x0 + w3 + 8)
    return svg(math.ceil(width), size, body)


files = {
    "shellmentor-mark.svg": svg(512, 512, mark()),
    "shellmentor-mark-mono-black.svg": svg(512, 512, mark(mono=C["ink"], fg=C["white"])),
    "shellmentor-mark-mono-white.svg": svg(512, 512, mark(mono=C["white"], fg=C["ink"])),
    "shellmentor-logo-light.svg": lockup("light"),
    "shellmentor-logo-dark.svg": lockup("dark"),
    "shellmentor-wordmark-light.svg": lockup("light", tagline=False),
    "shellmentor-wordmark-dark.svg": lockup("dark", tagline=False),
    "shellmentor-logo-on-green.svg": lockup("green"),
    # favicon: no star and no stripe so it stays crisp at 16 px
    "favicon.svg": svg(512, 512, mark(star_on=False, stripe=False)),
}
for name, data in files.items():
    (OUT / name).write_text(data)
    print(OUT / name, len(data))
