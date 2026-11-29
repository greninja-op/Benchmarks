from PIL import Image, ImageDraw
from pathlib import Path
OUT=Path("qa/intermediate-frames/component-isolation")
names=["wirebase","wire-hide-bracelet","wire-hide-movement","wire-hide-crown","wire-hide-crystal","wire-hide-dial","wire-hide-bezel","wire-hide-water","wire-hide-motes"]
crops=[]
for n in names:
    p=OUT/f"{n}.png"
    if p.exists():
        im=Image.open(p).convert("RGB").crop((380,280,1020,650))
        im.thumbnail((560,324), Image.LANCZOS)
        crops.append((n,im))
w,h=560,324
grid=Image.new("RGB",(w*3,h*3),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(crops):
    x=(i%3)*w; y=(i//3)*h
    grid.paste(im,(x,y)); d.text((x+6,y+6), n, fill="yellow")
grid.save(OUT/"wire-montage.png"); print("saved", grid.size, len(crops))
