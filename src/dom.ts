/** Plain text elements shared by game menus and the plaza. */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', textContent = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className, textContent });
export const button = (text: string, cls: string, press: () => void): HTMLButtonElement => Object.assign(el('button', cls, text), { type: 'button' as const, onclick: press });
