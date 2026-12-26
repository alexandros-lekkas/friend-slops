import type { Panel } from '../../ui/panels';

/** A free toast. The clock keeps running and the money stays in your pocket. */
export const panel = (): Panel => ({
  service: true,
  build({ ui, body, big }) {
    const toast = big('Cheers!', 'gold toast', () => {
      const sound = ui.sound();
      for (const at of [0.14, 0.17]) {
        sound?.tone(1820 + (at - 0.14) * 4500, 0.38, 0.09, { at });
        sound?.tone(3940, 0.14, 0.035, { at });
      }
      toast.classList.remove('clink');
      void toast.offsetWidth;
      toast.classList.add('clink');
    });
    toast.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 64 40" aria-hidden="true">
      <defs><g id="glass" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" fill="none">
        <path d="M5 5h20l-1 12q-1 7-9 7T6 17ZM15 24v11m-7 0h14"/>
        <path d="M8 12h14l-1 6q-6 7-12 0Z" fill="#af3324" stroke="none"/>
      </g></defs>
      <use href="#glass"/><use href="#glass" x="34"/>
      <path class="spark" d="M32 0v-8M26 2l-5-6M38 2l5-6" fill="none" stroke="#996210" stroke-width="3" stroke-linecap="round"/>
    </svg>`);
    body.push(toast);
  },
});
