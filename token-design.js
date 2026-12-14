/* ================= V58 TOKEN DESIGNS ================= */
(function(){
 const KEY='eLudu_token_design_v93', allowed=['classic','coin','spinpin','pawn'];
 let design='spinpin';
 try{const x=localStorage.getItem(KEY);if(allowed.includes(x))design=x}catch(e){}
 window.getV56TokenDesign=function(){return design};
 window.selectV56TokenDesign=function(v){
   if(!allowed.includes(v))return;
   design=v;
   try{localStorage.setItem(KEY,design)}catch(e){}
   sync();
   if(typeof renderTokens==='function')renderTokens();
 };
 function sync(){document.querySelectorAll('.v56-design').forEach(b=>b.classList.toggle('selected',b.dataset.design===design));}
 window.openV56TokenDesign=function(e){
   if(e)e.stopPropagation();
   const m=document.getElementById('v56-token-design-modal');if(!m)return;
   sync();m.classList.add('open');m.setAttribute('aria-hidden','false');
 };
 window.closeV56TokenDesign=function(){
   const m=document.getElementById('v56-token-design-modal');
   if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true')}
 };
 document.addEventListener('DOMContentLoaded',sync);
 document.addEventListener('click',e=>{const m=document.getElementById('v56-token-design-modal');if(m&&e.target===m)closeV56TokenDesign()});
})();
