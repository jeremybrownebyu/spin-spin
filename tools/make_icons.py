"""Draws the home-screen icon (a little front-loading washer) at several sizes."""
import sys
from PIL import Image, ImageDraw

def icon(n):
    s = 4  # supersample
    W = n * s
    im = Image.new("RGB", (W, W), "#bfe6ff")
    d = ImageDraw.Draw(im)
    u = W / 100
    d.rounded_rectangle([18*u, 10*u, 82*u, 92*u], radius=8*u, fill="#f4f7fa", outline="#9cc7e4", width=int(1.5*u))
    d.rectangle([18*u, 24*u, 82*u, 25.5*u], fill="#c9d2da")
    d.rounded_rectangle([24*u, 14*u, 40*u, 21*u], radius=2*u, fill="#dfe5ea")
    d.ellipse([58*u, 13*u, 67*u, 22*u], fill="#c9d2da")
    d.rounded_rectangle([70*u, 14*u, 78*u, 21*u], radius=1.5*u, fill="#18242e")
    cx, cy, r = 50*u, 58*u, 25*u
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill="#d8dde2")
    r2 = 20*u
    d.ellipse([cx-r2, cy-r2, cx+r2, cy+r2], fill="#7ec8ff")
    d.chord([cx-r2, cy-r2, cx+r2, cy+r2], 20, 160, fill="#3aa0e8")
    for (x, y, rr, c) in [(-7, 6, 5, "#ffd23f"), (6, 9, 4, "#ff5a5f"), (2, -4, 3.5, "#2fbf5b")]:
        d.ellipse([cx+(x-rr)*u, cy+(y-rr)*u, cx+(x+rr)*u, cy+(y+rr)*u], fill=c)
    return im.resize((n, n), Image.LANCZOS)

def padded(n, k):
    """The icon shrunk to k of its size on the same background: Android crops
    'maskable' icons to a circle or squircle, so the washer must sit inside the middle 80%."""
    big = icon(n)
    inner = big.resize((int(n * k), int(n * k)), Image.LANCZOS)
    im = Image.new("RGB", (n, n), "#bfe6ff")
    im.paste(inner, ((n - inner.width) // 2, (n - inner.height) // 2))
    return im

def favicon(n):
    """Browser-tab icon: just the washer, filling the square, on a transparent background."""
    s = 8
    W = n * s
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    u = W / 100
    d.rounded_rectangle([10*u, 2*u, 90*u, 98*u], radius=12*u, fill="#f4f7fa", outline="#3aa0e8", width=int(5*u))
    d.rectangle([10*u, 20*u, 90*u, 24*u], fill="#3aa0e8")
    cx, cy, r = 50*u, 60*u, 31*u
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill="#8a96a2")
    r2 = 24*u
    d.ellipse([cx-r2, cy-r2, cx+r2, cy+r2], fill="#7ec8ff")
    d.chord([cx-r2, cy-r2, cx+r2, cy+r2], 10, 170, fill="#2577b3")
    rr = 8*u
    d.ellipse([cx-12*u-rr, cy+2*u-rr, cx-12*u+rr, cy+2*u+rr], fill="#ffd23f")
    d.ellipse([cx+10*u-rr, cy+6*u-rr, cx+10*u+rr, cy+6*u+rr], fill="#ff5a5f")
    return im.resize((n, n), Image.LANCZOS)

out = sys.argv[1]
for n in (180, 192, 512):
    icon(n).save(f"{out}/icon-{n}.png")
padded(512, 0.78).save(f"{out}/icon-maskable-512.png")
padded(192, 0.78).save(f"{out}/icon-maskable-192.png")
favicon(32).save(f"{out}/favicon-32.png")
favicon(64).save(f"{out}/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
