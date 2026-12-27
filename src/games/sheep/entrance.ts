import { CanvasTexture, Group, Mesh, MeshBasicMaterial, RingGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3 } from 'three';
import { game } from '../game';
import { ball, shape, solid, surface } from '../../render/kit';
import { WORN } from '../../render/patterns';
import { animal, COLORS, enclosure } from './models';
import landscape from './landscape';
import { pen, ROUND, scores, sheep } from './rules';

export default game({
  title:'Fleece Heist', players:[1,8], rules:sheep,
  color:'#ceb16c', style:{letters:'#fff1cf',plate:'#344d43',font:'Lexend'},music:'plaza',
  mood:{direction:[-40,24,-28],sun:['#ffe0a4',3.2],sky:['#c0d2d5','#9c835c',1.1],fog:['#b7b8a2',.009],zenith:'#668eae',exposure:1.15,air:.012,saturation:1.02,contrast:1.07},
  scores,
  winner(w){const n=scores(w),best=Math.max(...n);return n.filter(v=>v===best).length>1?'A woolly draw!':n.indexOf(best);},
  prompt(w,me){
    const n=scores(w),ready=w.clock-w.state.calls[me]>=2.5;
    const p=w.players[me],ram=w.state.flock[0],nearRam=Math.hypot(p.x-ram.x,p.z-ram.z)<3.5;
    const hint=w.clock<8?'Whistle sheep to your flag':nearRam?'Ram = 5 · Mind the horns':ready?'Whistle & steal':'Catch your breath';
    return `${n[me]} penned · ${Math.max(0,Math.ceil(ROUND-w.clock))}s · ${hint}`;
  },
  buttons:[{label:'Whistle',key:'KeyE',action:{k:'whistle'}}],
  event(e,me,sound){if(e.k==='call')sound.effect('chime');else if(e.k==='butt')sound.effect('land');else if(e.id===me)sound.effect(e.k==='bell'?'chime':'jump');},
  scene(scene,signal){
    const coast=landscape();scene.add(coast.root);
    const guide=document.createElement('div');
    guide.style.cssText='position:fixed;z-index:4;pointer-events:none;transform:translate(-50%,-50%);padding:7px 12px;border:2px solid #ceb16c;border-radius:24px;background:#344d43;color:#fff1cf;font:bold 15px Lexend;white-space:nowrap';
    guide.textContent='↓ Your pen';document.body.append(guide);
    signal.addEventListener('abort',()=>guide.remove(),{once:true});
    const target=new Vector3();let begun=false;
    scene.onBeforeRender=(_renderer,_scene,camera)=>{
      if(!begun){guide.hidden=true;return;}
      const local=target.clone().applyMatrix4(camera.matrixWorldInverse),screen=target.clone().project(camera);
      const outside=local.z>0||Math.abs(screen.x)>.83||Math.abs(screen.y)>.7;
      guide.hidden=!outside;if(!outside)return;
      const dx=local.z>0?Math.max(-.6,Math.min(.6,local.x/Math.max(4,Math.abs(local.z))*.4)):screen.x,dy=local.z>0?1:-screen.y;
      const scale=1/Math.max(1,Math.abs(dx),Math.abs(dy));
      const x=innerWidth/2+dx*scale*(innerWidth/2-85),y=innerHeight/2+dy*scale*(innerHeight/2-165);
      guide.style.left=`${Math.max(85,Math.min(innerWidth-85,x))}px`;
      guide.style.top=`${Math.max(140,Math.min(innerHeight-155,y))}px`;
      guide.textContent=`${Math.abs(dx)>Math.abs(dy)?dx>0?'→':'←':dy>0?'↓':'↑'} Your pen`;
    };
    const flock=Array.from({length:19},(_,i)=>animal(!i));flock.forEach((s,i)=>{s.root.scale.setScalar(i?.94+(i%5)*.025:1.08);scene.add(s.root);});
    const pens=Array.from({length:8},(_,i)=>enclosure(COLORS[i]));pens.forEach(p=>scene.add(p));
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
    const ink=canvas.getContext('2d')!;ink.fillStyle='#344d43';ink.beginPath();ink.roundRect(2,2,252,60,28);ink.fill();
    ink.strokeStyle='#ceb16c';ink.lineWidth=4;ink.stroke();ink.fillStyle='#fff1cf';ink.font='bold 32px Lexend';ink.textAlign='center';ink.fillText('Your pen',128,44);
    const destination=new Sprite(new SpriteMaterial({map:new CanvasTexture(canvas),depthTest:false}));destination.scale.set(1.8,.45,1);scene.add(destination);
    // A floating label cannot hide a person or obstruct the shared camera.
    destination.raycast=()=>{};
    const calls=Array.from({length:8},(_,i)=>{
      const wave=new Mesh(new RingGeometry(.94,1,48),new MeshBasicMaterial({color:COLORS[i],transparent:true,opacity:0,depthWrite:false}));
      wave.rotation.x=-Math.PI/2;wave.position.y=.035;scene.add(wave);return wave;
    });
    const markers=COLORS.map(color=>{
      const marker=new Group();marker.add(solid([shape(new TorusGeometry(.2,.035,6,16),color,WORN,{turn:[Math.PI/2,0,0]})],surface));return marker;
    });
    const collars=flock.map(()=>{
      const collar=solid([shape(ball(.12,8),'#b9a16a',WORN,{at:[0,.53,.61],size:[.7,1,.7]})],surface);return collar;
    });flock.forEach((s,i)=>s.root.add(collars[i]));
    return(w,dt,seconds,me,people)=>{
      coast.update(seconds);
      const home=pen(me,w.players.length);begun=w.clock>0&&w.clock<ROUND;target.set(home.x,2.8,home.z);destination.visible=begun;destination.position.copy(target);
      pens.forEach((p,i)=>{p.visible=i<w.players.length;const home=pen(i,w.players.length);p.position.set(home.x,0,home.z);p.rotation.y=home.angle+Math.PI;});
      people.forEach((hold,i)=>{if(!markers[i].parent)hold.head.add(markers[i]);markers[i].position.y=.22;});
      flock.forEach((s,i)=>{
        const f=w.state.flock[i],speed=Math.hypot(f.vx,f.vz),idle=!w.clock;
        const x=f.x+(idle?Math.sin(seconds*.5+i)*.12+(f.x>0?1.2:-1.2):0),z=f.z-(idle?3:0);
        s.root.position.x+=(x-s.root.position.x)*Math.min(1,dt*16);s.root.position.z+=(z-s.root.position.z)*Math.min(1,dt*16);
        const yaw=speed>.1?Math.atan2(f.vx,f.vz):idle?Math.sin(i*2.4+seconds*.2)*1.3:s.root.rotation.y;
        s.root.rotation.y+=Math.atan2(Math.sin(yaw-s.root.rotation.y),Math.cos(yaw-s.root.rotation.y))*Math.min(1,dt*9);
        const gait=Math.sin(seconds*(speed*3+2)+i*2),bounce=Math.abs(gait)*Math.min(.085,speed*.02);
        s.body.position.y=bounce;s.front.rotation.x=gait*Math.min(.55,speed*.15);s.back.rotation.x=-s.front.rotation.x;
        const owner=f.owner>=0?f.owner:f.lead;
        collars[i].visible=owner>=0;
        if(owner>=0){const colors=collars[i].geometry.attributes.color;const color=markers[owner].children[0] as Mesh;const c=color.geometry.attributes.color;for(let k=0;k<colors.count;k++)colors.setXYZ(k,c.getX(0),c.getY(0),c.getZ(0));colors.needsUpdate=true;}
        if(!i&&w.clock<w.state.charge)s.root.rotation.x=-.22;else s.root.rotation.x=0;
      });
      calls.forEach((ring,i)=>{
        const p=w.players[i],age=w.clock-w.state.calls[i];ring.visible=!!p&&age>=0&&age<.8;
        if(!p||!ring.visible)return;
        ring.position.set(p.x,.035,p.z);ring.scale.setScalar(.3+age*6);ring.material.opacity=(1-age/.8)*.7;
      });
    };
  },
});
