"""Doppelseite für die Quest «Wo ist Hope?»: Hope ist mit Katzenminze an den Pfoten über das
Skizzenbuch gelaufen und hat ihren Halsband-Anhänger mit der Tracker-Nummer verloren.

Erzeugt public/sketches/hope-l.jpg und hope-r.jpg (640 × 896 wie die übrigen Seiten).
Aufruf: python scripts/sketches/quest_pages.py   (braucht Pillow + numpy, nur macOS-Schriften)
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 640, 896
OUT = Path(__file__).resolve().parents[2] / 'public' / 'sketches'
FONTS = Path('/System/Library/Fonts')
rng = random.Random(2511)


def paper():
    """Cremefarbenes Papier mit leichter Körnung und etwas Abdunklung zum Bund (wie die Scans)."""
    base = np.array([226, 216, 196], dtype=np.float32)
    noise = np.random.default_rng(7).normal(0, 4.5, (H, W, 1)).astype(np.float32)
    img = np.clip(base + noise, 0, 255)
    return Image.fromarray(img.astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(0.6))


def gutter(img, side):
    """Schatten zum Bund: linke Seite rechts dunkler, rechte Seite links."""
    a = np.array(img, dtype=np.float32)
    x = np.linspace(0, 1, W)
    d = (x if side == 'l' else 1 - x) ** 6 * 0.22
    a *= (1 - d)[None, :, None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def paw(draw, cx, cy, ang, s, col):
    """Ein Pfotenabdruck: Ballen + vier Zehen, gedreht in Laufrichtung."""
    ca, sa = math.cos(ang), math.sin(ang)

    def pt(dx, dy):  # dy < 0 = nach vorn (Laufrichtung)
        return cx + (dx * ca - dy * sa) * s, cy + (dx * sa + dy * ca) * s

    def blob(dx, dy, rx, ry):
        pts = []
        for i in range(24):
            t = i / 24 * 2 * math.pi
            j = 1 + rng.uniform(-0.06, 0.06)  # Stempel nicht perfekt rund
            pts.append(pt(dx + math.cos(t) * rx * j, dy + math.sin(t) * ry * j))
        draw.polygon(pts, fill=col)

    blob(0, 4, 10, 8.5)
    blob(-9.5, -7, 3.6, 4.6)
    blob(-3.4, -11.5, 3.6, 4.8)
    blob(3.4, -11.5, 3.6, 4.8)
    blob(9.5, -7, 3.6, 4.6)


def trail(img, pts, col=(60, 150, 70, 150), s=1.5):
    """Spur aus Pfoten entlang einer Linie, abwechselnd links/rechts versetzt."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i, (x, y) in enumerate(pts):
        nx, ny = pts[min(i + 1, len(pts) - 1)]
        px, py = pts[max(i - 1, 0)]
        ang = math.atan2(nx - px, -(ny - py))  # Richtung zur nächsten Pfote
        off = (-1) ** i * 15
        x += math.cos(ang) * off
        y += math.sin(ang) * off
        a = col[3] - rng.randint(0, 45)  # Katzenminze wird beim Laufen weniger
        paw(d, x, y, ang, s * rng.uniform(0.93, 1.05), col[:3] + (a,))
    layer = layer.filter(ImageFilter.GaussianBlur(0.9))
    img.alpha_composite(layer)


def tag(img, cx, cy, r):
    """Runder Messing-Anhänger mit Ring, liegt auf dem Papier (mit Schatten)."""
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((cx - r + 10, cy - r + 14, cx + r + 10, cy + r + 14), fill=(40, 30, 20, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    # Messing: radialer Verlauf von hell oben links nach dunkel
    yy, xx = np.mgrid[0:2 * r, 0:2 * r].astype(np.float32)
    dist = np.hypot(xx - r * 0.7, yy - r * 0.6) / (2 * r)
    gold = np.stack([222 - 90 * dist, 182 - 95 * dist, 92 - 60 * dist, np.full_like(dist, 255)], -1)
    mask = (np.hypot(xx - r, yy - r) <= r).astype(np.uint8) * 255
    disc = Image.fromarray(np.clip(gold, 0, 255).astype(np.uint8), 'RGBA')
    disc.putalpha(Image.fromarray(mask).filter(ImageFilter.GaussianBlur(0.8)))
    img.alpha_composite(disc, (cx - r, cy - r))
    d = ImageDraw.Draw(img)
    d.ellipse((cx - r + 9, cy - r + 9, cx + r - 9, cy + r - 9), outline=(120, 86, 30, 200), width=3)
    # Öse und Ring
    d.ellipse((cx - 9, cy - r + 14, cx + 9, cy - r + 32), fill=(70, 50, 20, 255))
    d.ellipse((cx - 26, cy - r - 30, cx + 26, cy - r + 24), outline=(150, 150, 150, 255), width=6)
    d.arc((cx - 26, cy - r - 30, cx + 26, cy - r + 24), 200, 320, fill=(235, 235, 235, 255), width=2)
    engr = (96, 66, 22, 255)
    big = ImageFont.truetype(str(FONTS / 'Avenir Next.ttc'), 54, index=1)
    small = ImageFont.truetype(str(FONTS / 'Avenir Next.ttc'), 17, index=5)
    num = ImageFont.truetype(str(FONTS / 'Avenir Next.ttc'), 30, index=1)
    d.text((cx, cy - 34), 'HOPE', font=big, fill=engr, anchor='mm')
    d.text((cx, cy + 6), 'TRACKER-NR.', font=small, fill=engr, anchor='mm')
    d.text((cx, cy + 40), 'HOPE-2511', font=num, fill=engr, anchor='mm')
    d.text((cx, cy + 74), '«WO IST?»', font=small, fill=engr, anchor='mm')


def note(img, xy, text, size=34, rot=-4, col=(70, 70, 78)):
    """Bleistiftnotiz von Nils (Handschrift)."""
    f = ImageFont.truetype(str(FONTS / 'Noteworthy.ttc'), size, index=0)
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).multiline_text(xy, text, font=f, fill=col + (215,), spacing=6)
    img.alpha_composite(layer.rotate(rot, center=xy, resample=Image.BICUBIC))


def main():
    left = gutter(paper(), 'l').convert('RGBA')
    right = gutter(paper(), 'r').convert('RGBA')
    # Spur kommt unten links herein, läuft über den Bund auf die rechte Seite
    trail(left, [(70 + i * 58, 850 - i * 62 + 18 * math.sin(i)) for i in range(10)])
    trail(right, [(10 + i * 50, 300 - i * 18 + 10 * math.sin(i * 1.3)) for i in range(5)])
    note(left, (60, 70), 'Hope!! Nicht übers\nSkizzenbuch laufen!', 34, -3)
    tag(right, 360, 520, 128)
    note(right, (90, 720), 'Anhänger verloren?\nNummer in «Wo ist?»\neingeben (MacBook)', 30, 3)
    for img, name in ((left, 'hope-l'), (right, 'hope-r')):
        img.convert('RGB').save(OUT / f'{name}.jpg', quality=86)
        print('→', OUT / f'{name}.jpg')


if __name__ == '__main__':
    main()
