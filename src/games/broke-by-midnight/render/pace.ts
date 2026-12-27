/** Measure two pictures, or stop as soon as their visit ends. */
export function pace(signal: AbortSignal): Promise<number> {
  return new Promise((done) => {
    if (signal.aborted) return done(0);
    let frame = 0;
    const finish = (elapsed = 0) => {
      clearTimeout(late);
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort', cancel);
      done(elapsed);
    };
    const cancel = () => finish();
    const late = setTimeout(cancel, 3000);
    signal.addEventListener('abort', cancel, { once: true });
    frame = requestAnimationFrame((a) => {
      frame = requestAnimationFrame((b) => finish(b - a));
    });
  });
}
