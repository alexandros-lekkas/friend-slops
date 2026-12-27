// The first script of the page, and a small one: it brings the big files and says how far that is. On a weak signal a file may
// break off or stand still. Then it is asked for again, for as long as it takes, and only when all are here the game begins.
const files=JSON.parse(document.currentScript.dataset.files),game=document.currentScript.dataset.game;
const boot=document.getElementById('boot'),word=boot.querySelector('#load-say span'),share=boot.querySelector('#load-say b');
const total=files.reduce((sum,[,size])=>sum+size,0),got=new Map(),STILL=10000,wait=ms=>new Promise(done=>setTimeout(done,ms));
// Tools/play.js takes the bytes from here (early).
window.early={};
let moved=performance.now(),shown=0;
function show(){
 // A file that begins anew does not take the bar back.
 shown=Math.max(shown,Math.min(1,[...got.values()].reduce((a,b)=>a+b,0)/total));
 boot.style.setProperty('--down',shown.toFixed(4));
 share.textContent=Math.floor(shown*50)+'%';boot.setAttribute('aria-valuenow',Math.floor(shown*50));
}
const watch=setInterval(()=>{word.textContent=performance.now()-moved>6000?'Weak signal':'';},1000);
async function bring(url,size){
 for(let pause=400;;pause=Math.min(6000,pause*1.7)){
  const stop=new AbortController();let timer=setTimeout(()=>stop.abort(),STILL);
  try{
   const answer=await fetch(url,{signal:stop.signal});
   if(!answer.ok)throw new Error(String(answer.status));
   const reader=answer.body.getReader(),parts=[];let have=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    clearTimeout(timer);timer=setTimeout(()=>stop.abort(),STILL);
    if(!/\.js$/.test(url))parts.push(value);
    have+=value.length;moved=performance.now();got.set(url,Math.min(size,have));show();
   }
   if(have<size)throw new Error('cut short');
   got.set(url,size);show();
   if(parts.length)window.early[new URL(url,document.baseURI).href]=new Blob(parts).arrayBuffer();
   return;
  }catch{got.set(url,0);await wait(pause);}
  finally{clearTimeout(timer);}
 }
}
// The game itself comes out of the browser's store by now. If it does not, once more.
function begin(){
 const s=document.createElement('script');
 s.onerror=()=>{s.remove();setTimeout(begin,1500);};
 s.src=game;document.body.append(s);
}
// The photograph too. Until it comes the small blurred one stands.
const photo=boot.querySelector('.shot img');
if(photo){
 const again=()=>{photo.style.visibility='hidden';setTimeout(()=>{const set=photo.srcset;photo.srcset='';photo.srcset=set;},1500);};
 photo.addEventListener('error',again);photo.addEventListener('load',()=>{photo.style.visibility='';});
 if(photo.complete&&!photo.naturalWidth)again();
}
show();
const queue=[...files];
Promise.all(Array.from({length:4},async()=>{for(let next;(next=queue.shift());)await bring(...next);})).then(()=>{clearInterval(watch);word.textContent='';begin();});

// The loading screen goes once the first picture is drawn. Kept until the start gate opens too: the count begins behind it.
new MutationObserver((m,o)=>{
 const d=document.body.dataset;
 if(d.ready&&!d.gate){o.disconnect();setTimeout(()=>document.getElementById('boot')?.remove(),700);}
}).observe(document.body,{attributes:true,attributeFilter:['data-ready','data-gate']});
