import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, TorusGeometry, SRGBColorSpace } from 'three';
import { shape, solid, surface, tube } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { SMOOTH, CANVAS, GLOW, IRON, PLANKS, STONE } from '../../render/patterns';
import { brass, cream, furniture, metal, plank, timber } from './models';

function sign(words: string, ink: string, paper: string, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  const print = () => {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, 768, 144);
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(10, 10, 748, 124);
    ctx.fillStyle = ink; ctx.font = '700 83px Lexend, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(words, 384, 101, 708);
    map.needsUpdate = true;
  };
  print();
  if (!document.fonts.check('700 83px Lexend')) void document.fonts.load('700 83px Lexend').then(print);
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map }));
}

export function warehouse(scene: LitScene) {
  const parts = [plank(0,-.15,0,20,.30,17,'#877b70',STONE),
    plank(0,2.95,-7.65,19,5.9,.4,'#bf9c79',SMOOTH),
    plank(0,5.8,0,20,.18,16,'#584f4a',PLANKS)];
  for (const side of [-1,1]) {
    parts.push(plank(side*9.2,2.85,0,.35,5.7,16,'#bf9c79',SMOOTH),
      plank(side*9, .7, 0,.25,1.4,16,'#d0c1a7',SMOOTH));
  }
  parts.push(plank(0,2.85,7.65,19,5.7,.35,'#bf9c79',SMOOTH));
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
  // Glazed dado with visible grout, folded runners and enamel advertisements.
  for (const side of [-1,1]) {
    for (let row=0;row<3;row++) for (let i=0;i<19;i++) {
      parts.push(plank(side*8.84,.24+row*.46,(i-9)*.82,.06,.435,.79,
        row===2 ? '#517877' : ['#768c86','#84978c','#8e9b8d'][(i+row)%3],SMOOTH));
    }
    for (const [n,z] of [-4.7,.3,4.6].entries()) {
      const board=sign(['AUCTION  •  8PM','RUG REPAIRS','FRESH ESTATES'][n],cream,['#3f6a68','#ac6047','#546c81'][n],2.2,1.12);
      board.position.set(side*8.94,2.48,z); board.rotation.y=-side*Math.PI/2; scene.add(board);
      for(let k=0;k<5;k++) parts.push(plank(side*8.15,.12+.17*k,z,1.0,.16,1.9-k*.06,k%2 ? '#b17653' : '#6b7c73',CANVAS));
    }
  }
  // Bicycles hang above the auction stalls. Rims, spokes, frame and saddle read in silhouette.
  for (const side of [-1,1]) {
    const z=side*7.1;
    for(const cx of [-4.4,4.4]) {
      for(const dx of [-.67,.67]) {
        parts.push(shape(new TorusGeometry(.42,.045,6,24),metal,IRON,{at:[cx+dx,4.34,z]}));
        for(let i=0;i<4;i++) parts.push(plank(cx+dx,4.34,z,.018,.81,.018,cream,IRON,i*Math.PI/4));
      }
      for(const [x,y,tilt,len] of [[-.43,4.57,-.77,.67],[.01,4.57,.69,.66],[.34,4.57,-.89,.77],[.57,4.68,.27,.79],[0,4.83,1.57,.73]]) {
        parts.push(plank(cx+x,y,z-.04*side,.068,len,.065,'#984f37',IRON,tilt));
      }
      parts.push(plank(cx-.26,4.93,z,.37,.09,.12,metal),plank(cx+.45,5.02,z,.25,.06,.11,metal));
    }
    parts.push(shape(tube(.51,.51,.09,36),metal,SMOOTH,{at:[0,4.46,z],turn:[Math.PI/2,0,0]}),
      shape(tube(.44,.44,.10,36),cream,SMOOTH,{at:[0,4.46,z-side*.035],turn:[Math.PI/2,0,0]}));
    for(let n=0;n<12;n++) parts.push(plank(Math.sin(n*Math.PI/6)*.36,4.46+Math.cos(n*Math.PI/6)*.36,z-side*.10,.032,.075,.018,metal,IRON,-n*Math.PI/6));
    parts.push(plank(.08,4.55,z-side*.12,.04,.28,.023,metal,IRON,-.72),plank(-.13,4.47,z-side*.13,.29,.039,.022,metal,IRON,-.12));
  }
  // Loading stairs terminate on a shelving gallery with lit cubbies underneath.
  const left=-6.82;
  for(let i=0;i<8;i++) {
    const h=(i+1)*.16, z=-3.4+i*.4;
    parts.push(plank(left,h/2,z,4.04,h,.4,timber),plank(left,h-.022,z-.18,4.04,.042,.05,brass,IRON));
  }
  parts.push(plank(left,1.20,2.85,4.04,.16,6.5,timber));
  for(let i=0;i<5;i++) {
    const z=-.31+i*1.53;
    parts.push(plank(-4.89,.59,z,.135,1.16,.14,metal,IRON),plank(left,.35,z,3.6,.11,.94,cream));
    const box=furniture(i%2?3:4,i); box.position.set(-5.25,.405,z); box.scale.setScalar(.74);scene.add(box);
    parts.push(plank(-8.6,1.73,z,.09,.91,.09,brass,IRON));
  }
  parts.push(plank(-8.6,2.18,2.85,.10,.10,6.6,brass,IRON));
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
