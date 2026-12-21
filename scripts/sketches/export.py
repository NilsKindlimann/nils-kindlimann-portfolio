# Zuschneiden, drehen, Kontrast, in Bücher teilen. Jeder Scan = eine Doppelseite (bleibt zusammen).
# Aufruf: python export.py [<Ordner mit page-NNN.jpg>] [<public/sketches>]
# Ausgabe: volle Auflösung → <scans>/zugeschnitten/<Buch>/, Web → public/sketches/b<k>-NN.jpg, spreads.json (für src/content.js)
import os, sys, json, shutil
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/Pictures/Sketchbook-Scans/2026-12-21')
WEB = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', '..', 'public', 'sketches')
FULL = f'{SRC}/zugeschnitten'
B = json.load(open(os.path.join(HERE, 'boxes.json')))
BOOKS = [('1 Skizzenbuch weiss', 'b1'), ('2 Moleskine', 'b2'), ('3 Sketchbook 2026', 'b3'), ('4 Notizbuch liniert', 'b4')]
NOFX = {'collage', 'title', 'inside', 'cover-front', 'useronly', 'photo'}  # Einband/Collage: Farben lassen

pages = []; book = -1
for l in open(os.path.join(HERE, 'pages.txt')).read().splitlines():
    if l.startswith('# Buch') or l.startswith('# Notizbuch'): book += 1; continue
    if not l[:1].isdigit(): continue
    p = l.split()
    pages.append(dict(book=book, id=p[0], n=p[0][:3], half=p[0][3], c=None if p[1] == 'x' else int(p[1]), flags=p[2:]))

def crop(pg, im):
    x0, y0, x1, y1, f = B[pg['n']]
    a, c = {'T': (y0, f), 'B': (f, y1), 'S': (y0, y1)}[pg['half']]
    w, h = x1 - x0, c - a
    ox, oy, of = int(w * .012), int(h * .012), int(h * .035)  # Rand aussen 1.2 %, am Falz 3.5 %
    top = a + (of if pg['half'] == 'B' else oy); bot = c - (of if pg['half'] == 'T' else oy)
    return im.crop((x0 + ox, top, x1 - ox, bot))

def contrast(img, pg):
    # Papier → weiss (Farbton bleibt), Striche dunkler: Weisspunkt = Papierhelligkeit, dann Gamma auf die Mitteltöne
    if NOFX & set(pg['flags']): return img
    a = np.asarray(img).astype(np.float32)
    lum = a @ np.array([.299, .587, .114], np.float32)
    small = lum[::8, ::8]
    w = np.percentile(small, 90); b = min(np.percentile(small, 0.2), w - 60)
    sm = a[::16, ::16]
    colour = pg['n'] in ('013', '027') or ((sm.max(2) - sm.min(2)) > 70).mean() > 0.01  # Farbstift/Aquarell: sanfter
    g = 1.25 if colour else 1.6
    out = np.clip((a - b) / (w - b), 0, 1) ** g
    return Image.fromarray((out * 255 + .5).astype(np.uint8))

def cover(img, W, H):
    k = max(W / img.width, H / img.height)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    x, y = (img.width - W) // 2, (img.height - H) // 2
    return img.crop((x, y, x + W, y + H))
def fit(img, W, H):
    img = img.copy(); img.thumbnail((W, H), Image.LANCZOS); return img

def norm(d): return (d + 180) % 360 - 180
def choose(halves):
    # R = natürliche Lage der Seiten (Rücken senkrecht), t = Drehung des offenen Buchs; Bildschirm zeigt den Scan um R+t gedreht
    best = None
    for R in (-90, 90):
        for t in (0,):  # Buch wird nicht gedreht: Seiten liegen wie im echten Buch
            S = norm(R + t); sc = 0.5 if t == 0 else 0
            for h in halves:
                if h['c'] is None: continue
                d = norm(h['c'] - S)
                sc += 3 if d == 0 else 2 if abs(d) == 180 else 0
            if not best or sc > best[0]: best = (sc, R, t)
    return best[1], best[2]

os.makedirs(FULL, exist_ok=True)
for name, _ in BOOKS: shutil.rmtree(f'{FULL}/{name}', ignore_errors=True)
for d in os.listdir(WEB):
    if d[:3] in ('b1-', 'b2-', 'b3-'): os.remove(os.path.join(WEB, d))
out = {k: dict(spreads=[], cover=None, inside=None) for k in range(3)}
count = {k: 0 for k in range(4)}; webn = {k: 0 for k in range(3)}
scans = []
for pg in pages:
    if scans and scans[-1][0]['n'] == pg['n']: scans[-1].append(pg)
    else: scans.append([pg])

def save_web(bk, img, portrait_slot=True):
    webn[bk] += 1; name = f"{BOOKS[bk][1]}-{webn[bk]:02d}"
    if img.height >= img.width: web = cover(img, 640, 896); mode = 'full'
    else: web = fit(img, 640, 896); mode = 'fit'
    web.save(f'{WEB}/{name}.jpg', quality=80, optimize=True, progressive=True)
    return name, mode

for halves in scans:
    bk = halves[0]['book']; n = halves[0]['n']
    if all(h['c'] is None for h in halves): continue
    im = Image.open(f'{SRC}/page-{n}.jpg'); im.load(); im = im.convert('RGB')
    R, t = choose(halves)
    if n == '054': R, t = 90, 0  # Collage (Innenseite) + Titelblatt
    slots = {}
    for h in halves:
        if h['c'] is None: continue
        raw = contrast(crop(h, im), h)
        # Zuschnitt für Nils: aufrecht
        count[bk] += 1
        dd = f'{FULL}/{BOOKS[bk][0]}'; os.makedirs(dd, exist_ok=True)
        raw.rotate(h['c'], expand=True).save(f"{dd}/{count[bk]:02d}_scan{h['id']}.jpg", quality=92, optimize=True)
        if bk == 3 or 'privat' in h['flags'] or 'useronly' in h['flags']: continue
        if 'cover-front' in h['flags']:
            out[bk]['cover'] = save_web(bk, raw.rotate(h['c'], expand=True))[0]; continue
        rot = R  # alle Seiten eines Scans gleich gedreht → sie passen am Bund zusammen wie im Buch
        name, mode = save_web(bk, raw.rotate(rot, expand=True))
        slot = 'right' if h['half'] == 'S' else ('right' if (h['half'] == 'T') == (R == -90) else 'left')
        slots[slot] = name if mode == 'full' else {'src': name, 'fit': 'fit'}
    if not slots: continue
    if n == '054':
        out[bk]['inside'] = slots.pop('left'); out[bk]['spreads'].insert(0, dict(slots)); continue
    sp = dict(slots, scan=n)
    if t: sp['turn'] = t
    out[bk]['spreads'].append(sp)
json.dump(out, open(os.path.join(HERE, 'spreads.json'), 'w'), indent=1)
for k in range(3): print(BOOKS[k][0], len(out[k]['spreads']), 'Doppelseiten', webn[k], 'Bilder', 'turned', sum(1 for s in out[k]['spreads'] if s.get('turn')))
