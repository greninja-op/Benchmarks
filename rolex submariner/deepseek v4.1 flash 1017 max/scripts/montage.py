from PIL import Image, ImageDraw
from pathlib import Path
files = ["all1-p0060.png","all1-p0145.png","all1-p0320.png","all1-p0460.png","all1-p0520.png","all1-p0670.png"]
imgs=[]
for f in files:
    p=Path("qa/screenshots/desktop")/f
    if p.exists():
        im=Image.open(p).convert("RGB"); im.thumbnail((800,450), Image.LANCZOS); imgs.append((f,im))
w,h=800,450
grid=Image.new("RGB",(w*2,h*3),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(imgs):
    x=(i%2)*w; y=(i//2)*h
    grid.paste(im,(x,y)); d.text((x+12,y+10), n.replace("all1-",""), fill="yellow")
out=Path("qa/reference-comparisons/progress-montage-1.png"); out.parent.mkdir(parents=True,exist_ok=True)
grid.save(out); print(out, grid.size)
