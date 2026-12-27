import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, SpotLight } from 'three';
import { game } from '../game';
import { box, shape, solid } from '../../render/kit';
import { GLOW, IRON } from '../../render/patterns';
import { keyOf } from '../../settings';
import { brass, cream, furniture, metal, shopper } from './models';
import { market, marketFloor, nearest, titles } from './rules';
import { warehouse } from './warehouse';

function marker(color: string, width: number) {
  const mesh = new Mesh(new RingGeometry(.53, .53 + width, 36), new MeshBasicMaterial({ color, side: DoubleSide, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export default game({
  title: 'Sold As Seen', players: [1, 8], rules: market,
  color: '#e9af67', style: { letters: '#fff0ce', plate: '#2c4646', font: 'Lexend' },
  mood: { sun: ['#ffe0b4',2.45], sky: ['#efe3d9','#bd987b',1.0], direction: [-20,19,12],
    fog: ['#7b6962',.022], exposure: 1.2, zenith: false, lamps: [9,1.6,4] },
  cameraBack: 1.65,
  visible: (w, id) => w.state.guard < 0 || id === w.state.guard,
  inside: (x,z,pad) => Math.abs(x) > 8.7-pad || Math.abs(z) > 6.95-pad,
  winner: w => w.state.left ? 'The stock got away!' : 'The guard cleared the market!',
  scores: w => w.state.points,
  follow(w, seat) {
    if (seat === w.state.guard || w.state.guard < 0) return;
    const lot = w.state.lots[w.state.owners[seat]];
    return lot ? { x: lot.x, y: marketFloor(lot.x,lot.z) - .38, z: lot.z } : w.players[w.state.guard];
  },
  buttons: [{ label: (w, seat) => seat === w.state.guard ? 'Check' : w.state.owners[seat] >= 0 ? 'Rattle' : '', key: 'KeyE', action: { do: 'use' } }],
  prompt(w, seat) {
    const s = w.state, time = Math.max(0, Math.ceil(s.end - w.clock));
    const key = document.body.dataset.pad !== undefined ? 'X' : keyOf('KeyE').replace(/^Key/,'');
    const press = 'ontouchstart' in window ? 'Tap' : key;
    if (seat === s.guard) {
      const i = nearest(w);
      const action = i < 0 ? 'Find the moving stock' : press + ' · Check ' + titles[s.lots[i].kind];
      return (s.missUntil > w.clock ? 'Real stock! −5s' : action) + '  ·  ' + s.left + ' hidden  ·  ' + time + 's';
    }
    const item = s.lots[s.owners[seat]];
    if (!item) return 'Found! Watching the guard  ·  ' + time + 's';
    const wait = Math.max(0, Math.ceil(s.ready[seat] - w.clock));
    return 'You’re a ' + titles[item.kind] + '  ·  ' + (wait ? 'Stay still  ·  ' + s.points[seat] + (s.points[seat] === 1 ? ' pt' : ' pts') : press + ' · Rattle +1') + '  ·  ' + time + 's';
  },
  event(e, _me, sound) {
    sound.effect(e === 'rattle' ? 'plaza-creak' : e === 'sold' ? 'yell' : 'plaza-shut');
  },
  scene(scene) {
    warehouse(scene);
    const stock: ReturnType<typeof furniture>[] = [];
    const escapees = new Map<number,ReturnType<typeof shopper>>();
    const ring = marker('#ffe187',.052), echo = marker('#ffb456',.06);
    const torch = solid([shape(box(.12,.13,.28),metal,IRON),shape(box(.15,.16,.09),brass,IRON,{at:[0,0,.14]}),
      shape(box(.12,.13,.015),cream,GLOW,{at:[0,0,.195]})]);
    const light = new SpotLight('#fff0b0', 42, 8, .43, .57, 1.2);
    scene.add(ring,echo,torch,light,light.target);
    return (w, dt, seconds, seat) => {
      const s = w.state, guard = w.players[s.guard];
      if (!stock.length) {
        // Moving disguises stay visible when the camera follows their owner.
        for (const [i, lot] of s.lots.entries()) {
          const model = furniture(lot.kind, Math.floor(i/4) + lot.kind);
          stock.push(model);
          scene.add(model);
        }
      }
      const active = !!guard && !market.over(w);
      const selected = !active ? -1 : seat === s.guard ? nearest(w) : s.owners[seat];
      for (const [i, lot] of s.lots.entries()) {
        const model = stock[i];
        const first = !model.userData.placed;
        const blend = first ? 1 : 1-Math.exp(-dt*25);
        model.position.x += (lot.x-model.position.x)*blend;
        model.position.z += (lot.z-model.position.z)*blend;
        const floor = marketFloor(lot.x,lot.z);
        const age = Math.max(0,w.clock - (lot.checkedAt ?? w.clock));
        model.position.y = floor + .03;
        model.userData.placed = true;
        model.visible = true;
        const rattling = active && s.soundLot === i && s.soundUntil > w.clock;
        model.rotation.set(0,lot.turn,rattling ? Math.sin(seconds*27)*.085 : 0);
        if (lot.sold) {
          const fall = Math.min(1, age * 2.5);
          model.rotation.z = -1.48 * fall * fall + Math.sin(age*15)*Math.exp(-age*4)*.14;
          model.position.y += .23*fall;
          if (lot.found && age < 1.8) {
            let body = escapees.get(i);
            if (!body) { body = shopper(); escapees.set(i,body); scene.add(body); }
            body.visible = true;
            const leap = Math.min(1,age/.78);
            body.position.set(lot.x+age*.95,floor + .12 + Math.sin(leap*Math.PI)*1.5 + .14*Math.abs(Math.sin(age*13)),lot.z+.32*age);
            body.rotation.set(0,.6+age*3,-.2*Math.sin(age*12));
            body.scale.setScalar(Math.min(1,.35+age*5,(1.8-age)*3));
          } else if (escapees.has(i)) escapees.get(i)!.visible = false;
        } else if (escapees.has(i)) escapees.get(i)!.visible = false;
        if (selected === i) ring.position.set(lot.x,floor+.038,lot.z);
      }
      ring.visible = selected >= 0;
      echo.visible = active && s.soundUntil > w.clock && s.soundLot >= 0;
      if (echo.visible) {
        const lot=s.lots[s.soundLot];
        echo.position.set(lot.x,marketFloor(lot.x,lot.z)+.04,lot.z); echo.scale.setScalar(1 + (seconds*2 % 1)*2.2);
      }
      torch.visible = light.visible = active;
      if (active) {
        const dx=Math.sin(guard.yaw), dz=Math.cos(guard.yaw);
        torch.position.set(guard.x + dz*.27 + dx*.21,guard.y+1.04,guard.z - dx*.27 + dz*.21);
        torch.rotation.set(-.24,guard.yaw,0,'YXZ'); light.position.copy(torch.position);
        light.target.position.set(guard.x+dx*3,guard.y+.18,guard.z+dz*3);
      }
    };
  },
});
