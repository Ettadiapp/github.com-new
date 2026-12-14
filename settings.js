/* ================= V55 SETTINGS ================= */
(function(){
 const KEY='eLudu_settings_v55', D={tone:'classic',screen:false,size:150};
 let c=Object.assign({},D); try{c=Object.assign(c,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
 c.size=Math.max(120,Math.min(185,Number(c.size)||160));
 let ctx=null,wake=null;

 function save(){try{localStorage.setItem(KEY,JSON.stringify(c))}catch(e){}}
 function play(){
   if(c.tone==='off')return;
   try{
     const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
     ctx=ctx||new C(); if(ctx.state==='suspended')ctx.resume();
     const p={classic:[600,.11,'sine'],soft:[420,.13,'sine'],sharp:[900,.07,'square'],deep:[250,.15,'triangle']}[c.tone]||[600,.11,'sine'];
     const o=ctx.createOscillator(),g=ctx.createGain(),n=ctx.currentTime;
     o.type=p[2];o.frequency.value=p[0];g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(.05,n+.01);g.gain.exponentialRampToValueAtTime(.0001,n+p[1]);
     o.connect(g);g.connect(ctx.destination);o.start(n);o.stop(n+p[1]+.02);
   }catch(e){}
 }
 async function screenOn(){
   if(!c.screen)return;
   try{
     if(navigator.wakeLock&&navigator.wakeLock.request){
       if(wake&&!wake.released)return;
       wake=await navigator.wakeLock.request('screen');
       wake.addEventListener('release',()=>wake=null);
     }
   }catch(e){}
 }
 async function screenOff(){try{if(wake){await wake.release();wake=null}}catch(e){}}

 function size(){
   const r=c.size/100;
   // V137 FIX: connect the Settings token-size control to the actual V62 token renderer.
   window.v62TokenSize = r;
   document.documentElement.style.setProperty('--v59-token-size',r);
   document.documentElement.style.setProperty('--v62-size',r);
   const t=document.getElementById('v55-size-text'),s=document.getElementById('v55-size-range');
   if(t)t.textContent=c.size+'%';
   if(s)s.value=c.size;
   if(typeof renderTokens==='function')renderTokens();
 }
 function sync(){const t=document.getElementById('v55-tone'),s=document.getElementById('v55-screen');if(t)t.value=c.tone;if(s)s.checked=c.screen;size()}

 window.openV55Settings=function(e){if(e)e.stopPropagation();const m=document.getElementById('v55-settings-modal');if(!m)return;sync();m.classList.add('open');m.setAttribute('aria-hidden','false')}
 window.closeV55Settings=function(){const m=document.getElementById('v55-settings-modal');if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true')}}
 window.v55ToneChanged=function(v){c.tone=v;save();play()}
 window.v55ScreenChanged=function(v){c.screen=!!v;save();c.screen?screenOn():screenOff()}
 window.v55Size=function(v){c.size=Math.max(120,Math.min(185,c.size+Number(v)));save();size()}
 window.v55Slider=function(v){c.size=Math.max(120,Math.min(185,Number(v)||160));save();size()}

 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&c.screen)screenOn()});
 document.addEventListener('DOMContentLoaded',()=>{sync();if(c.screen)screenOn();setTimeout(size,300);setTimeout(size,1000)});
 document.addEventListener('click',e=>{const m=document.getElementById('v55-settings-modal');if(m&&e.target===m)closeV55Settings()});
})();



