/* V60: selectable Ludo coat-color code presets; logical player identities/rules stay unchanged. */
(function(){
 const KEY='eLudu_color_code_v60';
 const presets={
  standard:{label:'ডিফল্ট লুডু কোড (নীল, লাল, সবুজ, হলুদ)',map:{blue:'blue',red:'red',green:'green',yellow:'yellow'}},
 };
 const palettes={
  blue:['radial-gradient(circle at 32% 25%,#91c9ff 0%,#3287df 45%,#1454a4 72%,#082e63 100%)','radial-gradient(circle at 30% 20%,#b4d9ff 0%,#4d9bea 42%,#1b61b8 72%,#0a356f 100%)','#082e63','#b4d9ff','#0a356f'],
  red:['radial-gradient(circle at 32% 25%,#ff8b8b 0%,#e52d2d 45%,#a30f18 72%,#65070c 100%)','radial-gradient(circle at 30% 20%,#ffb0b0 0%,#ef4148 42%,#bf1720 72%,#7b0810 100%)','#65070c','#ffb0b0','#7b0810'],
  green:['radial-gradient(circle at 32% 25%,#8cffad 0%,#21b957 45%,#087d39 72%,#034a24 100%)','radial-gradient(circle at 30% 20%,#b0ffd0 0%,#37c66d 42%,#079044 72%,#035226 100%)','#034a24','#b0ffd0','#035226'],
  yellow:['radial-gradient(circle at 32% 25%,#fff2a6 0%,#facc15 45%,#ca8a04 72%,#713f12 100%)','radial-gradient(circle at 30% 20%,#fff7c2 0%,#facc15 42%,#eab308 72%,#854d0e 100%)','#713f12','#fff7c2','#854d0e'],
 };
 let selected='standard';
 try{const v=localStorage.getItem(KEY);if(presets[v])selected=v}catch(e){}
 window.v60GetPalette=function(logicalColor){const p=presets[selected]||presets.standard;return palettes[p.map[logicalColor]||'blue'];};
 // V62: keep Player 4's court, home lane, center triangle and marker in sync
 // with the same selected color used by its tokens.
 function applyCourtColors(){
   const p=presets[selected]||presets.standard;
   // V107: Player 4 is always yellow — the purple court is deleted.
   const court={main:'#eab308',dark:'#854d0e',light:'#facc15'};
   const root=document.documentElement;
   root.style.setProperty('--eLudu-yellow-court',court.main,'important');
   root.style.setProperty('--eLudu-yellow-court-dark',court.dark,'important');
   root.style.setProperty('--eLudu-yellow-court-light',court.light,'important');
   let style=document.getElementById('v62-court-color-overrides');
   if(!style){style=document.createElement('style');style.id='v62-court-color-overrides';document.head.appendChild(style);}
   // Keep English and Bengali numerals visually identical while preserving
   // the app's active language font and the existing colored counter badges.
   document.querySelectorAll('.center-home .home-zone .home-count').forEach(el=>{
     el.style.setProperty('color','#ffffff','important');
     el.style.setProperty('-webkit-text-fill-color','#ffffff','important');
     el.style.setProperty('-webkit-text-stroke','1.35px rgba(18,28,45,.92)','important');
     el.style.setProperty('paint-order','stroke fill','important');
     el.style.setProperty('font-weight','900','important');
     el.style.setProperty('text-shadow','0 1px 1px rgba(0,0,0,.9),0 2px 3px rgba(0,0,0,.55)','important');
   });
   style.textContent=`
     .yellow-base,.home-zone.yellow,.path-yellow,.home-yellow,.home-pink,
     .center-home .home-zone.yellow {
       background:var(--eLudu-yellow-court)!important;
       background-color:var(--eLudu-yellow-court)!important;
     }
     /* Match Player 4's four base-position rings and Home counter to the
        selected palette. */
     .yellow-base .inner-box {
       background-image:
         radial-gradient(circle,#a9b2ba 0 50%,#7d8891 54%,#fff7c2 58%,var(--eLudu-yellow-court) 64%,var(--eLudu-yellow-court-dark) 68%,rgba(0,0,0,.34) 72%,transparent 80%),
         radial-gradient(circle,#a9b2ba 0 50%,#7d8891 54%,#fff7c2 58%,var(--eLudu-yellow-court) 64%,var(--eLudu-yellow-court-dark) 68%,rgba(0,0,0,.34) 72%,transparent 80%),
         radial-gradient(circle,#a9b2ba 0 50%,#7d8891 54%,#fff7c2 58%,var(--eLudu-yellow-court) 64%,var(--eLudu-yellow-court-dark) 68%,rgba(0,0,0,.34) 72%,transparent 80%),
         radial-gradient(circle,#a9b2ba 0 50%,#7d8891 54%,#fff7c2 58%,var(--eLudu-yellow-court) 64%,var(--eLudu-yellow-court-dark) 68%,rgba(0,0,0,.34) 72%,transparent 80%) !important;
     }
     .home-zone.yellow .home-count {
       color:var(--eLudu-yellow-court-dark)!important;
       background:var(--eLudu-yellow-court-light)!important;
       border-color:var(--eLudu-yellow-court-dark)!important;
       -webkit-text-fill-color:var(--eLudu-yellow-court-dark)!important;
     }
     /* The center Home counter has a legacy ID-specific rule.
        Override that exact counter for the selected Player 4 color. */
     #home-count-yellow,
     .center-home #home-count-yellow {
       color:var(--eLudu-yellow-court-dark)!important;
       background:var(--eLudu-yellow-court-light)!important;
       border-color:var(--eLudu-yellow-court-dark)!important;
       -webkit-text-fill-color:var(--eLudu-yellow-court-dark)!important;
       text-shadow:none!important;
     }
     /* V72: give every Home-finished counter the same raised 3D badge
        treatment, using its own player/court color. Keep existing positions. */
     .center-home .home-zone .home-count {
       box-sizing:border-box!important;
       border:2px solid rgba(255,255,255,.96)!important;
       border-radius:50%!important;
       color:#fff!important;
       -webkit-text-fill-color:#fff!important;
       font-family:Arial,sans-serif!important;
       font-weight:900!important;
       text-shadow:0 1px 1px rgba(0,0,0,.82),0 0 3px rgba(0,0,0,.42)!important;
       box-shadow:
         inset 0 2px 3px rgba(255,255,255,.78),
         inset 0 -3px 5px rgba(0,0,0,.34),
         0 2px 4px rgba(0,0,0,.55),
         0 0 0 1px rgba(15,23,42,.28)!important;
     }
     .center-home #home-count-red {
       background:radial-gradient(circle at 32% 24%,#ffaaaa 0%,#ed343b 43%,#b5121d 74%,#680910 100%)!important;
       border-color:#ffd6d6!important;
     }
     .center-home #home-count-green {
       background:radial-gradient(circle at 32% 24%,#b4ffd0 0%,#27bb62 43%,#087b39 74%,#034522 100%)!important;
       border-color:#d5ffe4!important;
     }
     .center-home #home-count-blue {
       background:radial-gradient(circle at 32% 24%,#b9e0ff 0%,#268bd5 43%,#12609e 74%,#07345d 100%)!important;
       border-color:#d8efff!important;
     }
     .center-home #home-count-yellow {
       background:radial-gradient(circle at 32% 24%,var(--eLudu-yellow-court-light) 0%,var(--eLudu-yellow-court) 46%,var(--eLudu-yellow-court-dark) 76%,#3d2508 100%)!important;
       border-color:#fff1b8!important;
       color:#fff!important;
       -webkit-text-fill-color:#fff!important;
     }
     /* The center's four triangular home wedges have their own hard-coded
        background declarations, so explicitly bind the yellow wedge too. */
     .center-home {
       background:conic-gradient(#00a84f 0deg 90deg,
         var(--eLudu-yellow-court) 90deg 180deg,
         #159bd7 180deg 270deg,#e51c23 270deg 360deg)!important;
     }
     .center-home .home-zone.yellow {background:var(--eLudu-yellow-court)!important;}
     .center-home .home-zone.yellow .home-count {color:var(--eLudu-yellow-court)!important;}
     .cell.marker-purple {background-color:var(--eLudu-yellow-court)!important;}
     .arrow-yellow::before {color:var(--eLudu-yellow-court)!important;}
     .avatar-yellow,.card-avatar.avatar-yellow {
       background:radial-gradient(circle at 35% 35%,var(--eLudu-yellow-court-light),var(--eLudu-yellow-court-dark))!important;
     }
   `;
 }

 window.v60SelectColorCode=function(code){if(!presets[code])return;selected=code;try{localStorage.setItem(KEY,code)}catch(e){}applyCourtColors();sync();if(typeof renderTokens==='function')renderTokens();};
 function sync(){document.querySelectorAll('.v60-code-option').forEach(b=>b.classList.toggle('selected',b.dataset.code===selected));}
 window.v60OpenColorCode=function(e){if(e)e.stopPropagation();const m=document.getElementById('v60-color-code-modal');if(m){sync();m.classList.add('open');m.setAttribute('aria-hidden','false');}};
 window.v60CloseColorCode=function(){const m=document.getElementById('v60-color-code-modal');if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true');}};
 document.addEventListener('DOMContentLoaded',()=>{applyCourtColors();sync();});
 if(document.readyState!=='loading')applyCourtColors();
 document.addEventListener('click',e=>{const m=document.getElementById('v60-color-code-modal');if(m&&e.target===m)window.v60CloseColorCode();});
})();