/** Wait without polling while a tab is hidden; the owner can cancel at any time. */
export function visible(signal: AbortSignal): Promise<void> {
  if (signal.aborted || !document.hidden) return Promise.resolve();
  return new Promise((done) => {
    const finish = () => {
      document.removeEventListener('visibilitychange', changed);
      signal.removeEventListener('abort', finish);
      done();
    };
    const changed = () => { if (!document.hidden) finish(); };
    document.addEventListener('visibilitychange', changed);
    signal.addEventListener('abort', finish, { once: true });
  });
}
