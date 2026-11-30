#!/usr/bin/env python3
"""Sinh icon/splash cho Windows + Android từ icons/logo-source.png (logo AOMAGA). Chạy lại khi đổi logo:
   python3 scripts/make-icons.py   (cần Pillow). Ghi: build/icon.png, build/icon.ico, icons/*, android/app/src/main/res/*
   v65: icon = chữ "A" trắng TO, phủ gần hết ô nền đỏ (trước đây chữ A bị nhỏ + dính mép chữ O nên khó nhìn)."""
import os
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
logo = Image.open(os.path.join(ROOT, 'icons', 'logo-source.png')).convert('RGBA')
RED = (214, 17, 28, 255)          # đỏ AOMAGA (khớp COLORS.copper)

def _build_glyph():
    """Tách riêng chữ A trắng khỏi logo, phóng to và làm nét viền -> mặt nạ alpha (L) đã cắt sát chữ."""
    box = logo.crop((8, 26, 96, 168))
    bg = Image.new('RGBA', box.size, (255, 255, 255, 255)); bg.alpha_composite(box)
    px = bg.convert('RGB').load()
    m = Image.new('L', box.size, 0); mp = m.load()
    for y in range(box.height):
        for x in range(box.width):
            r, g, b = px[x, y]
            mp[x, y] = max(0, min(255, int((min(r, g, b) - 90) * 255 / 120)))   # càng trắng càng đậm (đỏ -> 0)
    big = m.resize((m.width * 10, m.height * 10), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))
    big = big.point(lambda v: 0 if v < 118 else (255 if v > 138 else int((v - 118) * 255 / 20)))   # ngưỡng mềm -> mép sắc
    return big.crop(big.getbbox())
GLYPH = _build_glyph()

def glyph_img(target_h, color=(255, 255, 255)):
    """Chữ A cao target_h px, màu color, nền trong suốt."""
    w = max(1, round(GLYPH.width * target_h / GLYPH.height))
    a = GLYPH.resize((w, target_h), Image.LANCZOS)
    im = Image.new('RGBA', (w, target_h), color + (255,)); im.putalpha(a)
    return im

def square(size, fill=0.78, radius=0.22, bg=RED):
    """Ô vuông bo góc, nền đỏ, chữ A trắng cao fill*size (A to, gần chạm mép)."""
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * radius), fill=bg)
    g = glyph_img(int(size * fill))
    im.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
    return im

def circle(size):
    return square(size, fill=0.62, radius=0.5)

def foreground(size):                          # lớp nổi icon thích ứng Android: vùng an toàn 66% -> A cao ~60% khung
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    g = glyph_img(int(size * 0.60))
    im.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
    return im

def splash(w, h):
    im = Image.new('RGBA', (w, h), (255, 255, 255, 255))
    lw = int(min(w, h) * 0.6)
    l = logo.copy(); l = l.resize((lw, int(lw * logo.height / logo.width)), Image.LANCZOS)
    im.alpha_composite(l, ((w - l.width) // 2, (h - l.height) // 2))
    return im

def save(im, *parts):
    p = os.path.join(ROOT, *parts); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p); return p

# Windows + tài nguyên chung
base = square(1024)
save(base, 'icons', 'icon-1024.png')
save(square(512), 'build', 'icon.png')
base.save(os.path.join(ROOT, 'build', 'icon.ico'), sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64), (96, 96), (128, 128), (256, 256)])
save(square(192), 'icons', 'icon-192.png'); save(square(512), 'icons', 'icon-512.png')

# Android
res = os.path.join('android', 'app', 'src', 'main', 'res')
if os.path.isdir(os.path.join(ROOT, 'android')):
    for dens, px, fg in [('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)]:
        save(square(px, fill=0.80, radius=0.18), res, 'mipmap-' + dens, 'ic_launcher.png')
        save(circle(px), res, 'mipmap-' + dens, 'ic_launcher_round.png')
        save(foreground(fg), res, 'mipmap-' + dens, 'ic_launcher_foreground.png')
    for d, (w, h) in {'drawable': (480, 320), 'drawable-port-mdpi': (320, 480), 'drawable-port-hdpi': (480, 800), 'drawable-port-xhdpi': (720, 1280), 'drawable-port-xxhdpi': (960, 1600), 'drawable-port-xxxhdpi': (1280, 1920),
                      'drawable-land-mdpi': (480, 320), 'drawable-land-hdpi': (800, 480), 'drawable-land-xhdpi': (1280, 720), 'drawable-land-xxhdpi': (1600, 960), 'drawable-land-xxxhdpi': (1920, 1280)}.items():
        save(splash(w, h).convert('RGB'), res, d, 'splash.png')
if os.path.isdir(os.path.join(ROOT, 'android')):
    bgx = os.path.join(ROOT, res, 'values', 'ic_launcher_background.xml')
    open(bgx, 'w', encoding='utf-8').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#D6111C</color>\n</resources>\n')
print('icons ok')
