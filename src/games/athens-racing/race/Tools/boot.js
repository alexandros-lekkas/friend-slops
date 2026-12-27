// The loading screen goes once the first picture is drawn. Kept until the start gate opens too: the count begins behind it.
new MutationObserver((m,o)=>{
 const d=document.body.dataset;
 if(d.ready&&!d.gate){o.disconnect();setTimeout(()=>document.getElementById('boot')?.remove(),700);}
}).observe(document.body,{attributes:true,attributeFilter:['data-ready','data-gate']});
