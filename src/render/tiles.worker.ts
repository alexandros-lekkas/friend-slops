/** Decode the ten layers away from input and hand the page one transferable texture array. */
import { average } from './tile-average';

self.onmessage = async ({ data: { names, size } }: MessageEvent<{ names: string[]; size: number }>) => {
  const pixels = new Uint8Array(size * size * 4 * names.length);
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const means = await Promise.all(names.map(async (name, layer) => {
    const image = await createImageBitmap(await (await fetch(`/tex/${name}.webp`)).blob());
    c.clearRect(0, 0, size, size);
    c.drawImage(image, 0, 0, size, size);
    image.close();
    const data = c.getImageData(0, 0, size, size).data;
    pixels.set(data, layer * size * size * 4);
    return average(data);
  })).catch(() => undefined);
  if (!means) return (self as unknown as Worker).postMessage(null);
  (self as unknown as Worker).postMessage({ pixels, means }, [pixels.buffer]);
};
