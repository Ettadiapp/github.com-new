/* Manual sound settings */
(function(){
 const rows=[
  ['dice','🎲 ছক্কা','ছক্কা ঘোরার সময়'],
  ['exit','🚪 গুটি বের হওয়া','গুটি ঘর থেকে বের হলে'],
  ['move','👣 গুটি চলা','প্রতিটি ঘর চলার সময়'],
  ['capture','💥 গুটি কাটা','বিপক্ষের গুটি কাটলে'],
  ['safe','⭐ গুটি নিরাপদ ঘরে','গুটি নিরাপদ/স্টার ঘরে স্থির হলে'],
  ['back','↩️ কাটা গুটি ফিরে যাওয়া','কাটা গুটি ঘরে ফেরার সময়'],
  ['home','🏠 গুটি Home','গুটি Home-এ উঠলে'],
  ['victory','🏆 বিজয়','১/২/৩ নম্বর বিজয় হলে'],
  ['gameover','⏹️ Game Over','গেম সম্পূর্ণ শেষ হলে']
 ];
 window.v93OpenSoundSettings=function(e){
  if(e)e.stopPropagation();
  const m=document.getElementById('v93-sound-modal');
  if(!m)return;
  v93SyncSoundUI(); m.classList.add('open'); m.setAttribute('aria-hidden','false');
 };
 window.v93CloseSoundSettings=function(){
  const m=document.getElementById('v93-sound-modal');
  if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true');}
 };
 window.v93PickSound=function(name){
  const input=document.getElementById('v93-file-'+name);
  if(input) input.click();
 };
 window.v93FileChanged=function(name,input){
  const file=input && input.files && input.files[0];
  if(!file)return;
  const type=String(file.type||'').toLowerCase();
  const fileNameLower=String(file.name||'').toLowerCase();
  if(!type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(fileNameLower)){updateLog('⚠️ শুধু MP3/WAV/OGG অডিও ফাইল নির্বাচন করুন।');input.value='';return;}
  if(file.size>10*1024*1024){updateLog('⚠️ সাউন্ড ফাইল ১০ MB-এর মধ্যে রাখুন।');input.value='';return;}
  if(window.LudoSound && LudoSound.setCustom(name,file,file.name)){
    LudoSound.unlock();
    updateLog(`🔊 ${file.name} — ${name} সাউন্ড সেট হয়েছে।`);
    v93SyncSoundUI();
  } else updateLog('⚠️ সাউন্ডটি সেট করা যায়নি।');
  input.value='';
 };
 window.v93TestSound=function(name){
  if(!ludoAudioEnabled()){updateLog('🔇 অডিও টোন এখন Off করা আছে।');return;}
  if(window.LudoSound){
    // The Test button itself is a user gesture; unlock once, then play.
    LudoSound.unlock();
    const ok=LudoSound.play(name,0.92);
    updateLog(ok?'🔊 সাউন্ড Test করা হয়েছে।':'⚠️ এই সাউন্ড চালু করা যায়নি।');
  }
 };
 window.v93ClearSound=function(name){
  if(window.LudoSound){LudoSound.clearCustom(name);updateLog('🔊 সাউন্ডটি ডিফল্ট সাউন্ডে ফিরেছে।');v93SyncSoundUI();}
 };
 window.v93ResetAllSounds=function(){
  if(window.LudoSound){LudoSound.resetAll();updateLog('🔊 সব ম্যানুয়াল সাউন্ড ডিফল্টে ফিরে গেছে।');v93SyncSoundUI();}
 };
 window.v93SyncSoundUI=function(){
  rows.forEach(([name])=>{
   const label=document.getElementById('v93-name-'+name);
   const custom=window.LudoSound&&LudoSound.getCustom(name);
   if(label)label.textContent=custom&&custom.filename?custom.filename:'ডিফল্ট সাউন্ড';
  });
 };
 document.addEventListener('DOMContentLoaded',()=>setTimeout(v93SyncSoundUI,100));
 document.addEventListener('click',e=>{const m=document.getElementById('v93-sound-modal');if(m&&e.target===m)v93CloseSoundSettings();});
})();
