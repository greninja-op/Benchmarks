from PIL import Image, ImageDraw
from pathlib import Path
files = ["v4-p0060.png","v4-p0100.png","v4-p0260.png","v4-p0320.png","v4-p0460.png","v4-p0520.png","v4-p0670.png","v4-p0800.png","v4-p0900.png","v4-p1000.png"]
imgs=[]
for f in files:
    p=Path("qa/screenshots/desktop")/f
    if p.exists():
        im=Image.open(p).convert("RGB"); im.thumbnail((700,394), Image.LANCZOS); imgs.append((f,im))
w,h=700,394
grid=Image.new("RGB",(w*2,h*5),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(imgs):
    x=(i%2)*w; y=(i//2)*h
    grid.paste(im,(x,y)); d.text((x+10,y+8), n.replace("v4-",""), fill="yellow")
out=Path("qa/reference-comparisons/progress-montage-4.png"); out.parent.mkdir(parents=True,exist_ok=True)
grid.save(out); print(out, grid.size)
