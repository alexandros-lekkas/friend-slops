import { Group, Mesh, MeshBasicMaterial, RingGeometry, TorusGeometry, Vector3 } from 'three';
import { game } from '../game';
import { ball, shape, solid, surface } from '../../render/kit';
import { WORN } from '../../render/patterns';
import { animal, COLORS, enclosure } from './models';
import landscape from './landscape';
import { height } from './terrain';
import './sheep.css';
import { pen, ROUND, scores, sheep } from './rules';

export default game({
  title:'Fleece Heist', players:[1,8], rules:sheep,
  color:'#ceb16c', style:{letters:'#fff1cf',plate:'#344d43',font:'Lexend'},music:'plaza',
  mood:{direction:[-40,24,-28],sun:['#ffe0a4',3.2],sky:['#c0d2d5','#9c835c',1.1],fog:['#b7b8a2',.009],zenith:'#668eae',exposure:1.15,air:.012,saturation:1.02,contrast:1.07},
  scores,
  winner(w){const n=scores(w),best=Math.max(...n);return n.filter(v=>v===best).length>1?'A woolly draw!':n.indexOf(best);},
  pose(_id,_count,p){p.y+=height(p.x,p.z);},
  follow(w,seat){const p=w.players[seat];return p?{x:p.x,y:p.y+height(p.x,p.z),z:p.z}:undefined;},
  buttons:[{label:'Whistle',key:'KeyE',action:{k:'whistle'}},{label:'Gate',key:'KeyF',action:{k:'gate'}}],
  event(e,me,sound){
    if(e.k==='bleat')sound.effect('sheep-bleat',{take:e.id%4,rate:e.id? .92+(e.id%5)*.06:.68,gain:.65});
    else if(e.k==='call')sound.effect('chime');
    else if(e.k==='butt')sound.effect('land');
    else if(e.k==='gate')sound.effect('jump',{rate:.65,gain:.4});
    else if(e.id===me)sound.effect(e.k==='bell'?'chime':'jump');
  },
  scene(scene,signal){
    const coast=landscape();scene.add(coast.root);
    const guide=document.createElement('div');
    guide.className='sheep-guide';
    guide.textContent='↓';document.body.append(guide);
    const hud=document.createElement('div');hud.className='sheep-score';
    const timer=document.createElement('b');hud.append(timer);
    const counts=COLORS.map(color=>{const item=document.createElement('span');item.style.color=color;item.innerHTML='<svg viewBox="0 0 32 24" aria-hidden="true"><path fill="currentColor" d="M7 5Q7 0 12 3Q16-1 20 3Q25 1 26 6L31 8L30 14L26 14L25 22H22L21 17H11L10 22H7L6 16Q0 15 2 10Q0 5 7 5"/></svg><b>0</b>';hud.append(item);return item;});document.body.append(hud);
    signal.addEventListener('abort',()=>{guide.remove();hud.remove();},{once:true});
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
      guide.textContent=`${Math.abs(dx)>Math.abs(dy)?dx>0?'→':'←':dy>0?'↓':'↑'}`;
    };
    const flock=Array.from({length:19},(_,i)=>animal(!i));flock.forEach((s,i)=>{s.root.scale.setScalar(i?.94+(i%5)*.025:1.08);scene.add(s.root);});
    const pens=Array.from({length:8},(_,i)=>enclosure(COLORS[i]));pens.forEach(p=>scene.add(p.root));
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
      const home=pen(me,w.players.length);begun=w.clock>0&&w.clock<ROUND;target.set(home.x,height(home.x,home.z)+2.8,home.z);
      guide.style.color=COLORS[me];hud.hidden=!begun;
      timer.textContent=`${Math.max(0,Math.ceil(ROUND-w.clock))}`;
      const points=scores(w);counts.forEach((item,i)=>{item.hidden=i>=w.players.length;item.lastElementChild!.textContent=String(points[i]??0);item.title=`${i===me?'You':`Friend ${i+1}`}: ${points[i]??0}`;});
      pens.forEach((p,i)=>{p.root.visible=i<w.players.length;const home=pen(i,w.players.length);p.root.position.set(home.x,height(home.x,home.z),home.z);p.root.rotation.y=home.angle+Math.PI;
        p.gate.rotation.y+=((w.state.gates[i]?-1.45:0)-p.gate.rotation.y)*Math.min(1,dt*9);
      });
      people.forEach((hold,i)=>{if(!markers[i].parent)hold.head.add(markers[i]);markers[i].position.y=.22;});
      flock.forEach((s,i)=>{
        const f=w.state.flock[i],speed=Math.hypot(f.vx,f.vz),idle=!w.clock;
        const x=f.x+(idle?Math.sin(seconds*.5+i)*.12+(f.x>0?1.2:-1.2):0),z=f.z-(idle?3:0);
        s.root.position.x+=(x-s.root.position.x)*Math.min(1,dt*16);s.root.position.z+=(z-s.root.position.z)*Math.min(1,dt*16);
        const yaw=speed>.1?Math.atan2(f.vx,f.vz):idle?Math.sin(i*2.4+seconds*.2)*1.3:s.root.rotation.y;
        s.root.rotation.y+=Math.atan2(Math.sin(yaw-s.root.rotation.y),Math.cos(yaw-s.root.rotation.y))*Math.min(1,dt*9);
        s.root.position.y=height(s.root.position.x,s.root.position.z);
        const pawing=!i&&w.clock<w.state.windup;
        if(pawing)s.root.rotation.y=Math.atan2(w.state.aim.x,w.state.aim.z);
        const gait=Math.sin(seconds*(speed*3+2)+i*2),bounce=Math.abs(gait)*Math.min(.085,speed*.02);
        const hop=w.clock<f.joy?Math.abs(Math.sin(seconds*11+i))*.24:0;
        s.body.position.y=f.sitting?-.27:bounce+hop;
        s.head.position.y=s.body.position.y;
        s.front.rotation.x=pawing?Math.sin(seconds*24)*.65:f.sitting?1.2:gait*Math.min(.55,speed*.15);
        s.back.rotation.x=f.sitting?-1.2:-s.front.rotation.x;
        s.body.rotation.z=w.clock<f.panic?Math.sin(seconds*24)*.12:0;
        const leader=w.players[f.lead];
        const look=leader?Math.atan2(leader.x-f.x,leader.z-f.z)-s.root.rotation.y:0;
        const turn=Math.max(-.8,Math.min(.8,Math.atan2(Math.sin(look),Math.cos(look))));
        s.head.rotation.y+=(turn-s.head.rotation.y)*Math.min(1,dt*12);
        const owner=f.owner>=0?f.owner:f.lead;
        collars[i].visible=owner>=0;
        if(owner>=0){const colors=collars[i].geometry.attributes.color;const color=markers[owner].children[0] as Mesh;const c=color.geometry.attributes.color;for(let k=0;k<colors.count;k++)colors.setXYZ(k,c.getX(0),c.getY(0),c.getZ(0));colors.needsUpdate=true;}
        if(!i&&w.clock<w.state.charge)s.root.rotation.x=pawing?.12:-.22;else s.root.rotation.x=0;
      });
      calls.forEach((ring,i)=>{
        const p=w.players[i],age=w.clock-w.state.calls[i];ring.visible=!!p&&age>=0&&age<.8;
        if(!p||!ring.visible)return;
        ring.position.set(p.x,height(p.x,p.z)+.04,p.z);ring.scale.setScalar(.3+age*6);ring.material.opacity=(1-age/.8)*.7;
      });
    };
  },
});
