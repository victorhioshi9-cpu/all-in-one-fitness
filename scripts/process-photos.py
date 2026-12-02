#!/usr/bin/env python3
"""
process-photos.py - Unifica fotos de distintas fuentes para que se vean como UN solo set:
mismo recorte, tamaño, contraste y oscurecido, con tinte opcional del color de marca.

Uso:
  python3 scripts/process-photos.py CARPETA_ORIGEN CARPETA_DESTINO [--ratio 16:9] [--width 960]
                                    [--tint "#ff6b35"] [--tint-strength 0.12] [--dark 0.82]

- Recorta al centro con la proporción pedida (16:9 para rutinas, 4:3 o 1:1 para ejercicios).
- Baja un poco la saturación, sube el contraste y oscurece para que el texto blanco se lea encima.
- PNG con transparencia (recortes de atleta) se conservan como PNG sin recortar el contorno.
Requiere Pillow:  pip install pillow
"""
import argparse, os, sys
from PIL import Image, ImageEnhance, ImageOps

def hex2rgb(h):
    h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("dst")
    ap.add_argument("--ratio", default="16:9"); ap.add_argument("--width", type=int, default=960)
    ap.add_argument("--tint", default=None); ap.add_argument("--tint-strength", type=float, default=0.12)
    ap.add_argument("--dark", type=float, default=0.82)
    a = ap.parse_args()
    rw, rh = [float(x) for x in a.ratio.split(":")]
    os.makedirs(a.dst, exist_ok=True)
    done = 0
    for name in sorted(os.listdir(a.src)):
        base, ext = os.path.splitext(name)
        if ext.lower() not in (".jpg", ".jpeg", ".png", ".webp"): continue
        im = Image.open(os.path.join(a.src, name)); im = ImageOps.exif_transpose(im)
        has_alpha = im.mode in ("RGBA", "LA") or "transparency" in im.info
        im = im.convert("RGBA" if has_alpha else "RGB")
        if not has_alpha:
            # recorte centrado a la proporción
            w, h = im.size; target = rw / rh
            if w / h > target: nw = int(h * target); im = im.crop(((w - nw) // 2, 0, (w + nw) // 2, h))
            else: nh = int(w / target); im = im.crop((0, (h - nh) // 2, w, (h + nh) // 2))
        k = a.width / im.size[0]; im = im.resize((a.width, max(1, int(im.size[1] * k))), Image.LANCZOS)
        rgb = im.convert("RGB"); alpha = im.split()[-1] if has_alpha else None
        rgb = ImageEnhance.Color(rgb).enhance(0.85)
        rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
        rgb = ImageEnhance.Brightness(rgb).enhance(a.dark)
        if a.tint:
            rgb = Image.blend(rgb, Image.new("RGB", rgb.size, hex2rgb(a.tint)), a.tint_strength)
        if alpha is not None:
            rgb.putalpha(alpha); rgb.save(os.path.join(a.dst, base + ".png"), optimize=True)
        else:
            rgb.save(os.path.join(a.dst, base + ".jpg"), quality=85, optimize=True, progressive=True)
        done += 1; print("ok", name)
    print(f"{done} imagen(es) procesadas -> {a.dst}")

if __name__ == "__main__":
    sys.exit(main())
