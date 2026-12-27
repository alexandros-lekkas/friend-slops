import {bodyLean,leaning,hubHeight} from './car-lean.js';
import {nickname,FLAG,lie} from './peer-room.js';
import {friends} from './address.js';
import {friendFigure} from './friend-figure.js';
import {attachCarContact} from './car-contact.js';
import {remoteCars} from './remote-cars.js';
import {roomChecks} from './room-checks.js';
import {roomShow} from './room-show.js';
import {roomLooks,paintRoom,wireLook,cleanLook} from './car-look.js';
import {ROOM_PAINTS} from './z4-paints.js';
import {rude} from './rude.js';
import {uiIcon} from './ui-icons.js';
import {setText} from './set-text.js';

// Styles: tiles with cockpit (docs/interface.md), from the tokens in Tools/interface.js.
// Selectors repeat #trial to outrank trial.js and interface.js. Desktop placement under D
// (the left column every list screen shares); phones keep the flow with pixel floors.
const S='#trial#trial#trial',D='html:not([data-touch]) '+S,T='html[data-touch] '+S;
const NUM='font-family:var(--t-num);font-weight:var(--t-numw);font-style:normal;letter-spacing:0';
// Rows without boxes on the screen's own dark side; nothing blurs over the moving picture.
const CSS=`
#trial #trial-rooms{--e:63rem}
${D} #trial-rooms{left:0;right:0;background:var(--t-field)}
${D} #trial-rooms .room-body{position:absolute;left:calc(var(--t-s6) - 1.2rem);top:10.4rem;width:44rem}
${S} #trial-rooms .room-body>section#peer-lobby{box-sizing:border-box;padding:0;background:none}
/* One column: your name, the one next step across it, then the rest in pairs. */
${S} #trial-rooms .tower{position:relative;inset:auto;width:auto;margin:0;padding:0;background:none;box-shadow:none;clip-path:none}
${S} #trial-rooms section>.tower{display:flex;flex-flow:row wrap;gap:.4rem}
${S} #trial-rooms section>.tower .item>.ico{display:none}
${S} #trial-rooms section>.tower .item{flex:1 1 40%;min-width:0;width:auto;height:5rem;margin:0;padding:0 1.2rem;flex-direction:row;align-items:center;justify-content:flex-start;order:2}
${S} #trial-rooms section>.tower .item:not(:focus){background:none;box-shadow:none}
${S} #trial-rooms section>.tower .item.big{flex-basis:100%;height:6.4rem;margin:.4rem 0;order:1}
${S} #trial-rooms section>.tower .item.big:not(:focus){background:var(--t-segbg)}
${S} #trial-rooms section>.tower .item.last{order:3}
${S} #trial-rooms .tower .item .lab,${S} #trial-rooms .tower .item:is(:focus,:focus-within) .lab{font-size:var(--t-f4);line-height:1.1;white-space:nowrap}
${S} #trial-rooms .tower .item.big .lab,${S} #trial-rooms .tower .item.big:is(:focus,:focus-within) .lab{font-size:var(--t-f3)}
${S} #peer-lobby:not(.pairs)>.tower .item:not(.big){flex-basis:0}
${S} #trial-rooms .tower .item.sel:not(:focus){background:var(--t-segbg)}
${S} #trial-rooms .tower .item:disabled{opacity:1}
${S} #trial-rooms .tower .item:disabled>*{opacity:.4}
/* Back is the Esc/B prompt on desktop, a tile on touch. */
${D} #trial-rooms .room-body>.tower{display:none}
${T} #trial-rooms .room-body>.tower{display:flex;margin-top:12px}
${T} #trial-rooms .room-body>.tower .item{flex-direction:row;align-items:center;justify-content:flex-start;gap:10px;width:auto;height:44px;padding:0 16px}
${T} #trial-rooms .room-body>.tower .item .ico{position:static;font-size:20px}
/* The room code, the status line and the privacy note. */
${S} #peer-key{display:block;margin:0 0 .4rem;padding:.8rem 1.2rem;${NUM};font-size:var(--t-f1);line-height:1;letter-spacing:.08em;color:#fff}
${S} #peer-key.wait{display:flex;align-items:center;height:7.2rem;box-sizing:border-box;font:600 var(--t-f3)/1 var(--t-ui);letter-spacing:var(--t-tls);text-transform:uppercase;color:var(--t-tx2)}
${T} #peer-key.wait{height:40px}
${S} #peer-status{display:block;margin:1.2rem 0 0 1.2rem;font:500 var(--t-f4)/1.35 var(--t-ui);font-style:normal;text-transform:none;letter-spacing:0}
${S} #peer-status{color:var(--t-tfg)}
${S} #peer-status:empty{display:none}
/* Drivers and open rooms: rows at the foot of the same panel, so the cars stay in view. More than four drivers stand in two columns. */
${S} #peer-drivers{margin-top:.8rem;max-height:27rem;overflow:auto;scrollbar-width:none}
${S} #peer-drivers.many{display:grid;grid-template-columns:1fr 1fr}
${S} #peer-drivers.many div>span:last-child{padding-left:.8rem}
${S} #peer-drivers.many .state{grid-column:1/-1}
${S} #peer-drivers:not(:empty){box-shadow:inset 0 1px var(--t-line)}
${S} #peer-drivers:empty{display:none}
${S} #peer-drivers div{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;width:100%;height:4.4rem;margin:0;padding:0 1.2rem;
 border:0;border-radius:0;clip-path:none;background:none;box-shadow:none;font:600 var(--t-f4)/1 var(--t-ui);font-style:normal;letter-spacing:0;text-transform:none;color:var(--t-tx);animation:none}
${S} #peer-drivers div>.nm{margin-left:0;font:inherit;letter-spacing:inherit;color:inherit;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${S} #peer-drivers div:first-child{box-shadow:none}
/* The panel's head line: what the room waits for and how full it is; browse messages use it too. */
${S} #peer-drivers .state{display:flex;align-items:center;height:4.4rem;padding:0 1.2rem;font:500 var(--t-f5)/1 var(--t-ui);letter-spacing:0;color:var(--t-tx2)}
${S} #peer-drivers .state .n{margin-left:auto;${NUM};font-size:var(--t-f5)}
${S} #peer-drivers .state span:first-child{margin-left:0}
${S} #peer-drivers .state::before{content:none}
${S} #peer-drivers div::before{content:"";flex:none;width:1.6rem;height:1.6rem;margin-right:1.4rem;border-radius:50%;background:var(--paint);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28);transform:none}
${S} #peer-drivers span{margin-left:auto;font:500 var(--t-f5)/1 var(--t-ui);color:var(--t-tx2)}
${S} #peer-drivers span.live{color:#fff}
${S} #peer-drivers span.t{${NUM};font-size:var(--t-f4);color:var(--t-tx)}
${S} #peer-drivers .you{margin-left:.8rem;font-style:normal;font-weight:500;font-size:var(--t-f5);color:var(--t-tx2)}
${S} #peer-drivers div.away{opacity:.5}
${S} #peer-drivers span.flagged::after{content:"?";display:inline-grid;place-items:center;margin-left:.6rem;width:1.8rem;height:1.8rem;border-radius:50%;
 box-shadow:inset 0 0 0 1px rgba(255,255,255,.6);color:#fff;font:700 1.2rem/1 var(--t-ui);vertical-align:.1em}
/* In the race: the nearest driver and the gap, a HUD chip edged in their paint. */
#peer-gap:not(:empty){position:absolute;right:4rem;top:30%;padding:1rem 1.6rem;border:0;border-left:.4rem solid;border-radius:var(--t-hr);background:var(--t-hud);
 box-shadow:var(--t-tb);${NUM};font-size:2.4rem;line-height:1;color:#fff}
/* Phones: under the timer, clear of the camera, pause and horn buttons. */
html[data-touch] #trial #peer-gap:not(:empty){top:calc(54px + env(safe-area-inset-top));right:auto;left:50%;translate:-50% 0;padding:6px 10px;font-size:15px;border-left-width:3px}
/* Phones: one scrolling column; in landscape it takes the left half and the cars stay in view on the right. */
${T} #trial-rooms .room-body{position:relative;inset:auto;width:100%}
${T} #trial-rooms :is(.tower,.item){max-width:100%}
${T} #trial-rooms{background:var(--t-field)}
${T} #trial-rooms .room-body>section{margin-left:-10px}
${T} #trial-rooms section>.tower{gap:4px 8px}
${T} #trial-rooms section>.tower .item{height:44px;min-height:44px;padding:0 10px}
${T} #trial-rooms section>.tower .item.big{height:52px}
${T} #peer-drivers div{height:34px;padding:0 10px}
${T} #peer-drivers div::before{width:11px;height:11px;margin-right:9px}
${T} #peer-key{padding:4px 10px}
${T} #peer-status{font-size:var(--t-f5);margin:8px 0 0 10px}
@media(min-aspect-ratio:5/4){
 ${T} #trial-rooms .room-body>:is(#peer-lobby,.tower,#peer-status){width:calc(50% - 6px)}
 ${T} #peer-drivers{max-height:none}
}
@media(orientation:portrait){${T} #trial-rooms{background:linear-gradient(rgba(8,9,11,.7),transparent 24%,rgba(8,9,11,.8) 46%,rgba(8,9,11,.93) 64%)}${T} #trial-rooms .room-body{margin-top:auto}}
@media(max-aspect-ratio:5/4){
 #trial #trial-rooms{overflow:auto}
 #trial-rooms .room-body{padding-bottom:8rem}
 ${S} #peer-drivers{width:100%;max-height:none;margin-top:10px}
}
`;

// A finishing time as the game shows it: 5:31.402.
const laptime=t=>{const m=Math.floor(t/60),r=t-m*60;return m+':'+(r<10?'0':'')+r.toFixed(3);};

// Garage lane: `look` (Tools/car-look.js carLook) dresses rival copies and
// the player's car; `profile` (Tools/profile.js) gives the chosen look and name.
export function installRooms({trial,scene,exterior,T,look:style,profile}){
  // The room is Friend Slops' own and always there; a race in it is a meeting (../../room.ts). Without one the game is played alone.
  const board=friends?.room??null,at=()=>board?.meeting?board:null;
  const drive=trial.game.drive,course=window.course;
  const panel=trial.roomPanel;
  const el=id=>panel.querySelector('#peer-'+id);
  const status=text=>{el('status').textContent=text;};
  const button=(id,art,label)=>trial.roomWord(id,art,label);
  panel.insertAdjacentHTML('beforeend',`<style>${CSS}</style>
  <div class="room-body sheet">
    <section id="peer-lobby">
      <strong id="peer-key"></strong>
      <nav class="tower">${button('action','check','Ready')}${button('watch','eye','Watch')}${button('retire','close','Retire')}${button('mode','ghost','Ghosts')}${button('next','start','Next game')}${button('copy','link','Invite')}${button('mic','mic','Mic')}${button('leave','exit','Plaza')}</nav>
      <div id="peer-drivers"></div>
    </section>
    <nav class="tower">${button('close','back','Back')}</nav>
    <div id="peer-status" role="status"></div>
  </div>`);
  // Icons that change with the room's state (Tools/ui-icons.js).
  const setArt=(id,name)=>{const b=el(id);if(b.dataset.art!==name){b.dataset.art=name;b.querySelector('.ico').innerHTML=uiIcon(name);}};
  const gapLabel=document.createElement('div');
  gapLabel.id='peer-gap';document.getElementById('trial-hud').append(gapLabel);
  // The host's choice, kept in this browser.
  const PREFS='athens.rooms.v1';
  let contactMode=(()=>{try{return JSON.parse(localStorage.getItem(PREFS)||'{}')?.contact===true;}catch{return false;}})();
  const keep=()=>{try{localStorage.setItem(PREFS,JSON.stringify({contact:contactMode}));}catch{}};
  // `room`: the race's room while one is on. Read anew at every change (render) and before every frame.
  let room=at(),stubFeed;
  const cars=new Map(),tracks=remoteCars();
  const checks=course?roomChecks({start:course.start,finish:course.finish}):null;
  // Spectating, the podium, reactions and the horn (Tools/room-show.js).
  const show=roomShow({panel,trial,T,tracks,room:()=>room,cars:()=>cars,course,render:()=>render(),swatch:p=>p?lookOf(p).swatch:ROOM_PAINTS[0].hex});
  // Room clock at the last drawn frame, advanced per physics step for contact.
  // carHits (debug): car hits this car took, seen here or reported by the other browser.
  let clock=0,carHits=0;
  const racing=()=>!!room?.round&&!room.spectator&&(trial.state==='running'||trial.state==='countdown'||trial.state==='paused');
  const contact=attachCarContact(drive,{
    enabled:()=>!!room?.contact&&racing()&&trial.state!=='paused',
    others(step){
      clock+=step*1000;
      const list=[];
      for(const player of room.players){
        if(player.id===room.id||player.away||player.time||player.retired)continue;
        const p=tracks.at(player.id,clock);
        if(!p)continue;
        // Remote velocities come from the network: never faster than the car can go.
        const v=Math.hypot(p.vx,p.vy),k=v>85?85/v:1;
        list.push({id:player.id,x:p.x,y:p.y,yaw:p.yaw,vx:p.vx*k,vy:p.vy*k,w:Math.max(-6,Math.min(6,p.w)),
          solid:solidCar(player,p),share:.5});
      }
      return list;
    },
    hit(h,o){
      // Sound, shake and rumble come from the car's impact record. No time charge, no damage.
      const dv=Math.hypot(h.dvx,h.dvy);
      if(h.speed>.5)carHits++;
      if((h.speed>.6||dv>.3)&&drive.world)drive.world.impact(drive,'car',dv,h.px,h.py,drive.pose().z+.45,'car');
    },
    send:(id,dvx,dvy)=>room?.sendHit(id,dvx,dvy)
  });
  // A car you can hit: fresh packets, not ghosting after a reset or tow, not paused
  // (a paused car would be a wall nobody can move), not finished or retired.
  const solidCar=(player,p)=>p.solid&&!p.jumped&&!(p.flags&(FLAG.ghost|FLAG.paused))&&!player.time&&!player.retired;
  // In the air it can lie on its side or its roof. Turned round to fit, it still flies the same way.
  function tumbling(p){
    const q=lie(p),way=Math.cos(q.yaw-p.yaw)<0?-1:1;
    return {...p,z:q.z,yaw:q.yaw,pitch:q.pitch,groundRoll:q.roll,speed:way*(p.speed||0),lateral:way*(p.lateral||0)};
  }
  // The other driver's browser saw a hit this one missed: take the opposite kick now.
  function struck(from,dvx,dvy){
    const sender=room?.players.find(p=>p.id===from),near=sender&&tracks.at(from,room.now());
    if(trial.state==='paused'||!sender||sender.time||sender.retired||!contact.struck(from,dvx,dvy,near))return;
    // Under lag the rammed car usually learns of a hit this way, not from its own overlap: count both.
    carHits++;
    const pose=drive.pose();
    drive.world?.impact(drive,'car',Math.hypot(dvx,dvy),pose.x,pose.y,pose.z+.45,'car');
  }
  const body=new Set(),trim=new Map();
  // Each driver's car by id: their own look, or the host's distinct paint (Tools/car-look.js roomLooks).
  let looks=new Map();
  // Before the roster is read: the room paint of the driver's slot, in its own finish.
  const lookOf=p=>looks.get(p.id)??fallback(p);
  const fallback=p=>{const paint=(ROOM_PAINTS[p.paint]??ROOM_PAINTS[0]);return {look:cleanLook({paint:paint.id}),paint:paint.id,swatch:paint.hex,own:false};};
  const signature=p=>{const e=lookOf(p);return e.swatch+(e.own?'':'r')+JSON.stringify(e.look);};
  exterior.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=false;
    for(const m of [o.material].flat())if(m.name==='Z4_CarbonBlack')body.add(m);
  });
  // The body's own probe reflection, for every rival's paint.
  const probe=[...body][0]?.envMap??null;
  function rival(player){
    const car=exterior.clone(true),entry=lookOf(player);
    // The same physical paint as the player's car (Tools/car-look.js paintRoom):
    // the driver's BMW paint in its own finish, clearcoat and probe reflection.
    const paint=new T.MeshPhysicalMaterial({name:'Room paint',envMap:probe});
    paintRoom(paint,entry);
    function material(source){
      if(body.has(source))return paint;
      if(!trim.has(source))trim.set(source,source.clone());
      return trim.get(source);
    }
    const meshes=[];
    car.traverse(o=>{
      if(!o.isMesh)return;
      // The third brake light and its housing share a mesh with two groups.
      const source=o.material;
      o.material=Array.isArray(source)?source.map(material):material(source);
      meshes.push([o,o.material]);
    });
    // Contact rooms draw a car you cannot hit (late packets, after a reset, paused,
    // finished) as a pale shell in its paint, like the solo ghost.
    const ghost=new T.MeshBasicMaterial({color:entry.swatch,transparent:true,opacity:.3,depthWrite:false});
    let pale=false;
    const fade=on=>{
      if(on===pale)return;pale=on;
      for(const [mesh,mat] of meshes)mesh.material=on?(Array.isArray(mat)?mat.map(()=>ghost):ghost):mat;
    };
    const made=style?style.dress(car,entry.look):[];
    const wheels=car.children.filter(o=>o.name.startsWith('Wheel_'));
    // The body leans on its springs over the standing wheels, about the same point as the player's (play.js sprung).
    const body3=car.getObjectByName('Body'),sprung=new T.Group();
    if(body3){sprung.position.y=.42;body3.position.y-=.42;sprung.add(body3);car.add(sprung);}
    // The friend themself at the wheel, as soon as their figure is there.
    let figure=null,gone=false;
    friends?.figure(player.id).then(data=>{
      if(gone||!data)return;
      figure=friendFigure(data,{back:1});figure.group.position.y-=.42;sprung.add(figure.group);meshes.push([figure.mesh,figure.mesh.material]);
      if(pale)figure.mesh.material=ghost;
    }).catch(()=>{});
    return {car,sprung,steer:angle=>figure?.steer(angle),lean:leaning(),leanAt:0,paint,fade,wheels,sig:signature(player),dispose(){gone=true;figure?.dispose();ghost.dispose();paint.dispose();for(const x of made)x.dispose();}};
  }
  function clean(){
    // No race, no horns: a horn held when the race ended or the driver left stops now.
    if(!room?.round)show.silence();
    looks=room?roomLooks(room.players,ROOM_PAINTS,rude):new Map();
    for(const [id,entry] of cars)if(!room?.round||!room.players.some(p=>p.id===id&&signature(p)===entry.sig)){
      scene.remove(entry.car);entry.dispose();cars.delete(id);
    }
    for(const id of [...tracks.ids()])if(!room?.round||!room.players.some(p=>p.id===id&&!p.away))tracks.delete(id);
    if(!room){for(const m of trim.values())m.dispose();trim.clear();}
    // The player's own car: their look, unless an earlier driver has the same paint.
    style?.room(room?.me?lookOf(room.me):null);
    gapLabel.textContent='';
  }
  let lastPhase='',endArmed=0,leaveArmed=0,sent='',wasAlone=false;
  function render(){
    if(!stubFeed)room=at();
    clean();
    const r=room??board;
    if(!r)return;
    trial.roomLabels(!!room);
    // A new phase lights its own next step, so a room that goes live never leaves you on Leave.
    const phase=!r.round?'lobby':r.done?'done':r.spectator||r.me?.time||r.me?.retired?'over':'race';
    const fresh=phase!==lastPhase;lastPhase=phase;
    el('key').textContent=r.code;
    const action=el('action');
    // Alone in the room, the next step is the link; Start stands there once somebody has come.
    const alone=!r.round&&!r.friends;
    action.hidden=!r.leader||alone;
    // End race ends it for everyone, so it asks once more (Confirm) for a few seconds.
    if(!r.round||r.done||!r.leader)endArmed=0;
    const armed=endArmed>performance.now();
    const [icon,word]=!r.round?['start','Start race']:r.done?['restart','Race again']:['close',armed?'End for all':'End race'];
    action.querySelector('.lab').textContent=word;
    action.classList.toggle('sel',armed);
    setArt('action',icon);
    // The host's room option. Guests see it but cannot change it.
    const mode=el('mode');
    mode.hidden=!!r.round&&!r.done;
    mode.disabled=!r.leader;
    mode.querySelector('.lab').textContent=r.contact?'Contact':'Ghosts';
    const me=r.me,over=!!r.round&&(r.spectator||!!me?.time||!!me?.retired);
    el('watch').hidden=!over||!show.racers().length;
    // The next step is the wider tile, first in the row: Watch while others race, else the action.
    el('watch').classList.toggle('big',!el('watch').hidden);
    const midRace=!!r.round&&!r.done&&!over;
    action.classList.toggle('big',!alone&&el('watch').hidden&&!midRace);
    el('copy').classList.toggle('big',alone);
    // The vote of the plaza, for everybody in the room.
    el('next').hidden=!r.done||!friends.next;
    if(r.done)action.disabled=!!friends.holding?.();
    else action.disabled=false;
    el('mic').setAttribute('aria-pressed',String(friends.speaking()));el('mic').classList.toggle('sel',friends.speaking());
    // Whoever leaves as host takes everybody back to the plaza, so that asks once more too.
    if(!room||!r.leader||!r.friends)leaveArmed=0;
    el('leave').querySelector('.lab').textContent=leaveArmed>performance.now()?'Leave with all':'Plaza';
    el('leave').classList.toggle('sel',leaveArmed>performance.now());
    el('lobby').classList.add('pairs');
    action.classList.toggle('last',midRace);
    el('retire').hidden=!r.round||over||!r.startAt;
    if(r.done&&show.watching)show.stop();
    // One line on what the room is waiting for, and how full it is.
    const head=document.createElement('div');head.className='state';
    const what=document.createElement('span'),count=document.createElement('span');
    const host=r.players.find(p=>p.id===r.host);
    what.textContent=r.round?(r.done?'Final':r.startAt?'Racing':waits(r)||'Racing'):r.leader?(r.canStart?'Ready to start':'Waiting for friends'):'Waiting for '+nickname(host?.name);
    count.className='n';count.textContent=r.here.length+'/8';
    head.append(what,count);
    el('drivers').replaceChildren(head,...[...r.players].sort((a,b)=>(a.time||Infinity)-(b.time||Infinity)).map(p=>{
      const line=document.createElement('div');
      const mine=p===r.me||p.id===r.me?.id;
      line.classList.toggle('mine',mine);
      line.style.setProperty('--paint',lookOf(p).swatch);
      const name=document.createElement('span');name.className='nm';name.textContent=nickname(p.name);line.append(name);
      if(mine){const you=document.createElement('i');you.className='you';you.textContent='You';line.append(you);}
      const state=document.createElement('span');
      state.textContent=
        (p.time?laptime(p.time):p.retired?'Retired':p.away?'Away':r.round?(r.startAt||p.warm?'Racing':'Loading'):p.id===r.host?'Host':'Ready');
      state.className=p.time?'t':!p.away&&!p.retired?'live':'';
      // A result the host could not verify keeps its place and gets a mark.
      if(p.flag){state.classList.add('flagged');state.title={fast:'Faster than the course allows',distance:'Part of the course was skipped',time:'Shorter than the time seen driving'}[p.flag]||'Unverified';}
      line.classList.toggle('away',!!p.away);
      line.append(state);return line;
    }));
    el('drivers').classList.toggle('many',r.players.length>4);
    status(r.recovering?'Reconnecting…':alone?sent:'');
    if(room)show.render();
    trial.roomFocus(over&&!el('watch').hidden?'watch':midRace||alone?'copy':'action',fresh||wasAlone!==alone);wasAlone=alone;
  }
  function open(){
    trial.roomOpen();
    render();
  }
  const waits=r=>r.awaited.length?'Waiting for '+r.awaited.map(nickname).join(', '):'';
  const hooks={look:profile?wireLook(profile.look):undefined,
    change:render,
    start(){room=at();trial.roomStart();toGrid();},
    watch(){trial.menu();open();},
    lobby(){trial.menu();open();},
    pose(id,pose,now){tracks.update(id,pose,now);},
    react(id,r){show.react(id,r);},
    hit(from,dvx,dvy){struck(from,dvx,dvy);},
    checks
  };
  // The reverse course and the race against rivals are pages of their own (trial.js openPage), without rooms.
  const elsewhere=()=>course.reversed||new URLSearchParams(location.hash.slice(1)).has('race');
  // Called when the first picture is drawn. A race that is on already goes on, or starts, from here.
  function enter(){
    if(!board)return;
    if(elsewhere()){
      const home=()=>{location.hash='';location.reload();};
      return board.attach({...hooks,change(){},start:home,watch:home,lobby(){},checks:null});
    }
    const asked=new URLSearchParams(location.hash.slice(1)).has('rooms');
    if(asked)location.hash='';
    if(board.leader&&!board.meeting)board.setContact(contactMode);
    board.attach(hooks);
    if((board.friends||asked)&&!board.round)open();
  }
  el('close').onclick=trial.roomBack;
  // Desktop: Back is the Esc/B footer prompt, so its tile leaves the focus order too. Touch keeps the tile.
  el('close').hidden=!document.documentElement.hasAttribute('data-touch');
  el('leave').onclick=()=>{
    if(room?.leader&&room.friends&&leaveArmed<=performance.now()){leaveArmed=performance.now()+3000;render();setTimeout(render,3050);return;}
    friends?.leave();
  };
  el('next').onclick=()=>friends.next();
  el('watch').onclick=()=>show.watch();
  el('retire').onclick=()=>{room?.retire();trial.menu();open();};
  el('mode').onclick=()=>{
    if(!board?.leader)return;
    contactMode=!board.contact;board.setContact(contactMode);keep();
  };
  el('action').onclick=()=>{
    if(board.round&&!board.done&&endArmed<=performance.now()){endArmed=performance.now()+3000;render();setTimeout(render,3050);return;}
    endArmed=0;
    if(board.round&&!board.done)board.stop();else board.start();
  };
  el('copy').onclick=async()=>{sent=await friends.invite();render();};
  el('mic').onclick=()=>{friends.mic();setTimeout(render,300);};
  // Contact rooms line up two by two, 8 m between rows, the right-hand column a car length ahead.
  function toGrid(){
    contact.reset();
    const slot=room?.contact?room.me?.grid??0:0;
    if(!slot)return;
    const row=Math.floor(slot/2),left=slot%2;
    drive.s=drive.startS-row*8-left*4;
    drive.offset=drive.laneAt(drive.s)-left*3.25;
    drive.relativeYaw=0;
    drive.world?.clearCar(drive);
  }
  function frame(t,p){
    if(!stubFeed)room=at();
    if(!room?.round)return;
    clock=room.now();
    room.flags=(show.horn(t,p)?FLAG.horn:0)|(contact.ghosting||p.submerged?FLAG.ghost:0)|(trial.state==='paused'?FLAG.paused:0);
    if(!room.spectator)room.frame(t,p.air?tumbling(p):p);
    let nearest=Infinity,label='';
    for(const player of room.players){
      if(player.id===room.id||player.away)continue;
      const b=tracks.at(player.id,clock);
      if(!b)continue;
      let entry=cars.get(player.id);
      if(!entry){
        entry=rival(player);
        scene.add(entry.car);cars.set(player.id,entry);
      }
      const {car}=entry;
      // Ghost rooms hide a car sitting on top of ours (the shared grid spot). Contact rooms always draw it.
      car.visible=room.contact&&!room.spectator?!b.stale||Math.hypot(b.x-p.x,b.y-p.y)>4.7:Math.hypot(b.x-p.x,b.y-p.y)>4.7;
      entry.fade(!!room.contact&&!solidCar(player,b));
      if(car.visible){
        car.position.set(b.x,b.z,b.y);
        car.rotation.set(b.roll,-b.yaw,b.pitch,'YXZ');
        const L=bodyLean(entry.lean,b.acc,(b.vx*Math.cos(b.yaw)+b.vy*Math.sin(b.yaw))*b.w,entry.leanAt?Math.min(.1,Math.max(0,(clock-entry.leanAt)/1000)):0);
        entry.leanAt=clock;entry.sprung.rotation.set(L.roll,0,L.pitch,'ZXY');
        entry.steer(Math.max(-1.6,Math.min(1.6,-9*b.w/Math.max(6,Math.hypot(b.vx,b.vy))*2.2)));
        // Station already travels with every pose, including during a tow.
        for(const hub of entry.wheels){hub.rotation.z=-b.s/.335;hub.position.y=hubHeight(hub);}
      }
      const gap=Math.round(b.s-p.s);
      if(Math.abs(gap)<nearest){
        nearest=Math.abs(gap);
        gapLabel.style.borderLeftColor=lookOf(player).swatch;
        label=nickname(player.name)+'  '+(player.time?'Finished':(gap>0?'+':'')+gap+' m');
      }
    }
    // Everybody loads a coast of their own: say who is still at it.
    if(room.startAt==null){label=waits(room);gapLabel.style.borderLeftColor='';}
    setText(gapLabel,label);
    show.frame(t,p,clock);
  }
  return {open,frame,enter,available:!!board,invited:!!board?.friends,get active(){return !!at();},get modal(){return trial.view==='rooms';},
    camera:(camera,dt)=>show.camera(camera,dt),key:(code,repeat)=>show.key(code,repeat),pad:e=>show.pad(e),
    // Contact changes lap times: such runs stay off the public leaderboard and the local best.
    get unranked(){return !!room?.round&&!!room.contact;},
    get room(){return room;},
    // Tests: the contact pairs and the remote car estimates.
    debug:{contact,tracks,solidCar,get clock(){return clock;},get carHits(){return carHits;},
      // Screen captures (Tests/shots-multi.mjs): a room with no network (null: none). state: room fields and
      // players [{id,name,paint,ready,time,retired,away,flag,ahead}] (ahead: metres from your car).
      stub(state,{watch=false,panel=true}={}){
        clearInterval(stubFeed);stubFeed=0;
        if(!state){room=null;render();return null;}
        const r={code:'K7Q2MP',id:'me',host:'me',leader:true,canStart:true,friends:true,awaited:[],round:0,done:false,spectator:false,
          startAt:0,contact:false,recovering:false,flags:0,...state,
          get me(){return this.players.find(p=>p.id===this.id);},get here(){return this.players.filter(p=>!p.away);},now:()=>performance.now(),
          frame(){},start(){},stop(){},retire(){},setContact(){},sendHit(){},countdown:()=>null,finish(){},
          react(i){show.react(this.id,i);}};
        room=r;
        let seq=0;
        const feed=()=>{
          const now=r.now();
          for(const p of r.players)if(p.ahead!=null){
            const s=drive.s+p.ahead,f=drive.at(s),lat=p.lane??0;
            tracks.update(p.id,[seq++,f.x-Math.sin(f.yaw)*lat,f.y+Math.cos(f.yaw)*lat,drive.axleChord(s).z,f.yaw,0,0,s,0,0,0,0,Math.round(now)&65535],now);
          }
        };
        feed();stubFeed=setInterval(feed,400);
        if(panel)open();else render();if(watch)show.watch();
        return r;
      },
            react:(id,i)=>show.react(id,i)},
    countdown:()=>room?.round?room.countdown():null,finish:time=>room?.round&&room.finish(time)};
}
