/* ===== V72: first-six exit, automatic capture switch, game-over fireworks ===== */
const V72_CAPTURE_KEY = 'eLudu_v72_auto_capture';
let v72AutoCapture = true;
try {
    const saved = localStorage.getItem(V72_CAPTURE_KEY);
    if (saved !== null) v72AutoCapture = saved !== 'false';
} catch(e) {}

function v72SaveCapture() {
    try { localStorage.setItem(V72_CAPTURE_KEY, v72AutoCapture ? 'true' : 'false'); } catch(e) {}
}

/* ===== V90: optional dice-bias controls ===== */
const V90_DICE_PREF_KEY = 'eLudu_v90_dice_preferences';
let v90DicePrefs = { sixBoost: true, captureBoost: true };
try {
    const saved = JSON.parse(localStorage.getItem(V90_DICE_PREF_KEY) || '{}');
    if (saved && typeof saved === 'object') {
        if (typeof saved.sixBoost === 'boolean') v90DicePrefs.sixBoost = saved.sixBoost;
        if (typeof saved.captureBoost === 'boolean') v90DicePrefs.captureBoost = saved.captureBoost;
    }
} catch(e) {}

function v90SaveDicePrefs() {
    try { localStorage.setItem(V90_DICE_PREF_KEY, JSON.stringify(v90DicePrefs)); } catch(e) {}
}
function v90SyncDicePrefsUI() {
    const six = document.getElementById('v90-six-boost-checkbox');
    const cap = document.getElementById('v90-capture-boost-checkbox');
    const sixStatus = document.getElementById('v90-six-boost-status');
    const capStatus = document.getElementById('v90-capture-boost-status');
    if (six) six.checked = v90DicePrefs.sixBoost;
    if (cap) cap.checked = v90DicePrefs.captureBoost;
    if (sixStatus) sixStatus.innerText = v90DicePrefs.sixBoost ? 'অন' : 'অফ';
    if (capStatus) capStatus.innerText = v90DicePrefs.captureBoost ? 'অন' : 'অফ';
}
function toggleV90SixBoost(event) {
    if (event) event.stopPropagation();
    v90DicePrefs.sixBoost = !v90DicePrefs.sixBoost;
    v90SaveDicePrefs(); v90SyncDicePrefsUI();
    updateLog(v90DicePrefs.sixBoost ? '🎲 বেশি ছক্কা চালু — ১০ দানে প্রায় ৫টি ছক্কার ভারসাম্য' : '🎲 বেশি ছক্কা বন্ধ — স্বাভাবিক দান');
}
function toggleV90CaptureBoost(event) {
    if (event) event.stopPropagation();
    v90DicePrefs.captureBoost = !v90DicePrefs.captureBoost;
    v90SaveDicePrefs(); v90SyncDicePrefsUI();
    updateLog(v90DicePrefs.captureBoost ? '🎯 কাটার দান বেশি পাওয়ার অপশন চালু' : '🎯 কাটার দান বেশি পাওয়ার অপশন বন্ধ');
}

// Per-player 10-roll balancing. This makes the six preference measurable rather than
// merely changing a random weight. It aims for exactly five sixes in each completed
// block of ten rolls, while still respecting the existing two-consecutive-six rule.
const v90SixBalance = {};
function v90SixState(color) {
    if (!v90SixBalance[color]) v90SixBalance[color] = { rolls: 0, sixes: 0 };
    if (v90SixBalance[color].rolls >= 10) v90SixBalance[color] = { rolls: 0, sixes: 0 };
    return v90SixBalance[color];
}




// V110: weighted dice distribution and per-player 100-roll accounting.
// Each roll is sampled independently using the requested 100-point weights.
const V110_DICE_WEIGHTS = [1, 1, 1, 1, 1, 1]; // Ludo King-style fair dice: uniformly distributed 1..6
const v110DiceStats = {};
function v110DiceState(color) {
    if (!v110DiceStats[color]) v110DiceStats[color] = { rolls: 0, counts: [0, 0, 0, 0, 0, 0] };
    return v110DiceStats[color];
}
function v110UpdateDiceStatsUI(color) {
    const el = document.getElementById('v110-dice-stats');
    if (!el) return;
    const st = v110DiceState(color);
    const name = (typeof playerNames !== 'undefined' && playerNames[color]) || color;
    const sample = st.rolls === 0 ? 0 : (st.rolls % 100 || 100);
    const counts = st.counts.map((n, i) => `${i + 1}: ${n}`).join('  |  ');
    el.innerText = `${name}: ${sample}/১০০ দান  •  ${counts}`;
}
// V140: একই নিয়মে সব কালার/প্লেয়ারকে কিছুটা বেশি ছক্কার সুযোগ,
// এবং প্রতি খেলোয়াড়ের নিজস্ব ৩০-দানের ব্লকে ১০টি ছক্কার লক্ষ্য।
// এটি দীর্ঘমেয়াদি ভারসাম্য দেয়; নির্দিষ্ট ব্লকে লক্ষ্য পূরণ না হলে
// অবশিষ্ট দানে ঘাটতি সামঞ্জস্য হয়। জোর করে ৩য় ধারাবাহিক ৬ আগের নিয়মেই আটকায়।
const v140SixBalance = Object.create(null);

function v90ChooseDiceValue(color, forceNonSix = false) {
    const state = v110DiceState(color);
    if (state.rolls > 0 && state.rolls % 100 === 0) {
        state.counts = [0, 0, 0, 0, 0, 0];
    }

    // V154: ছক্কা স্বাভাবিকের চেয়ে সামান্য বেশি — ১৮% (স্বাভাবিক ১৬.৭%);
    // বাকি ৮২% ১–৫-এর মধ্যে সমান (প্রতিটি ১৬.৪%)।
    // একমাত্র ব্যতিক্রম: কোনো গুটি বোর্ডে না থাকলে প্রথম ছক্কা ৬০%
    // (বাকি ৪০% ১–৫ সমান, প্রতিটি ৮%)। পরপর দুই ছক্কার পর
    // জোর করে ১–৫ (forceNonSix) নিয়ম অপরিবর্তিত। ম্যানুয়াল দান
    // এই ফাংশন ব্যবহার করে না, তাই সেখানে কোনো পরিবর্তন নেই।
    const hasOpenedHand = (tokens[color] || []).some(t => t && t.pos >= 0);
    let value;
    if (forceNonSix) {
        value = Math.floor(Math.random() * 5) + 1;
    } else if (!hasOpenedHand) {
        value = Math.random() < 0.60 ? 6 : (Math.floor(Math.random() * 5) + 1);
    } else {
        value = Math.random() < 0.18 ? 6 : (Math.floor(Math.random() * 5) + 1);
    }

    state.rolls++;
    state.counts[value - 1]++;
    v110UpdateDiceStatsUI(color);
    return value;
}

function toggleV72AutoCapture(event) {
    if (event) event.stopPropagation();
    v72AutoCapture = !v72AutoCapture;
    v72SaveCapture();
    const box = document.getElementById('v72-auto-capture-checkbox');
    if (box) box.checked = v72AutoCapture;
    const status = document.getElementById('v72-auto-capture-status');
    if (status) status.innerText = v72AutoCapture ? 'অন' : 'অফ';
    updateLog(v72AutoCapture ? '✂️ অটোমেটিক গুটি কাটা চালু' : '✋ অটোমেটিক গুটি কাটা বন্ধ');
}

// V92: যখন অটোমেটিক গুটি কাটা ON থাকে, মানব প্লেয়ারও কম্পিউটারের মতো
// কাটার উপযুক্ত গুটিটি নিজে থেকেই নির্বাচন করে চাল দেবে।
function v92AutoCaptureEnabled() {
    const box = document.getElementById('v72-auto-capture-checkbox');
    if (box) return !!box.checked;
    return !!v72AutoCapture;
}

function v92FindCaptureMoves(color, movable) {
    if (!v92AutoCaptureEnabled()) return [];
    const moves = [];
    (movable || []).forEach(item => {
        const token = item.t;
        if (!token || token.pos < 0 || token.pos >= v99LaneStart(token)) return;
        const key = pathKeyAfterMove(item.color || color, token, diceValue);
        if (!key) return;
        if (specialCells[key] && String(specialCells[key]).includes('star-cell')) return;
        const opponents = opponentStackAtKey(item.color || color, key);
        if (!opponents.length) return;
        // V164: mirror checkCut's grouping — in Double Player mode the
        // two colours of one team (e.g. red + yellow on one cell) form
        // ONE protected pair, so a single token landing there captures
        // nobody and must not be auto-moved as a "capture" (the player
        // keeps the choice of another move). Only a group of exactly
        // one opponent token is a true capture for a single mover.
        const groups = {};
        opponents.forEach(o => {
            const gk = (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled &&
                activePlayers.length === 4 && typeof vPairTeamKey === 'function')
                ? vPairTeamKey(o.color) : o.color;
            groups[gk] = (groups[gk] || 0) + 1;
        });
        const hasSingle = Object.keys(groups).some(k => groups[k] === 1);
        if (hasSingle) moves.push(item);
    });
    return moves;
}

function v92AutoMoveForCapture(color, movable) {
    if (!v92AutoCaptureEnabled() || !movable || !movable.length) return false;
    const captures = v92FindCaptureMoves(color, movable);
    // V110: auto-capture only when exactly ONE capture move exists.
    // With two or more captures in the same roll, leave the choice to
    // the player; likewise when a pair Double choice exists.
    if (captures.length !== 1) return false;
    if (typeof v110PairChoiceAvailable === 'function' &&
        v110PairChoiceAvailable(color, diceValue)) return false;
    // V152: never auto-capture away the আবার ঘুরবে hold choice.
    if (typeof v152LoopChoicePending === 'function' &&
        v152LoopChoicePending(captures[0].color || color, captures[0].t)) return false;
    const pick = captures[0];
    updateLog(`✂️ অটোমেটিক গুটি কাটা: ${playerNames[pick.color || color] || pick.color || color}`);
    setTimeout(() => moveToken(pick.color || color, pick.idx), 180);
    return true;
}

function v72HasExited(color) {
    return (tokens[color] || []).some(t => t && t.pos >= 0);
}
function v72FirstSixAutoExit(color, dice) {
    if (dice !== 6 || v72HasExited(color)) return false;
    const idx = (tokens[color] || []).findIndex(t => t && t.pos === -1);
    if (idx < 0) return false;
    updateLog(`🎲 প্রথম ৬ — ${playerNames[color] || color}-এর ১টি গুটি অটোমেটিক বাইরে এসেছে`);
    setTimeout(() => moveToken(color, idx), 280);
    return true;
}

let v72GameOver = false;
function v72PlayVictorySound() {
    if (typeof playVictorySound === 'function') playVictorySound();
}
function v72Fireworks() {
    const board = document.getElementById('board');
    if (!board) return;
    const old = document.getElementById('v72-fireworks');
    if (old) old.remove();

    // Fireworks stay directly over the Ludo board, not over the whole screen.
    const host = document.createElement('div');
    host.id = 'v72-fireworks';
    host.setAttribute('aria-hidden', 'true');

    const bursts = [
        [18, 20, 0.00], [50, 14, 0.45], [82, 22, 0.85],
        [30, 53, 1.25], [70, 50, 1.65], [50, 78, 2.05],
        [12, 75, 2.45], [88, 72, 2.85], [50, 40, 3.25]
    ];
    host.innerHTML = bursts.map(([x, y, delay], burstIndex) => {
        const sparks = Array.from({length: 18}, (_, i) =>
            `<i style="--angle:${i * 20}deg;--distance:${34 + (i % 5) * 9}px;--spark-delay:${delay}s;--hue:${(burstIndex * 43 + i * 19) % 360}"></i>`
        ).join('');
        return `<span class="v72-firework-burst" style="--x:${x}%;--y:${y}%;--burst-delay:${delay}s">${sparks}<b></b></span>`;
    }).join('');

    board.appendChild(host);
    setTimeout(() => host.remove(), 6200);
}
function v72ShowGameOver() {
    if (v72GameOver) return;
    v72GameOver = true;
    hasRolled = false; isMoving = false; isRolling = false;
    const oldColor = activePlayers[currentPlayerIndex];
    v71ClearDice(oldColor);
    // V34: no Game Over popup. Celebrate directly over the Ludo board.
    v72Fireworks();
    playGameOverSound();
    updateLog('🎉🏆 গেম ওভার — বিজয় সম্পন্ন!');
}
function v72CheckGameOver() {
    if (!activePlayers.length) return;
    // In doubles, a team is the winning unit. Its two partners receive
    // the same rank together and the match ends when both finish.
    if (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled && activePlayers.length === 4) {
        if (v70VictoryRanks.length >= 2) v72ShowGameOver();
        return;
    }
    // Standard single-player ranking remains unchanged.
    const needed = Math.max(1, activePlayers.length - 1);
    if (v70VictoryRanks.length >= needed) v72ShowGameOver();
}
/* ===== V70: Victory ranking / cup ===== */
const V70_RANK_KEY = 'eLudu_v70_victory_ranks';
let v70VictoryRanks = [];
try {
    const savedRanks = JSON.parse(localStorage.getItem(V70_RANK_KEY) || '[]');
    if (Array.isArray(savedRanks)) v70VictoryRanks = savedRanks.filter(x => x && x.color && Number.isInteger(x.rank));
} catch(e) { v70VictoryRanks = []; }

function v70SaveRanks() {
    try { localStorage.setItem(V70_RANK_KEY, JSON.stringify(v70VictoryRanks)); } catch(e) {}
}
function v70ResetRanks() {
    v70VictoryRanks = [];
    try { localStorage.removeItem(V70_RANK_KEY); } catch(e) {}
    document.querySelectorAll('.v70-victory-badge').forEach(el => el.remove());
}
function v70PairPlayerFinished(color) {
    const list = tokens[color] || [];
    if (!list.length) return false;
    const required = Math.min(tokenCount, list.length);
    return list.filter(t => t && t.pos === v99HomePos(t)).length >= required;
}
function v70AssignPairTeamRank() {
    if (typeof doublePlayerEnabled === 'undefined' || !doublePlayerEnabled || activePlayers.length !== 4) return false;
    const teams = [['blue','green'], ['red','yellow']];
    const alreadyRanked = team => team.some(color => v70VictoryRanks.some(x => x.color === color));
    const finishedTeam = teams.find(team => team.every(v70PairPlayerFinished));
    if (!finishedTeam || alreadyRanked(finishedTeam)) return false;
    const rank = Math.floor(v70VictoryRanks.length / 2) + 1;
    finishedTeam.forEach(color => v70VictoryRanks.push({color, rank}));
    v70SaveRanks();
    if (typeof updateLog === 'function') updateLog(`🏆 ${playerNames[finishedTeam[0]] || finishedTeam[0]} ও ${playerNames[finishedTeam[1]] || finishedTeam[1]} একসাথে ${rank} নম্বরে জয়ী হয়েছে!`);
    if (typeof playVictorySound === 'function') playVictorySound();
    finishedTeam.forEach(color => setTimeout(() => v77CelebrateWinner(color, rank), 40));
    setTimeout(() => v72ShowGameOver(), 650);
    return true;
}
function v70AssignCompletedRanks() {
    if (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled && activePlayers.length === 4) {
        v70AssignPairTeamRank();
        return; // In pair mode, neither partner is individually ranked or retired.
    }
    let changed = false;
    activePlayers.forEach(color => {
        if (v70VictoryRanks.some(x => x.color === color)) return;
        const list = tokens[color] || [];
        if (!list.length) return;

        // IMPORTANT: this uses the currently selected tokenCount (1/2/4/6/8),
        // so a player is declared a winner only after ALL selected tokens
        // reach Home. This is independent of the default 4-token mode.
        const finished = list.filter(t => t && t.pos === v99HomePos(t)).length;
        const required = Math.min(tokenCount, list.length);
        if (finished >= required && v70VictoryRanks.length < activePlayers.length) {
            const rank = v70VictoryRanks.length + 1;
            v70VictoryRanks.push({color, rank});
            changed = true;
            if (typeof updateLog === 'function') {
                updateLog(`🏆 ${playerNames[color] || color} ${rank} নম্বরে জয়ী হয়েছে!`);
            }

            // Play the victory sound exactly when a player receives rank 1/2/3.
            if (typeof playVictorySound === 'function') playVictorySound();

            // V77: every newly completed player gets an immediate celebration.
            // Rank 1/2/3 is rendered as a large number in that player's court.
            setTimeout(() => v77CelebrateWinner(color, rank), 40);
        }
    });
    if (changed) v70SaveRanks();
}

function v77CourtFireworks(base) {
    if (!base) return;
    const host = document.createElement('div');
    host.className = 'v77-court-fireworks';
    host.innerHTML = Array.from({length: 28}, (_, i) =>
        `<i style="--a:${(i*47)%360}deg;--d:${(i%7)*.055}s;--r:${35+(i%7)*7}px"></i>`
    ).join('');
    base.appendChild(host);
    setTimeout(() => host.remove(), 2600);
}

function v77CelebrateWinner(color, rank) {
    // Avoid duplicate fireworks if renderTokens is called several times.
    const key = `v77-celebrated-${color}-${rank}`;
    if (document.body.dataset[key] === '1') return;
    document.body.dataset[key] = '1';

    // Fireworks around the winning player's court.
    const base = document.getElementById(`${color}-base-box`);
    if (base) {
        base.querySelectorAll('.v77-rank-badge').forEach(el => el.remove());
        const badge = document.createElement('div');
        badge.className = `v77-rank-badge v77-rank-${rank}`;
        badge.innerHTML = `<span class="v77-rank-number">${rank}</span>`;
        badge.setAttribute('aria-label', `${rank} নম্বরে বিজয়ী`);
        base.appendChild(badge);
        v77CourtFireworks(base);
    }
    v72PlayVictorySound();

    // Game Over begins when only one unfinished player remains.
    const needed = Math.max(1, activePlayers.length - 1);
    if (v70VictoryRanks.length >= needed) {
        setTimeout(() => v72ShowGameOver(), 650);
    }
}
function v70RenderVictoryBadges() {
    document.querySelectorAll('.v70-victory-badge').forEach(el => el.remove());
    v70VictoryRanks.forEach(row => {
        const base = document.getElementById(`${row.color}-base-box`);
        if (!base) return;
        const badge = document.createElement('div');
        badge.className = `v70-victory-badge v70-rank-${row.rank}`;
        badge.innerHTML = `<span class="v70-cup">🏆</span>${row.rank === 1 ? '<span class="v70-crown">👑</span>' : ''}<span class="v70-rank-number">${row.rank}</span>`;
        badge.setAttribute('aria-label', `${row.rank} নম্বরে বিজয়ী`);
        base.appendChild(badge);
    });
}

function v77RenderRankBadges() {
    // V102: Keep the winner marker permanently visible inside the winning
    // player's own court.  The marker is based only on the recorded rank,
    // so it works for 1/2/4/6/8-token games and survives every re-render.
    document.querySelectorAll('.v77-rank-badge').forEach(el => el.remove());
    v70VictoryRanks
        .slice()
        .sort((a,b) => a.rank - b.rank)
        .forEach(row => {
            const base = document.getElementById(`${row.color}-base-box`);
            if (!base) return;
            const badge = document.createElement('div');
            badge.className = `v77-rank-badge v77-rank-${row.rank}`;
            badge.innerHTML = `<span class="v77-rank-number">${row.rank}</span>`;
            badge.setAttribute('aria-label', `${row.rank} নম্বরে বিজয়ী`);
            base.appendChild(badge);
        });
}

