let owner = '';
/** The pointer's shape over the picture. Each table only takes back what it set itself. */
export function cursor(canvas: HTMLElement, who: string, shape: string): void {
  if (!shape && owner !== who) return;
  owner = shape && who;
  canvas.style.cursor = shape;
}
