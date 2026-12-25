"""Turns the Blender pictures into small web pictures, app icons and the logo.
   python tools/pack_art.py work/art        (needs Pillow and fontTools)"""
import json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, root = sys.argv[1], os.path.join(os.path.dirname(__file__), "..", "docs")
food, SUN, INK = os.path.join(root, "food"), "#ffc21c", "#2b1220"
os.makedirs(food, exist_ok=True)
SMALL = {"lid-shut", "lid-open", "cooker"}


def fade(im, edge):
    """shadows fade out before the picture ends, so no hard line shows"""
    w, h = im.size
    m = Image.new("L", (w, h), 0)
    e = int(w * edge)
    ImageDraw.Draw(m).rounded_rectangle((e, e, w - e, h - e), e * 2, fill=255)
    r, g, b, a = im.split()
    m = m.filter(ImageFilter.GaussianBlur(e * .55))
    solid = a.point(lambda v: 255 if v > 200 else 0)
    im.putalpha(ImageChops.multiply(a, ImageChops.lighter(m, solid)))
    return im


names = []
for f in sorted(os.listdir(src)):
    n = f[:-4]
    if not f.endswith(".png"):
        continue
    im = Image.open(os.path.join(src, f)).convert("RGBA")
    big = im.width > 500
    if not n.startswith("pin"):
        im = fade(im, .06)
    w = 820 if big else 224
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(os.path.join(food, n + ".webp"), quality=84 if big else 86, method=6)
    names.append(f"food/{n}.webp")
json.dump(names, open(os.path.join(food, "all.json"), "w"))

pot = Image.open(os.path.join(src, "pot.png")).convert("RGBA")
for s in (180, 192, 512):
    k = s * 4
    im = Image.new("RGBA", (k, k), INK)
    p = pot.resize((int(k * 1.12),) * 2, Image.LANCZOS)
    im.alpha_composite(p, ((k - p.width) // 2, int(k * -.055)))
    im.convert("RGB").resize((s, s), Image.LANCZOS).save(os.path.join(root, "icons", f"icon-{s}.png"))
print(len(names), sum(os.path.getsize(os.path.join(root, n)) for n in names) // 1024, "KB")

# the logo: the font's letters, with a pot seen from above for the o
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
font = instantiateVariableFont(TTFont(os.path.join(root, "fonts", "bricolage.woff2")), {"wght": 800})
gs, cmap, x, d = font.getGlyphSet(), font.getBestCmap(), 0, []
upm = font["head"].unitsPerEm
from fontTools.pens.boundsPen import BoundsPen
for ch in "easypot":
    g = cmap[ord(ch)]
    bp = BoundsPen(gs)
    gs[g].draw(bp)
    if ch == "o":
        x0, y0, x1, y1 = bp.bounds
        r = (y1 - y0) / 2
        ear = r * .3
        cx, cy = x + ear + r + upm * .035, (y0 + y1) / 2
        c = lambda q, s: f"M{cx - q:.0f} {-cy:.0f}a{q:.0f} {q:.0f} 0 1 {s} {2 * q:.0f} 0a{q:.0f} {q:.0f} 0 1 {s} {-2 * q:.0f} 0z"
        h = r * .3
        d.append(c(r, 1) + c(r * .5, 0))
        d.append(f"M{cx - r * .9:.0f} {-cy - h:.0f}h{-r * .22:.0f}q{-ear * .9:.0f} 0 {-ear * .9:.0f} {h:.0f}t{ear * .9:.0f} {h:.0f}h{r * .22:.0f}z")
        d.append(f"M{cx + r * .9:.0f} {-cy - h:.0f}h{r * .22:.0f}q{ear * .9:.0f} 0 {ear * .9:.0f} {h:.0f}t{-ear * .9:.0f} {h:.0f}h{-r * .22:.0f}z")
        x = cx + r + ear + upm * .018
        continue
    pen = SVGPathPen(gs, ntos=lambda v: str(round(v)))
    gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    d.append(pen.getCommands())
    x += gs[g].width - upm * .012
logo = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {-upm * .74:.0f} {x:.0f} {upm * .97:.0f}"><path d="{"".join(d)}"/></svg>'
open(os.path.join(root, "icons", "logo.svg"), "w").write(logo)
print(len(logo))
