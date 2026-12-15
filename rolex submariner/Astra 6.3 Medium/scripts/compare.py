"""Create identical-scale browser comparison sheets and record pixel deltas."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

references = json.loads(Path("references/reference-manifest.json").read_text())
targets = [6, 14, 26, 32, 46, 52, 70, 80, 84, 93, 100]
destination = Path("qa/reference-comparisons")
destination.mkdir(exist_ok=True, parents=True)
font = ImageFont.load_default(size=23)
small = ImageFont.load_default(size=17)


def locate(p, revision):
    folder = Path("qa/screenshots/desktop")
    if revision == "inspect":
        folder = Path("/tmp/inspect")
    return next(folder.glob(f"phase-*-p{p:03}-{revision}.webp"), None)


def paste_contained(sheet, source, x, y, w, h):
    with Image.open(source) as image:
        image.thumbnail((w, h), Image.Resampling.LANCZOS)
        sheet.paste(image, (x + (w - image.width) // 2, y + (h - image.height) // 2))


def contact(revision):
    folder = Path("/tmp/inspect" if revision == "inspect" else "qa/screenshots/desktop")
    paths = sorted(folder.glob(f"*-{revision}.webp"))
    if not paths:
        raise SystemExit(f"No {revision} captures found")
    for start in range(0, len(paths), 12):
        group = paths[start:start+12]
        sheet = Image.new("RGB", (1500, 312*((len(group)+2)//3)), "#edf1f3")
        draw = ImageDraw.Draw(sheet)
        for i, path in enumerate(group):
            x, y = i % 3 * 500, i // 3 * 312
            paste_contained(sheet, path, x, y, 500, 281)
            draw.text((x+10, y+286), path.stem, font=small, fill="#10283b")
        sheet.save(f"/tmp/{revision}-{start//12}.jpg", quality=92)


if len(sys.argv) > 1:
    contact(sys.argv[1])
    sys.exit()

records = []
for phase, p in enumerate(targets, 1):
    entry = references[phase+1]
    reference = Path("references") / entry["images"][0]
    initial = locate(p, "initial")
    revised = locate(p, "final") or locate(p, "refined")
    if not initial or not revised:
        raise SystemExit(f"Missing capture pair at {p}%")
    with Image.open(initial) as first, Image.open(revised) as second:
        difference = ImageChops.difference(first.convert("RGB"), second.convert("RGB"))
        mae = sum(ImageStat.Stat(difference).mean) / 3
    sheet = Image.new("RGB", (2160, 550), "#f2f5f7")
    draw = ImageDraw.Draw(sheet)
    draw.text((20, 15), f"{p}%    {entry['phase']}    /    PDF {phase+2}", font=font, fill="#10283b")
    for column, (label, source) in enumerate([
        ("Supplied direction", reference), ("Initial browser capture", initial),
        ("Reviewed browser capture", revised),
    ]):
        x = column*720
        draw.text((x+20, 65), label, font=small, fill="#10283b")
        paste_contained(sheet, source, x+8, 95, 704, 405)
    draw.text((20, 515), f"Mean absolute RGB change between captures    {mae:.2f} / 255", font=small, fill="#10283b")
    path = destination / f"phase-{phase:02}-p{p:03}.webp"
    sheet.save(path, quality=93)
    records.append(dict(phase=phase, percent=p, reference=str(reference), initial=str(initial),
                        revised=str(revised), comparison=str(path), meanAbsoluteChange=mae))
(destination/"comparisons.json").write_text(json.dumps(records, indent=2))
