#!/usr/bin/env python3
"""Second half of scripts/screenshots.mjs, which calls it. It needs Pillow.

    python3 scripts/screenshots_gif.py <work folder> <output folder> [still ...]

Each still of the work folder is copied to the output folder with a thin outline, so that a
white screen does not melt into a white page. Each subfolder holds the frames of an animation
and the moment of each (times.json), and becomes a GIF with a single palette for all its frames,
without dithering, where frames that repeat are kept as one that lasts longer.
"""
import io
import json
import os
import sys
import time

from PIL import Image, ImageChops, ImageDraw

LINE = (216, 218, 226)   # the outline, the colour of the lines of the interface
HOLD = 2600              # how long the last frame stays, in ms


def outlined(img, width):
    img = img.convert("RGB")
    draw = ImageDraw.Draw(img)
    w, h = img.size
    for i in range(width):
        draw.rectangle([i, i, w - 1 - i, h - 1 - i], outline=LINE)
    return img


def write(dst, save):
    """Encodes in memory and then writes, trying again if a synced folder is slow to answer."""
    buf = io.BytesIO()
    save(buf)
    for attempt in range(4):
        try:
            with open(dst, "wb") as f:
                f.write(buf.getvalue())
            return len(buf.getvalue()) // 1024
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2)


def still(src, dst):
    kb = write(dst, lambda f: outlined(Image.open(src), 2).save(f, "PNG", optimize=True))
    print(f"{os.path.basename(dst)}  {kb} KB")


def animation(folder, dst):
    with open(os.path.join(folder, "times.json")) as f:
        times = json.load(f)
    names = sorted(n for n in os.listdir(folder) if n.endswith(".png"))
    frames, spans = [], []
    for i, name in enumerate(names):
        img = outlined(Image.open(os.path.join(folder, name)), 1)
        span = (times[i + 1] - times[i]) if i + 1 < len(times) else HOLD
        if frames and ImageChops.difference(frames[-1], img).getbbox() is None:
            spans[-1] += span
        else:
            frames.append(img)
            spans.append(span)
    spans[-1] = HOLD
    # the blank page before the interface draws itself is not part of the animation (white and its outline)
    while len(frames) > 1 and frames[0].getcolors(2) is not None:
        frames.pop(0)
        spans.pop(0)
    # one palette for the whole animation, taken from frames spread along it
    step = max(1, len(frames) // 16)
    picked = frames[::step] + [frames[-1]]
    sheet = Image.new("RGB", (picked[0].width, picked[0].height * len(picked)))
    for i, img in enumerate(picked):
        sheet.paste(img, (0, i * img.height))
    palette = sheet.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = [img.quantize(palette=palette, dither=Image.Dither.NONE) for img in frames]
    spans = [max(40, round(s / 10) * 10) for s in spans]
    kb = write(dst, lambda f: out[0].save(f, "GIF", save_all=True, append_images=out[1:], duration=spans, loop=0, optimize=False, disposal=1))
    print(f"{os.path.basename(dst)}  {len(out)} frames, {sum(spans) / 1000:.1f} s, {kb} KB")


def main():
    work, out, stills = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    for name in stills:
        still(os.path.join(work, name + ".png"), os.path.join(out, name + ".png"))
    for name in sorted(os.listdir(work)):
        folder = os.path.join(work, name)
        if os.path.isdir(folder) and os.path.exists(os.path.join(folder, "times.json")):
            animation(folder, os.path.join(out, name + ".gif"))


if __name__ == "__main__":
    main()
