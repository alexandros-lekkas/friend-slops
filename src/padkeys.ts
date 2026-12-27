/** A single controller keyboard for every ordinary text field, including room codes. */
let board: HTMLElement | undefined;
let source: HTMLInputElement | undefined;
let previous = '';
let selection: [number, number] = [0, 0];
let shifted = true;
export const padTyping = () => !!board;
export function closePadKeys(cancel = false): void {
  if (!board || !source) return;
  const input = source;
  if (cancel) { input.value = previous; input.dispatchEvent(new Event('input', { bubbles: true })); }
  board.remove(); board = undefined; source = undefined;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  input.focus({ preventScroll: true });
  input.blur(); // Existing name fields publish on blur.
  // A finished code wants its Join next, not the letters again.
  const next = cancel ? undefined : input.closest('#join')?.querySelector<HTMLElement>('.main:not(:disabled)');
  (next ?? input).focus({ preventScroll: true });
}
export function openPadKeys(input: HTMLInputElement): void {
  if (board || input.readOnly || input.disabled) return;
  source = input; previous = input.value;
  selection = [input.selectionStart ?? 0, input.selectionEnd ?? input.value.length];
  if (selection[0] === selection[1]) selection = [0, input.value.length];
  const code = input.autocapitalize === 'characters' || input.id === 'joincode';
  shifted = true;
  const dialog = board = document.createElement('section');
  dialog.id = 'pad-keys'; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', input.ariaLabel || input.labels?.[0]?.textContent?.trim() || 'Write');
  const heading = document.createElement('h2'); heading.textContent = dialog.getAttribute('aria-label');
  const value = document.createElement('output'); value.textContent = input.value || ' ';
  value.setAttribute('aria-live', 'polite');
  const grid = document.createElement('div'); grid.className = 'pad-letters';
  const write = (letter: string) => {
    const [start, end] = selection;
    const text = letter === '⌫' ? input.value.slice(0, start === end ? Math.max(0, start - 1) : start) + input.value.slice(end)
      : input.value.slice(0, start) + letter + input.value.slice(end);
    if (input.maxLength >= 0 && text.length > input.maxLength) return;
    input.value = text;
    selection = [Math.max(0, start + (letter === '⌫' ? start === end ? -1 : 0 : letter.length)), 0];
    selection[1] = selection[0];
    input.dispatchEvent(new Event('input', { bubbles: true }));
    value.textContent = input.value || ' ';
  };
  const make = (label: string, run: () => void) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = run; return b;
  };
  const letters: HTMLButtonElement[] = [];
  for (const char of (code ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-\'').split('')) {
    const b = make(char, () => write(shifted ? char : char.toLowerCase())); letters.push(b); grid.append(b);
  }
  const actions = document.createElement('div'); actions.className = 'pad-key-actions';
  if (!code) actions.append(make('Aa', () => { shifted = !shifted; letters.forEach(b => { b.textContent = shifted ? b.textContent!.toUpperCase() : b.textContent!.toLowerCase(); }); }), make('Space', () => write(' ')));
  const erase = make('⌫', () => write('⌫')); erase.ariaLabel = 'Backspace';
  const done = make('Done', () => closePadKeys()); done.className = 'main';
  const cancel = make('Cancel', () => closePadKeys(true)); cancel.dataset.back = '';
  actions.append(erase, done, cancel);
  dialog.append(heading, value, grid, actions); document.body.append(dialog);
  letters[0]?.focus();
}
