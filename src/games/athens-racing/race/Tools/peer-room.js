// The room itself is Friend Slops' own (../../room.ts). This is what the game still asks about one.
export const nickname=name=>String(name||'').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16)||'Driver';
export const FLAG={horn:1,ghost:2,paused:4};
export const REACTIONS=4;
// A pose has room for 73 degrees of lean each way. A car past that (flight.js) is sent lying as far over as
// fits, its middle where it is, so on the other screens it lies on its side and never hovers.
const LEAN=1.27,round=x=>x-2*Math.PI*Math.round(x/(2*Math.PI)),lying={yaw:0,pitch:0,roll:0,z:0};
export function lie(p){
  let yaw=p.yaw,pitch=round(p.pitch),roll=round(p.groundRoll);
  if(Math.abs(pitch)>Math.PI/2){yaw+=Math.PI;pitch=round(pitch+Math.PI);roll=round(Math.PI-roll);}
  lying.yaw=round(yaw);lying.pitch=Math.max(-LEAN,Math.min(LEAN,pitch));lying.roll=Math.max(-LEAN,Math.min(LEAN,roll));
  lying.z=p.air.z-.47*Math.cos(lying.pitch)*Math.cos(lying.roll);
  return lying;
}
