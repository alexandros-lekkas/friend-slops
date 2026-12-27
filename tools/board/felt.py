"""The plaza's felt, before and after Blender.
  uv run --with shapely --with fonttools tools/board/felt.py logo <folder> <lexend.ttf>   the cloth under the two words, for tools/blender/felt.py
  uv run --with pillow --with numpy tools/board/felt.py pack <folder> src/plaza/felt      cuts atlas.png into the pictures the page loads"""
import json
import os
import sys

how, folder, out = sys.argv[1:4]
EDGE = 14
TIGHT = .02


def logo():
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.ttLib import TTFont
    from shapely import affinity
    from shapely.geometry import Polygon
    from shapely.ops import unary_union

    font = TTFont(out)
    glyphs, names, em = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm

    def letter(ch):
        pen = DecomposingRecordingPen(glyphs)
        glyphs[names[ord(ch)]].draw(pen)
        lines, at = [], None
        for op, pts in pen.value:
            if op == 'moveTo':
                lines.append([pts[0]])
            elif op == 'lineTo':
                lines[-1].append(pts[0])
            elif op == 'qCurveTo':
                # Between two points off the line lies one on it.
                off, end = list(pts[:-1]), pts[-1]
                for i, c in enumerate(off):
                    a = lines[-1][-1]
                    b = end if i == len(off) - 1 else ((c[0] + off[i + 1][0]) / 2, (c[1] + off[i + 1][1]) / 2)
                    lines[-1] += [tuple((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k] for k in (0, 1)) for t in (j / 10 for j in range(1, 11))]
            elif op == 'curveTo':
                a, (b, c, d) = lines[-1][-1], pts
                lines[-1] += [tuple((1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * d[k] for k in (0, 1)) for t in (j / 12 for j in range(1, 13))]
        shape = Polygon()
        for line in sorted((Polygon(q).buffer(0) for q in lines if len(q) > 3), key=lambda q: -q.area):
            shape = shape.difference(line) if shape.contains(line.representative_point()) and ch not in 'if' else shape.union(line)
        return shape, glyphs[names[ord(ch)]].width

    def rings(shape):
        parts = getattr(shape, 'geoms', [shape])
        return [list(r.simplify(.12).coords)[:-1] for p in parts if not p.is_empty for r in (p.exterior, *p.interiors)]

    def stitches(shape, step, long):
        found = []
        for p in getattr(shape, 'geoms', [shape]):
            for r in (p.exterior, *p.interiors):
                n = max(3, round(r.length / step))
                if r.length > step * 3:
                    found += [[r.interpolate((i + long * t / 5) * r.length / n).coords[0] for t in range(6)] for i in range(n)]
        return found

    lines = []
    head, about = font['hhea'], {}
    for text, size, y in (('Friend', 116, 26), ('Slops', 142, -92)):
        x, line = 0, []
        for ch in text:
            shape, wide = letter(ch)
            line.append(affinity.translate(affinity.scale(shape, size / em, size / em, origin=(0, 0)), x, y))
            x += wide * size / em - size * TIGHT
        x += size * TIGHT
        lines += [affinity.translate(s, -x / 2, 0) for s in line]
        about[text] = size, y
    cloth = unary_union([s.buffer(17) for s in lines]).buffer(14).buffer(-14)
    cloth = unary_union([Polygon(p.exterior) for p in getattr(cloth, 'geoms', [cloth])])
    x0, y0, x1, y1 = (v + d for v, d in zip(cloth.bounds, (-EDGE, -EDGE, EDGE, EDGE)))
    middle = (x0 + x1) / 2, (y0 + y1) / 2
    cloth = affinity.translate(cloth, -middle[0], -middle[1])
    # The letters themselves are text on the page, sharp on every screen. This is where they go.
    for text, (size, y) in about.items():
        up = .5 + (head.ascent + head.descent) / em / 2
        print(f'{text}: font-size {size / (x1 - x0) * 100:.2f}cqw, top {(y1 - y - up * size) / (y1 - y0) * 100:.2f}%, left {(0 - x0) / (x1 - x0) * 100:.2f}%')
    print(f'aspect-ratio {x1 - x0:.0f}/{y1 - y0:.0f}')
    json.dump({'size': [x1 - x0 - 2 * EDGE, y1 - y0 - 2 * EDGE], 'cloth': rings(cloth.buffer(-2.2)), 'seam': stitches(cloth.buffer(-6), 10.5, .56)}, open(os.path.join(folder, 'logo.json'), 'w'))


# name: how large in the file, against one pixel of the page
SIZE = {'round': 2, 'short': 2, 'long': 1.7, 'patch': 2, 'sheet': 1.6, 'flag': 2, 'peg': 2, 'rope': 2, 'sprig': 2, 'logo': 1.5}


def pack():
    import numpy as np
    from PIL import Image

    atlas, about = Image.open(os.path.join(folder, 'atlas.png')).convert('RGBA'), json.load(open(os.path.join(folder, 'atlas.json')))
    cut, k = {}, about['scale']
    for name, (x, y, w, h, edge) in about['places'].items():
        im = atlas.crop([round(v * k) for v in (x - edge, y - edge, x + w + edge, y + h + edge)])
        # The shadow catcher leaves a breath of grey everywhere. It has to end before the picture does.
        a = np.asarray(im).astype(float)
        far = np.minimum.outer(np.minimum(np.arange(im.height), np.arange(im.height)[::-1]), np.full(im.width, 1e9)), np.minimum.outer(np.full(im.height, 1e9), np.minimum(np.arange(im.width), np.arange(im.width)[::-1]))
        a[..., 3] = np.clip((a[..., 3] - 22) * 255 / 233, 0, 255) * np.clip(np.minimum(*far) / (k * 5), 0, 1)
        a[..., :3] = np.clip(a[..., :3] * 1.07, 0, 255)
        im = Image.fromarray(a.astype('uint8'))
        s = SIZE[name.split('-')[0]]
        cut[name] = im.resize((round((w + 2 * edge) * s), round((h + 2 * edge) * s)), Image.LANCZOS)
    # The five flags in one picture, side by side.
    flags = [cut.pop(f'flag-{i}') for i in range(5)]
    cut['flags'] = Image.new('RGBA', (flags[0].width * 5, flags[0].height))
    for i, f in enumerate(flags):
        cut['flags'].paste(f, (i * f.width, 0))
    os.makedirs(out, exist_ok=True)
    total = 0
    for name, im in cut.items():
        f = os.path.join(out, f'felt-{name}.webp')
        im.save(f, quality=74 if name in ('logo', 'flags', 'rope') else 80, alpha_quality=70, method=6)
        total += os.path.getsize(f)
        print(f'{name:13} {im.width}x{im.height} {os.path.getsize(f) / 1000:.1f} KB')
    print(f'all {total / 1000:.0f} KB, the corners of the sheet end at {round((28 + EDGE) * SIZE["sheet"])}')


{'logo': logo, 'pack': pack}[how]()
