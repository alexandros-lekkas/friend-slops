"""Heads for the signs of the hud, out of the face pictures: thing-head-N.webp, and for places nobody has taken thing-head-0-none and -4-none.
Run after tools/who.mjs has made face-N.webp:   python3 tools/heads.py"""
import subprocess
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SIZE = 160
ART = 'public/art/'


def bust(n, room):
    im = Image.open(f'{ART}face-{n}.webp').convert('RGBA')
    # The shoulders end in a bow and not in a line.
    big = Image.new('L', (im.width * 2, im.height * 2), 0)
    draw = ImageDraw.Draw(big)
    draw.rectangle((0, 0, big.width, big.height * 0.82), fill=255)
    draw.ellipse((-big.width * 0.02, big.height * 0.62, big.width * 1.02, big.height * 0.995), fill=255)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), big.resize(im.size, Image.LANCZOS)))
    im = im.crop(im.getchannel('A').point(lambda a: 255 * (a > 8)).getbbox())
    k = (SIZE - 2 * room) / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (SIZE, SIZE))
    out.paste(im, ((SIZE - im.width) // 2, SIZE - room - im.height))
    return out


def grown(alpha, by):
    return alpha.filter(ImageFilter.MaxFilter(2 * by + 1)).filter(ImageFilter.GaussianBlur(1.2)).point(lambda a: max(0, min(255, (a - 90) * 3)))


looks = subprocess.check_output(['node', '--input-type=module', '-e', 'import { LOOK_IDS } from "./src/people.ts"; console.log(LOOK_IDS.join(" "))'], text=True)
for n in looks.split():
    bust(n, 2).save(f'{ART}thing-head-{n}.webp', quality=84, method=6)
for n in (0, 4):
    im = bust(n, 12)
    alpha = im.getchannel('A')
    gray = im.convert('L')
    r, g, b, _ = im.split()
    # Eyes, and nothing else on a face, are nearly white.
    eyes = ImageChops.darker(ImageChops.darker(r, g), b).point(lambda v: max(0, min(255, (v - 195) * 12)))
    ImageDraw.Draw(eyes).rectangle((0, 0, 34, SIZE), fill=0)
    ImageDraw.Draw(eyes).rectangle((126, 0, SIZE, SIZE), fill=0)
    ImageDraw.Draw(eyes).rectangle((0, 110, SIZE, SIZE), fill=0)
    dull = Image.merge('RGB', [gray.point(lambda v, a=a, b=b: int(a + v * b)) for a, b in ((38, 0.34), (34, 0.33), (40, 0.36))])
    dull.paste('#ffe9c4', mask=eyes)
    out = Image.new('RGBA', im.size)
    for by, color in ((10, '#24161a'), (7, '#ffe9c4'), (2, '#24161a')):
        out.paste(color, mask=grown(alpha, by))
    out.paste(dull, mask=alpha)
    out.save(f'{ART}thing-head-{n}-none.webp', quality=84, method=6)
