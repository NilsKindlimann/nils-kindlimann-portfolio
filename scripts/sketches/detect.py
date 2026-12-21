# Papier-Rechteck und Falz pro Scan finden; Kontrollblatt mit eingezeichneten Rahmen
import os, sys, json, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
SRC = os.environ.get('SCANS', os.path.expanduser('~/Pictures/Sketchbook-Scans/2026-12-21'))
K = 10
def longest(mask):
    best=(0,0); s=None
    for i,v in enumerate(list(mask)+[False]):
        if v and s is None: s=i
        if not v and s is not None:
            if i-s>best[1]-best[0]: best=(s,i)
            s=None
    return best
def detect(n):
    im=Image.open(f'{SRC}/page-{n}.jpg').convert('RGB'); W,H=im.size
    a=np.asarray(im.resize((W//K,H//K),Image.BILINEAR)).astype(float)
    r,g,b=a[...,0],a[...,1],a[...,2]; lum=a.mean(2); sat=a.max(2)-a.min(2)
    bg=((b-r>9)&(lum>140)) | (lum<45) | ((lum<165)&(sat<14)&(lum>45))
    # Hintergrund nur, wenn er mit dem Rand verbunden ist (Striche auf dem Papier zählen nicht)
    bg=ndimage.binary_opening(bg,iterations=1)
    lab,_=ndimage.label(bg)
    edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(edge))
    paper=ndimage.binary_closing(~bg,iterations=3)
    x0,x1=longest(paper.mean(0)>0.5); y0,y1=longest(paper[:,x0:x1].mean(1)>0.5)
    x0,x1=longest(paper[y0:y1].mean(0)>0.5)
    # Falz: schmales Schattental nahe der Mitte (45–55 %): Zeile dunkler als ihre Nachbarn ±2 %
    med=np.median(lum[y0:y1, x0+(x1-x0)//8 : x1-(x1-x0)//8],1)
    h=y1-y0; wn=max(3,int(h*.02))
    lo,hi=int(h*.42),int(h*.58)
    score=[min(med[max(0,i-wn):i-1].mean(), med[i+2:i+wn].mean())-med[i] for i in range(lo,hi)]
    fold=y0+lo+int(np.argmax(score))
    return im,[x0*K,y0*K,x1*K,y1*K,fold*K]
if __name__=='__main__':
    nums=sys.argv[2:] or sorted(f[5:8] for f in os.listdir(SRC) if f.endswith('.jpg'))
    boxes={}
    tw,th=200,275; cols=10
    sheet=Image.new('RGB',(cols*tw,((len(nums)+cols-1)//cols)*(th+14)),'#222'); d=ImageDraw.Draw(sheet)
    for i,n in enumerate(nums):
        im,bx=detect(n); boxes[n]=bx
        t=im.copy(); s=th/im.height; t=t.resize((int(im.width*s),th))
        dd=ImageDraw.Draw(t); x0,y0,x1,y1,f=[v*s for v in bx]
        dd.rectangle([x0,y0,x1,y1],outline='red',width=2); dd.line([x0,f,x1,f],fill='lime',width=2)
        X,Y=(i%cols)*tw,(i//cols)*(th+14); sheet.paste(t,(X,Y)); d.text((X+3,Y+th),n,fill='white')
    sheet.save(sys.argv[1],quality=80)
    json.dump(boxes,open('boxes.json','w'),indent=0)
