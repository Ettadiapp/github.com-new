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

  function createAudio(src) {
    const a = new Audio();
    a.preload = 'auto';
    a.src = src;
    a.setAttribute('playsinline', '');
    return a;
  }

  function getPool(name) {
    if (!pools[name]) {
      pools[name] = [];
      const count = name === 'move' ? 6 : 3;
      for (let i = 0; i < count; i++) pools[name].push(createAudio(FILES[name]));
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

  function synthFallback(name, volume) {
    const ctx = getContext();
    if (!ctx || ctx.state === 'suspended') return false;
    const map = {
      dice: [210, 560, 0.16, 'square'],
      exit: [330, 660, 0.18, 'sine'],
      move: [440, 520, 0.07, 'triangle'],
      capture: [180, 90, 0.25, 'sawtooth'],
      safe: [520, 780, 0.18, 'sine'],
      back: [460, 250, 0.18, 'triangle'],
      home: [523, 1046, 0.30, 'sine'],
      victory: [523, 1046, 0.65, 'sine'],
      gameover: [440, 110, 0.70, 'triangle']
    };
    const p = map[name] || [440, 660, 0.15, 'sine'];
    try {
      const now = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = p[3];
      o.frequency.setValueAtTime(p[0], now);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, p[1]), now + p[2]);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.min(0.16, volume * 0.18), now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p[2] + 0.02);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + p[2] + 0.03);
      return true;
    } catch (_) { return false; }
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

    if (!FILES[name]) return synthFallback(name, vol);

    try {
      const a = chooseAudio(name);
      a.volume = vol;
      a.muted = false;
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => { synthFallback(name, vol); });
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
    try {
      const a = chooseAudio('open');
      a.volume = 0.92;
      a.muted = false;
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { openPlayed = true; }).catch(() => {
          // Mobile/WebView may reject the media element; use the unlocked WebAudio tone.
          if (synthStart()) openPlayed = true;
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
