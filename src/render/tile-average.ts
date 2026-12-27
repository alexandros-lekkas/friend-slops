// Ten layers use the same 256 conversions. Keep the sum in the original order.
const linear = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
export function average(pixels: Uint8ClampedArray): [number, number, number] {
  let red = 0, green = 0, blue = 0;
  for (let i = 0; i < pixels.length; i += 28) {
    red += linear[pixels[i]];
    green += linear[pixels[i + 1]];
    blue += linear[pixels[i + 2]];
  }
  const n = pixels.length / 28;
  return [red / n, green / n, blue / n];
}
