/** Let the title picture start first, then overlap the game code with its
 * download. The old page script remembers a Play press made meanwhile. */
let opening: Promise<unknown> | undefined;
const start = () => { opening ??= import('../main'); };
const photo = document.getElementById('photo') as HTMLImageElement | null;
if (!photo?.src || photo.complete) start();
else {
  photo.addEventListener('load', start, { once: true });
  photo.addEventListener('error', start, { once: true });
  setTimeout(start, 600);
}
// A press before the image arrives takes priority over the photograph.
document.getElementById('menu')?.addEventListener('click', start, { once: true, capture: true });
document.body.dataset.playReady = 'yes';

export {};
