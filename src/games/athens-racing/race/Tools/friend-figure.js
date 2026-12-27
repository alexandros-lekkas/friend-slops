// A person of the plaza at the wheel of a Z4. Friend Slops hands over the finished body as plain lists
// (../../figure.ts, through the frame's `friends`); here it gets bones of this three.js and sits down.
//
//   const f=friendFigure(data);  rig.add(f.group)      in the shell's space: x ahead, y up, z right
//   f.follow(hands,sit)          the player: fists where the solved hands are, trunk and head with `sit` (Tools/driver.js)
//   f.steer(angle)               a friend: both fists on the rim, turned by this much
//   f.inside(true)               from the driver's own eyes: only the arms, and those slimmer
//   friendFigure(data,{back:1})  in a car that is only a shell: a dark wall behind the seat, or the lamps show their shirt
import * as T from 'three';

const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4;
// Bones as Friend Slops numbers them (render/mould.ts, render/weights.ts), left then right.
const HIPS=0,CHEST=1,HEAD=2,ARM=3,FORE=5,THIGH=7,SHIN=9,FOOT=11,SKIRT=13,HAIR=14,PACK=15,HALF=16;
// Where the hips are on the seat, and the wheel (CABIN in Tools/driver.js).
const SEAT=[-.80,.475,-.362],HUB=new V(-.21,.805,-.362),RIM=.1715,LEAN=-.2;
const UP=new V(0,1,0),RIGHT=new V(0,0,1),AXIS=new V(1,-.2,0).normalize(),HIGH=new V().crossVectors(AXIS.clone().negate(),RIGHT).normalize();

export function friendFigure(data,{back=0}={}){
 const count=data.position.length/3,geometry=new T.BufferGeometry();
 const put=(name,array,size)=>geometry.setAttribute(name,new T.BufferAttribute(array,size));
 // Lists come from another window: copies of this one's own types.
 put('position',new Float32Array(data.position),3);put('normal',new Float32Array(data.normal),3);put('color',new Float32Array(data.color),3);
 put('uv',new Float32Array(data.uv),2);put('skinIndex',new Uint16Array(data.skinIndex),4);put('skinWeight',new Float32Array(data.skinWeight),4);
 // The arms alone, for the view from inside.
 const arm=new Uint8Array(count);
 for(let i=0;i<count;i++){
  let pull=0;
  for(let k=0;k<4;k++){const b=data.skinIndex[i*4+k];if(b>=ARM&&b<THIGH||b===HALF+2||b===HALF+3)pull+=data.skinWeight[i*4+k];}
  arm[i]=pull>.6?1:0;
 }
 const arms=[];
 for(let i=0;i<data.index.length;i+=3){
  const [a,b,c]=[data.index[i],data.index[i+1],data.index[i+2]];
  if(arm[a]&&arm[b]&&arm[c])arms.push(a,b,c);
 }
 geometry.setIndex(new T.BufferAttribute(new Uint32Array(data.index),1));
 // The race's light is warmer than the plaza's, and skin turns orange in it.
 {const c=geometry.attributes.color.array;
  for(let i=0;i<c.length;i+=3){const l=c[i]*.3+c[i+1]*.59+c[i+2]*.11;for(let k=0;k<3;k++)c[i+k]+=(l-c[i+k])*.2;}}
 let map=null;
 if(data.picture){
  const {width,height}=data.picture;
  map=new T.DataTexture(new Uint8Array(data.picture.data),width,height);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.flipY=true;map.needsUpdate=true;
 }
 const material=new T.MeshStandardMaterial({name:'Friend',vertexColors:true,map,roughness:.82,metalness:0});
 const mesh=new T.SkinnedMesh(geometry,material);
 mesh.name='Friend at the wheel';mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;
 const group=new T.Group();group.name='Friend';
 // They face +z with the left hand at +x.
 group.position.fromArray(SEAT);group.rotation.y=Math.PI/2;
 const rest=data.rest.map(p=>new V().fromArray(p)),hips=rest[HIPS].clone();
 const bones=rest.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=false;group.add(b);return b;});
 group.add(mesh);
 mesh.bind(new T.Skeleton(bones,rest.map(p=>new M().makeTranslation(-p.x,-p.y,-p.z))),new M());
 let wall=null;
 if(back){
  wall=new T.Mesh(new T.PlaneGeometry(1.3,.62),new T.MeshBasicMaterial({color:0x050506,side:T.DoubleSide}));
  wall.position.set(0,.0,-.5);group.add(wall);
 }
 group.updateMatrix();
 const toSeat=group.matrix.clone().invert(),sides=[1,-1];
 const fist=sides.map(s=>new V(s*data.hand[0],data.hand[1],data.hand[2]));
 // Which way each limb points at rest, and how long it is.
 const limb=(from,to)=>{const way=to.clone().sub(from),long=way.length();return {way:way.normalize(),long};};
 const upper=[0,1].map(s=>limb(rest[ARM+s],rest[FORE+s])),fore=[0,1].map(s=>limb(rest[FORE+s],fist[s]));
 const thigh=[0,1].map(s=>limb(rest[THIGH+s],rest[SHIN+s])),shin=[0,1].map(s=>limb(rest[SHIN+s],rest[FOOT+s]));

 // A cartoon arm is as thick as a head is wide. In front of one's own eyes it would hide the dials:
 // there it keeps its fist and thins out behind the wrist.
 const own=new T.BufferGeometry();
 for(const name of Object.keys(geometry.attributes))own.setAttribute(name,geometry.attributes[name]);
 own.setIndex(new T.BufferAttribute(new Uint32Array(arms),1));
 {
  const slim=new Float32Array(data.position),at=new V(),mid=new V();
  for(const i of new Set(arms)){
   at.fromArray(slim,i*3);
   const s=at.x>0?0:1,elbow=rest[FORE+s],before=upper[s].way.dot(mid.subVectors(at,elbow))<0;
   const {way}=before?upper[s]:fore[s],u=way.dot(mid.subVectors(at,elbow)),behind=fore[s].long-u;
   mid.copy(elbow).addScaledVector(way,u);
   const thin=.82-.54*T.MathUtils.smoothstep(before?1:behind,.03,.13);
   at.sub(mid).multiplyScalar(thin).add(mid).toArray(slim,i*3);
  }
  own.setAttribute('position',new T.BufferAttribute(slim,3));
 }
 const near=new T.SkinnedMesh(own,material);
 near.name='Own arms';near.frustumCulled=near.visible=false;near.receiveShadow=true;
 group.add(near);near.bind(mesh.skeleton,new M());

 const trunkQ=new Q(),chestQ=new Q(),headQ=new Q(),a=new Q(),b=new Q(),e=new T.Euler(),half=new Q();
 const chestAt=new V(),neckAt=new V(),shoulder=new V(),elbow=new V(),hand=new V(),along=new V(),pole=new V(),knee=new V(),foot=new V(),p=new V(),stretch=new M(),turn=new M();
 const aim=[new V(),new V()];
 const place=(i,at,q)=>{bones[i].matrix.makeRotationFromQuaternion(q).setPosition(at);};
 // A limb may have to reach a little further than it is long: it grows along itself.
 const reach=(i,at,q,{way:w},k)=>{
  stretch.set(1+(k-1)*w.x*w.x,(k-1)*w.x*w.y,(k-1)*w.x*w.z,0,(k-1)*w.x*w.y,1+(k-1)*w.y*w.y,(k-1)*w.y*w.z,0,(k-1)*w.x*w.z,(k-1)*w.y*w.z,1+(k-1)*w.z*w.z,0,0,0,0,1);
  bones[i].matrix.copy(turn.makeRotationFromQuaternion(q)).multiply(stretch).setPosition(at);
 };
 const carried=(joint,q,from,at,out)=>out.copy(rest[joint]).sub(from).applyQuaternion(q).add(at);

 function pose({pitch=0,roll=0,twist=0,nod=0,yaw=0,tilt=0}={}){
  trunkQ.setFromEuler(e.set(LEAN*.8,0,0));
  place(HIPS,p.set(0,0,0),trunkQ);place(SKIRT,carried(SKIRT,trunkQ,hips,p,along),trunkQ);
  chestQ.setFromEuler(e.set(LEAN+pitch,twist,roll,'YXZ'));
  carried(CHEST,trunkQ,hips,p,chestAt);place(CHEST,chestAt,chestQ);
  place(PACK,carried(PACK,chestQ,rest[CHEST],chestAt,along),chestQ);
  carried(HEAD,chestQ,rest[CHEST],chestAt,neckAt);
  headQ.setFromEuler(e.set(LEAN*.25+nod,yaw,tilt,'YXZ'));
  place(HEAD,neckAt,headQ);place(HAIR,carried(HAIR,headQ,rest[HEAD],neckAt,along),headQ);
  for(const s of [0,1]){
   carried(ARM+s,chestQ,rest[CHEST],chestAt,shoulder);
   hand.copy(aim[s]);
   along.subVectors(hand,shoulder);
   const far=along.length(),long=upper[s].long+fore[s].long,k=Math.max(1,far/(long*.965)),l1=upper[s].long*k,l2=fore[s].long*k;
   along.divideScalar(far);
   // Elbows hang down and out.
   const x=(l1*l1-l2*l2+far*far)/(2*far),h=Math.sqrt(Math.max(0,l1*l1-x*x));
   pole.set(sides[s]*.75,-1,-.15);pole.addScaledVector(along,-pole.dot(along)).normalize();
   elbow.copy(shoulder).addScaledVector(along,x).addScaledVector(pole,h);
   a.setFromUnitVectors(upper[s].way,p.subVectors(elbow,shoulder).normalize());
   b.setFromUnitVectors(fore[s].way,p.subVectors(hand,elbow).normalize());
   reach(ARM+s,shoulder,a,upper[s],k);reach(FORE+s,elbow,b,fore[s],k);
   place(HALF+s,shoulder,half.copy(chestQ).slerp(a,.5));place(HALF+2+s,elbow,half.copy(a).slerp(b,.5));
   // Knees up, feet towards the pedals.
   carried(THIGH+s,trunkQ,hips,p.set(0,0,0),shoulder);
   a.setFromUnitVectors(thigh[s].way,p.set(sides[s]*.1,.2,1).normalize());knee.copy(shoulder).addScaledVector(p,thigh[s].long);
   b.setFromUnitVectors(shin[s].way,p.set(0,-.62,.78).normalize());foot.copy(knee).addScaledVector(p,shin[s].long);
   place(THIGH+s,shoulder,a);place(SHIN+s,knee,b);
   place(FOOT+s,foot,half.setFromEuler(e.set(-.7,0,0)));
   place(HALF+4+s,shoulder,half.copy(trunkQ).slerp(a,.5));place(HALF+6+s,knee,half.copy(a).slerp(b,.5));
  }
 }
 const still={};
 function steer(angle=0,at=still){
  for(const s of [0,1]){
   const phi=(s?.15:Math.PI-.15)+angle;
   aim[s].copy(HUB).addScaledVector(RIGHT,RIM*Math.cos(phi)).addScaledVector(HIGH,RIM*Math.sin(phi)).applyMatrix4(toSeat);
  }
  pose(at);
 }
 const now={};
 function follow(hands,sit){
  for(const h of hands)aim[h.side<0?0:1].copy(h.pos).applyMatrix4(toSeat);
  now.pitch=sit.pitch||0;now.roll=-(sit.roll||0);now.twist=sit.twist||0;now.nod=-(sit.nod||0);now.yaw=sit.yaw||0;now.tilt=-(sit.tilt||0);
  pose(now);
 }
 steer();
 return {group,mesh,steer,follow,
  inside(on){near.visible=on;mesh.visible=!on;},
  dispose(){geometry.dispose();own.dispose();wall?.geometry.dispose();wall?.material.dispose();map?.dispose();material.dispose();mesh.skeleton.dispose();group.removeFromParent();}};
}
