import { afterEach, expect, it, vi } from 'vitest';
import { visible } from '../src/render/visible';

afterEach(() => vi.unstubAllGlobals());

it('waits while hidden and gives back its listeners on visibility or cancellation', async () => {
  for (const cancel of [false, true]) {
    const doc = Object.assign(new EventTarget(), { hidden: true });
    vi.stubGlobal('document', doc);
    const remove = vi.spyOn(doc, 'removeEventListener');
    const visit = new AbortController();
    let finished = false;
    const waiting = visible(visit.signal).then(() => { finished = true; });
    await Promise.resolve();
    expect(finished).toBe(false);
    if (cancel) visit.abort();
    else { doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange')); }
    await waiting;
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    vi.unstubAllGlobals();
  }
});
