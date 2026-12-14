// Audio Effects
function ludoAudioEnabled() {
    // Game sounds are independent from the UI click-tone selector.
    // Older builds incorrectly disabled every game sound when tone was set to Off.
    try {
        return localStorage.getItem('eLudu_game_sound_enabled') !== 'false';
    } catch (_) { return true; }
}

let audioCtx = null;
function getDiceAudioContext(){ try { const C=window.AudioContext||window.webkitAudioContext; if(!C)return null; audioCtx=audioCtx||new C(); if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{}); return audioCtx; }catch(e){return null;} }

function playDiceSound() {
    if (!ludoAudioEnabled()) return;
    if (window.LudoSound && typeof LudoSound.playStart === 'function') LudoSound.playStart();
    playGameSound('dice', 0.86);
}

function playGameSound(name, volume = 0.78) {
    if (!ludoAudioEnabled()) return;
    if (window.LudoSound) {
        // Audio is unlocked by the user's pointer/touch gesture. Never re-unlock
        // during gameplay because the old unlock routine re-primed and paused audio.
        LudoSound.play(name, volume);
    }
}

function playStepSound() { playGameSound('move', 0.62); }
function playTokenExitSound() { playGameSound('exit', 0.82); }
function playTokenCaptureSound() { playGameSound('capture', 0.90); }
function playTokenSafeSound() { playGameSound('safe', 0.78); }
function playVictorySound() { playGameSound('victory', 0.95); }
function playGameOverSound() { playGameSound('gameover', 0.95); }
function playTokenBackSound() { playGameSound('back', 0.68); }
function playTokenHomeSound() { playGameSound('home', 0.92); }

function updateLog(msg) {
    // V133: turn/status text overlay removed by design.
    // Keep this function as a no-op so all existing game logic remains unchanged.
}

