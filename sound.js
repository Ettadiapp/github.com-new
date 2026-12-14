/* Ludo Professional Sound Engine
   Sound-only patch for the existing game. No gameplay/UI logic is changed.
*/
(function () {
  'use strict';

  const FILES = {
    dice: 'sounds/dice-roll.mp3',
    exit: 'sounds/game-start.wav',
    move: 'sounds/token-move-pro.mp3',
    capture: 'sounds/token-capture.mp3',
    safe: 'sounds/token-safe-pro.mp3',
    back: 'sounds/token-capture.mp3',
    home: 'sounds/token-victory.wav',
    victory: 'sounds/token-victory.wav',
    gameover: 'sounds/game-over.wav',
    open: 'sounds/game-open.mp3'
  };

  const VOLUMES = {
    dice: 0.78, exit: 0.82, move: 0.42, capture: 0.92,
    safe: 0.72, back: 0.64, home: 0.86, victory: 0.95, gameover: 0.95
  };

  const pools = Object.create(null);
  const fileBroken = Object.create(null); /* V140: 404/missing sound files (browser) */
  const custom = Object.create(null);
  let audioContext = null;
  let unlocked = false;
  let startPlayed = false;
  let openPlayed = false;

  function getContext() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      audioContext = audioContext || new C();
      return audioContext;
    } catch (_) { return null; }
  }

  function createAudio(src, name) {
    const a = new Audio();
    a.preload = 'auto';
    a.src = src;
    a.setAttribute('playsinline', '');
    /* V140: browser play has no sounds/ folder on the server yet —
       remember the failure so the synth fallback plays instantly. */
    a.addEventListener('error', function () { if (name) fileBroken[name] = true; });
    return a;
  }

  function getPool(name) {
    if (!pools[name]) {
      pools[name] = [];
      const count = name === 'move' ? 6 : 3;
      for (let i = 0; i < count; i++) pools[name].push(createAudio(FILES[name], name));
    }
    return pools[name];
  }

  function chooseAudio(name) {
    const list = getPool(name);
    let a = list.find(x => x.paused || x.ended);
    if (!a) {
      a = list[0];
      try { a.pause(); a.currentTime = 0; } catch (_) {}
    }
    return a;
  }

  function synthStart() {
    const ctx = getContext();
    if (!ctx || ctx.state === 'suspended') return false;
    try {
      const now = ctx.currentTime;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'sine'; o2.type = 'triangle';
      o1.frequency.setValueAtTime(392, now);
      o1.frequency.exponentialRampToValueAtTime(784, now + 0.22);
      o2.frequency.setValueAtTime(523.25, now);
      o2.frequency.exponentialRampToValueAtTime(1046.5, now + 0.28);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.13, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      o1.connect(g); o2.connect(g); g.connect(ctx.destination);
      o1.start(now); o2.start(now);
      o1.stop(now + 0.36); o2.stop(now + 0.36);
      return true;
    } catch (_) { return false; }
  }

  function tone(ctx, freq, freq2, at, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (freq2 && freq2 !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.02);
    o.connect(g); g.connect(ctx.destination);
    o.start(at); o.stop(at + dur + 0.04);
  }
  function noiseBurst(ctx, at, dur, vol, freq) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = freq || 1800; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(at);
  }
  /* V140: full synth set used only when the real sound file is
     missing (browser without sounds/ folder). App files unchanged. */
  function synthNow(name, volume) {
    const ctx = getContext();
    if (!ctx) return false;
    const v = Math.min(0.22, Math.max(0.03, volume * 0.24));
    const t = ctx.currentTime;
    try {
      switch (name) {
        case 'dice': /* rattle */
          for (let i = 0; i < 6; i++) noiseBurst(ctx, t + i * 0.07, 0.05, v * 0.9, 1400 + Math.random() * 1200);
          tone(ctx, 300, 180, t + 0.42, 0.09, 'triangle', v * 0.7);
          break;
        case 'move': tone(ctx, 520, 700, t, 0.07, 'triangle', v * 0.8); break;
        case 'capture':
          noiseBurst(ctx, t, 0.16, v, 700);
          tone(ctx, 320, 90, t, 0.28, 'sawtooth', v);
          break;
        case 'back': tone(ctx, 520, 260, t, 0.2, 'triangle', v); break;
        case 'safe':
          tone(ctx, 660, 660, t, 0.12, 'sine', v);
          tone(ctx, 880, 880, t + 0.1, 0.18, 'sine', v);
          break;
        case 'exit':
          tone(ctx, 440, 440, t, 0.1, 'sine', v);
          tone(ctx, 660, 660, t + 0.09, 0.16, 'sine', v);
          break;
        case 'home': case 'victory':
          [523, 659, 784, 1046].forEach((f, i) => tone(ctx, f, f, t + i * 0.13, 0.24, 'sine', v));
          break;
        case 'gameover':
          [440, 349, 262, 196].forEach((f, i) => tone(ctx, f, f, t + i * 0.18, 0.26, 'triangle', v));
          break;
        case 'open':
          tone(ctx, 392, 784, t, 0.24, 'sine', v * 0.8);
          tone(ctx, 523, 1046, t + 0.05, 0.28, 'triangle', v * 0.7);
          break;
        default: tone(ctx, 440, 660, t, 0.15, 'sine', v);
      }
      return true;
    } catch (_) { return false; }
  }
  function synthFallback(name, volume) {
    const ctx = getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      /* V140: resume first, then play — previously the sound was
         silently dropped while the context was still suspended. */
      try {
        const p = ctx.resume();
        if (p && p.then) { p.then(() => synthNow(name, volume)).catch(() => {}); return true; }
      } catch (_) {}
      return false;
    }
    return synthNow(name, volume);
  }

  function unlock() {
    const ctx = getContext();
    try {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
    unlocked = true;
    return true;
  }

  function isEnabled() {
    try {
      return localStorage.getItem('eLudu_game_sound_enabled') !== 'false';
    } catch (_) { return true; }
  }

  function setEnabled(v) {
    try { localStorage.setItem('eLudu_game_sound_enabled', v ? 'true' : 'false'); } catch (_) {}
  }

  function play(name, volume) {
    if (!isEnabled()) return false;
    const vol = Math.max(0, Math.min(1, Number(volume) || VOLUMES[name] || 0.7));
    if (!unlocked) unlock();

    if (custom[name]) {
      try {
        const a = custom[name].audio;
        a.volume = vol;
        a.currentTime = 0;
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
        return true;
      } catch (_) {}
    }

    if (!FILES[name] || fileBroken[name]) return synthFallback(name, vol);

    try {
      const a = chooseAudio(name);
      a.volume = vol;
      a.muted = false;
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => { fileBroken[name] = true; synthFallback(name, vol); });
      }
      return true;
    } catch (_) {
      return synthFallback(name, vol);
    }
  }

  function playStart() {
    if (!isEnabled() || startPlayed) return false;
    startPlayed = true;
    return synthStart() || play('home', 0.55);
  }

  function playOpen() {
    if (!isEnabled() || openPlayed) return false;
    if (fileBroken.open) { if (synthFallback('open', 0.9)) openPlayed = true; return true; }
    try {
      const a = chooseAudio('open');
      a.volume = 0.92;
      a.muted = false;
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { openPlayed = true; }).catch(() => {
          fileBroken.open = true;
          if (synthFallback('open', 0.9)) openPlayed = true;
        });
      } else {
        openPlayed = true;
      }
      return true;
    } catch (_) {
      return synthStart();
    }
  }

  function setCustom(name, file, filename) {
    if (!file || !FILES[name]) return false;
    try {
      const url = URL.createObjectURL(file);
      const a = new Audio(url);
      a.preload = 'auto';
      a.setAttribute('playsinline', '');
      custom[name] = { audio: a, url: url, filename: filename || file.name || 'Custom sound' };
      return true;
    } catch (_) { return false; }
  }

  function clearCustom(name) {
    const c = custom[name];
    if (!c) return;
    try { c.audio.pause(); c.audio.src = ''; URL.revokeObjectURL(c.url); } catch (_) {}
    delete custom[name];
  }

  function resetAll() {
    Object.keys(custom).forEach(clearCustom);
  }

  function getCustom(name) {
    return custom[name] || null;
  }

  document.addEventListener('pointerdown', function () {
    if (!unlocked) unlock();
  }, { capture: true, passive: true });

  document.addEventListener('touchstart', function () {
    if (!unlocked) unlock();
  }, { capture: true, passive: true });

  document.addEventListener('keydown', function () {
    if (!unlocked) unlock();
  }, { capture: true, passive: true });

  window.LudoSound = {
    play, playStart, playOpen, unlock, isEnabled, setEnabled,
    setCustom, clearCustom, resetAll, getCustom,
    files: Object.assign({}, FILES)
  };
})();
