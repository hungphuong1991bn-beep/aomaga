# Ghép nhiều ảnh thành một tờ để duyệt nhanh: python3 sheet.py <out.png> <cột> <rộng mỗi ô> ảnh1 ảnh2 ...
import sys
from PIL import Image, ImageDraw
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); files = sys.argv[4:]
ims = []
for f in files:
    im = Image.open(f).convert("RGB"); r = cw / im.width; im = im.resize((cw, int(im.height * r))); ims.append((f.split('/')[-1], im))
rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]
H = sum(max(i.height for _, i in r) + 16 for r in rows); sheet = Image.new("RGB", (cols * (cw + 6), H), "white"); y = 0
d = ImageDraw.Draw(sheet)
for r in rows:
    for c, (n, im) in enumerate(r): sheet.paste(im, (c * (cw + 6), y + 14)); d.text((c * (cw + 6) + 2, y + 1), n[:60], fill="black")
    y += max(i.height for _, i in r) + 16
sheet.save(out)
