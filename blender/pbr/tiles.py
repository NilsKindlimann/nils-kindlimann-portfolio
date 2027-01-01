# Echte, gescannte Oberflächen (ambientCG, CC0) für die Website packen.
#   Blender -b --factory-startup -P blender/pbr/tiles.py -- <Quellen> <public/pbr>
# <Quellen>/<Id>/<Id>_1K-JPG_{Color,NormalGL,Roughness}.jpg, geladen von https://ambientcg.com/get?file=<Id>_1K-JPG.zip
# Ergebnis:
#   <schicht>-512.webp, -256.webp   graues Blatt mit vier Feldern: Neigung x, Neigung y | Rauheit, Helligkeit (Mitte = 0.5)
#                                   Reihenfolge und Massstab der Schichten: src/models/surface-detail.js
#   parquet-{color,normal,rough}.webp   Fischgrät aus echtem Holz, 1.96 m gross (src/models/surfaces.js)
import bpy, sys, os, subprocess, tempfile
import numpy as np
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
TMP = tempfile.mkdtemp()

def load(id_, kind):
    img = bpy.data.images.load(os.path.join(SRC, id_, f'{id_}_1K-JPG_{kind}.jpg'))
    img.colorspace_settings.name = 'Non-Color'  # Werte, wie sie in der Datei stehen
    w, h = img.size
    a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)[::-1, :, :3].astype(np.float64)  # oberste Zeile zuerst
def half(a): return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
def save(a, name, q):
    a = np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    p = os.path.join(TMP, name + '.ppm')
    with open(p, 'wb') as f:
        f.write(f"P{6 if a.ndim == 3 else 5}\n{a.shape[1]} {a.shape[0]}\n255\n".encode()); f.write(a.tobytes())
    out = os.path.join(OUT, name + '.webp')
    subprocess.run(['cwebp', '-quiet', '-q', str(q), '-m', '6', '-sharp_yuv', p, '-o', out], check=True)
    print('[pbr]', name, a.shape[1], round(os.path.getsize(out) / 1024), 'KB')
linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
lum = lambda c: c @ np.array([0.2126, 0.7152, 0.0722])
def blur(a, s):  # weich und kachelnd
    f = np.fft.fftfreq(a.shape[0])[:, None] ** 2 + np.fft.fftfreq(a.shape[1])[None] ** 2
    return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * f)))
def even(a, rms, top):  # Mitte 0, gewünschte Stärke, Ausreisser begrenzt
    a = a - a.mean(); return np.clip(a * rms / max(a.std(), 1e-6), -top, top)

# Schicht: [Quelle, Neigung, Rauheit, Helligkeit] = mittlere Stärke
LAYERS = {
    'wood': ['Wood026', 0.10, 0.10, 0.15], 'leather': ['Leather037', 0.17, 0.09, 0.05], 'linen': ['Fabric030', 0.20, 0.06, 0.12],
    'plaster': ['PaintedPlaster017', 0.13, 0.07, 0.04], 'brushed': ['Metal009', 0.07, 0.12, 0.05], 'speckle': ['Plastic010', 0.05, 0.12, 0.03],
    'paper': ['Paper001', 0.09, 0.05, 0.03], 'pile': ['Carpet016', 0.20, 0.05, 0.10], 'marble': ['Marble012', 0.01, 0.10, 0.14],
}
for name, (id_, kn, kr, kt) in LAYERS.items():
    n, r, c = load(id_, 'NormalGL') * 2 - 1, load(id_, 'Roughness')[..., 0], lum(linear(load(id_, 'Color')))
    k = kn / max(np.sqrt((n[..., :2] ** 2).mean()), 1e-4)
    s = 14 if name == 'plaster' else 160  # der Putz-Scan hat Wasserflecken und Risse: nur die Körnung behalten
    r, c = r - blur(r, s), c / np.maximum(blur(c, s), 1e-4); top = 0.12 if name == 'plaster' else 0.48
    # (grosse Flecken weg, sonst sieht man die Wiederholung)
    f = [np.clip(n[..., 0] * k, -0.96, 0.96) / 2, np.clip(n[..., 1] * k, -0.96, 0.96) / 2, even(r, kr, top), even(c, kt, top)]
    for size in (512, 256):
        f = [half(x) for x in f]
        save(np.block([[f[0], f[1]], [f[2], f[3]]]) + 0.5, f'{name}-{size}', 86 if size == 512 else 95)  # klein = Handy: weniger pressen, sonst sieht man Blöcke

# ---------- Parkett: Stäbe 7 x 49 cm, jeder ein anderes Stück aus dem Scan ----------
S, N = 2048, 7
M = 4 * N
edge = [round(i * S / M) for i in range(M + 1)]
ids = ['Wood026', 'Wood066']
scan = [(linear(load(i, 'Color')), load(i, 'NormalGL') * 2 - 1, load(i, 'Roughness')[..., 0]) for i in ids]
scan = [(c / c.reshape(-1, 3).mean(0), n, r - r.mean()) for c, n, r in scan]
rng = np.random.default_rng(23)
base = linear(np.array([0x7c, 0x64, 0x50]) / 255)
color, normal, rough = np.zeros((S, S, 3)), np.zeros((S, S, 3)), np.zeros((S, S))
def stave(cx, cy, vertical):
    c, n, r = scan[rng.integers(0, 2)]
    w, ln = S // M + 2, N * (S // M + 1) + 2
    oy, ox = rng.integers(0, 1024, 2)
    yy, xx = np.meshgrid((oy + np.arange(w) * 0.9).astype(int) % 1024, (ox + np.arange(ln) * 1.0).astype(int) % 1024, indexing='ij')
    flip = rng.random() < 0.5
    if flip: xx = xx[:, ::-1]
    pc, pn, pr = c[yy, xx], n[yy, xx].copy(), r[yy, xx]
    if flip: pn[..., 0] *= -1
    pc = np.maximum(0.15, 1 + (pc - 1) * 0.62)
    tone = 0.78 + rng.random() * 0.44; warm = (rng.random() - 0.5) * 0.10
    pc = pc * base * tone * np.array([1 + warm, 1, 1 - warm])
    pn = np.stack([pn[..., 0] * 1.5 + (rng.random() - 0.5) * 0.02, pn[..., 1] * 1.5 + (rng.random() - 0.5) * 0.03, pn[..., 2]], -1)
    # Fase an den Kanten und dunkle Fuge
    y, x = np.meshgrid(np.arange(w), np.arange(ln), indexing='ij')
    hw, hl = S / M, N * S / M
    d = np.stack([y + 0.5, hw - y - 0.5, x + 0.5, hl - x - 0.5]); near = d.min(0); side = d.argmin(0)
    bev = np.clip(1 - near / 3.2, 0, 1) * 0.42
    pn[..., 1] += np.where(side == 0, bev, 0) - np.where(side == 1, bev, 0)
    pn[..., 0] += np.where(side == 3, bev, 0) - np.where(side == 2, bev, 0)
    joint = np.clip(1.5 - near, 0, 1)[..., None]
    pc = pc * (1 - joint * 0.8) * (1 - np.clip(1 - near / 5, 0, 1)[..., None] * 0.14)
    pr = 0.44 + pr * 1.3 + (rng.random() - 0.5) * 0.12 + joint[..., 0] * 0.4
    if vertical:  # Stab hochkant: um 90° drehen, die Neigung mit
        pc, pr, pn = pc.transpose(1, 0, 2), pr.T, pn.transpose(1, 0, 2)
        pn = np.stack([-pn[..., 1], -pn[..., 0], pn[..., 2]], -1)
    hpx, wpx = (edge[min(cy + N, M)] - edge[cy] if cy + N <= M else S - edge[cy] + edge[cy + N - M], edge[cx + 1] - edge[cx]) if vertical else (edge[cy + 1] - edge[cy], edge[cx + N] - edge[cx] if cx + N <= M else S - edge[cx] + edge[cx + N - M])
    iy = (edge[cy] + np.arange(hpx)) % S; ix = (edge[cx] + np.arange(wpx)) % S
    g = np.ix_(iy, ix)
    color[g], normal[g], rough[g] = pc[:hpx, :wpx], pn[:hpx, :wpx], pr[:hpx, :wpx]
for col in range(2):
    for j in range(M):
        stave((j + col * 2 * N) % M, j, False)
        stave((j + col * 2 * N) % M, (j - 2 * N + 1 + M) % M, True)
# Abnutzung: matte Laufspuren und feine Kratzer
noise = blur(rng.standard_normal((S, S)), 60); rough += noise / noise.std() * 0.035
for _ in range(260):
    x, y, a, l = rng.random() * S, rng.random() * S, rng.random() * np.pi, 20 + rng.random() * 140
    t = np.arange(l); rough[((y + np.sin(a) * t).astype(int)) % S, ((x + np.cos(a) * t).astype(int)) % S] += 0.10
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
save(srgb(color), 'parquet-color', 82)
save(normal / 2 + 0.5, 'parquet-normal', 78)
save(np.clip(half(rough), 0.2, 0.95), 'parquet-rough', 78)
save(srgb(half(half(color))), 'parquet-color-lite', 82)
