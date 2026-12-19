/* ===== V157: সেভ খেলা — last 5 OFFLINE LOCAL games recorded =====
   Local only: never records computer (botPlayers), snake, or online
   friend games, and the button is hidden in those modes. Each local
   game is recorded progressively (compact snapshot per settled step)
   into localStorage; only the newest 5 are kept (FIFO). */
(function(){
'use strict';
var KEY='eLudu_saved_games_v157', MAX=5, COLORS=['blue','red','green','yellow'];
var BN={blue:'নীল',red:'লাল',green:'সবুজ',yellow:'হলুদ'};
var DOT={blue:'#2196f3',red:'#e53935',green:'#22b957',yellow:'#f2b705'};
var currentId=null, lastSig='', replay=null, suppressNew=0;

function load(){ try{var a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[];}catch(e){return[];} }
function store(a){ a=a.slice(0,MAX); try{localStorage.setItem(KEY,JSON.stringify(a));}catch(e){
  /* quota: trim oldest events' snapshots of oldest games, retry once */
  try{ while(a.length>1){a.pop();localStorage.setItem(KEY,JSON.stringify(a));break;} }catch(e2){}
} return a; }
function gameVisible(){var g=document.getElementById('game-wrapper');
  return !!(g&&g.style.display!=='none'&&g.getAttribute('aria-hidden')!=='true');}
function isLocal(){ try{
  return gameVisible() && !window.v137OnlineActive &&
    !(Array.isArray(botPlayers)&&botPlayers.length) &&
    !document.body.classList.contains('snake-game-active') &&
    !document.body.classList.contains('snake-setup-active');
}catch(e){return false;} }
function setupOf(){ var o={};
  try{o.manual=!!window.v143ManualDiceEnabled;}catch(e){}
  try{o.homeBack=!!homeBackEnabled;}catch(e){}
  try{o.pairBlock=(typeof v136PairBlockEnabled!=='undefined')?!!v136PairBlockEnabled:true;}catch(e){}
  try{o.autoCapture=(typeof v72AutoCapture!=='undefined')?!!v72AutoCapture:true;}catch(e){}
  try{o.facing=!!window.v109TokenFacing;}catch(e){}
  try{o.design=(typeof getV56TokenDesign==='function')?getV56TokenDesign():'spinpin';}catch(e){}
  return {players:activePlayers.slice(),names:Object.assign({},playerNames),
    tokenCount:tokenCount,double:(typeof doublePlayerEnabled!=='undefined')?!!doublePlayerEnabled:false,options:o};
}
function snap(){ var t={},l={};
  COLORS.forEach(function(c){var list=(tokens&&tokens[c])||[];
    t[c]=list.map(function(x){return x.pos;});
    l[c]=list.map(function(x){return x.loopBack?1:0;}).join('');});
  var ranks=[]; try{ranks=(typeof v70VictoryRanks!=='undefined')?v70VictoryRanks.map(function(r){return [r.color,r.rank];}):[];}catch(e){}
  var mp=[],mb=0;try{mp=(window.v143ManualDicePool||[]).slice();mb=window.v143ManualDiceBonusRolls||0;}catch(e){}
  return {t:t,l:l,cur:currentPlayerIndex,dice:diceValue,rolled:hasRolled?1:0,ranks:ranks,
    mp:mp,mb:mb,cs:(typeof consecutiveSixes!=='undefined'?consecutiveSixes:0),
    bonus:(typeof bonusTurn!=='undefined'&&bonusTurn)?1:0,
    over:(typeof v72GameOver!=='undefined'&&v72GameOver)?1:0};
}
function sig(s){return JSON.stringify([s.t,s.l,s.cur,s.dice,s.rolled,s.ranks,s.over,s.mp,s.mb,s.cs,s.bonus]);}
function stats0(players){var s={};players.forEach(function(c){
  s[c]={rolls:0,sixes:0,capMade:0,capLost:0,home:0};});return s;}
function newGame(){
  if(!isLocal()||replay)return null;
  var now=Date.now(), s=snap();
  var g={id:'g'+now+'_'+Math.floor(Math.random()*1e6),startedAt:now,updatedAt:now,endedAt:0,
    status:'playing',name:'',setup:setupOf(),stats:stats0(activePlayers),events:[{at:now,k:'start',s:s}],
    resume:(typeof v51GetGameState==='function')?v51GetGameState():null};
  var a=load(); a.unshift(g); store(a);
  currentId=g.id; lastSig=sig(s); return g;
}
function cur(){var a=load();for(var i=0;i<a.length;i++)if(a[i].id===currentId)return{a:a,g:a[i]};return null;}
function record(){
  if(replay||!isLocal())return;
  if(typeof isMoving!=='undefined'&&isMoving)return;
  if(typeof isRolling!=='undefined'&&isRolling)return;
  var s=snap(), sg=sig(s);
  if(!currentId){
    /* attach to latest unfinished game with same setup (resume), else start */
    var a=load(), st=setupOf();
    if(a.length&&a[0].status==='playing'&&JSON.stringify(a[0].setup.players)===JSON.stringify(st.players)
       &&a[0].setup.tokenCount===st.tokenCount){currentId=a[0].id;}
    else { newGame(); return; }
  }
  if(sg===lastSig)return;
  var found=cur(); if(!found){currentId=null;return;}
  var g=found.g, prev=g.events.length?g.events[g.events.length-1].s:null;
  var kind='move', now=Date.now();
  if(prev){
    var actor=g.setup.players[prev.cur]||g.setup.players[s.cur];
    var isRoll=s.rolled&&s.dice>0&&(!prev.rolled||prev.cur!==s.cur||prev.dice!==s.dice)
      &&JSON.stringify(prev.t)===JSON.stringify(s.t);
    if(isRoll){kind='roll';var rc=g.setup.players[s.cur];
      if(g.stats[rc]){g.stats[rc].rolls++;if(s.dice===6)g.stats[rc].sixes++;}}
    COLORS.forEach(function(c){
      var before=(prev.t[c]||[]),after=(s.t[c]||[]);
      for(var i=0;i<Math.min(before.length,after.length);i++){
        if(before[i]>=0&&after[i]===-1){ /* captured */
          if(g.stats[c])g.stats[c].capLost++;
          if(actor&&actor!==c&&g.stats[actor])g.stats[actor].capMade++;
          kind='capture';
        }
      }
    });
  }
  g.events.push({at:now,k:kind,s:s}); g.updatedAt=now; lastSig=sg;
  try{g.resume=v51GetGameState();}catch(e){}
  /* home counts + finish */
  g.setup.players.forEach(function(c){var homePos=56;
    g.stats[c].home=(s.t[c]||[]).filter(function(p){return p>=homePos;}).length;});
  var needed=g.setup.double?2:Math.max(1,g.setup.players.length-1);
  if((s.over||s.ranks.length>=needed)&&g.status!=='finished'){
    g.status='finished'; g.endedAt=now;
    g.winner=(s.ranks.filter(function(r){return r[1]===1;})[0]||[])[0]||null;
    g.events.push({at:now,k:'end',s:s});
  }
  store(found.a);
}
/* ---- new-game detection ---- */
function wrapNew(name,after){
  var orig=window[name];
  if(typeof orig!=='function'||orig.__v157)return;
  var w=function(){var r=orig.apply(this,arguments);
    if(!replay&&Date.now()>suppressNew){try{after();}catch(e){}} return r;};
  w.__v157=true; window[name]=w;
}
/* resetGameData is a global function declaration (window property) */
(function(){
  var orig=window.resetGameData;
  if(typeof orig==='function'&&!orig.__v157){
    var w=function(){var r=orig.apply(this,arguments);
      if(!replay&&isLocal()&&Date.now()>suppressNew){
        /* coalesce setMode+setTokenCount double resets */
        clearTimeout(w.__t); w.__t=setTimeout(function(){if(isLocal()&&!replay)newGame();},350);
      } return r;};
    w.__v157=true; window.resetGameData=w;
  }
})();
wrapNew('startStandardLudo',function(){setTimeout(function(){if(isLocal())newGame();},60);});
wrapNew('resumeStandardLudo',function(){currentId=null;lastSig='';});

/* count every roll even when auto-move follows immediately */
(function(){
  var orig=window.rollDice;
  if(typeof orig!=='function'||orig.__v157)return;
  var w=function(){var before=(typeof isRolling!=='undefined')?isRolling:false;
    var r=orig.apply(this,arguments);
    if(!before&&typeof isRolling!=='undefined'&&isRolling&&isLocal()&&!replay){
      var color=activePlayers[currentPlayerIndex],val=diceValue;
      setTimeout(function(){
        if(replay||!isLocal()||!currentId)return;
        var found=cur();if(!found)return;var g=found.g;
        var last=g.events[g.events.length-1];
        if(last&&last.k==='roll'&&last.s.dice===val&&Date.now()-last.at<1600)return;
        var s=snap();s.dice=val;s.rolled=1;
        if(g.stats[color]){g.stats[color].rolls++;if(val===6)g.stats[color].sixes++;}
        g.events.push({at:Date.now(),k:'roll',s:s});g.updatedAt=Date.now();try{g.resume=v51GetGameState();}catch(e){}
        lastSig=sig(snap());store(found.a);
      },540);
    } return r;};
  w.__v157=true;window.rollDice=w;
})();
setInterval(function(){try{record();place();}catch(e){}},450);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')try{record();}catch(e){}});

/* ---- UI ---- */
var btn=document.createElement('button');
btn.id='v157-save-btn';btn.type='button';btn.setAttribute('data-no-translate','1');
btn.setAttribute('aria-label','সেভ খেলা');btn.title='সেভ খেলা';btn.innerHTML='💾';
btn.style.display='none';
var panel=document.createElement('div');panel.id='v157-panel';panel.setAttribute('data-no-translate','1');
panel.style.display='none';document.body.appendChild(panel);
var bar=document.createElement('div');bar.id='v157-replay-bar';bar.setAttribute('data-no-translate','1');
bar.style.display='none';document.body.appendChild(bar);
function place(){
  var lock=document.getElementById('v148-lock-btn');
  if(lock&&lock.parentNode&&btn.nextSibling!==lock)lock.parentNode.insertBefore(btn,lock);
  btn.style.setProperty('display','flex','important'); /* V158: icon on ALL screens */
}
try{new MutationObserver(function(){place();}).observe(document.body,{childList:true,subtree:true});}catch(e){}
place();
function bn(n){return String(n).replace(/\d/g,function(d){return '০১২৩৪৫৬৭৮৯'[d];});}
function fmtDate(ts){var d=new Date(ts);
  return bn(d.getDate())+'/'+bn(d.getMonth()+1)+'/'+bn(d.getFullYear())+' '+
    bn(((d.getHours()+11)%12)+1)+':'+bn(('0'+d.getMinutes()).slice(-2))+(d.getHours()>=12?' PM':' AM');}
function fmtDur(ms){var s=Math.max(0,Math.round(ms/1000)),m=Math.floor(s/60);
  return bn(m)+' মিনিট '+bn(s%60)+' সেকেন্ড';}
function nameOf(g,c){return (g.setup.names&&g.setup.names[c])||BN[c]||c;}
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(ch){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch];});}
function closePanel(){panel.style.display='none';}
function openPanel(){
  var a=load();
  var h='<div class="v157-card"><div class="v157-head"><b>💾 সেভ খেলা</b>'+
    '<button type="button" class="v157-x" data-act="close">✕</button></div>'+
    '<div class="v157-sub">সর্বশেষ '+bn(a.length)+'টি লোকাল খেলা (সর্বোচ্চ ৫টি থাকে)</div>';
  if(!a.length)h+='<div class="v157-empty">এখনো কোনো খেলা সেভ হয়নি। লোকাল খেলা শুরু করলেই এখানে সেভ হবে।</div>';
  a.forEach(function(g,i){
    var players=g.setup.players.map(function(c){
      return '<span class="v157-dot" style="background:'+DOT[c]+'"></span>'+esc(nameOf(g,c));}).join(' · ');
    var status=g.status==='finished'
      ? '🏆 বিজয়ী: '+esc(g.winner?nameOf(g,g.winner):'—')
      : '▶ চলমান খেলা';
    h+='<div class="v157-game"><div class="v157-gtop"><b>'+bn(i+1)+'.</b> '+
      '<span class="v158-gname">'+esc(g.name||fmtDate(g.startedAt))+'</span>'+
      '<button type="button" class="v158-rename" data-act="rename" data-id="'+g.id+'" aria-label="নাম বদলান">✏️</button>'+
      '<span class="v157-status">'+status+'</span></div>'+
      (g.name?'<div class="v157-sub">'+fmtDate(g.startedAt)+'</div>':'')+
      '<div class="v157-players">'+players+' · '+bn(g.setup.tokenCount)+' গুটি · <b>'+(g.setup.double?'ডাবল খেলা':'সিঙ্গেল খেলা')+'</b>'+
      ' · '+bn(g.events.length)+' চাল · '+fmtDur((g.endedAt||g.updatedAt)-g.startedAt)+'</div>'+
      '<div class="v157-actions">'+
      '<button type="button" data-act="analysis" data-id="'+g.id+'">📊 বিশ্লেষণ</button>'+
      '<button type="button" data-act="replay" data-id="'+g.id+'">▶ রিপ্লে</button>'+
      '<button type="button" data-act="again" data-id="'+g.id+'">🎲 আবার খেলুন</button>'+
      '<button type="button" class="v157-del" data-act="delete" data-id="'+g.id+'">🗑 মুছে ফেলা</button>'+
      '</div><div class="v157-analysis" id="v157-an-'+g.id+'" style="display:none"></div></div>';
  });
  h+='</div>'; panel.innerHTML=h; panel.style.display='block';
}
function analysisHtml(g){
  var last=g.events[g.events.length-1], ranks={};
  if(last)last.s.ranks.forEach(function(r){ranks[r[0]]=r[1];});
  var h='<table class="v157-table"><tr><th>খেলোয়াড়</th><th>দান</th><th>ছক্কা</th>'+
    '<th>কেটেছে</th><th>কাটা গেছে</th><th>হোম</th><th>র‍্যাংক</th></tr>';
  g.setup.players.forEach(function(c){var s=g.stats[c]||{};
    h+='<tr><td><span class="v157-dot" style="background:'+DOT[c]+'"></span>'+esc(nameOf(g,c))+'</td>'+
      '<td>'+bn(s.rolls||0)+'</td><td>'+bn(s.sixes||0)+'</td><td>'+bn(s.capMade||0)+'</td>'+
      '<td>'+bn(s.capLost||0)+'</td><td>'+bn(s.home||0)+'/'+bn(g.setup.tokenCount)+'</td>'+
      '<td>'+(ranks[c]?bn(ranks[c]):'—')+'</td></tr>';});
  h+='</table><div class="v157-sub">শুরু: '+fmtDate(g.startedAt)+' · সময়: '+
    fmtDur((g.endedAt||g.updatedAt)-g.startedAt)+' · মোট চাল: '+bn(g.events.length)+'</div>';
  return h;
}
panel.addEventListener('click',function(ev){
  var b=ev.target.closest?ev.target.closest('button[data-act]'):null; if(!b)return;
  var act=b.getAttribute('data-act'), id=b.getAttribute('data-id');
  if(act==='close'){closePanel();return;}
  var a=load(), g=null; a.forEach(function(x){if(x.id===id)g=x;}); if(!g)return;
  if(act==='analysis'){var el=document.getElementById('v157-an-'+id);
    if(el){var open=el.style.display!=='none';el.innerHTML=analysisHtml(g);el.style.display=open?'none':'block';}}
  else if(act==='delete'){
    if(confirm('এই সেভ খেলাটি মুছে ফেলবেন?')){
      store(a.filter(function(x){return x.id!==id;}));
      if(currentId===id)currentId=null; openPanel();
    }}
  else if(act==='rename'){
    var nm=prompt('খেলার নাম দিন',g.name||'');
    if(nm!==null){g.name=String(nm).trim().slice(0,60);store(a);openPanel();}}
  else if(act==='replay'){closePanel();startReplay(g);}
  else if(act==='again'){closePanel();playAgain(g);}
});
btn.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();
  if(replay)return; openPanel();});

/* ---- replay ---- */
function applySetup(g){
  activePlayers=g.setup.players.slice(); botPlayers=[]; tokenCount=g.setup.tokenCount;
  playerNames=Object.assign({},playerNames,g.setup.names);
  if(typeof doublePlayerEnabled!=='undefined')doublePlayerEnabled=!!g.setup.double;
  var gw=document.getElementById('game-wrapper');
  if(gw)gw.classList.toggle('two-player-mode',activePlayers.length===2);
  COLORS.forEach(function(c){var card=document.getElementById('card-'+c);
    if(card)card.style.display=activePlayers.includes(c)?'flex':'none';});
}
function applySnap(g,s){
  COLORS.forEach(function(c){var pos=s.t[c]||[],lp=s.l[c]||'';
    tokens[c]=pos.map(function(p,i){return{id:i,pos:p,loopBack:lp[i]==='1'};});
    while(tokens[c].length<tokenCount)tokens[c].push({id:tokens[c].length,pos:-1,loopBack:false});
  });
  currentPlayerIndex=Math.min(s.cur,activePlayers.length-1);
  diceValue=s.dice; hasRolled=!!s.rolled; isMoving=false; isRolling=false;
  if(typeof v70VictoryRanks!=='undefined')
    v70VictoryRanks=s.ranks.map(function(r){return{color:r[0],rank:r[1]};});
  if(typeof renderTokens==='function')renderTokens();
  COLORS.forEach(function(c){var box=document.getElementById('dice-'+c);
    if(box)box.innerHTML='<span class="dice-visual neutral-dice" aria-hidden="true"></span>';});
  if(s.dice>0&&typeof renderColoredDice==='function'){
    var col=activePlayers[currentPlayerIndex],box2=document.getElementById('dice-'+col);
    if(box2)renderColoredDice(box2,s.dice,col);}
  if(typeof updateCardsUI==='function')try{updateCardsUI();}catch(e){}
}
function showBoard(){['standard-ludo-setup','computer-setup'].forEach(function(id){
    var el=document.getElementById(id);if(el)el.style.display='none';});
  if(typeof openLudoHome==='function')openLudoHome();}
function startReplay(g){
  if(!g.events.length)return;
  replay={g:g,idx:0,playing:false,timer:0,speed:1,
    live:(typeof v51GetGameState==='function')?v51GetGameState():null,
    liveRanks:(typeof v70VictoryRanks!=='undefined')?JSON.parse(JSON.stringify(v70VictoryRanks)):[]};
  suppressNew=Date.now()+100000000;
  showBoard();
  applySetup(g); showStep(0); bar.style.display='flex'; place();
}
function showStep(i){
  if(!replay)return;
  replay.idx=Math.max(0,Math.min(replay.g.events.length-1,i));
  var ev=replay.g.events[replay.idx];
  applySnap(replay.g,ev.s);
  var label={start:'খেলা শুরু',roll:'ছক্কা',move:'চাল',capture:'গুটি কাটা',end:'খেলা শেষ'}[ev.k]||ev.k;
  var sp=[1,2,3,4].map(function(x){return '<button type="button" data-r="speed" data-v="'+x+'"'+
    (replay.speed===x?' style="background:#1769cf;color:#fff"':'')+'>'+bn(x)+'x</button>';}).join('');
  bar.innerHTML='<div style="display:flex;align-items:center;gap:6px;width:100%">'+
    '<button type="button" data-r="prev">⏮</button>'+
    '<button type="button" data-r="play">'+(replay.playing?'⏸':'▶')+'</button>'+
    '<button type="button" data-r="next">⏭</button>'+sp+
    '<button type="button" data-r="exit">✕</button></div>'+
    '<div style="display:flex;align-items:center;gap:8px;width:100%">'+
    '<input type="range" id="v171-seek" min="0" max="'+(replay.g.events.length-1)+'" value="'+replay.idx+'" style="flex:1;min-width:0">'+
    '<span class="v157-rlabel">রিপ্লে '+bn(replay.idx+1)+'/'+bn(replay.g.events.length)+' · '+label+'</span></div>';
  var seek=document.getElementById('v171-seek');
  if(seek){seek.addEventListener('input',function(){stopPlay();showStep(parseInt(seek.value,10)||0);});}
}
function stopPlay(){if(replay){replay.playing=false;clearInterval(replay.timer);}}
function startPlay(){ if(!replay)return; replay.playing=true; showStep(replay.idx);
  clearInterval(replay.timer);
  replay.timer=setInterval(function(){ if(!replay)return;
    if(replay.idx>=replay.g.events.length-1){stopPlay();showStep(replay.idx);return;}
    showStep(replay.idx+1); }, Math.round(900/replay.speed)); }
function exitReplay(){
  if(!replay)return; stopPlay();
  var live=replay.live, ranks=replay.liveRanks; replay=null; suppressNew=Date.now()+600;
  bar.style.display='none';
  if(live&&typeof v51RestoreGame==='function'){
    try{localStorage.setItem('eLudu_saved_game_standard_v09',JSON.stringify(live));}catch(e){}
    v51RestoreGame('standard');
  }
  if(typeof v70VictoryRanks!=='undefined')v70VictoryRanks=ranks;
  if(typeof renderTokens==='function')renderTokens();
  currentId=null; lastSig=''; place();
}
bar.addEventListener('click',function(ev){
  var b=ev.target.closest?ev.target.closest('button[data-r]'):null; if(!b||!replay)return;
  var r=b.getAttribute('data-r');
  if(r==='prev'){stopPlay();showStep(replay.idx-1);}
  else if(r==='next'){stopPlay();showStep(replay.idx+1);}
  else if(r==='exit'){exitReplay();}
  else if(r==='speed'){replay.speed=parseInt(b.getAttribute('data-v'),10)||1;
    if(replay.playing)startPlay(); else showStep(replay.idx);}
  else if(r==='play'){
    if(replay.playing){stopPlay();showStep(replay.idx);} else startPlay();
  }
});
/* block board interaction during replay (except replay bar) */
['pointerdown','click','touchstart'].forEach(function(type){
  document.addEventListener(type,function(ev){
    if(!replay)return;
    if(ev.target.closest&&ev.target.closest('#v157-replay-bar'))return;
    if(ev.target.closest&&(ev.target.closest('.token')||ev.target.closest('.card-dice-box'))){
      ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();}
  },true);
});
function stateFromSnap(g){
  var ev=g.events[g.events.length-1], sn=ev?ev.s:null; if(!sn)return null;
  var toks={}; COLORS.forEach(function(c){var pos=sn.t[c]||[],lp=sn.l[c]||'';
    toks[c]=pos.map(function(p,i){return{id:i,pos:p,loopBack:lp[i]==='1'};});
    while(toks[c].length<g.setup.tokenCount)toks[c].push({id:toks[c].length,pos:-1,loopBack:false});});
  var o=g.setup.options||{};
  return {tokens:toks,activePlayers:g.setup.players.slice(),botPlayers:[],
    tokenCount:g.setup.tokenCount,playerNames:Object.assign({},g.setup.names),
    doublePlayerEnabled:!!g.setup.double,pairFirstSixUnlocked:null,
    currentPlayerIndex:sn.cur,diceValue:sn.dice,hasRolled:!!sn.rolled,
    consecutiveSixes:sn.cs||0,forceNonSixNext:false,bonusTurn:!!sn.bonus,
    lastMoveGroupSize:1,lastMoveSnapshot:null,
    manualDiceEnabled:!!o.manual,manualDicePool:(sn.mp||[]).slice(),
    manualDiceBonusRolls:sn.mb||0};
}
function playAgain(g){
  if(g.status==='finished'){
    /* finished: fresh game, same setup (new entry) */
    suppressNew=Date.now()+800;
    if(typeof setMode==='function')setMode(g.setup.players.length);
    if(typeof setTokenCount==='function')setTokenCount(g.setup.tokenCount);
    playerNames=Object.assign({},playerNames,g.setup.names);
    if(typeof doublePlayerEnabled!=='undefined')doublePlayerEnabled=!!g.setup.double;
    showBoard();
    if(typeof renderTokens==='function')renderTokens();
    setTimeout(function(){suppressNew=0;newGame();
      if(typeof v51SaveGame==='function')v51SaveGame();},120);
    return;
  }
  /* V158: resume exact saved position, continue same entry */
  var state=g.resume||stateFromSnap(g); if(!state)return;
  suppressNew=Date.now()+1500;
  showBoard(); applySetup(g);
  try{localStorage.setItem('eLudu_saved_game_standard_v09',JSON.stringify(state));}catch(e){}
  if(typeof v51RestoreGame==='function')v51RestoreGame('standard');
  var last=g.events[g.events.length-1];
  if(typeof v70VictoryRanks!=='undefined'&&last)
    v70VictoryRanks=last.s.ranks.map(function(r){return{color:r[0],rank:r[1]};});
  if(typeof v72GameOver!=='undefined')v72GameOver=false;
  var o=g.setup.options||{};
  try{if(typeof homeBackEnabled!=='undefined')homeBackEnabled=!!o.homeBack;}catch(e){}
  try{if(typeof v136PairBlockEnabled!=='undefined')v136PairBlockEnabled=o.pairBlock!==false;}catch(e){}
  if(typeof renderTokens==='function')renderTokens();
  if(typeof updateCardsUI==='function')try{updateCardsUI();}catch(e){}
  currentId=g.id; lastSig=sig(snap());
  if(typeof v51SaveGame==='function')v51SaveGame();
  place();
}
window.v157SavedGames={load:load,newGame:newGame,record:record,open:openPanel,resume:playAgain,
  isLocal:isLocal,replay:function(){return replay;}};
})();
