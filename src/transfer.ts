/** Only /carry/ can be framed. Never put a name, room key or photo in a URL, cookie or request. */
import { profile, receiveProfile } from './carry';

const original = 'https://hungry-totem.aflekkas.com';
const next = 'https://friend-slops.aflekkas.com';
const read = 'read-hungry-totem';
if (location.origin === original && parent !== window) {
  addEventListener('message', (event) => {
    if (event.origin !== next || event.source !== parent || event.data !== read) return;
    try { parent.postMessage({ profile: profile(localStorage, true) }, next); }
    catch { parent.postMessage({ blocked: true }, next); }
  });
} else if (window === parent) {
  const main = document.querySelector('main')!, status = document.querySelector('p')!, button = document.querySelector('button')!;
  main.hidden = false;
  const hash = /^#[a-z]{5}$/i.test(location.hash) ? location.hash : '';
  document.querySelector('a')!.href = '/' + hash;
  button.onclick = () => {
    if (location.origin !== next) return location.replace(next + '/carry/' + hash);
    button.disabled = true;
    const frame = document.createElement('iframe');
    frame.hidden = true;
    const finish = (text: string) => {
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
      frame.remove();
      status.textContent = text;
      button.disabled = false;
    };
    const failed = 'Couldn’t copy here. Your profile is still in Hungry Totem.';
    const timeout = setTimeout(() => finish(failed), 10000);
    const receive = (event: MessageEvent) => {
      if (event.origin !== original || event.source !== frame.contentWindow) return;
      const data = event.data?.profile;
      if (!data || typeof data !== 'object') return finish(failed);
      try {
        const copied = receiveProfile(localStorage, data);
        finish(copied.length ? 'Copied. Anything already saved here stays as it was.' : 'Nothing new to copy in this browser.');
      } catch { finish(failed); }
    };
    window.addEventListener('message', receive);
    frame.onload = () => frame.contentWindow?.postMessage(read, original);
    frame.src = original + '/carry/';
    document.body.append(frame);
  };
}
