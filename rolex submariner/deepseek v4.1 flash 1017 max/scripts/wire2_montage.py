from PIL import Image, ImageDraw
from pathlib import Path
OUT=Path("qa/intermediate-frames/component-isolation")
names=["wire2-base","wire2-hide-case","wire2-hide-all-watch","wire2-hide-backdrop"]
crops=[]
for n in names:
    p=OUT/f"{n}-crop.png"
    im=Image.open(p).convert("RGB"); im.thumbnail((760,440), Image.LANCZOS); crops.append((n,im))
w,h=760,440
grid=Image.new("RGB",(w*2,h*2),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(crops):
    x=(i%2)*w; y=(i//2)*h; grid.paste(im,(x,y)); d.text((x+8,y+6), n, fill="yellow")
grid.save(OUT/"wire2-montage.png"); print("ok")
