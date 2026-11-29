from PIL import Image, ImageDraw
from pathlib import Path
files = ["v3-p0060.png","v3-p0360.png","v3-p0460.png","v3-p0520.png","v3-p0670.png","v3-p0800.png","v3-p0900.png","v3-p1000.png"]
imgs=[]
for f in files:
    p=Path("qa/screenshots/desktop")/f
    if p.exists():
        im=Image.open(p).convert("RGB"); im.thumbnail((700,394), Image.LANCZOS); imgs.append((f,im))
w,h=700,394
grid=Image.new("RGB",(w*2,h*4),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(imgs):
    x=(i%2)*w; y=(i//2)*h
    grid.paste(im,(x,y)); d.text((x+10,y+8), n.replace("v3-",""), fill="yellow")
out=Path("qa/reference-comparisons/progress-montage-3.png"); out.parent.mkdir(parents=True,exist_ok=True)
grid.save(out); print(out, grid.size)
