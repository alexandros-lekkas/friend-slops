export const original = 'https://hungry-totem.aflekkas.com';
export const next = 'https://friend-slops.aflekkas.com';

/** The two production sites use different discovery rooms. A pasted invitation keeps its host. */
export function inviteSite(text: string, origin: string): string | undefined {
  const match = /(?:^|\s)(https:\/\/[a-z.-]+)\/(?:\?[^#\s]*)?#([a-z]{5})\b/i.exec(text);
  if (!match) return;
  const host = match[1].toLowerCase();
  const sites = [original, next];
  if (host !== origin && sites.includes(host) && sites.includes(origin)) return host + '/#' + match[2].toUpperCase();
}
