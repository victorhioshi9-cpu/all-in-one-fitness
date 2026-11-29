"""
generate-covers.py - Genera las portadas (JPG) que usa la app en assets/img/.
Uso:  python3 scripts/generate-covers.py        (requiere Pillow y numpy)
Puedes cambiar colores/motivos y volver a ejecutarlo; o reemplazar los JPG por
fotos reales manteniendo el mismo nombre de archivo.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 960, 540, 2          # tamaño final y factor de supersampling
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "img")
os.makedirs(OUT, exist_ok=True)

def hex2rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def base(c1, c2):
    """Fondo: degradado diagonal oscuro teñido con los colores de la categoría."""
    y, x = np.mgrid[0:H*S, 0:W*S].astype(np.float32)
    t = (x / (W*S) * 0.65 + y / (H*S) * 0.35)[..., None]
    a, b = np.array(hex2rgb(c1), np.float32), np.array(hex2rgb(c2), np.float32)
    col = a * (1 - t) + b * t
    dark = np.array([8, 8, 12], np.float32)
    img = dark * 0.80 + col * 0.20
    return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGB")

def glow(img, cx, cy, r, color, alpha):
    layer = Image.new("RGB", img.size, (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=hex2rgb(color))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.55))
    return Image.blend(img, Image.fromarray(np.clip(np.asarray(img, np.float32) + np.asarray(layer, np.float32) * alpha, 0, 255).astype(np.uint8)), 1.0)

def stripes(img):
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    step = 26 * S
    for i in range(-H*S, W*S, step):
        d.line([(i, H*S), (i + H*S, 0)], fill=(255, 255, 255, 9), width=2 * S)
    return Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")

def motif_layer(draw_fn, color):
    layer = Image.new("RGBA", (W*S, H*S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_fn(d, hex2rgb(color))
    return layer

def rr(d, box, r, fill): d.rounded_rectangle(box, radius=r, fill=fill)

# ---- motivos (coordenadas en píxeles de supersampling) ----------------------
def m_barbell(d, c):
    f = c + (70,); g = c + (110,)
    cy = H*S*0.46
    d.line([(W*S*0.12, cy), (W*S*0.95, cy)], fill=g, width=14*S)
    for x, h in [(0.54, 190), (0.60, 150), (0.66, 110)]:
        rr(d, (W*S*x, cy - h*S, W*S*x + 26*S, cy + h*S), 10*S, f)
    for x, h in [(0.84, 110)]:
        rr(d, (W*S*x, cy - h*S, W*S*x + 20*S, cy + h*S), 8*S, f)
    rr(d, (W*S*0.92, cy - 30*S, W*S*0.94, cy + 30*S), 6*S, g)

def m_machine(d, c):
    f = c + (65,); g = c + (115,)
    x0 = W*S*0.60
    for i in range(7):
        y = H*S*0.12 + i * 58*S
        rr(d, (x0, y, x0 + 250*S, y + 46*S), 10*S, f if i != 3 else g)
    d.line([(x0 + 125*S, H*S*0.04), (x0 + 125*S, H*S*0.96)], fill=g, width=8*S)
    d.line([(x0 - 40*S, H*S*0.10), (x0 + 290*S, H*S*0.10)], fill=g, width=8*S)

def m_cable(d, c):
    f = c + (70,); g = c + (120,)
    cx, cy, r = W*S*0.76, H*S*0.34, 82*S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=g, width=14*S)
    d.ellipse([cx - 16*S, cy - 16*S, cx + 16*S, cy + 16*S], fill=g)
    d.line([(cx + r, cy), (cx + r, H*S*0.78)], fill=g, width=8*S)
    d.line([(cx - r, cy), (cx - r - 190*S, H*S*0.82)], fill=f, width=8*S)
    rr(d, (cx + r - 60*S, H*S*0.78, cx + r + 60*S, H*S*0.78 + 30*S), 12*S, g)
    d.ellipse([cx - r - 230*S, H*S*0.80, cx - r - 150*S, H*S*0.80 + 80*S], outline=f, width=10*S)

def m_figure(d, c):
    f = c + (95,)
    d.line([(W*S*0.55, H*S*0.10), (W*S*0.96, H*S*0.10)], fill=c + (125,), width=14*S)
    hx = W*S*0.76
    for dx in (-60, 60):
        d.line([(hx + dx*S, H*S*0.10), (hx + dx*S*0.55, H*S*0.36)], fill=f, width=16*S)
    d.ellipse([hx - 36*S, H*S*0.30, hx + 36*S, H*S*0.30 + 72*S], fill=f)
    d.line([(hx, H*S*0.46), (hx, H*S*0.70)], fill=f, width=30*S)
    d.line([(hx, H*S*0.70), (hx - 40*S, H*S*0.95)], fill=f, width=18*S)
    d.line([(hx, H*S*0.70), (hx + 40*S, H*S*0.95)], fill=f, width=18*S)

def m_pulse(d, c):
    g = c + (130,); f = c + (60,)
    pts, n = [], 160
    for i in range(n + 1):
        x = W*S * (0.10 + 0.85 * i / n)
        u = (i / n * 3.0) % 1.0
        y = 0
        if 0.30 < u < 0.36: y = -40 * math.sin((u - 0.30) / 0.06 * math.pi)
        elif 0.40 < u < 0.46: y = 190 * math.sin((u - 0.40) / 0.06 * math.pi)
        elif 0.46 < u < 0.52: y = -90 * math.sin((u - 0.46) / 0.06 * math.pi)
        elif 0.66 < u < 0.78: y = -55 * math.sin((u - 0.66) / 0.12 * math.pi)
        pts.append((x, H*S*0.50 - y * S))
    d.line(pts, fill=g, width=12*S, joint="curve")
    d.ellipse([W*S*0.70, H*S*0.50 - 40*S, W*S*0.70 + 80*S, H*S*0.50 + 40*S], outline=f, width=6*S)

def m_rings(d, c):
    cx, cy = W*S*0.74, H*S*0.46
    for i, r in enumerate([250, 190, 130]):
        r *= S
        d.arc([cx - r, cy - r, cx + r, cy + r], start=-90, end=-90 + [300, 240, 190][i],
              fill=c + (150 - i*25,), width=34*S)
        d.arc([cx - r, cy - r, cx + r, cy + r], start=0, end=360, fill=c + (28,), width=34*S)

COVERS = {
    "cover_free_weight": ("#ff6b35", "#ff9558", m_barbell),
    "cover_machine":     ("#3b82f6", "#06b6d4", m_machine),
    "cover_cable":       ("#a855f7", "#6366f1", m_cable),
    "cover_calisthenic": ("#22c55e", "#a3e635", m_figure),
    "cover_cardio":      ("#ef4444", "#ec4899", m_pulse),
    "hero_home":         ("#ff6b35", "#ec4899", m_rings),
}

rng = np.random.default_rng(7)
for name, (c1, c2, fn) in COVERS.items():
    img = base(c1, c2)
    img = glow(img, W*S*0.82, H*S*0.15, 260*S, c1, 0.75)
    img = glow(img, W*S*0.10, H*S*0.95, 220*S, c2, 0.45)
    img = stripes(img)
    img = Image.alpha_composite(img.convert("RGBA"), motif_layer(fn, c2)).convert("RGB")
    # viñeta inferior para que el texto encima se lea bien
    a = np.asarray(img, np.float32)
    yy = np.linspace(0, 1, H*S, dtype=np.float32)[:, None, None]
    a *= (1 - 0.62 * np.clip((yy - 0.35) / 0.65, 0, 1) ** 1.4)
    img = Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    # grano fino
    n = rng.normal(0, 3.0, (H, W, 1)).astype(np.float32)
    img = Image.fromarray((np.asarray(img, np.float32) + n).clip(0, 255).astype(np.uint8))
    img.save(os.path.join(OUT, name + ".jpg"), quality=86, optimize=True, progressive=True)
    print("ok", name)
