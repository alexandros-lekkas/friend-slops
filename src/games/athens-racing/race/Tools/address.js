// The game stands in a page of its own inside Friend Slops and has no address (it is written into an empty frame). The build puts
// `raceAddress` wherever the game says `location` (tools/athens-racing/vite.mjs), so its switches after the # still work.
export const friends=(()=>{try{return window.frameElement?.friends??null;}catch{return null;}})();
let hash=friends?.hash??'';
const base=new URL(globalThis.document?.baseURI??'http://localhost/');
export const raceAddress={
 get hash(){return hash;},
 set hash(value){hash=value&&!String(value).startsWith('#')?'#'+value:String(value??'');if(hash==='#')hash='';if(friends)friends.hash=hash;},
 search:'',pathname:'/play',protocol:base.protocol,hostname:base.hostname,host:base.host,origin:base.origin,href:base.href,
 // A race against rivals and the reverse course are pages of their own: the same frame again, with another #.
 reload(){friends?.reload();}
};
// The notch and the bar of a phone, which only the page around this one knows (the build puts these where the game says env()).
if(friends){
 const safe=()=>{for(const [side,wide] of Object.entries(friends.safe()))document.documentElement.style.setProperty('--safe-'+side,wide);};
 safe();addEventListener('resize',safe);
}
// Everything one hears goes over one gain, for the volumes of Friend Slops and to step back when a friend speaks. At 1 nothing changes.
const Real=globalThis.AudioContext;
if(friends&&Real){
 const masters=new Set();

 friends.quiet=()=>{for(const gain of masters)gain.context.close();masters.clear();};
 friends.loud=value=>{for(const gain of masters)gain.gain.setTargetAtTime(value,gain.context.currentTime,.06);};
 globalThis.AudioContext=class extends Real{
  constructor(options){
   super(options);
   const gain=super.createGain();
   gain.gain.value=friends.volume??1;
   gain.connect(this.destination);
   Object.defineProperty(this,'destination',{value:gain});
   masters.add(gain);
  }
 };
}
