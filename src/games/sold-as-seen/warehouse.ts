import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { solid, surface } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { BRICKS, CANVAS, GLOW, IRON, PLANKS, STONE } from '../../render/patterns';
import { brass, cream, furniture, metal, plank, timber } from './models';

function sign(words: string, ink: string, paper: string, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 768, 144);
  ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(10, 10, 748, 124);
  ctx.fillStyle = ink; ctx.font = 'bold 83px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(words, 384, 101, 708);
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map }));
}

export function warehouse(scene: LitScene) {
  const parts = [plank(0,-.15,0,20,.30,17,'#877b70',STONE),
    plank(0,2.95,-7.65,19,5.9,.4,'#9c694f',BRICKS),
    plank(0,5.8,0,20,.18,16,'#584f4a',PLANKS)];
  for (const side of [-1,1]) {
    parts.push(plank(side*9.2,2.85,0,.35,5.7,16,'#9c694f',BRICKS),
      plank(side*9, .65, 0,.25,1.3,16,metal,IRON));
  }
  parts.push(plank(0,2.85,7.65,19,5.7,.35,'#9c694f',BRICKS));
  for (const z of [-6.9,-2.4,2.2,6.8]) {
    parts.push(plank(0,5.08,z,18.5,.18,.19,metal,IRON),plank(0,5.59,z,18.5,.13,.16,metal,IRON));
    for(let i=0;i<14;i++) parts.push(plank((i-6.5)*1.3,5.33,z,1.41,.075,.11,metal,IRON,i%2 ? .38 : -.38));
    for (const x of [-8.78,8.78]) parts.push(plank(x,2.65,z,.24,5.3,.26,metal,IRON));
    for (const x of [-4,4]) parts.push(plank(x,4.92,z,1.85,.12,.32,metal,IRON),plank(x,4.84,z,1.72,.04,.23,cream,GLOW));
  }
  for (const wall of [-1,1]) {
    const z = 7.34*wall;
    for (let i=0;i<15;i++) {
      const x=(i-7)*1.12;
      parts.push(plank(x,3.53,z,1.05,1.02,.15,i%4 ? '#d7b68d' : '#d89979',GLOW),
        plank(x,3.54,z-.12*wall,1.07,.045,.035,metal,IRON),plank(x,3.54,z-.12*wall,.048,1.06,.035,metal,IRON));
    }
    for (const [index,x] of [-5.6,0,5.6].entries()) {
      const tint = ['#496f6b','#9a4d3a','#8e724e'][index];
      parts.push(plank(x,.55,z-.4*wall,4.6,1.10,.98,timber),plank(x,1.12,z-.45*wall,4.8,.12,1.12,cream));
      for(let i=0;i<10;i++) parts.push(plank(x+(i-4.5)*.49,2.48,z-.45*wall,.49,.24,1.42,i%2 ? cream : tint,CANVAS));
      for(const side of [-1,1]) parts.push(plank(x+side*2.2,1.78,z-.43*wall,.08,1.4,.08,brass,IRON));
      const board = sign(['HOUSEWARES','NIGHT MARKET','ODDMENTS'][index],cream,tint,3.7,.6);
      board.position.set(x,2.82,z-.65*wall); if(wall>0) board.rotation.y=Math.PI;
      scene.add(board);
      for (let i=0;i<5;i++) {
        const item=furniture((i+index)%4,(i+index)%4);
        item.scale.setScalar(.61 + .1*(i%2)); item.rotation.y = i*.65;
        item.position.set(x+(i-2)*.82,1.18,z-.48*wall); scene.add(item);
      }
    }
  }
  // A border woven into each vendor's floor rug.
  for(const x of [-4.3,4.3]) for(const z of [-2.1,2.1]) {
    const c = (x*z>0) ? '#875041' : '#4c706c';
    parts.push(plank(x,.008,z,6.7,.014,3.42,c,CANVAS));
    for(const side of [-1,1]) {
      parts.push(plank(x,.02,z+side*1.53,6.48,.008,.07,'#c49767',CANVAS),plank(x+side*3.15,.02,z,.065,.008,3.1,'#c49767',CANVAS));
      for(let i=0;i<23;i++) parts.push(plank(x+(i-11)*.29,.01,z+side*1.76,.11,.012,.16,'#c2a57e',CANVAS));
    }
  }
  const building=solid(parts,surface);
  building.castShadow=false;
  scene.add(building);
  for (const [i, lamp] of scene.lights.entries()) {
    lamp.position.set(i%2 ? 4 : -4,3.7,i<2 ? -3 : 3);
    lamp.color.set('#ffc893'); lamp.intensity=9;
  }
}
