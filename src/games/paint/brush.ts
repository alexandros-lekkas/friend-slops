import { inks, limit, pack, type Mark, type Studio } from './rules';

const clamp = (n: number, high: number) => Math.max(0, Math.min(high, n));

// Raised paint. Drag a bundle of bristles, with a bead on the shadow side
// and a broken streak of reflected window light along the upper ridge.
function paint(g: CanvasRenderingContext2D, points: number[], ink: string) {
  if (!points.length) return;
  const path = new Path2D();
  let x = points[0] % 1024, y = points[0] >> 10;
  path.moveTo(x, y);
  for (const n of points.slice(1)) {
    const u = n % 1024, v = n >> 10;
    path.quadraticCurveTo(x, y, (x+u)/2, (y+v)/2);
    x = u; y = v;
  }
  path.lineTo(x + 0.1, y);
  g.lineCap = g.lineJoin = 'round';
  const strand = (offset: number, width: number, color: string) => {
    g.setTransform(1,0,0,1,offset * 0.42,offset);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(path);
  };
  strand(4, 29, '#49211a44');
  strand(2, 28, '#421f20');
  strand(0, 28, ink);
  strand(-1, 24, '#ffffff18');
  for (let i = -12; i < 14; i += 2.5) strand(i, 1.15, i > 6 ? '#38130929' : '#fff6e427');
  g.setLineDash([17,5,36,3,5,7]);
  strand(-10, 2.3, '#fffadc85');
  g.setLineDash([]);
  g.resetTransform();
}

export class Brush {
  canvas = document.createElement('canvas');
  tip = document.createElement('i');
  private g = this.canvas.getContext('2d')!;
  private id = -1;
  private pointer?: number;
  private local: number[] = [];
  private sent = 0;
  private lifted = false;
  private last = '';
  private x = 500;
  private y = 375;
  private padDown = false;
  private padAim = false;

  constructor(private send: (a: Mark) => void) {
    const c = this.canvas;
    c.width = 1000; c.height = 750;
    const aim = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      this.padAim = false;
      this.x = clamp((e.clientX-r.left) / r.width * 1000, 1000);
      this.y = clamp((e.clientY-r.top) / r.height * 750, 750);
      if (this.pointer === e.pointerId) this.dab();
    };
    c.onpointerdown = e => {
      if (e.button !== 0 || this.id < 0 || this.pointer !== undefined || this.lifted) return;
      c.setPointerCapture(e.pointerId);
      this.pointer = e.pointerId;
      aim(e);
    };
    c.onpointermove = aim;
    c.onpointerup = c.onpointercancel = c.onlostpointercapture = e => {
      if (this.pointer !== e.pointerId) return;
      if (e.type === 'pointerup') aim(e);
      this.finish();
    };
  }

  private dab() {
    const p = this.local.at(-1);
    if (p !== undefined && Math.hypot(this.x - p % 1024, this.y - (p >> 10)) < 4) return;
    if (this.local.length < limit) this.local.push(pack(this.x,this.y));
    if (this.local.length === limit) this.finish();
  }
  private flush() {
    while (this.sent < this.local.length) {
      const points = this.local.slice(this.sent, this.sent + 24);
      this.sent += points.length;
      this.send({ turn: this.id, points, lift: false });
    }
  }
  finish() {
    this.pointer = undefined;
    if (this.id < 0 || this.lifted || !this.local.length) return;
    this.flush();
    this.lifted = true;
    this.send({ turn: this.id, points: [], lift: true });
  }
  pad(pad: Gamepad | undefined, dt: number) {
    const down = !!pad?.buttons[0]?.pressed;
    if (this.id >= 0 && !this.lifted && this.pointer === undefined) {
      const move = (n = 0) => Math.abs(n) < 0.15 ? 0 : n * Math.abs(n) * 680 * dt;
      const dx = move(pad?.axes[0]), dy = move(pad?.axes[1]);
      if (dx || dy || down) this.padAim = true;
      this.x = clamp(this.x+dx,1000);
      this.y = clamp(this.y+dy,750);
      if (down) this.dab();
      else if (this.padDown) this.finish();
    }
    this.padDown = down;
  }
  draw({ state: s }: Studio, me: number) {
    const id = s.phase === 'paint' && s.turn === me && !s.lifted ? me : -1;
    if (this.id !== id) {
      this.id = id;
      this.pointer = undefined;
      this.local = [...(s.lines[id] ?? [])];
      this.sent = this.local.length;
      this.lifted = false;
    }
    this.flush();
    const active = id >= 0 && !this.lifted;
    this.canvas.style.cursor = active ? 'crosshair' : 'default';
    this.tip.hidden = !active || !this.padAim;
    if (!this.tip.hidden) {
      this.tip.style.left = this.x/10 + '%';
      this.tip.style.top = this.y/7.5 + '%';
      this.tip.style.background = inks[id];
    }
    const lines = s.lines.map((line,i) => i === id && this.local.length > line.length ? this.local : line);
    const key = s.round + ':' + lines.map(l => l.length).join();
    if (key === this.last) return;
    this.last = key;
    this.g.clearRect(0,0,1000,750);
    lines.forEach((l,i) => paint(this.g,l,inks[i]));
  }
}
