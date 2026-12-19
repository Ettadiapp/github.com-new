/* V170: overshoot passes turn, roll 1 = extra turn, ranks 1st-4th, game ends when all but one finish. V169: snake 74->52, corner dice layout, no extra on six, no capture, turn dice colour flash. V168: ladders 9 / snakes 8 per user edits, original লোকেশন পিন tokens. V167: exact ladders/snakes per user list, location-pin tokens inside court. V166: court redesign like reference (tall full-screen board, pink/white, green snakes, cyan ladders). V165: Snakes & Ladders — total rewrite (fresh module, replaces old inline code).
   Smooth step-by-step glide, snake slide along body, ladder climb, capture,
   no extra turn, no capture, exact roll to 100. Entry/setup flow unchanged. */
(function(){
'use strict';
var COLORS=[
 {name:'লাল',hex:'#e53935',dark:'#b71c1c',light:'#ffebee'},
 {name:'নীল',hex:'#1e88e5',dark:'#0d47a1',light:'#e3f2fd'},
 {name:'সবুজ',hex:'#43a047',dark:'#1b5e20',light:'#e8f5e9'},
 {name:'হলুদ',hex:'#f9a825',dark:'#e65100',light:'#fff8e1'}
];
var SNAKES={22:3,37:8,43:39,78:34,82:61,74:52,94:75,97:64};
var LADDERS={5:17,9:62,20:60,23:38,29:51,47:67,70:88,76:96,90:93};
var SAVE_KEY='ludoking_snakes_ladders_save_v1';
var players=[],current=0,rolling=false,finished=false,playerCount=0,historyDepth=0;
var tokenEls=[],snakePaths={},boardBuilt=false;
function $(id){return document.getElementById(id);}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function bn(n){return String(n).replace(/[0-9]/g,function(d){return '০১২৩৪৫৬৭৮৯'[d];});}
/* cell centre in % of board; square 1 bottom-left, boustrophedon */
function centre(n){
 if(n<=0)return{x:5,y:95};
 var row=Math.floor((n-1)/10),col=(n-1)%10;
 if(row%2===1)col=9-col;
 return{x:col*10+5,y:95-row*10};
}
/* ---------- sound (existing bundled files, synth fallback) ---------- */
var audioCache={},actx=null;
var FILES={dice:'sounds/snake-ludo/dice-roll.mp3',move:'sounds/snake-ludo/token-move-pro.mp3',
 capture:'sounds/snake-ludo/token-capture.mp3',over:'sounds/snake-ludo/game-over.wav'};
function play(name){
 try{
  var a=audioCache[name];
  if(!a){a=new Audio(FILES[name]);a.preload='auto';audioCache[name]=a;}
  a.currentTime=0;var p=a.play();if(p&&p.catch)p.catch(function(){tone(name);});
 }catch(e){tone(name);}
}
function tone(name){
 try{
  var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  if(!actx)actx=new AC();if(actx.state==='suspended')actx.resume();
  var seq=name==='ladder'?[523,659,784,1047]:name==='snake'?[700,560,420,300]:
          name==='over'?[523,659,784,1047,1319]:name==='capture'?[300,180]:[440];
  seq.forEach(function(f,i){
   var o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime+i*.09;
   o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.05,t);
   g.gain.exponentialRampToValueAtTime(.001,t+.14);
   o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+.15);
  });
 }catch(e){}
}
/* ---------- save / resume ---------- */
function save(){
 if(!players.length||finished)return;
 try{localStorage.setItem(SAVE_KEY,JSON.stringify({version:1,playerCount:players.length,
  players:players.map(function(p){return{id:p.id,name:p.name,pos:p.pos,rank:p.rank||0};}),
  current:current,finished:false,savedAt:Date.now()}));}catch(e){}
 refreshResume();
}
function readSave(){
 try{
  var s=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
  if(!s||s.version!==1||!Array.isArray(s.players)||[2,3,4].indexOf(s.players.length)<0)return null;
  if(!s.players.every(function(p,i){return p&&Number.isInteger(p.pos)&&p.pos>=0&&p.pos<=100&&p.id===i;}))return null;
  if(!Number.isInteger(s.current)||s.current<0||s.current>=s.players.length)return null;
  return s;
 }catch(e){return null;}
}
function refreshResume(){
 var s=readSave(),btn=$('snake-resume-button'),cap=$('snake-save-caption');
 if(btn)btn.style.display=s?'block':'none';
 if(cap){cap.style.display=s?'block':'none';
  if(s)cap.textContent='সংরক্ষিত খেলা · '+bn(s.players.length)+' জন · '+s.players[s.current].name+'-এর পালা';}
}
/* ---------- screens ---------- */
function show(id){
 ['main-home','snake-setup','snake-game','computer-setup','standard-ludo-setup','game-wrapper'].forEach(function(x){
  var el=$(x);if(el)el.style.display=(x===id)?(x==='snake-game'||x==='snake-setup'?'flex':'block'):'none';
 });
 document.body.classList.toggle('snake-game-active',id==='snake-game');
 document.body.classList.toggle('snake-setup-active',id==='snake-setup');
}
function pushHist(view){try{history.pushState({snakeLudo:view},'','#snake-'+view);historyDepth++;}catch(e){}}
window.openSnakeSetup=function(){
 pushHist('setup');show('snake-setup');refreshResume();
 document.querySelectorAll('.snake-player-option').forEach(function(b){b.classList.remove('selected');});
 var st=$('snake-start-button');if(st)st.disabled=true;
};
window.closeSnakeSetup=function(){show('main-home');};
window.selectSnakePlayers=function(n){
 playerCount=n;
 document.querySelectorAll('.snake-player-option').forEach(function(b){
  b.classList.toggle('selected',Number(b.getAttribute('data-count'))===n);});
 var st=$('snake-start-button');if(st)st.disabled=false;
};
function newPlayers(n,pos){
 return Array.from({length:n},function(_,i){
  return{id:i,name:COLORS[i].name+' প্লেয়ার',pos:pos?pos[i]:0,rank:0,color:COLORS[i]};});
}
window.startSnakeGame=function(){
 if(!playerCount)playerCount=2;
 pushHist('game');
 players=newPlayers(playerCount);current=0;rolling=false;finished=false;
 show('snake-game');renderAll();save();
 msg('খেলা শুরু! '+players[0].name+' ছক্কা ফেলুন 🎲');
};
window.resumeSnakeGame=function(){
 var s=readSave();if(!s)return;
 pushHist('game');playerCount=s.players.length;
 players=s.players.map(function(p,i){return{id:i,name:p.name||COLORS[i].name+' প্লেয়ার',pos:p.pos,rank:p.rank||0,color:COLORS[i]};});
 current=s.current;rolling=false;finished=false;
 show('snake-game');renderAll();
 msg('সংরক্ষিত খেলা চালু হয়েছে। '+players[current].name+'-এর পালা।');
};
window.restartSnakeGame=function(){
 if(!players.length)return;
 var n=players.length;players=newPlayers(n);current=0;rolling=false;finished=false;
 renderAll();save();msg('নতুন খেলা শুরু! '+players[0].name+' ছক্কা ফেলুন 🎲');
};
window.exitSnakeGame=function(){
 save();show('main-home');
 if(historyDepth>0){var s=historyDepth;historyDepth=0;try{history.go(-s);}catch(e){}}
};
window.addEventListener('popstate',function(){
 if(document.body.classList.contains('snake-game-active')){save();show('main-home');if(historyDepth>0)historyDepth--;}
 else if(document.body.classList.contains('snake-setup-active')){show('main-home');if(historyDepth>0)historyDepth--;}
});
document.addEventListener('keydown',function(e){
 if(e.key==='Escape'){
  if(document.body.classList.contains('snake-game-active'))window.exitSnakeGame();
  else if(document.body.classList.contains('snake-setup-active'))window.closeSnakeSetup();
 }
});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')save();});
/* ---------- board ---------- */
var CELL_TINTS=['#fff6f6','#f2c4c4'];
function svgEl(tag,attrs,parent){
 var e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(var k in attrs)e.setAttribute(k,attrs[k]);
 if(parent)parent.appendChild(e);return e;
}
function buildBoard(){
 var board=$('snake-board');if(!board)return;
 board.innerHTML='';board.classList.add('v165-board');board.setAttribute('data-no-translate','1');snakePaths={};
 for(var n=1;n<=100;n++){
  var c=centre(n),cell=document.createElement('div');
  cell.className='v165-cell';
  cell.style.left=(c.x-5)+'%';cell.style.top=(c.y-5)+'%';
  cell.style.background=CELL_TINTS[(Math.floor((n-1)/10)+(n-1)%10)%2];
  cell.innerHTML='<span class="v165-num">'+n+'</span>'+
   (n===100?'<span class="v165-flag v165-win">🚩</span>':'');
  board.appendChild(cell);
 }
 var svg=svgEl('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none','class':'v165-art','aria-hidden':'true'},board);
 /* ladders under snakes */
 Object.keys(LADDERS).forEach(function(k){
  var a=centre(+k),b=centre(LADDERS[k]);
  var ax=a.x*10,ay=a.y*10,bx=b.x*10,by=b.y*10;
  var dx=bx-ax,dy=by-ay,len=Math.sqrt(dx*dx+dy*dy),px=-dy/len*22,py=dx/len*22;
  [[ax+px,ay+py,bx+px,by+py],[ax-px,ay-py,bx-px,by-py]].forEach(function(l){
   svgEl('line',{x1:l[0],y1:l[1],x2:l[2],y2:l[3],stroke:'#00838f','stroke-width':13,'stroke-linecap':'round'},svg);
   svgEl('line',{x1:l[0],y1:l[1],x2:l[2],y2:l[3],stroke:'#4dd0e1','stroke-width':7,'stroke-linecap':'round'},svg);
  });
  var rungs=Math.max(3,Math.round(len/85));
  for(var i=1;i<rungs;i++){
   var t=i/rungs,x=ax+dx*t,y=ay+dy*t;
   svgEl('line',{x1:x+px,y1:y+py,x2:x-px,y2:y-py,stroke:'#0097a7','stroke-width':11,'stroke-linecap':'round'},svg);
   svgEl('line',{x1:x+px,y1:y+py,x2:x-px,y2:y-py,stroke:'#80deea','stroke-width':5,'stroke-linecap':'round'},svg);
  }
 });
 var skins=[['#2e9e2e','#8fe388'],['#27ae60','#a9dfbf'],['#1e9e4a','#82e0aa'],['#33b249','#a3e4a3'],['#229954','#abebc6']];
 Object.keys(SNAKES).forEach(function(k,i){
  var head=+k,a=centre(head),b=centre(SNAKES[k]);
  var ax=a.x*10,ay=a.y*10,bx=b.x*10,by=b.y*10;
  var dx=bx-ax,dy=by-ay,len=Math.sqrt(dx*dx+dy*dy)||1;
  var bend=Math.min(190,len*.45)*(i%2?1:-1),px=-dy/len*bend,py=dx/len*bend;
  function cl(v){return Math.max(45,Math.min(955,v));}
  var d='M '+ax+' '+ay+' C '+cl(ax+dx*.25+px)+' '+cl(ay+dy*.25+py)+', '+
        cl(ax+dx*.7-px)+' '+cl(ay+dy*.7-py)+', '+bx+' '+by;
  var skin=skins[i%skins.length];
  svgEl('path',{d:d,fill:'none',stroke:'rgba(0,0,0,.18)','stroke-width':30,'stroke-linecap':'round',
   transform:'translate(3 5)'},svg);
  var body=svgEl('path',{d:d,fill:'none',stroke:skin[0],'stroke-width':24,'stroke-linecap':'round'},svg);
  svgEl('path',{d:d,fill:'none',stroke:skin[1],'stroke-width':9,'stroke-linecap':'round',
   'stroke-dasharray':'4 26',opacity:.85},svg);
  snakePaths[head]=body;
  /* tail tip */
  svgEl('circle',{cx:bx,cy:by,r:9,fill:skin[0]},svg);
  /* head: big, eyes, tongue — clearly the mouth square */
  var g=svgEl('g',{transform:'translate('+ax+' '+ay+')'},svg);
  svgEl('ellipse',{cx:0,cy:0,rx:34,ry:19,fill:skin[0],stroke:'#fff','stroke-width':4},g);
  svgEl('ellipse',{cx:0,cy:5,rx:20,ry:9,fill:skin[1]},g);
  [-13,13].forEach(function(ex){
   svgEl('ellipse',{cx:ex,cy:-8,rx:9,ry:6,fill:'#fff'},g);
   svgEl('ellipse',{cx:ex,cy:-8,rx:4.5,ry:3,fill:'#111'},g);
  });
  svgEl('path',{d:'M 0 12 L 0 24 M 0 24 L -8 31 M 0 24 L 8 31',stroke:'#e53935',
   'stroke-width':5,fill:'none','stroke-linecap':'round'},g);
 });
 var layer=document.createElement('div');layer.className='v165-tokens';layer.id='v165-tokens';
 board.appendChild(layer);
 boardBuilt=true;
}
function tokenHTML(p){
 /* original লোকেশন পিন (local Ludo design-pawn): white pin body,
    round colour dot, thin own-colour border, tip at cell centre */
 return '<span class="v165-token-inner v168-pin-wrap" style="--pin:'+p.color.hex+';--pin-dark:'+p.color.dark+'">'+
  '<span class="v168-pin"><i></i></span></span>';
}
function placeTokens(animate){
 var layer=$('v165-tokens');if(!layer)return;
 if(tokenEls.length!==players.length){
  layer.innerHTML='';tokenEls=players.map(function(p){
   var t=document.createElement('div');t.className='v165-token';t.innerHTML=tokenHTML(p);
   layer.appendChild(t);return t;});
 }
 var byPos={};
 players.forEach(function(p){(byPos[p.pos]=byPos[p.pos]||[]).push(p.id);});
 players.forEach(function(p){
  var el=tokenEls[p.id],c=centre(p.pos),group=byPos[p.pos],idx=group.indexOf(p.id);
  var off=group.length>1?{x:(idx%2?2.1:-2.1),y:(idx<2?-1.2:1.2)}:{x:0,y:0};
  el.style.transition=animate?'left .24s ease,top .24s ease':'none';
  el.style.left=(c.x+off.x)+'%';el.style.top=(c.y+off.y)+'%';
  el.style.zIndex=10+p.id+(p.id===current?5:0);
  el.classList.toggle('v165-active',p.id===current&&!finished&&!p.rank);
  el.classList.toggle('v165-stacked',group.length>1);
 });
}
function hop(p){
 var inner=tokenEls[p.id]&&tokenEls[p.id].firstChild;if(!inner)return;
 inner.classList.remove('v165-hop');void inner.offsetWidth;inner.classList.add('v165-hop');
}
/* ---------- dice / players UI ---------- */
var PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function diceHTML(v){
 var s='<span class="v165-die">';
 for(var i=0;i<9;i++)s+='<i class="'+(PIPS[v].indexOf(i)>=0?'on':'')+'"></i>';
 return s+'</span>';
}
var lastRoll={};
function renderCorners(){
 var top=$('snake-top-corners'),bot=$('snake-bottom-corners');if(!top||!bot)return;
 top.innerHTML='';bot.innerHTML='';
 var order=[1,2,0,3];for(var oi=0;oi<4;oi++){var slot=order[oi];
  var card=document.createElement('div');
  var p=players[slot];
  var leftSide=(oi%2===0),topRow=(oi<2);
  /* V169: left cards dice LEFT + text right; right cards dice RIGHT + text left.
     Top row is rotate(180deg), so DOM order is reversed there to keep the
     visual side correct on screen. */
  var diceFirst=topRow?!leftSide:leftSide;
  if(!p){card.className='v165-corner v165-empty '+(leftSide?'v169-left':'v169-right');
   card.innerHTML=diceFirst?diceHTML(5)+'<span class="v165-corner-name">—</span>'
    :'<span class="v165-corner-name">—</span>'+diceHTML(5);}
  else{
   var active=slot===current&&!finished&&!p.rank;
   card.className='v165-corner '+(leftSide?'v169-left':'v169-right')+(active?' v165-turn v169-flash':'');
   card.style.borderColor=p.color.hex;
   card.style.setProperty('--turn-color',p.color.hex);
   var nameHTML='<span class="v165-corner-name"><i style="background:'+p.color.hex+'"></i>'+
    p.name+' <b>'+bn(p.pos)+'</b></span>';
   var diceBtn='<button type="button" class="v165-dice-btn" aria-label="ছক্কা ফেলুন" '+
    ((active&&!rolling)?'':'disabled')+' onclick="rollSnakeDice()">'+diceHTML(lastRoll[slot]||1)+'</button>';
   var rankHTML=p.rank?'<span class="v170-rank">'+RANKS[p.rank]+'</span>':'';
   if(p.rank)card.className+=' v170-finished';
   card.innerHTML=diceFirst?diceBtn+rankHTML+nameHTML:nameHTML+rankHTML+diceBtn;
  }
  (oi<2?top:bot).appendChild(card);
 }
}
function renderPlayers(){
 var list=$('snake-player-list');if(!list)return;
 list.innerHTML=players.map(function(p,i){
  return '<span class="v165-chip'+(i===current&&!finished&&!p.rank?' v165-chip-active':'')+
   '" style="border-color:'+p.color.hex+'"><i style="background:'+p.color.hex+'"></i>'+
   p.name+' <b>'+(p.rank?RANKS[p.rank]:bn(p.pos)+'/১০০')+'</b></span>';}).join('');
}
var RANKS=['','১ম','২য়','৩য়','৪র্থ'];
function finishedCount(){return players.filter(function(p){return p.rank>0;}).length;}
function nextPlayer(){
 for(var i=1;i<=players.length;i++){
  var n=(current+i)%players.length;
  if(!players[n].rank){current=n;return;}
 }
}
function msg(t){var m=$('snake-game-message');if(m)m.textContent=t;}
function renderAll(){
 if(!boardBuilt)buildBoard();
 placeTokens(false);renderCorners();renderPlayers();
}
/* ---------- movement ---------- */
function slideAlongSnake(p,head){
 return new Promise(function(resolve){
  var path=snakePaths[head],el=tokenEls[p.id];
  if(!path||!el||!path.getTotalLength){p.pos=SNAKES[head];placeTokens(true);setTimeout(resolve,350);return;}
  var total=path.getTotalLength(),start=null,dur=950;
  el.style.transition='none';
  function frame(ts){
   if(!start)start=ts;
   var t=Math.min(1,(ts-start)/dur),pt=path.getPointAtLength(total*t);
   el.style.left=(pt.x/10)+'%';el.style.top=(pt.y/10)+'%';
   if(t<1)requestAnimationFrame(frame);
   else{p.pos=SNAKES[head];placeTokens(false);resolve();}
  }
  requestAnimationFrame(frame);
 });
}
function glideTo(p,target,dur){
 return new Promise(function(resolve){
  var el=tokenEls[p.id];p.pos=target;
  if(el){el.style.transition='left '+dur+'ms ease-in-out,top '+dur+'ms ease-in-out';}
  placeTokens(false);
  if(el){el.style.transition='left '+dur+'ms ease-in-out,top '+dur+'ms ease-in-out';
   var c=centre(target);el.style.left=c.x+'%';el.style.top=c.y+'%';}
  setTimeout(resolve,dur+30);
 });
}
async function movePlayer(value){
 var p=players[current],note=p.name+' '+bn(value)+' পেয়েছেন। ';
 if(p.pos+value>100){
  note+='ঠিক ১০০ হতে ' + bn(100-p.pos) + ' লাগবে — গুটি এগোলো না। ';
  await wait(500);
  nextPlayer();
  msg(note+'এখন '+players[current].name+'-এর পালা।');
 }else{
  for(var s=0;s<value;s++){
   p.pos++;placeTokens(true);hop(p);play('move');await wait(250);
  }
  var guard=0;
  while(guard++<4&&(LADDERS[p.pos]||SNAKES[p.pos])){
   if(LADDERS[p.pos]){
    var from=p.pos;note+='🪜 মই! '+bn(from)+' থেকে '+bn(LADDERS[from])+' ঘরে উঠলেন। ';
    msg(note);tone('ladder');await wait(280);
    await glideTo(p,LADDERS[from],650);
   }else{
    var h=p.pos;note+='🐍 সাপের মুখ! '+bn(h)+' থেকে '+bn(SNAKES[h])+' ঘরে নেমে গেলেন। ';
    msg(note);tone('snake');await wait(320);
    await slideAlongSnake(p,h);
   }
  }
  if(p.pos===100){
   p.rank=finishedCount()+1;play('over');
   note+='🏆 '+p.name+' '+RANKS[p.rank]+' হয়েছেন! ';
   if(finishedCount()>=players.length-1){
    var last=players.filter(function(q){return !q.rank;})[0];
    if(last)last.rank=players.length;
    finished=true;
    try{localStorage.removeItem(SAVE_KEY);}catch(e){}
    placeTokens(false);renderCorners();renderPlayers();
    msg(note+'খেলা শেষ! '+players.slice().sort(function(a,b){return a.rank-b.rank;})
     .map(function(q){return RANKS[q.rank]+' '+q.name;}).join(' · ')+'। আবার খেলতে ↻ চাপুন।');
    refreshResume();return;
   }
   nextPlayer();
   msg(note+'এখন '+players[current].name+'-এর পালা।');
   save();placeTokens(false);renderCorners();renderPlayers();return;
  }
  /* V170: roll 1 = extra turn; six = no extra; same cell = no capture */
  if(value===1){
   msg(note+'১ পড়েছে — '+p.name+' আবার দান পাবেন!');
  }else{
   nextPlayer();
   msg(note+'এখন '+players[current].name+'-এর পালা।');
  }
 }
 save();placeTokens(false);renderCorners();renderPlayers();
}
window.rollSnakeDice=async function(){
 if(rolling||finished||!players.length)return;
 rolling=true;renderCorners();play('dice');
 var value=1+Math.floor(Math.random()*6);
 for(var i=0;i<8;i++){
  lastRoll[current]=1+Math.floor(Math.random()*6);renderCorners();await wait(85);
 }
 lastRoll[current]=value;renderCorners();await wait(220);
 await movePlayer(value);
 rolling=false;renderCorners();
};
/* test hooks (headless verification) */
window.__snakeV170=window.__snakeV169=window.__snakeV168=window.__snakeV167=window.__snakeV165={
 state:function(){return{players:players.map(function(p){return p.pos;}),ranks:players.map(function(p){return p.rank||0;}),current:current,finished:finished};},
 set:function(pos,cur,ranks){players.forEach(function(p,i){p.pos=pos[i];p.rank=ranks?ranks[i]:0;});current=cur||0;finished=false;renderAll();},
 roll:async function(v){rolling=true;lastRoll[current]=v;await movePlayer(v);rolling=false;renderCorners();},
 snakes:SNAKES,ladders:LADDERS
};
refreshResume();
})();
