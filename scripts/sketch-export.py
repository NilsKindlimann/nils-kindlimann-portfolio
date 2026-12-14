# Skizzen-Scans zuschneiden (siehe docs/devlog.md, 13.12.2026). Aufruf: python sketch-export.py <Ordner mit half/*.png> <public/sketches>
import sys,json,numpy as np
from PIL import Image, ImageOps
S,OUT=sys.argv[1],sys.argv[2]
A=0.2/0.28  # Seitenformat im 3D-Buch (Breite/Höhe)
# (name, Quelle, Drehung nach der Buchausrichtung, Modus)
#  full = Seite füllt das Blatt (oben ausgerichtet, unten hat der Scanner abgeschnitten)
#  fit  = quer gezeichnete Skizze, aufrecht gedreht und aufs Papier gesetzt
PAGES=[('cover','01T',0,'full'),('collage','02B',180,'full'),('back','01B',0,'full'),
 ('p01','02T',0,'full'),('p02','03B',0,'full'),('p03','03T',0,'full'),('p04','04B',0,'full'),('p05','04T',0,'full'),
 ('p06','05B',0,'full'),('p07','05T',0,'full'),('p08','07B',90,'fit'),('p09','07T',90,'fit'),
 ('p10','08B',0,'full'),('p11','08T',0,'full'),('p12','09B',0,'full'),('p13','09T',0,'full'),
 ('p14','10B',0,'full'),('p15','10T',0,'full'),('p16','11B',0,'full'),('p17','11T',90,'fit'),
 ('p18','12B',0,'full'),('p19','12T',0,'full'),('p20','13S',-90,'fit'),('p21','14S',-90,'fit'),
 ('p22','15B',90,'fit'),('p23','15T',90,'fit'),('p24','16S',0,'fit')]
info={}
for name,src,rot,mode in PAGES:
    im=Image.open(f'{S}/half/{src}.png').convert('RGB')
    if src=='08T': im=im.crop((0,0,im.width-40,im.height))  # schwarzer Scannerrand rechts
    if rot: im=im.rotate(rot,expand=True)
    if mode=='full':
        w,h=im.size
        if w/h>A: nw=int(h*A); x=(w-nw)//2; im=im.crop((x,0,x+nw,h))
        else: im=im.crop((0,0,w,int(w/A)))
        im=im.resize((640,896),Image.LANCZOS)
    else:
        im.thumbnail((1800,1260),Image.LANCZOS)  # über eine ganze Doppelseite
    im=ImageOps.autocontrast(im,cutoff=0.3,preserve_tone=True) if name not in('cover','collage','back','p01','p14','p16') else im
    a=np.asarray(im).reshape(-1,3); paper='#%02x%02x%02x'%tuple(int(v) for v in np.median(a[a.mean(1)>200],0)) if (a.mean(1)>200).any() else '#f4efe2'
    im.save(f'{OUT}/sb-{name}.jpg',quality=82,optimize=True,progressive=True)
    info[name]=dict(mode=mode,paper=paper,size=im.size)
    print(name,mode,im.size,paper)
json.dump(info,open(S+'/info.json','w'))

# Innenseite des Deckels: Lederhülle (Scan 18), unten Leder mit Prägung, oben Karofutter
def export_inside(src, out):
    im = Image.open(src).convert('RGB')
    c = im.crop((0, 165, 1240, 1754)).rotate(180)
    w, h = c.size
    nw = int(h * 0.2 / 0.28)
    x = (w - nw) // 2
    c.crop((x, 0, x + nw, h)).resize((640, 896), Image.LANCZOS).save(out, quality=84, optimize=True, progressive=True)

export_inside(f'{S}/raw/18.png', f'{OUT}/sb-inside.jpg')
