/* V150/V87: optional automatic dice for 1-, 2-, or 4-token games
   when the player has exactly one unfinished token. */
(function(){
    const KEY='ludo_v150_auto_last_token_dice';
    let timer=null;
    function eligible(color){
        if(!color || typeof activePlayers==='undefined' || !Array.isArray(activePlayers) ||
           activePlayers.length<2 || activePlayers.length>4) return false;
        if(typeof tokenCount==='undefined' || ![1,2,4].includes(Number(tokenCount))) return false;
        const list=(typeof tokens!=='undefined' && Array.isArray(tokens[color])) ? tokens[color] : [];
        const pieces=list.filter(Boolean);
        if(pieces.length!==Number(tokenCount)) return false;
        // A piece is finished only after it reaches the exact home position.
        const completed=pieces.filter(t=>Number(t.pos)===(typeof v99HomePos==='function'?v99HomePos(t):56)).length;
        const remaining=pieces.filter(t=>Number(t.pos)!==(typeof v99HomePos==='function'?v99HomePos(t):56)).length;
        // 1 token: 0 home + 1 remaining; 2 tokens: 1 + 1; 4 tokens: 3 + 1.
        return completed===Number(tokenCount)-1 && remaining===1;
    }
    window.v150IsAutoLastTokenTurn=function(color){
        return !!window.v150AutoLastTokenDiceEnabled && eligible(color);
    };
    window.v150AutoLastTokenDiceEnabled=(function(){try{return localStorage.getItem(KEY)==='true';}catch(e){return false;}})();
    window.v150SyncAutoLastTokenDiceUI=function(){
        const on=!!window.v150AutoLastTokenDiceEnabled;
        const cb=document.getElementById('v150-auto-last-token-checkbox');
        const status=document.getElementById('v150-auto-last-token-status');
        if(cb) cb.checked=on;
        if(status) status.textContent=on?'চালু':'বন্ধ';
    };
    window.toggleV150AutoLastTokenDice=function(event){
        if(event && event.stopPropagation) event.stopPropagation();
        window.v150AutoLastTokenDiceEnabled=!window.v150AutoLastTokenDiceEnabled;
        try{localStorage.setItem(KEY,String(window.v150AutoLastTokenDiceEnabled));}catch(e){}
        const menu=document.getElementById('menu-dropdown');
        if(menu) menu.classList.remove('show');
        window.v150SyncAutoLastTokenDiceUI();
        if(!window.v150AutoLastTokenDiceEnabled && timer!==null){clearTimeout(timer);timer=null;}
        if(window.v150AutoLastTokenDiceEnabled) {
            const liveColor = (typeof activePlayers!=='undefined' && activePlayers.length)
                ? activePlayers[currentPlayerIndex] : null;
            if (eligible(liveColor) && hasRolled && !isMoving && !isRolling) {
                if (window.v143ManualDiceEnabled) {
                    window.v143ManualDicePool = [];
                    window.v143ManualDiceChosenValues = null;
                    window.v143ManualDiceBonusRolls = 0;
                    window.v143ManualDiceApplying = false;
                    const popup = document.getElementById('v143-manual-dice-popup');
                    if (popup) popup.remove();
                }
                const pendingMoves = getMovable(liveColor);
                if (pendingMoves.length === 1 && pendingMoves[0] && pendingMoves[0].t) {
                    setTimeout(() => moveToken(liveColor, pendingMoves[0].idx), 200);
                } else if (pendingMoves.length === 0) {
                    setTimeout(nextTurn, 350);
                }
            } else {
                window.v150ScheduleAutoLastTokenDice();
            }
        }
        if(typeof updateLog==='function') updateLog(window.v150AutoLastTokenDiceEnabled
            ? 'শেষ ১ গুটি থাকলে অটোমেটিক ছক্কা চালু হয়েছে।'
            : 'শেষ ১ গুটির অটোমেটিক ছক্কা বন্ধ হয়েছে।');
    };
    window.v150ScheduleAutoLastTokenDice=function(){
        if(timer!==null){clearTimeout(timer);timer=null;}
        if(!window.v150AutoLastTokenDiceEnabled || isMoving || isRolling || hasRolled) return false;
        if(typeof currentPlayerIndex==='undefined' || !activePlayers.length) return false;
        const color=activePlayers[currentPlayerIndex];
        if(botPlayers && botPlayers.includes(color)) return false;
        if(!eligible(color)) return false;
        timer=setTimeout(function(){
            timer=null;
            if(!window.v150AutoLastTokenDiceEnabled || isMoving || isRolling || hasRolled) return;
            const liveColor=activePlayers[currentPlayerIndex];
            if(liveColor!==color || !eligible(liveColor)) return;
            if(typeof rollDice==='function') rollDice();
        },650);
        return true;
    };
    window.addEventListener('DOMContentLoaded',function(){
        window.v150SyncAutoLastTokenDiceUI();
        // Also resume the automation after a saved match is restored on app launch.
        setTimeout(window.v150ScheduleAutoLastTokenDice,900);
    });
    if(document.readyState!=='loading') {
        window.v150SyncAutoLastTokenDiceUI();
        setTimeout(window.v150ScheduleAutoLastTokenDice,900);
    }
})();

/* ===== V71: completed players never receive another dice roll ===== */
function v71IsCompleted(color) {
    if (!color) return false;
    // In doubles, an individual who has finished keeps participating until
    // their teammate also finishes. Only the completed team is retired.
    if (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled && activePlayers.length === 4) {
        const partner = ({blue:'green', green:'blue', red:'yellow', yellow:'red'})[color];
        const isFinished = c => {
            const list = tokens[c] || [];
            return list.length > 0 && list.filter(t => t && t.pos === v99HomePos(t)).length >= Math.min(tokenCount, list.length);
        };
        return isFinished(color) && isFinished(partner);
    }
    return v70VictoryRanks.some(x => x.color === color);
}
function v71NextActiveIndex(fromIndex) {
    if (!activePlayers.length) return -1;
    for (let step = 1; step <= activePlayers.length; step++) {
        const idx = (fromIndex + step) % activePlayers.length;
        if (!v71IsCompleted(activePlayers[idx])) return idx;
    }
    return -1;
}
function v71ClearDice(color) {
    const box = document.getElementById(`dice-${color}`);
    if (box) box.innerHTML = '<span class="dice-visual neutral-dice" aria-hidden="true"></span>';
}
function v71OnlyOneMovableAuto(color, movable) {
    if (!Array.isArray(movable) || movable.length !== 1) return false;
    const only = movable[0];
    if (!only || !only.t) return false;
    setTimeout(() => moveToken(color, only.idx), 170);
    return true;
}
/* V58: soft trailing shadow for moving tokens. The clone stays at the
   previous cell and fades behind the live token; it is visual-only. */
function v58CreateTokenTrail(color, indices) {
    if (!Array.isArray(indices)) return;
    indices.forEach(index => {
        const selector = `.token[data-v58-color="${color}"][data-v58-index="${index}"]:not(.v58-token-trail):not(.v152-glide-clone)`;
        const liveToken = document.querySelector(selector);
        if (!liveToken || !liveToken.parentElement) return;
        const ghost = liveToken.cloneNode(true);
        ghost.classList.add('v58-token-trail');
        ghost.classList.remove('can-move', 'turn-active', 'top-token', 'pair-team-active');
        ghost.removeAttribute('onclick');
        ghost.onclick = null;
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '90';
        liveToken.parentElement.appendChild(ghost);
        ghost.addEventListener('animationend', () => ghost.remove(), { once: true });
        // Fallback cleanup for WebViews that do not dispatch animationend.
        setTimeout(() => { if (ghost.isConnected) ghost.remove(); }, 620);
    });
}

// V114: spin the toothed ring beside movable tokens from JS.
// The CSS animation on the masked pseudo-element did not rotate in
// the phone's WebView, so drive a CSS variable with rAF instead
// (the same technique the token-facing tween uses, which works).
(function v114RingSpinLoop() {
    if (window.__v114RingSpin) return;
    window.__v114RingSpin = true;
    const step = (now) => {
        const deg = (now % 1000) / 1000 * 360;
        document.documentElement.style.setProperty('--v114-ring-rot', deg.toFixed(1) + 'deg');
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
})();


/* ===== V152 helpers =====
   (3) Smooth glide: renderTokens() recreates token DOM every step,
   which made movement jump cell-to-cell (বাধা বাধা). Now each step
   captures the token's screen centre before the state change, then
   a clone glides continuously (rAF transform, linear + subtle hop)
   from the old centre to the new centre over the step interval,
   while the real token waits hidden at the destination. Game state
   commits at exactly the same moments as before, so online sync
   (push on finishMove/nextTurn) is unaffected. */
function v152CaptureRects(list) {
    return (list || []).map(item => {
        const el = document.querySelector(
            '.token[data-v58-color="' + item.color + '"][data-v58-index="' + item.idx + '"]:not(.v58-token-trail):not(.v152-glide-clone)');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (!r.width) return null;
        return { color: item.color, idx: item.idx,
                 cx: r.left + r.width / 2, cy: r.top + r.height / 2,
                 w: r.width, h: r.height };
    }).filter(Boolean);
}
function v152Glide(captured, duration) {
    if (!captured || !captured.length) return;
    const dur = duration || 140;
    captured.forEach(cap => {
        const dest = document.querySelector(
            '.token[data-v58-color="' + cap.color + '"][data-v58-index="' + cap.idx + '"]:not(.v58-token-trail):not(.v152-glide-clone)');
        if (!dest) return;
        const r = dest.getBoundingClientRect();
        if (!r.width) return;
        const destCx = r.left + r.width / 2, destCy = r.top + r.height / 2;
        const dx0 = cap.cx - destCx, dy0 = cap.cy - destCy;
        if (Math.abs(dx0) < 0.5 && Math.abs(dy0) < 0.5) return;
        const clone = dest.cloneNode(true);
        clone.classList.remove('can-move', 'turn-active', 'top-token', 'pair-team-active', 'v94-hop');
        clone.classList.add('v152-glide-clone');
        clone.removeAttribute('onclick'); clone.onclick = null;
        clone.setAttribute('aria-hidden', 'true');
        const cs = clone.style;
        cs.setProperty('position', 'fixed', 'important');
        cs.setProperty('left', destCx + 'px', 'important');
        cs.setProperty('top', destCy + 'px', 'important');
        cs.setProperty('width', r.width + 'px', 'important');
        cs.setProperty('height', r.height + 'px', 'important');
        cs.setProperty('margin', '0', 'important');
        cs.setProperty('z-index', '99990', 'important');
        cs.setProperty('pointer-events', 'none', 'important');
        cs.setProperty('visibility', 'visible', 'important');
        // V153: paint the clone AT the start cell on first frame (not
        // destination), and register it so re-renders keep the real
        // token hidden until the glide lands (no double token).
        cs.setProperty('transform',
            'translate(-50%,-50%) translate(' + dx0.toFixed(1) + 'px,' + dy0.toFixed(1) + 'px)', 'important');
        document.body.appendChild(clone);
        dest.style.visibility = 'hidden';
        if (!window.__v153Gliding) window.__v153Gliding = {};
        const v153Gen = (window.__v153Gliding[cap.color + ':' + cap.idx] || 0) + 1;
        window.__v153Gliding[cap.color + ':' + cap.idx] = v153Gen;
        clone.__v153Gen = v153Gen;
        const scale0 = Math.max(0.3, Math.min(2.5, cap.w / r.width));
        const start = performance.now();
        let done = false;
        const finish = () => {
            if (done) return; done = true;
            if (clone.parentNode) clone.remove();
            // Only the LATEST glide for this token unhides it — an
            // older clone finishing must not reveal the token while
            // the next step's clone is still travelling.
            if (window.__v153Gliding &&
                window.__v153Gliding[cap.color + ':' + cap.idx] === clone.__v153Gen) {
                delete window.__v153Gliding[cap.color + ':' + cap.idx];
                document.querySelectorAll('.token[data-v58-color="' + cap.color + '"][data-v58-index="' + cap.idx + '"]:not(.v152-glide-clone)')
                    .forEach(el => { el.style.visibility = ''; });
            }
        };
        const frame = (now) => {
            if (done) return;
            const p = Math.min(1, (now - start) / dur);
            const hop = Math.sin(p * Math.PI);
            const x = destCx + dx0 * (1 - p);
            const y = destCy + dy0 * (1 - p) - hop * 6;
            const sc = scale0 + (1 - scale0) * p + hop * 0.07;
            cs.setProperty('transform',
                'translate(-50%,-50%) translate(' + (x - destCx).toFixed(1) + 'px,' +
                (y - destCy).toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')', 'important');
            if (!window.__v152GlideSamples) window.__v152GlideSamples = [];
            if (window.__v152GlideSamples.length < 400)
                window.__v152GlideSamples.push({ t: Math.round(now - start), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
            if (p < 1) requestAnimationFrame(frame);
            else finish();
        };
        requestAnimationFrame(frame);
        setTimeout(finish, dur + 160);
    });
}

/* V152 (5) PAIR-BLOCK CAPTURE — implemented interpretation:
   Pair-block (জোড়া বাধা) ON, local game only (never computer/online).
   When ONE opponent token lands exactly on a cell holding exactly
   TWO same-colour tokens (a pair), nobody is cut (existing rule) but
   the cell is remembered as a "trap" (pair colour + attacker colour).
   If the pair owner later moves ONE pair token away, leaving
   1 pair token + that opponent single together, and then ANOTHER
   token of the attacker's colour lands on the same cell, BOTH
   sitting tokens are cut and sent to base: the remaining pair token
   AND the attacker's earlier single (2 tokens total, one of each
   player). The newly landed token stays. Any other landing, a
   double/group landing, star cells, or counts other than exactly
   1+1 sitting tokens follow the normal capture rules unchanged. */
let v152PairTraps = {};
function v152PairBlockLocal() {
    return typeof v102PairEnabled === 'function' && v102PairEnabled() &&
        !window.v137OnlineActive;
}
function v152RecordPairTrap(currentColor, key, opponents, movingGroupSize) {
    if (movingGroupSize !== 1 || !v152PairBlockLocal()) return;
    if (!opponents || opponents.length !== 2) return;
    const v163SameTeam = opponents[0].color === opponents[1].color ||
        (typeof vPairIsTeammate === 'function' && vPairIsTeammate(opponents[0].color, opponents[1].color));
    if (!v163SameTeam) return;
    const mineHere = (tokens[currentColor] || []).filter(t => tokenPathKey(currentColor, t) === key);
    if (mineHere.length !== 1) return;
    v152PairTraps[key] = { pairColor: opponents[0].color, pairColor2: opponents[1].color, attackerColor: currentColor,
                           attackerToken: mineHere[0] };
}
function v152PrunePairTraps() {
    Object.keys(v152PairTraps).forEach(key => {
        const trap = v152PairTraps[key];
        const pairHere = [trap.pairColor, trap.pairColor2].filter(Boolean)
            .reduce((n,c)=>n+(tokens[c]||[]).filter(t=>tokenPathKey(c,t)===key).length,0);
        const attackerHere = trap.attackerToken &&
            (tokens[trap.attackerColor] || []).includes(trap.attackerToken) &&
            tokenPathKey(trap.attackerColor, trap.attackerToken) === key;
        if (!attackerHere || pairHere < 1 || pairHere > 2) delete v152PairTraps[key];
    });
}
function v152TryPairTrapCut(currentColor, pos, key, opponents, movingGroupSize, onComplete) {
    const trap = v152PairTraps[key];
    if (!trap || movingGroupSize !== 1 || !v152PairBlockLocal()) return false;
    // V164: the trap belongs to the attacker's TEAM — in Double Player
    // mode the partner's token landing on the cell triggers it too,
    // exactly as the same colour's second token does in single mode.
    const v164AttackerTeam = trap.attackerColor === currentColor ||
        (typeof vPairIsTeammate === 'function' && vPairIsTeammate(trap.attackerColor, currentColor));
    if (!v164AttackerTeam) return false;
    const pairHere = (opponents || []).filter(o => o.color === trap.pairColor || o.color === trap.pairColor2);
    if (pairHere.length !== 1 || opponents.length !== 1) return false;
    const v164TeamColors = [trap.attackerColor];
    if (currentColor !== trap.attackerColor) v164TeamColors.push(currentColor);
    const mineHere = v164TeamColors.reduce((arr, c) =>
        arr.concat((tokens[c] || []).filter(t => tokenPathKey(c, t) === key)), []);
    if (mineHere.length !== 2) return false;
    // The sitting token is the exact token recorded when the trap
    // was set (both attacker tokens may share the same pos value).
    const earlier = trap.attackerToken;
    if (!earlier || !mineHere.includes(earlier)) return false;
    delete v152PairTraps[key];
    v152PerformDoubleCut(currentColor, pairHere[0].color, pairHere[0].token, earlier, onComplete);
    return true;
}
function v152PerformDoubleCut(currentColor, pairColor, pairToken, earlierToken, onComplete) {
    const captureBonus = diceValue !== 6;
    const v164EarlierColor = activePlayers.find(c => (tokens[c] || []).includes(earlierToken)) || currentColor;
    updateLog('💥 জোড়া বাধার ফাঁদ! ' + (playerNames[pairColor] || pairColor) +
        ' ও ' + (playerNames[v164EarlierColor] || v164EarlierColor) + ' — দুই পক্ষের ১টি করে গুটি কাটা গেছে!' +
        (captureBonus ? ' + বোনাস দান' : ''));
    bonusTurn = captureBonus;
    if (typeof playTokenCaptureSound === 'function') playTokenCaptureSound();
    const cutList = [pairToken, earlierToken];
    function animateOne(i) {
        if (i >= cutList.length) { renderTokens(); onComplete(); return; }
        const t = cutList[i];
        if (t.pos > 0) {
            t.pos--;
            if (typeof playTokenBackSound === 'function') playTokenBackSound();
            renderTokens();
            setTimeout(() => animateOne(i), 20);
        } else {
            t.pos = -1; t.loopBack = false;
            renderTokens();
            setTimeout(() => animateOne(i + 1), 30);
        }
    }
    animateOne(0);
}

/* V152 (6) STAR PAIR HOLD: 2 own tokens on one star cell + even
   roll + pair rule on (local only): press-and-hold ~1.2s reveals
   the ডাবল/সিঙ্গেল choice (pair moves half the roll). The normal
   tap still moves a single token; the existing non-star pair
   popup is unchanged. Auto-move is held back while this choice
   exists, like the normal pair Double choice. */
function v152StarPairLegalFor(color, token, sum) {
    if (!v152PairBlockLocal()) return false;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return false;
    if (!token || !sum || sum % 2 !== 0) return false;
    if (token.pos < 0 || token.pos >= v99LaneStart(token)) return false;
    const key = tokenPathKey(color, token);
    if (!key || !(specialCells[key] && String(specialCells[key]).includes('star-cell'))) return false;
    if (typeof v102PairPartnerIndex !== 'function' || v102PairPartnerIndex(color, token) < 0) return false;
    return token.pos + sum / 2 <= v99HomePos(token);
}
function v152StarPairContext(color, token) {
    if (!v152StarPairLegalFor(color, token, diceValue)) return null;
    return { partner: v102PairPartnerIndex(color, token), half: diceValue / 2, star: true };
}

/* V154 (2) BACK AUTO-OFF: home-back ON but ALL of the player's
   unfinished tokens are inside the home lane -> back is disabled
   automatically (no drag-back, no back/pass popup, no loop-again);
   with no legal move the dice passes to the next player by itself.
   Any token outside the lane keeps back available as before. */
function v154AllUnfinishedInLane(color) {
    const list = (tokens[color] || []).filter(Boolean);
    const unfinished = list.filter(t => t.pos !== v99HomePos(t));
    if (!unfinished.length) return false;
    return unfinished.every(t => t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t));
}
function v154BackAvailableFor(color) {
    return typeof v105HomeBackActive === 'function' && v105HomeBackActive() &&
        !v154AllUnfinishedInLane(color);
}

/* V154 (3) PAIR HOLD-ONLY: pair move only by press-and-hold.
   2+ same-colour tokens on one cell (star, track or home lane,
   including a pair formed en route) + even roll -> hold reveals
   the double/single popup. Plain tap = normal single move, no
   automatic popup. Mixed team pair follows the same hold rule. */
function v154PairHoldContext(color, token, sum) {
    if (!v152PairBlockLocal()) return null;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return null;
    if (!token || !sum || sum % 2 !== 0) return null;
    const half = sum / 2;
    if (token.pos >= v99LaneStart(token) && token.pos < v99HomePos(token)) {
        const list = tokens[color] || [];
        let partner = -1;
        for (let i = 0; i < list.length; i++) {
            const t = list[i];
            if (t && t !== token && t.pos === token.pos) { partner = i; break; }
        }
        if (partner < 0 || token.pos + half > v99HomePos(token)) return null;
        return { partner: partner, half: half, lane: true };
    }
    if (token.pos < 0 || token.pos >= v99LaneStart(token)) return null;
    const partner = v102PairPartnerIndex(color, token);
    if (partner >= 0) {
        if (token.pos + half > v99HomePos(token)) return null;
        if (typeof movementBlocked === 'function' && movementBlocked(color, token, half, 2)) return null;
        const key = tokenPathKey(color, token);
        const star = !!(key && specialCells[key] && String(specialCells[key]).includes('star-cell'));
        return { partner: partner, half: half, star: star };
    }
    if (typeof v108MixedDoubleLegalFor === 'function' && v108MixedDoubleLegalFor(color, token, sum)) {
        const found = v108MixedPairPartner(color, token);
        if (found) return { mixed: true, partnerColor: found.partnerColor,
                            partner: found.partnerIndex, half: half };
    }
    return null;
}
function v154PairHoldLegalFor(color, token, sum) {
    return !!v154PairHoldContext(color, token, sum);
}

/* V152 (7) BACK EXTENSION "আবার ঘুরবে" — implemented interpretation:
   পাকা গুটি ব্যাকে ON, local only. A token in the last 6 track cells
   before its home-lane entrance (pos laneStart-6 .. laneStart-1),
   on its owner's rolled turn, press-and-hold ~1.2s reveals
   "আবার ঘুরবে". Tapping it spends the current roll moving forward,
   but the token becomes কাঁচা (loopBack): it passes the lane
   entrance, circles the whole board again, and only then can enter
   the lane (existing loopBack route, lane at 103). Already-looped
   tokens may loop again the same way. Normal tap = normal move. */
function v152LoopEligible(color, token) {
    if (!token || window.v137OnlineActive) return false;
    if (typeof v105HomeBackActive !== 'function' || !v105HomeBackActive()) return false;
    if (v154AllUnfinishedInLane(color)) return false; // V154: all in lane, back off
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return false;
    const ls = v99LaneStart(token);
    // V153: last 6 track cells before the lane mouth AND the lane
    // cells themselves (token at the পাকা ঘর mouth / just inside).
    return token.pos >= ls - 6 && token.pos < v99HomePos(token);
}
function v152LoopChoicePending(color, token) {
    return v152LoopEligible(color, token) && hasRolled && !isMoving && v163TeamCanAct(color);
}
function v152ShowLoopChoice(color, tokenIndex, tokenElement) {
    const old = document.getElementById('v152-loop-choice');
    if (old) old.remove();
    const oldBd = document.getElementById('v152-loop-backdrop');
    if (oldBd) oldBd.remove();
    const bd = document.createElement('div');
    bd.id = 'v152-loop-backdrop';
    bd.setAttribute('data-no-translate', '1');
    const pop = document.createElement('div');
    pop.id = 'v152-loop-choice';
    pop.setAttribute('data-no-translate', '1');
    pop.innerHTML = '<button type="button" id="v152-loop-btn">🔄 আবার ঘুরবে</button>';
    document.body.appendChild(bd);
    document.body.appendChild(pop);
    let v153Executed = false;
    const close = () => { pop.remove(); bd.remove(); pendingMoveChoice = false;
        // V153: manual-dice hold cancelled — give the banked dice back.
        if (!v153Executed && window.__v153HoldManual) {
            window.__v153HoldManual = null;
            window.v143ManualDiceChosenValues = null;
        } };
    bd.onclick = close;
    pop.querySelector('#v152-loop-btn').onclick = () => {
        v153Executed = true;
        close();
        const token = tokens[color] && tokens[color][tokenIndex];
        if (!token || !hasRolled || isMoving) return;
        if (!v163TeamCanAct(color)) return;
        const v153InLane = token.pos >= v99LaneStart(token);
        if (!v153InLane && !getMovable(color).some(item => item.idx === tokenIndex)) return;
        if (!v153InLane && movementBlocked(color, token, diceValue, 1)) {
            updateLog('⛔ সামনে দুই গুটির ডাবল ব্লক আছে।');
            return;
        }
        if (token.loopBack) token.pos -= 52;
        token.loopBack = true;
        updateLog('🔄 ' + (playerNames[color] || color) + '-এর গুটি আবার ঘুরবে — পাকা ঘরে না ঢুকে পুরো বোর্ড ঘুরে আসবে।');
        executeTokenMove(color, tokenIndex, 1);
    };
    pendingMoveChoice = true;
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = window.innerWidth / 2 - pw / 2;
    let top = window.innerHeight / 2 - ph / 2;
    if (tokenElement && tokenElement.getBoundingClientRect) {
        const r = tokenElement.getBoundingClientRect();
        left = r.left + r.width / 2 - pw / 2;
        top = r.top - ph - 8;
        if (top < 6) top = r.bottom + 8;
    }
    left = Math.max(6, Math.min(left, window.innerWidth - pw - 6));
    top = Math.max(6, Math.min(top, window.innerHeight - ph - 6));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
}
function v153ManualHoldPick(color, tokenIndex, token, wantEven) {
    // V153: in manual-dice mode the banked pool is the roll — find a
    // legal combination (even sum for star ডাবল) and stage it as the
    // chosen values so the existing choice popups/move paths work.
    const pool = window.v143ManualDicePool || [];
    if (!pool.length) return false;
    let best = null;
    for (let mask = 1; mask < (1 << pool.length); mask++) {
        const values = []; let sum = 0;
        for (let i = 0; i < pool.length; i++) if (mask & (1 << i)) { values.push(pool[i]); sum += pool[i]; }
        if (wantEven && sum % 2 !== 0) continue;
        const legal = wantEven ? v154PairHoldLegalFor(color, token, sum)
            : (token.pos >= v99LaneStart(token) || (token.pos >= 0 &&
               token.pos + sum <= v99HomePos(token) && !movementBlocked(color, token, sum, 1)));
        if (legal && (!best || values.length < best.values.length)) best = { values, sum };
    }
    if (!best) return false;
    window.v143ManualDiceChosenValues = best.values.slice();
    window.__v153HoldManual = true;
    diceValue = best.sum;
    hasRolled = true;
    return true;
}
function v163TeamCanAct(color){const cur=activePlayers[currentPlayerIndex];return color===cur||(typeof vPairPartnerCanMove==='function'&&vPairPartnerCanMove(cur,color));}
function v163PartnerOf(color){return (typeof doublePlayerEnabled!=='undefined'&&doublePlayerEnabled&&activePlayers.length===4)?({blue:'green',green:'blue',red:'yellow',yellow:'red'}[color]||null):null;}
/* V164: team-wide move checks for Double Player mode, so pass/popup
   decisions look at BOTH teammates exactly as single mode looks at the
   one player. In single mode the team is just [color], so behaviour
   there is unchanged. The partner counts only while partner moves are
   unlocked (vPairPartnerCanMove), matching every other team path. */
function v164TeamColors(color){
    const colors=[color];
    const mate=v163PartnerOf(color);
    const active=activePlayers[currentPlayerIndex];
    if(mate && (mate===active || (typeof vPairPartnerCanMove==='function' && vPairPartnerCanMove(active,mate)))) colors.push(mate);
    return colors;
}
function v164TeamAnyForwardMove(color){return v164TeamColors(color).some(c=>v104AnyForwardMove(c));}
function v164TeamAnyLegalMove(color){return v164TeamColors(color).some(c=>v104AnyForwardMove(c)||getMovable(c).length>0);}
function v152TryHold(color, tokenIndex, tokenElement) {
    if (isMoving || window.v137OnlineActive) return false;
    if (!v163TeamCanAct(color)) return false;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return false;
    const token = tokens[color] && tokens[color][tokenIndex];
    if (!token) return false;
    const v153Manual = window.v143ManualDiceEnabled && window.v143ManualDicePool &&
        window.v143ManualDicePool.length && !window.v143ManualDiceChosenValues;
    if (!hasRolled && !v153Manual) {
        // V153: hold before rolling arms আবার ঘুরবে; the next roll
        // then moves this token around again automatically.
        if (v152LoopEligible(color, token)) {
            window.__v153LoopArmed = { color: color, idx: tokenIndex };
            updateLog('🔄 আবার ঘুরবে ঠিক আছে — এখন ছক্কা মারুন, এই গুটি পাকা ঘরে না ঢুকে আবার ঘুরবে।');
            return true;
        }
        return false;
    }
    if (v153Manual) {
        // V154: even pool combo + pair -> double/single first,
        // otherwise loop-again.
        if (v153ManualHoldPick(color, tokenIndex, token, true)) {
            const pairCtx = v154PairHoldContext(color, token, diceValue);
            if (pairCtx) {
                v102ShowPairChoice(color, tokenIndex, tokenElement,
                    getMovable(color).some(item => item.idx === tokenIndex), pairCtx);
                return true;
            }
            window.__v153HoldManual = null;
            window.v143ManualDiceChosenValues = null;
        }
        if (v152LoopEligible(color, token) && v153ManualHoldPick(color, tokenIndex, token, false)) {
            v152ShowLoopChoice(color, tokenIndex, tokenElement);
            return true;
        }
        return false;
    }
    // V154: hold-only pair popup (star/track/lane, even roll).
    const pairCtx = v154PairHoldContext(color, token, diceValue);
    if (pairCtx) {
        const singleMovable = getMovable(color).some(item => item.idx === tokenIndex);
        v102ShowPairChoice(color, tokenIndex, tokenElement, singleMovable, pairCtx);
        return true;
    }
    if (v152LoopEligible(color, token) &&
        getMovable(color).some(item => item.idx === tokenIndex) &&
        !movementBlocked(color, token, diceValue, 1)) {
        v152ShowLoopChoice(color, tokenIndex, tokenElement);
        return true;
    }
    return false;
}

/* V152 (8) LAST TOKEN SIX PASS: the player's only unfinished token
   is in the home lane and a 6 cannot move it (overshoot) — the turn
   passes to the next player immediately, no tap, no ব্যাক/পাস popup,
   no bonus-six trap. Local games only (not online, not doubles). */
function v152LastTokenLaneStuck(color) {
    if (window.v137OnlineActive) return false;
    const list = (tokens[color] || []).filter(Boolean);
    if (!list.length) return false;
    const unfinished = list.filter(t => t.pos !== v99HomePos(t));
    if (unfinished.length !== 1) return false;
    const t = unfinished[0];
    return t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t) &&
        t.pos + 6 > v99HomePos(t);
}

function renderTokens() {
    /* V42: movement animation is triggered after DOM position update */
    v70AssignCompletedRanks();
    v72CheckGameOver();
    try { v152PrunePairTraps(); } catch (e) {}
    // V102: render the recorded 1/2/3 winner number in the player's court
    // on every board refresh, regardless of token count (1/2/4/6/8).
    if (typeof v77RenderRankBadges === 'function') v77RenderRankBadges();
    document.querySelectorAll('.token:not(.v58-token-trail):not(.v152-glide-clone)').forEach(t => t.remove()); // V153: glide clone survives re-render

    // Home count reset/update করার জন্য পুরনো count badge সরানো হবে না, শুধু value reset হবে।
    ['blue','red','green','yellow'].forEach(color => {
        const badge = document.getElementById(`home-count-${color}`);
        if (badge) { badge.innerText = '0'; badge.style.display = 'none'; }
        const homeZone = document.getElementById(`home-${color}`);
        if (homeZone) homeZone.querySelectorAll('.home-finished-count, .home-finished-icon').forEach(el => el.remove());
    });

    document.querySelectorAll('.inner-box').forEach(box => {
        box.classList.remove('stand-4','stand-6','stand-8');
        box.classList.add(`stand-${tokenCount}`);
        box.style.gridTemplateColumns = '';
        box.style.gridTemplateRows = '';
    });

    const cellTokenMap = {};
    const currentColor = activePlayers[currentPlayerIndex];

    activePlayers.forEach(color => {
        const baseBox = document.getElementById(`${color}-base-box`);
        const homeZoneCleanup = document.getElementById(`home-${color}`);
        if (homeZoneCleanup) homeZoneCleanup.querySelectorAll('.home-finished-count').forEach(el => el.remove());
        let homeCount = 0;
        // V155: total finished, so centre-home icons can be centred
        // in one row along the outer black edge of the triangle.
        const v155HomeTotal = tokens[color].filter(t => t.pos === v99HomePos(t)).length;

        tokens[color].forEach((t, idx) => {
            const tokenElem = document.createElement('div');
            const v62Design = (window.getV56TokenDesign ? window.getV56TokenDesign() : 'classic');
            tokenElem.className = `token ${color}-token v62-art v62-${color} design-${v62Design}`;
            tokenElem.dataset.v58Color = color;
            tokenElem.dataset.v58Index = String(idx);
            // V109: the core sits in a wrapper so token facing can rotate the
            // artwork around the pin tip (token centre) without disturbing
            // the core's own centring transform.
            tokenElem.innerHTML = `<span class="v24-gear" aria-hidden="true"></span><span class="v62-wheel"></span><span class="v109-face-wrap"><span class="v62-core"><span class="v62-symbol"></span></span></span>`;
            tokenElem.style.setProperty('--v62-size', String(window.v62TokenSize || 1.60));
            const v62Pal = (typeof window.v60GetPalette === 'function')
                ? window.v60GetPalette(color)
                : ({
                    red:['radial-gradient(circle at 32% 25%,#ff4b52 0%,#e51c23 45%,#a9000d 72%,#620007 100%)','radial-gradient(circle at 30% 20%,#ff5b62 0%,#e51c23 42%,#b3000e 72%,#650007 100%)','#620007','#ff777d','#7d0008'],
                    green:['radial-gradient(circle at 32% 25%,#35d878 0%,#00a84f 45%,#00753a 72%,#00421f 100%)','radial-gradient(circle at 30% 20%,#49e58a 0%,#00a84f 42%,#00803d 72%,#00451f 100%)','#00421f','#6ff0a4','#005c2c'],
                    blue:['radial-gradient(circle at 32% 25%,#42b9f2 0%,#159bd7 45%,#0874ae 72%,#034b73 100%)','radial-gradient(circle at 30% 20%,#55c4f5 0%,#159bd7 42%,#087fbd 72%,#034b73 100%)','#034b73','#74d1f8','#075d8b'],
                    yellow:['radial-gradient(circle at 32% 25%,#fff2a6 0%,#facc15 45%,#ca8a04 72%,#713f12 100%)','radial-gradient(circle at 30% 20%,#fff7c2 0%,#facc15 42%,#eab308 72%,#854d0e 100%)','#713f12','#fff7c2','#854d0e']
                }[color]);
            // V61: apply the selected palette as inline !important values.
            // V66 stylesheet palettes also use !important, which previously
            // overrode ordinary inline custom properties and blocked V60 changes.
            tokenElem.style.setProperty('--v62-wheel',v62Pal[0],'important');
            tokenElem.style.setProperty('--v62-core',v62Pal[1],'important');
            tokenElem.style.setProperty('--v62-dark',v62Pal[2],'important');
            tokenElem.style.setProperty('--v62-light',v62Pal[3],'important');
            tokenElem.style.setProperty('--v62-star',v62Pal[4],'important');
            tokenElem.style.setProperty('--v62-coin',v62Pal[0],'important');
            // V111: solid player colour (transparent disc rim).
            tokenElem.style.setProperty('--v62-solid',
                ({red:'#e51c23',green:'#00a84f',blue:'#159bd7',yellow:'#f5a300'})[color] || '#334155',
                'important');
            tokenElem.onclick = () => {
                // V107: a swipe just before this click already moved the token.
                if (tokenElem.__v107SwipeAt && Date.now() - tokenElem.__v107SwipeAt < 600) return;
                // V152: a press-and-hold just opened a choice popup.
                if (tokenElem.__v152HoldAt && Date.now() - tokenElem.__v152HoldAt < 2500) return;
                moveToken(color, idx, tokenElem);
            };
            // V107: pushing/swiping the token (at its base or its tip,
            // in any direction) moves it exactly like a tap.
            let v107DownPos = null;
            let v152HoldTimer = null;
            const v152CancelHold = () => {
                if (v152HoldTimer) { clearTimeout(v152HoldTimer); v152HoldTimer = null; }
            };
            const v107PressStart = (x, y) => {
                // V153: pointerdown + touchstart both fire on Android
                // WebView — ignore the duplicate so the hold timer is
                // not restarted/cancelled by the second event.
                if (v107DownPos && Date.now() - (v107DownPos.at || 0) < 400) return;
                v107DownPos = {x, y, at: Date.now()};
                // V153: press-and-hold ~0.9s (star pair ডাবল / আবার ঘুরবে).
                v152CancelHold();
                v152HoldTimer = setTimeout(() => {
                    v152HoldTimer = null;
                    if (!v107DownPos) return;
                    if (v152TryHold(color, idx, tokenElem)) {
                        tokenElem.__v152HoldAt = Date.now();
                        v107DownPos = null;
                    }
                }, 900);
            };
            const v152PressMove = (x, y) => {
                if (v107DownPos && Math.hypot(x - v107DownPos.x, y - v107DownPos.y) >= 14)
                    v152CancelHold();
            };
            const v107PressEnd = (x, y) => {
                v152CancelHold();
                if (!v107DownPos) return;
                const dx = x - v107DownPos.x, dy = y - v107DownPos.y;
                const moved = Math.hypot(dx, dy);
                v107DownPos = null;
                if (moved >= 14) {
                    tokenElem.__v107SwipeAt = Date.now();
                    // V134: home-lane token dragged backward (away
                    // from the centre, toward its lane mouth) goes
                    // Back directly — no popup. Lane only, all four
                    // courts; every other swipe moves as before.
                    let v134BackDir = { blue:[0,1], green:[0,-1], red:[-1,0], yellow:[1,0] }[color];
                    // V145: online board may be rotated (own court at
                    // bottom) — rotate the screen drag-back direction
                    // by the same angle so dragging away from centre
                    // still means Back on the rotated board.
                    if (v134BackDir && window.v145BoardRot) {
                        const r = window.v145BoardRot * Math.PI / 180;
                        const c = Math.round(Math.cos(r)), sn = Math.round(Math.sin(r));
                        v134BackDir = [v134BackDir[0] * c - v134BackDir[1] * sn,
                                       v134BackDir[0] * sn + v134BackDir[1] * c];
                    }
                    if (v134BackDir && hasRolled && !isMoving &&
                        v163TeamCanAct(color) &&
                        t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t) &&
                        v154BackAvailableFor(color) &&
                        (dx * v134BackDir[0] + dy * v134BackDir[1]) >= 24) {
                        sendHomeTokenBackToLap(color, idx);
                        return;
                    }
                    moveToken(color, idx, tokenElem);
                }
            };
            tokenElem.addEventListener('contextmenu', e => e.preventDefault()); // V153: long-press callout must not cancel the hold
            tokenElem.addEventListener('pointerdown', e => v107PressStart(e.clientX, e.clientY));
            tokenElem.addEventListener('pointermove', e => v152PressMove(e.clientX, e.clientY));
            tokenElem.addEventListener('pointerup', e => v107PressEnd(e.clientX, e.clientY));
            tokenElem.addEventListener('pointercancel', () => { v152CancelHold(); v107DownPos = null; });
            tokenElem.addEventListener('touchstart', e => { const t = e.touches && e.touches[0]; if (t) v107PressStart(t.clientX, t.clientY); }, {passive: true});
            tokenElem.addEventListener('touchmove', e => { const t = e.touches && e.touches[0]; if (t) v152PressMove(t.clientX, t.clientY); }, {passive: true});
            tokenElem.addEventListener('touchend', e => { const t = e.changedTouches && e.changedTouches[0]; if (t) v107PressEnd(t.clientX, t.clientY); });

            // Only tokens with a legal move for the current dice value animate:
            // the toothed ring spins beside exactly those tokens. A token
            // whose only legal move is a pair Double, or a home-lane Back,
            // counts too — it has a বৈধ চাল even though getMovable (single
            // forward moves) does not list it.
            const canMove = !isMoving && (color === currentColor || vPairPartnerCanMove(currentColor, color)) &&
                (window.v143ManualDiceEnabled && window.v143ManualDicePool && window.v143ManualDicePool.length
                    ? window.v143CanTokenUsePool(color, idx)
                    : (hasRolled && (getMovable(color).some(item => item.idx === idx) ||
                        v102PairDoubleLegalFor(color, t, diceValue) ||
                        (t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t) &&
                         v154BackAvailableFor(color)))));
            if (canMove) tokenElem.classList.add('can-move', 'turn-active');
            if (window.v94HopTokens && window.v94HopTokens.color === color && window.v94HopTokens.idx.includes(idx)) tokenElem.classList.add('v94-hop');

            // যার টার্ন, একই স্টেশনে থাকা তার গুটি সব গুটির ওপরে থাকবে।
            if (color === currentColor) tokenElem.classList.add('top-token');
            else tokenElem.style.zIndex = String(30 + idx);

            if (t.pos === -1) {
                tokenElem.classList.add('start-token');

                // V32: keep starting tokens exactly centered on the four base markers.
                // 1 token = upper-left marker; 2 tokens = diagonal corners;
                // 4 tokens = all four corners. Other supported counts keep the
                // existing compact grid arrangement.
                if (baseBox && [1, 2, 4].includes(tokenCount)) {
                    const baseMarkerSlots = {
                        1: [[27.5, 27.5]],
                        2: [[27.5, 27.5], [72.5, 72.5]],
                        4: [[27.5, 27.5], [72.5, 27.5], [27.5, 72.5], [72.5, 72.5]]
                    };
                    const slot = baseMarkerSlots[tokenCount][idx];
                    if (slot) {
                        tokenElem.classList.add('v32-base-aligned-token');
                        tokenElem.style.setProperty('--base-token-x', `${slot[0]}%`);
                        tokenElem.style.setProperty('--base-token-y', `${slot[1]}%`);
                    }
                }
                baseBox.appendChild(tokenElem);
            } else if (t.pos === v99HomePos(t)) {
                const homeZone = document.getElementById(`home-${color}`);
                if (homeZone) {
                    // Finished pieces are arranged inside their own colored center triangle.
                    // V155: ONE side-by-side row hugging the outer
                    // black border of the own colour triangle (the
                    // edge facing the own court), centred along that
                    // edge — never up at the apex/centre point where
                    // the four colours overlapped into tiny rings.
                    // 1-4 icons in the row; 5+ (6/8-token games) put
                    // the extra icons in a second row just inside.
                    const v155Rank = homeCount;
                    const v155Row = v155Rank < 4 ? 0 : 1;
                    const v155InRow = v155Row === 0
                        ? Math.min(v155HomeTotal, 4)
                        : Math.min(v155HomeTotal - 4, 4);
                    const v155Col = v155Rank % 4;
                    // V156: pin designs (pawn/spinpin) sit closer to
                    // the outer black border and spread a touch wider;
                    // CSS also scales them smaller so 4 in a row do
                    // not overlap. Classic/coin unchanged (V155).
                    const v156Pin = (v62Design === 'pawn' || v62Design === 'spinpin');
                    const v155Spread = (v156Pin
                        ? {1:[0], 2:[-9,9], 3:[-18,0,18], 4:[-27,-9,9,27]}
                        : {1:[0], 2:[-8,8], 3:[-16,0,16], 4:[-24,-8,8,24]})[v155InRow] || [0];
                    const v155Off = v155Spread[v155Col] || 0;
                    const v155Edge = (v156Pin ? 7 : 12) + v155Row * 20; // % from outer edge
                    const slot = {
                        blue:   [50 + v155Off, 100 - v155Edge],
                        green:  [50 + v155Off, v155Edge],
                        red:    [v155Edge, 50 + v155Off],
                        yellow: [100 - v155Edge, 50 + v155Off]
                    }[color] || [50 + v155Off, 100 - v155Edge];
                    tokenElem.classList.add('home-finished-token');
                    tokenElem.style.setProperty('--home-token-x', `${slot[0]}%`);
                    tokenElem.style.setProperty('--home-token-y', `${slot[1]}%`);
                    tokenElem.style.setProperty('--v62-size', String(window.v62TokenSize || 1.60));
                    tokenElem.classList.add('v147-home-mini');
                    homeZone.appendChild(tokenElem);
                    homeCount++;
                }
            } else {
                let key = '';
                if (t.pos < v99LaneStart(t)) {
                    const actualIndex = (t.pos + startOffsets[color]) % commonPath.length;
                    const coord = commonPath[actualIndex];
                    key = `${coord[0]}-${coord[1]}`;
                } else {
                    const coord = homePaths[color][t.pos - v99LaneStart(t)];
                    key = `${coord[0]}-${coord[1]}`;
                }

                if (!cellTokenMap[key]) cellTokenMap[key] = [];
                cellTokenMap[key].push({elem: tokenElem, color, idx});
                if (cells[key]) cells[key].appendChild(tokenElem);
            }
        });

        // Home-এ আলাদা গুটি/আইকন নয়, Home-এর নিজের count element-এ মোট সংখ্যা দেখানো হবে।
        const homeBadge = document.getElementById(`home-count-${color}`);
        if (homeBadge) {
            homeBadge.innerText = String(homeCount);
            homeBadge.style.setProperty('display', 'none', 'important'); /* V148: no centre count number */
            homeBadge.setAttribute('aria-label', `${homeCount}টি গুটি Home-এ উঠেছে`);
        }

    });

    // একই স্টেশনে একাধিক গুটি থাকলে সবগুলো একই cell-এর ভেতরে ছোট আইকন হিসেবে দেখা যাবে।
    // বর্তমান খেলোয়াড়ের সর্বশেষ/উপরের গুটিটি বড় হয়ে নাচবে।
    Object.keys(cellTokenMap).forEach(key => {
        const tokenList = cellTokenMap[key];
        const cellEl = cells[key];
        if (cellEl) {
            const oldBadge = cellEl.querySelector('.stack-count');
            if (oldBadge) oldBadge.remove();
        }
        const isDoublePairBoard = doublePlayerEnabled && activePlayers.length === 4;
        const partnerColor = isDoublePairBoard
            ? ({blue:'green', green:'blue', red:'yellow', yellow:'red'}[currentColor])
            : null;
        const activeTeamColors = isDoublePairBoard
            ? [currentColor, partnerColor]
            : [currentColor];
        const activeTeamItems = tokenList.filter(x => activeTeamColors.includes(x.color));
        const total = tokenList.length;

        // In pair mode, show at most ONE normal-sized token for each teammate
        // above the stack. Prefer a token that can legally move on the current roll.
        const topTeamItems = [];
        if (isDoublePairBoard && total > 1) {
            activeTeamColors.forEach(teamColor => {
                const sameColorItems = activeTeamItems.filter(x => x.color === teamColor);
                if (!sameColorItems.length) return;
                let chosen = sameColorItems[0];
                if (hasRolled && !isMoving) {
                    const legalIndices = new Set(getMovable(teamColor).map(m => m.idx));
                    chosen = sameColorItems.find(x => legalIndices.has(x.idx)) || chosen;
                }
                topTeamItems.push(chosen);
            });
        } else if (!isDoublePairBoard && total > 1) {
            const sameColorItems = tokenList.filter(x => x.color === currentColor);
            if (sameColorItems.length) {
                let chosen = sameColorItems[0];
                if (hasRolled && !isMoving) {
                    const legalIndices = new Set(getMovable(currentColor).map(m => m.idx));
                    chosen = sameColorItems.find(x => legalIndices.has(x.idx)) || chosen;
                }
                topTeamItems.push(chosen);
            }
        }

        // V147: stacked tokens (star/safe cell or any shared cell) keep
        // the EXACT same token design, only smaller — the whole token
        // element is scaled, so no artwork proportions change. Every
        // token sits in a mini grid inside the cell and stays visible;
        // no big token covers the others.
        const v147Grid = {
            2: [[-0.26,0],[0.26,0]],
            3: [[-0.27,-0.22],[0.27,-0.22],[0,0.28]],
            4: [[-0.26,-0.26],[0.26,-0.26],[-0.26,0.26],[0.26,0.26]],
            5: [[-0.3,-0.28],[0,-0.3],[0.3,-0.28],[-0.16,0.26],[0.16,0.26]],
            6: [[-0.3,-0.3],[0,-0.3],[0.3,-0.3],[-0.3,0.28],[0,0.28],[0.3,0.28]],
            7: [[-0.3,-0.32],[0,-0.32],[0.3,-0.32],[-0.3,0],[0.3,0],[-0.16,0.32],[0.16,0.32]],
            8: [[-0.3,-0.32],[0,-0.32],[0.3,-0.32],[-0.3,0],[0.3,0],[-0.3,0.32],[0,0.32],[0.3,0.32]]
        };
        const v147Scale = total<=2?0.56:total===3?0.52:total===4?0.47:total<=6?0.42:total<=8?0.38:0.33;
        const v147Cell = cellEl ? cellEl.getBoundingClientRect().width : 24;
        // V161: Double/team game only — when BOTH teammates have tokens
        // on this cell (2 or more team tokens) and it is either
        // teammate's turn, those team tokens sit ON TOP, side by side,
        // slightly bigger than the normal stacked mini, so each one is
        // easy to tell apart and tap individually. Other modes/cells
        // keep the V147 mini grid unchanged.
        const v161TeamItems = (isDoublePairBoard && activeTeamItems.length >= 2 &&
            activeTeamColors.every(c => activeTeamItems.some(x => x.color === c)))
            ? activeTeamItems.slice().sort((a,b) =>
                activeTeamColors.indexOf(a.color) - activeTeamColors.indexOf(b.color) || a.idx - b.idx)
            : [];
        // V162: 5-8 team tokens get their own wider two-row grid so
        // every token has a distinct spot — none sits on top of (and
        // covers) another, and each stays individually tappable.
        const v161Pos = {
            2: [[-0.36,0],[0.36,0]],
            3: [[-0.38,0],[0,-0.06],[0.38,0]],
            4: [[-0.32,-0.30],[0.32,-0.30],[-0.32,0.30],[0.32,0.30]],
            5: [[-0.54,-0.36],[0,-0.38],[0.54,-0.36],[-0.28,0.36],[0.28,0.36]],
            6: [[-0.56,-0.37],[0,-0.37],[0.56,-0.37],[-0.56,0.37],[0,0.37],[0.56,0.37]],
            7: [[-0.72,-0.38],[-0.24,-0.38],[0.24,-0.38],[0.72,-0.38],[-0.48,0.38],[0,0.38],[0.48,0.38]],
            8: [[-0.72,-0.38],[-0.24,-0.38],[0.24,-0.38],[0.72,-0.38],[-0.72,0.38],[-0.24,0.38],[0.24,0.38],[0.72,0.38]]
        };
        const v161Scale = v161TeamItems.length<=2?0.82:v161TeamItems.length===3?0.72:v161TeamItems.length===4?0.64:
            v161TeamItems.length===5?0.68:v161TeamItems.length===6?0.66:0.60;
        tokenList.forEach((item, order) => {
            item.elem.classList.remove('multi-token', 'stack-top', 'pair-stack-choice', 'pair-team-active', 'v161-team-stack');
            item.elem.style.width = '';
            item.elem.style.height = '';
            item.elem.style.left = '50%';
            item.elem.style.top = '50%';
            item.elem.style.zIndex = String(100 + order);
            if (total > 1) {
                item.elem.classList.add('v147-mini');
                const v161Idx = v161TeamItems.indexOf(item);
                if (v161Idx >= 0) {
                    item.elem.classList.add('v161-team-stack');
                    const grid = v161Pos[Math.min(v161TeamItems.length,8)] || v161Pos[8];
                    const off = grid[v161Idx % grid.length];
                    const dx = Math.round(off[0] * v147Cell);
                    const dy = Math.round(off[1] * v147Cell);
                    item.elem.style.setProperty('transform',
                        `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${v161Scale})`, 'important');
                    item.elem.style.zIndex = String(3000 + v161Idx);
                } else {
                    const grid = v147Grid[Math.min(total,8)] || v147Grid[8];
                    const off = grid[order % grid.length];
                    const dx = Math.round(off[0] * v147Cell);
                    const dy = Math.round(off[1] * v147Cell);
                    item.elem.style.setProperty('transform',
                        `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${v147Scale})`, 'important');
                    if (item.elem.classList.contains('can-move')) item.elem.style.zIndex = String(2000 + order);
                }
            } else {
                item.elem.classList.remove('v147-mini');
                item.elem.style.removeProperty('transform');
            }
        });
    });

    // Home-এ সম্পন্ন গুটির আইকনগুলো আলাদা আলাদা দৃশ্যমান থাকবে।
    // কোনো একটি গুটি বড় হয়ে অন্যগুলো ঢেকে দেবে না।
    const currentHomeZone = document.getElementById(`home-${currentColor}`);
    if (currentHomeZone) {
        Array.from(currentHomeZone.querySelectorAll('.home-finished-icon')).forEach((el, i) => {
            el.classList.remove('top-token', 'stack-top');
            el.style.zIndex = String(1500 + i);
        });
    }

    // V69: Use a numeric Home counter instead of the small finished-token icons.
    // This avoids overlap/positioning problems inside the four triangular Home areas.
    document.querySelectorAll('.center-home .home-finished-icon').forEach(el => el.remove());
    ['blue','red','green','yellow'].forEach(c => {
        const b = document.getElementById(`home-count-${c}`);
        if (b) {
            const n = parseInt(b.innerText || '0', 10) || 0;
            b.innerText = String(n);
            b.style.setProperty('display', 'none', 'important'); /* V148 */
        }
    });

    // V78: Home-এ এখন বিজয়ীর rank badge নয়, প্রতিটি রঙের মোট Home গুটির সংখ্যা দেখানো হবে।
    updateCardsUI();
    // V109: turn every token's face toward the current player's court.
    // Cosmetic only — never let it break board rendering.
    try { if (typeof v109UpdateFacing === 'function') v109UpdateFacing(); } catch (e) {}
    // V153: keep the real token hidden while its glide clone travels.
    if (window.__v153Gliding) Object.keys(window.__v153Gliding).forEach(k => {
        const parts = k.split(':');
        document.querySelectorAll('.token[data-v58-color="' + parts[0] + '"][data-v58-index="' + parts[1] + '"]:not(.v152-glide-clone)')
            .forEach(el => { el.style.visibility = 'hidden'; });
    });
}


function tokenPathKey(color, t) {
    if (!t || t.pos < 0 || t.pos >= v99LaneStart(t)) return null;
    const actualIndex = (t.pos + startOffsets[color]) % commonPath.length;
    const coord = commonPath[actualIndex];
    return `${coord[0]}-${coord[1]}`;
}


function opponentStackAtKey(currentColor, key) {
    const found = [];
    activePlayers.forEach(otherColor => {
        if (otherColor === currentColor || vPairIsTeammate(currentColor, otherColor)) return;
        tokens[otherColor].forEach(t => {
            if (tokenPathKey(otherColor, t) === key) found.push({color: otherColor, token: t});
        });
    });
    return found;
}

// V99: a token sent back out of its home lane (loopBack) must complete a
// full extra lap before it can finish: its route is longer — track
// 0..102, lane 103..107, home 108. Normal tokens keep the classic route
// (track 0..50, lane 51..55, home 56). All route thresholds go through
// these two helpers so normal play is byte-for-byte unchanged.
function v99LaneStart(t) { return (t && t.loopBack) ? 103 : 51; }
function v99HomePos(t) { return (t && t.loopBack) ? 108 : 56; }

function pathKeyAfterMove(color, token, steps) {
    const newPos = token.pos + steps;
    if (newPos < 0 || newPos >= v99LaneStart(token)) return null;
    const actualIndex = (newPos + startOffsets[color]) % commonPath.length;
    const coord = commonPath[actualIndex];
    return `${coord[0]}-${coord[1]}`;
}

/* V136/V137: Pair/Block rule.
   A pair means two or more tokens of the SAME player/color on one common-path cell.
   A single opponent cannot PASS THROUGH a block, but V137 allows a single token
   to land ON the block when the block is exactly the destination. That token sits
   on top of the pair and can pass the block on its next move. Group/double moves
   retain the existing block behavior. Home lanes are excluded. Star/safe cells
   are excluded so the existing safe-cell behavior stays intact. */
function movementBlocked(color, token, steps, groupSize = 1) {
    if (typeof v136PairBlockEnabled !== 'undefined' && !v136PairBlockEnabled) return false;
    if (!token || token.pos < 0 || token.pos >= v99LaneStart(token) || steps <= 0) return false;

    // A double/group move is the only move allowed to pass an opponent block.
    if (groupSize >= 2) return false;

    const startPos = token.pos;
    const endPos = Math.min(startPos + steps, v99LaneStart(token) - 1);
    if (endPos <= startPos) return false;

    for (let relativePos = startPos + 1; relativePos <= endPos; relativePos++) {
        const actualIndex = (relativePos + startOffsets[color]) % commonPath.length;
        const coord = commonPath[actualIndex];
        const key = `${coord[0]}-${coord[1]}`;

        // Safe/star cells are not block cells.
        if (specialCells[key] && String(specialCells[key]).includes('star-cell')) continue;

        let blocked = false;
        const countedColors = new Set();
        for (const otherColor of activePlayers) {
            if (otherColor === color || vPairIsTeammate(color, otherColor) || countedColors.has(otherColor)) continue;
            // V105: in Double Player mode a block can be formed by two
            // tokens of the same TEAM (e.g. red + yellow on one cell),
            // not only by two tokens of one colour — count the whole
            // opposing team on this cell together.
            const teamColors = [otherColor];
            activePlayers.forEach(c => {
                if (c !== otherColor && vPairIsTeammate(otherColor, c)) teamColors.push(c);
            });
            teamColors.forEach(c => countedColors.add(c));
            const teamCount = teamColors.reduce((n, c) =>
                n + (tokens[c] || []).filter(t => tokenPathKey(c, t) === key).length, 0);
            if (teamCount >= 2) {
                // V137: A single token may land ON an opponent pair when the
                // pair is exactly the destination. It then sits on top of the
                // pair and may cross it on the next move. The pair still blocks
                // any move that would pass through it.
                if (relativePos < endPos) {
                    blocked = true;
                    break;
                }
            }
        }
        if (blocked) return true;
    }
    return false;
}

function getMovable(color) {
    return tokens[color].map((t, idx) => ({t, idx})).filter(item => {
        const t = item.t;
        if (t.pos === -1) return diceValue === 6;
        if (t.pos >= 0 && t.pos < v99LaneStart(t)) {
            return t.pos + diceValue <= v99HomePos(t) && !movementBlocked(color, t, diceValue, 1);
        }
        if (t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t)) {
            // A home-lane token is movable only when it has a real move:
            // forward fits exactly, or the optional backward route is enabled.
            // This prevents an overshooting tap from consuming the roll and
            // passing the dice while another token may still be playable.
            return (t.pos + diceValue <= v99HomePos(t)) || v154BackAvailableFor(color);
        }
        return false;
    });
}

let pendingMoveChoice = false;
let moveChoiceHistoryPushed = false;

function closeMoveChoice(fromPopState = false) {
    const overlay = document.getElementById('move-choice-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        overlay.setAttribute('aria-hidden', 'true');
    }
    pendingMoveChoice = false;

    // Undo the temporary browser history entry used for Android Back.
    if (!fromPopState && moveChoiceHistoryPushed) {
        moveChoiceHistoryPushed = false;
        history.back();
    } else {
        moveChoiceHistoryPushed = false;
    }
}



window.addEventListener('popstate', () => {
    const overlay = document.getElementById('move-choice-overlay');
    if (overlay && overlay.classList.contains('show')) {
        closeMoveChoice(true);
    }
});


function askHomeDirection(color, tokenIndex, tokenElement) {
    const token = tokens[color][tokenIndex];
    if (!token || token.pos < v99LaneStart(token) || token.pos >= v99HomePos(token) || !hasRolled || isMoving) return;

    const canForward = (token.pos + diceValue <= v99HomePos(token));
    // V154: lane pair climbs only via press-and-hold; tap = single.

    if (!v154BackAvailableFor(color)) {
        // Back off, or all unfinished tokens in the lane (V154
        // auto-off): forward if it fits, else pass the dice.
        closeMoveChoice();
        if (canForward) {
            executeTokenMove(color, tokenIndex, 1);
        } else if (!v164TeamAnyLegalMove(color)) {
            // V164: never pass while a teammate still has a legal move.
            bonusTurn = false;
            hasRolled = false;
            isMoving = false;
            nextTurn();
        }
        return;
    }

    // V134: no Back/Forward popup on tap. Tap moves forward;
    // dragging the token backward sends it Back (press handlers).
    // The popup appears only in the single-token stuck case —
    // this token cannot go forward and no forward move exists
    // anywhere — offering just ব্যাক / পাস.
    if (canForward) {
        executeTokenMove(color, tokenIndex, 1);
    } else if (!v164TeamAnyForwardMove(color)) {
        // V164: popup only when NO teammate has a forward move.
        v98ShowHomeChoice(color, tokenIndex, tokenElement, canForward, null);
    } else if (typeof updateLog === 'function') {
        updateLog('🔙 ব্যাকে নিতে গুটিটা চেপে ধরে পিছনের দিকে টান দিন।');
    }
}

function sendHomeTokenBackToLap(color, tokenIndex) {
    const token = tokens[color][tokenIndex];
    if (!token || token.pos < v99LaneStart(token) || token.pos >= v99HomePos(token)) return;
    if (!v154BackAvailableFor(color)) return; // V154: all in lane, back off

    saveLastMoveSnapshot();
    isMoving = true;
    lastMoveGroupSize = 1;
    playTokenBackSound();
    updateLog(`${playerNames[color]} পাকা ঘর থেকে ${diceValue} ঘর পিছিয়ে যাচ্ছে।`);

    // V100: the token steps BACK by the rolled dice value through its
    // home lane. The step that leaves the lane lands on the white track
    // (the mouth cell) and makes the token কাঁচা (loopBack — it must
    // circle the whole board before the lane opens again). Any steps
    // still left after that carry it FORWARD around the board, toward
    // its কাঁচা ঘর (start cell) — never backward along the track.
    // Landing on an opponent's cell at the end of the move cuts it,
    // exactly like a normal forward move (star cells stay safe).
    window.v94HopTokens = { color: color, idx: [tokenIndex] };
    let stepsLeft = diceValue;
    let forwardPhase = false;

    function stepBack() {
        if (stepsLeft > 0) {
            const v152From = v152CaptureRects([{color: color, idx: tokenIndex}]);
            v58CreateTokenTrail(color, [tokenIndex]);
            const ls = v99LaneStart(token);
            if (!forwardPhase && token.pos > ls) {
                token.pos--;
            } else if (!forwardPhase && token.pos === ls) {
                if (!token.loopBack) { token.loopBack = true; token.pos = 50; }
                else { token.pos = 102; }
                forwardPhase = true;
            } else {
                token.pos++;
            }
            stepsLeft--;
            playStepSound();
            renderTokens();
            v152Glide(v152From, 140);
            setTimeout(stepBack, 145);
            return;
        }
        window.v94HopTokens = null;
        renderTokens();
        if (token.pos >= 0 && token.pos < v99LaneStart(token)) {
            checkCut(color, token.pos, () => {
                isMoving = false;
                finishMove();
            }, 1);
        } else {
            isMoving = false;
            finishMove();
        }
    }
    stepBack();
}

function executeTokenMove(color, tokenIndex, groupSize = 1) {
    executeTokenGroupMove(color, [tokenIndex], groupSize);
}

function executeTokenGroupMove(color, indices, groupSize = 1, stepsOverride = null) {
    if (!hasRolled || isMoving || (color !== activePlayers[currentPlayerIndex] && !vPairPartnerCanMove(activePlayers[currentPlayerIndex], color))) return;
    saveLastMoveSnapshot();

    const validIndices = indices.filter(i => tokens[color][i]);
    if (!validIndices.length) return;

    const anchor = tokens[color][validIndices[0]];

    if (anchor.pos === -1) {
        if (diceValue !== 6) return;
        if (groupSize > 1) {
            // A block cannot be brought out as a double from base; bring the selected
            // token out and leave the remaining base token(s) in place.
            groupSize = 1;
        }
        isMoving = true;
        lastMoveGroupSize = 1;
        window.v94HopTokens = { color: color, idx: validIndices.slice(0, 1) };
        const v152ExitFrom = v152CaptureRects(validIndices.slice(0,1).map(i => ({color: color, idx: i})));
        validIndices.slice(0,1).forEach(i => {
            v58CreateTokenTrail(color, [i]);
            tokens[color][i].pos = 0;
            tokens[color][i].loopBack = false;
        });
        playTokenExitSound();
        renderTokens();
        v152Glide(v152ExitFrom, 200);
        setTimeout(() => {
            window.v94HopTokens = null;
            isMoving = false;
            finishMove();
        }, 220);
        return;
    }

    const moveSteps = (stepsOverride != null) ? stepsOverride : diceValue;
    if (anchor.pos >= v99LaneStart(anchor) && anchor.pos < v99HomePos(anchor)) {
        if (anchor.pos + moveSteps > v99HomePos(anchor)) return;
    } else if (anchor.pos >= 0 && anchor.pos < v99LaneStart(anchor)) {
        if (anchor.pos + moveSteps > v99HomePos(anchor)) return;
        if (movementBlocked(color, anchor, moveSteps, groupSize)) {
            updateLog('⛔ সামনে দুই গুটির ডাবল ব্লক আছে।');
            return;
        }
    } else {
        return;
    }

    isMoving = true;
    lastMoveGroupSize = groupSize;
    window.v94HopTokens = { color: color, idx: validIndices.slice() };
    let stepsLeft = moveSteps;

    function stepByStep() {
        if (stepsLeft > 0) {
            const v152From = v152CaptureRects(validIndices.map(i => ({color: color, idx: i})));
            // Leave a soft shadow for every token in a moving group.
            v58CreateTokenTrail(color, validIndices);
            validIndices.forEach(i => {
                const t = tokens[color][i];
                if (t.pos >= 0 && t.pos < v99HomePos(t)) t.pos++;
            });
            stepsLeft--;
            playStepSound();
            renderTokens();
            v152Glide(v152From, 140);
            setTimeout(stepByStep, 145);
            return;
        }

        window.v94HopTokens = null;
        const movedToken = tokens[color][validIndices[0]];
        // Landing on a star/safe square gets its own sound.
        if (movedToken.pos >= 0 && movedToken.pos < v99LaneStart(movedToken)) {
            const actual = (movedToken.pos + startOffsets[color]) % commonPath.length;
            const landedKey = `${commonPath[actual][0]}-${commonPath[actual][1]}`;
            if (specialCells[landedKey] && specialCells[landedKey].includes('star-cell') && typeof playTokenSafeSound === 'function') {
                playTokenSafeSound();
            }
        }
        if (movedToken.pos < v99LaneStart(movedToken)) {
            checkCut(color, movedToken.pos, () => {
                isMoving = false;
                finishMove();
            }, groupSize);
        } else {
            if (movedToken.pos === v99HomePos(movedToken)) {
                bonusTurn = true;
                // The current roll is consumed immediately; finishMove() will
                // reopen the roll for the bonus turn.
                hasRolled = false;
                updateLog(`🏠 ${playerNames[color]} গুটি Home-এ পৌঁছেছে! + বোনাস দান`);
                playTokenHomeSound();
            }
            isMoving = false;
            finishMove();
        }
    }
    stepByStep();
}


// V127: keep each player's most recent dice result visible in their corner badge.
const V127_LAST_DICE_KEY = 'eLudu_v127_last_dice';
let v127LastDice = (() => {
    try { return JSON.parse(localStorage.getItem(V127_LAST_DICE_KEY) || '{"blue":null,"red":null,"green":null,"yellow":null}'); }
    catch (e) { return {blue:null,red:null,green:null,yellow:null}; }
})();
function v127RenderLastDice(color, value) {
    if (!['blue','red','green','yellow'].includes(color)) return;
    if (value !== undefined) v127LastDice[color] = value;
    const avatar = document.querySelector(`#card-${color} .card-avatar`);
    if (avatar) {
        const shown = v127LastDice[color];
        const displayValue = (Number.isInteger(shown) && shown >= 1 && shown <= 6)
            ? String(shown)
            : (typeof shown === 'string' && /^[1-6](\+[1-6]){1,5}$/.test(shown) ? shown : '—');
        avatar.textContent = displayValue;
        avatar.classList.add('last-dice-badge');
        avatar.classList.toggle('last-dice-combo', displayValue.includes('+'));
        avatar.setAttribute('aria-label', `সর্বশেষ দান ${displayValue}`);
    }
    try { localStorage.setItem(V127_LAST_DICE_KEY, JSON.stringify(v127LastDice)); } catch (e) {}
}
function v127RenderAllLastDice() { ['blue','red','green','yellow'].forEach(c => v127RenderLastDice(c)); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', v127RenderAllLastDice);
else v127RenderAllLastDice();

function handleDiceClick(clickedColor) {
    if (isMoving || isRolling || clickedColor !== activePlayers[currentPlayerIndex]) return;
    if (botPlayers.includes(clickedColor)) return; 
    rollDice();
}


function renderColoredDice(diceBox, value, color) {
    if (Number.isInteger(value) && value >= 1 && value <= 6) window.v67LastVisibleDiceValue = value;
    // V112: black dice pips for every court.
    const pipColor = '#151515';
    const positions = {
        1:[[2,2]], 2:[[1,1],[3,3]], 3:[[1,1],[2,2],[3,3]],
        4:[[1,1],[1,3],[3,1],[3,3]],
        5:[[1,1],[1,3],[2,2],[3,1],[3,3]],
        6:[[1,1],[1,3],[2,1],[2,3],[3,1],[3,3]]
    };
    diceBox.innerHTML = '<span class="dice-visual" aria-label="দান ' + value + '">' +
        positions[value].map(([r,c]) => '<i class="dice-pip" style="grid-row:' + r + ';grid-column:' + c + ';background-color:' + pipColor + '!important"></i>').join('') +
        '</span>';
}

function rollDice() {
    if (window.v137OnlineActive && !window.v137OnlineCanAct()) return;
    if (v72GameOver) return;
    if ((hasRolled && !(window.v143ManualDiceEnabled && window.v143ManualDiceBonusRolls > 0)) || isMoving || isRolling) return;
    const currentColor = activePlayers[currentPlayerIndex];
    if (v71IsCompleted(currentColor)) {
        hasRolled = false;
        v71ClearDice(currentColor);
        nextTurn();
        return;
    }
    isRolling = true;
    const diceBox = document.getElementById(`dice-${currentColor}`);

    // V109: the result is selected by the existing game logic first, so
    // the 3D cube below can tumble and land showing that exact value
    // (like Ludo King). Bookkeeping is unchanged, only done up front;
    // isRolling blocks every other action during the 500ms roll.
    // নিয়ম: পরপর দুইটি ৬ হলে একই খেলোয়াড় আরেকটি দান পাবে,
    // কিন্তু সেই তৃতীয় দান অবশ্যই ১-৫ হবে।
    diceValue = v90ChooseDiceValue(currentColor, forceNonSixNext);
    if (forceNonSixNext) {
        forceNonSixNext = false;
        consecutiveSixes = 0;
    } else if (diceValue === 6) {
        consecutiveSixes++;
    } else {
        consecutiveSixes = 0;
    }

    playDiceSound();
    diceBox.classList.add('rolling');
    const rollPipColor = '#151515'; // V112: black pips
    // Cube faces in CSS nth-child order (front, right, back, left, top,
    // bottom) with opposite faces summing to 7, like a real die.
    const v109FaceValues = [1, 3, 6, 4, 5, 2];
    const v109PipPos = {
        1:[[2,2]], 2:[[1,1],[3,3]], 3:[[1,1],[2,2],[3,3]],
        4:[[1,1],[1,3],[3,1],[3,3]],
        5:[[1,1],[1,3],[2,2],[3,1],[3,3]],
        6:[[1,1],[1,3],[2,1],[2,3],[3,1],[3,3]]
    };
    diceBox.innerHTML = '<span class="v69-dice-stage" aria-hidden="true"><span class="v69-dice-cube v109-dice-cube">' +
        v109FaceValues.map(v => '<span class="v69-dice-face v109-dice-face">' +
            v109PipPos[v].map(([r,c]) => '<i style="grid-row:' + r + ';grid-column:' + c + ';background-color:' + rollPipColor + '"></i>').join('') +
            '</span>').join('') +
        '</span></span>';
    // V111: leap like Ludo King — the die jumps up out of its box
    // while tumbling, grows as it rises, then drops back down and
    // lands showing the rolled value with a small bounce.
    const v109Land = { 1:[0,0], 2:[90,0], 3:[0,-90], 4:[0,90], 5:[-90,0], 6:[0,180] }[diceValue] || [0,0];
    const v109Cube = diceBox.querySelector('.v109-dice-cube');
    // V130: leap via CSS keyframe animation on the fixed overlay.
    // rAF-driven transforms do not paint on the user's WebView
    // (v129: static face for a second), but CSS animations do run
    // there. Landing angles pass through CSS variables.
    const v128Card = diceBox.closest ? diceBox.closest('.player-card') : null;
    if (v128Card) v128Card.classList.add('v128-rolling-card');
    if (v109Cube) {
        const rect = diceBox.getBoundingClientRect();
        const overlay = document.createElement('div');
        overlay.className = 'v129-dice-overlay';
        overlay.style.left = (rect.left + rect.width / 2) + 'px';
        overlay.style.top = (rect.top + rect.height / 2) + 'px';
        overlay.innerHTML = v109Cube.outerHTML;
        document.body.appendChild(overlay);
        v109Cube.style.visibility = 'hidden';
        const flyCube = overlay.querySelector('.v109-dice-cube');
        // V131: concrete per-value keyframes (no CSS vars/calc in
        // keyframes — that silently killed the v130 animation on
        // the user's WebView). Force reflow so it starts cleanly.
        if (flyCube) {
            void flyCube.offsetWidth;
            flyCube.classList.add('v131-leap-' + diceValue);
        }
        setTimeout(() => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 700);
    }

    setTimeout(() => {
        isRolling = false;
        diceBox.classList.remove('rolling');
        const v128CardDone = diceBox.closest ? diceBox.closest('.player-card') : null;
        if (v128CardDone) v128CardDone.classList.remove('v128-rolling-card');
        renderColoredDice(diceBox, diceValue, currentColor);
        v127RenderLastDice(currentColor, diceValue);
        hasRolled = true;

        updateLog(`${playerNames[currentColor]} পেয়েছে ${diceValue}`);

        const movable = getMovable(currentColor);
        renderTokens();

        // V153: আবার ঘুরবে armed by hold before the roll — spend this
        // roll moving that token around again (not in manual mode,
        // where the hold picks from the banked pool instead).
        if (window.__v153LoopArmed && !window.v143ManualDiceEnabled) {
            const armed = window.__v153LoopArmed;
            window.__v153LoopArmed = null;
            const at = tokens[armed.color] && tokens[armed.color][armed.idx];
            if (v163TeamCanAct(armed.color) && at && v152LoopEligible(armed.color, at) &&
                (at.pos >= v99LaneStart(at) || getMovable(armed.color).some(i => i.idx === armed.idx))) {
                if (at.loopBack) at.pos -= 52;
                at.loopBack = true;
                updateLog('🔄 ' + (playerNames[armed.color] || armed.color) + '-এর গুটি আবার ঘুরবে।');
                setTimeout(() => executeTokenMove(armed.color, armed.idx, 1), 60);
                return;
            }
        }
        // V143: bank each roll and let the player choose a single die or any valid combination.
        // A stored six grants the next roll, but no automatic token movement occurs in this mode.
        const v150AutoLastTokenTurn = window.v150IsAutoLastTokenTurn &&
            window.v150IsAutoLastTokenTurn(currentColor);
        if (v150AutoLastTokenTurn && window.v143ManualDiceEnabled) {
            // The final remaining token must move automatically even when
            // manual-dice selection is enabled; discard any stale manual pool
            // for this exceptional turn only.
            window.v143ManualDicePool = [];
            window.v143ManualDiceChosenValues = null;
            window.v143ManualDiceBonusRolls = 0;
            window.v143ManualDiceApplying = false;
            const staleManualPopup = document.getElementById('v143-manual-dice-popup');
            if (staleManualPopup) staleManualPopup.remove();
        }
        // V152: last unfinished token stuck in the home lane on a 6 —
        // pass immediately (no ব্যাক/পাস popup, no bonus-six trap),
        // unless banked manual dice could still move something.
        if (diceValue === 6 && !v104AnyForwardMove(currentColor) && !(v163PartnerOf(currentColor)&&vPairPartnerCanMove(currentColor,v163PartnerOf(currentColor))&&v104AnyForwardMove(v163PartnerOf(currentColor))) &&
            !(v163PartnerOf(currentColor)&&vPairPartnerCanMove(currentColor,v163PartnerOf(currentColor))&&v154BackAvailableFor(v163PartnerOf(currentColor))&&(tokens[v163PartnerOf(currentColor)]||[]).some(t=>t&&t.pos>=v99LaneStart(t)&&t.pos<v99HomePos(t))) &&
            v152LastTokenLaneStuck(currentColor) &&
            !(window.v143ManualDiceEnabled && window.v143ManualDicePool.length &&
              (tokens[currentColor] || []).some((t, i) => window.v143CanTokenUsePool(currentColor, i)))) {
            updateLog('🎲 শেষ গুটি পাকা ঘরে — ৬ দিয়ে চাল নেই, পরের খেলোয়াড়ের পালা।');
            bonusTurn = false;
            hasRolled = false;
            if (window.v143ManualDicePool) window.v143ManualDicePool = [];
            window.v143ManualDiceChosenValues = null;
            window.v143ManualDiceBonusRolls = 0;
            nextTurn();
            return;
        }
        if (window.v143ManualDiceEnabled && !botPlayers.includes(currentColor) &&
            !v150AutoLastTokenTurn &&
            (window.v143ManualDicePool.length > 0 || diceValue === 6)) {
            const hadSixBonus = window.v143ManualDiceBonusRolls > 0;
            if (hadSixBonus) window.v143ManualDiceBonusRolls--;
            window.v143ManualDicePool.push(diceValue);
            // Show every banked manual die together in the existing last-dice circle.
            v127RenderLastDice(currentColor, window.v143ManualDicePool.join('+'));
            if (diceValue === 6) {
                window.v143ManualDiceBonusRolls++;
                if (doublePlayerEnabled && activePlayers.length === 4 &&
                    typeof vPairFirstSixUnlocked !== 'undefined') {
                    vPairFirstSixUnlocked[currentColor] = true;
                }
            }
            if (diceValue === 6 && consecutiveSixes >= 2) forceNonSixNext = true;
            hasRolled = true;
            renderTokens();
            const manualTeamColors = [currentColor];
            if (doublePlayerEnabled && activePlayers.length === 4) {
                const manualPartner = ({blue:'green',green:'blue',red:'yellow',yellow:'red'}[currentColor]);
                if (manualPartner && vPairPartnerCanMove(currentColor, manualPartner)) manualTeamColors.push(manualPartner);
            }
            const anyManualMove = manualTeamColors.some(color =>
                (tokens[color] || []).some((token, index) => window.v143CanTokenUsePool(color, index))
            );
            // V58: In manual-dice mode, pass immediately when no token
            // belonging to the active player/team can legally use any dice
            // currently banked. Do not keep the turn merely because a six
            // granted another bonus roll; an unusable roll must pass on.
            if (!anyManualMove) {
                updateLog('এই দানগুলো দিয়ে কোনো গুটি চালানো সম্ভব নয়। পরের খেলোয়াড়ের পালা।');
                setTimeout(nextTurn, 320);
                return;
            }
            // V94: manual mode — when the banked dice leave exactly ONE legal
            // move for the whole team and no bonus roll is still owed, play
            // that move automatically instead of making the player tap.
            if (diceValue !== 6 && window.v143ManualDiceBonusRolls <= 0 &&
                typeof window.v143GetTokenPoolLegalOptions === 'function' &&
                // V110: never auto-play while a pair Double can be chosen
                // with some even combination of the banked dice.
                !(() => {
                    const pool = window.v143ManualDicePool || [];
                    const sums = new Set();
                    for (let mask = 1; mask < (1 << pool.length); mask++) {
                        let s = 0;
                        for (let i = 0; i < pool.length; i++) if (mask & (1 << i)) s += pool[i];
                        if (s % 2 === 0) sums.add(s);
                    }
                    return [...sums].some(s => v110PairChoiceAvailable(currentColor, s));
                })()) {
                const solePairs = [];
                manualTeamColors.forEach(teamColor => {
                    (tokens[teamColor] || []).forEach((token, index) => {
                        window.v143GetTokenPoolLegalOptions(teamColor, index)
                            .forEach(o => solePairs.push({ color: teamColor, index: index, values: o.values, sum: o.sum }));
                    });
                });
                if (solePairs.length === 1 &&
                    !v152LoopChoicePending(solePairs[0].color, tokens[solePairs[0].color] &&
                        tokens[solePairs[0].color][solePairs[0].index]) &&
                    !v135LaneChoicePending(tokens[solePairs[0].color] &&
                        tokens[solePairs[0].color][solePairs[0].index])) {
                    const sole = solePairs[0];
                    setTimeout(() => {
                        if (!window.v143ManualDiceEnabled || isMoving || isRolling) return;
                        if (activePlayers[currentPlayerIndex] !== currentColor) return;
                        const stillLegal = window.v143GetTokenPoolLegalOptions(sole.color, sole.index)
                            .some(o => o.values.join('+') === sole.values.join('+'));
                        if (!stillLegal) return;
                        window.v143ManualDiceChosenValues = sole.values.slice();
                        window.v143ManualDiceApplying = true;
                        diceValue = sole.sum;
                        hasRolled = true;
                        window.v143ManualDiceApplying = false;
                        moveToken(sole.color, sole.index);
                    }, 400);
                }
            }
            if (typeof v51SaveGame === 'function') v51SaveGame();
            return;
        }

        if (v72GameOver) return;
        if (!doublePlayerEnabled && v72FirstSixAutoExit(currentColor, diceValue)) return;

        // V136: Back option on and no forward move anywhere — the
        // ব্যাক/পাস popup comes up automatically after the roll
        // (single-token case), no tap needed. The player picks
        // ব্যাক to go back or পাস to pass the turn.
        if (!botPlayers.includes(currentColor) &&
            !v104AnyForwardMove(currentColor)) {
            const v136Partner = doublePlayerEnabled && activePlayers.length === 4
                ? ({blue:'green', green:'blue', red:'yellow', yellow:'red'}[currentColor]) : null;
            const v136PartnerCanForward = v136Partner &&
                vPairPartnerCanMove(currentColor, v136Partner) &&
                v104AnyForwardMove(v136Partner);
            let v136Color = currentColor;
            // V164: the back move may belong to the PARTNER alone (the
            // current player's back is auto-off / has no lane token) —
            // the popup must still come up by itself, as in single mode.
            let v136LaneIdx = v154BackAvailableFor(currentColor)
                ? (tokens[currentColor] || []).findIndex(t =>
                    t && t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t))
                : -1;
            if (v136LaneIdx < 0 && v136Partner && vPairPartnerCanMove(currentColor, v136Partner) &&
                v154BackAvailableFor(v136Partner)) {
                v136Color = v136Partner;
                v136LaneIdx = (tokens[v136Partner] || []).findIndex(t =>
                    t && t.pos >= v99LaneStart(t) && t.pos < v99HomePos(t));
            }
            if (!v136PartnerCanForward && v136LaneIdx >= 0) {
                const v136El = document.querySelector(
                    '.token[data-v58-color="' + v136Color + '"][data-v58-index="' + v136LaneIdx + '"]');
                v98ShowHomeChoice(v136Color, v136LaneIdx, v136El, false, null);
                return;
            }
        }

        // V150/V87: when exactly one piece remains unfinished in 1-, 2-, or
        // 4-token mode, that piece is played automatically after the roll.
        if (v150AutoLastTokenTurn) {
            const v163P = v163PartnerOf(currentColor);
            const v163Team = movable.map(x=>({color:currentColor,...x})).concat(
              (v163P && vPairPartnerCanMove(currentColor,v163P)) ? getMovable(v163P).map(x=>({color:v163P,...x})) : []);
            if (v163Team.length === 1 && v163Team[0].t && !v110PairChoiceAvailable(currentColor, diceValue) &&
                !v135LaneChoicePending(v163Team[0].t) && !v152LoopChoicePending(v163Team[0].color, v163Team[0].t)) {
                const sole=v163Team[0]; setTimeout(() => moveToken(sole.color, sole.idx), 200);
            } else if (v163Team.length === 0 && !v110PairChoiceAvailable(currentColor, diceValue)) {
                setTimeout(nextTurn, 350);
            }
            return;
        }

        // V92: Auto Capture ON হলে মানব প্লেয়ারও আগে কাটার চাল খুঁজবে।
        // এতে ৬ হলেও, এবং অন্য সাধারণ দান হলেও, কাটার সুযোগ থাকলে নিজে থেকেই চাল হবে।
        // In pair mode, keep token choice manual for both partners. Outside
        // pair mode, preserve the existing automatic-capture preference.
        { const v163Partner = v163PartnerOf(currentColor);
          const v163TeamMovable = movable.map(x=>({color:currentColor,...x})).concat(
            (v163Partner && vPairPartnerCanMove(currentColor,v163Partner)) ? getMovable(v163Partner).map(x=>({color:v163Partner,...x})) : []);
          if (v92AutoMoveForCapture(currentColor, v163TeamMovable)) return; }

        const partnerColor = doublePlayerEnabled && activePlayers.length === 4
            ? ({blue:'green', green:'blue', red:'yellow', yellow:'red'}[currentColor]) : null;
        // V33 pair mode: each partner's first six unlocks only that player.
        // Their first base token exits automatically on their own first six.
        if (doublePlayerEnabled && activePlayers.length === 4 && diceValue === 6 && partnerColor) {
            // V33: each teammate must roll their own first six.
            // The active player's hand unlocks now; the partner remains locked
            // until they independently roll a six on their own turn.
            vPairFirstSixUnlocked[currentColor] = true;

            const playerHasStarted = (tokens[currentColor] || [])
                .some(token => token && token.pos >= 0);

            if (!playerHasStarted) {
                // Only this player's first base token may auto-exit on their own first six.
                const firstLaunch = movable.length
                    ? { color: currentColor, ...movable[0] }
                    : null;

                if (firstLaunch) {
                    updateLog(`🎲 ${playerNames[firstLaunch.color]}-এর প্রথম গুটি স্বয়ংক্রিয়ভাবে বের হচ্ছে।`);
                    setTimeout(() => moveToken(firstLaunch.color, firstLaunch.idx), 170);
                    return;
                }
            }
        }

        // After the team's first six, both partners' tokens are checked
        // together on every roll. A single legal token is auto-moved below.
        const partnerMovable = partnerColor && vPairPartnerCanMove(currentColor, partnerColor)
            ? getMovable(partnerColor) : [];
        const teamMovableCount = movable.length + partnerMovable.length;

        if (doublePlayerEnabled && partnerMovable.length) {
            updateLog(`🤝 ${playerNames[currentColor]} ও ${playerNames[partnerColor]}-এর টিমের যেকোনো বৈধ গুটি বেছে নিন।`);
        }
        if (teamMovableCount === 0) {
            // টিমের কারও বৈধ চাল না থাকলে দান আটকে না রেখে পরের প্লেয়ারে যাবে।
            // V108: a pair Double (same-colour or mixed team pair) may
            // still be playable when no single move is — never skip it.
            if (![currentColor, partnerColor].some(c => !!c && (tokens[c] || []).some(t => t && v102PairDoubleLegalFor(c, t, diceValue)))) setTimeout(nextTurn, 350);
        } else if (doublePlayerEnabled &&
            (() => {
                // Combine the legal moves of both unlocked teammates.
                // If exactly one token can legally use this dice result,
                // move that token automatically, even if other tokens are
                // still outside the base but cannot move with this roll.
                const legal = [
                    ...movable.map(x => ({color: currentColor, ...x})),
                    ...partnerMovable.map(x => ({color: partnerColor, ...x}))
                ];
                if (legal.length !== 1) return false;
                // V110: leave the tap to the player when a pair Double
                // choice exists for this roll.
                if (v110PairChoiceAvailable(currentColor, diceValue)) return false;
                if (v135LaneChoicePending(legal[0].t)) return false;
                if (v152LoopChoicePending(legal[0].color, legal[0].t)) return false;
                const sole = legal[0];
                setTimeout(() => moveToken(sole.color, sole.idx), 170);
                return true;
            })()) {
            // টিমের দুই পার্টনার মিলিয়ে একটিমাত্র বৈধ গুটি থাকলে সেটি অটো চাল হবে।
        } else if (doublePlayerEnabled) {
            // একাধিক বৈধ গুটি থাকলে খেলোয়াড় নিজে গুটি নির্বাচন করবে।
        } else if (
            !botPlayers.includes(currentColor) &&
            movable.length === 2 &&
            movable[0].t && movable[1].t &&
            movable[0].t.pos === movable[1].t.pos &&
            tokens[currentColor].filter(t => t && t.pos === movable[0].t.pos).length === 2 &&
            // V105: if this stacked pair can be played as a Double
            // (pair rule on, even roll), do not auto-move a single —
            // leave the tap for the Double / Single choice.
            !v102PairContext(currentColor, movable[0].t) &&
            !v110PairChoiceAvailable(currentColor, diceValue) &&
            !v152LoopChoicePending(currentColor, movable[0].t) &&
            !v135LaneChoicePending(movable[0].t)
        ) {
            // V106: দুইটি গুটি একই ঘরে stacked থাকলে এবং এই দানে ওই দুইটির
            // বাইরে আর কোনো বৈধ চাল না থাকলে, যেকোনো দানেই একটি গুটি
            // নিজে থেকেই চলবে। দুই গুটিকে একসাথে সরানো হবে না।
            setTimeout(() => moveToken(currentColor, movable[0].idx), 170);
        } else if (botPlayers.includes(currentColor)) {
            // Computer players keep their existing automatic behaviour.
            setTimeout(() => moveToken(currentColor, movable[0].idx), 500);
        } else if (movable.length === 1 && !v110PairChoiceAvailable(currentColor, diceValue) &&
            !v152LoopChoicePending(currentColor, movable[0].t) &&
            !v135LaneChoicePending(movable[0].t)) {
            // V105: যদি এই দানে মানব প্লেয়ারের ঠিক ১টি বৈধ গুটি চাল থাকে,
            // দান ১/২/৩/৪/৫/৬ — যাই হোক, সেই একমাত্র গুটিটি নিজে থেকেই চলবে।
            // একাধিক বৈধ গুটি থাকলে আগের মতো প্লেয়ার নিজে নির্বাচন করবে।
            setTimeout(() => moveToken(currentColor, movable[0].idx), 170);
        } else if (diceValue === 6) {
            // একাধিক বৈধ গুটি থাকলে ৬-এর দানে আগের মতো প্লেয়ার নিজে গুটি নির্বাচন করবে।
        }
        // V137: share the completed roll with the friend room.
        if (window.v137OnlineActive && typeof window.v137OnlinePush === 'function') window.v137OnlinePush();
    }, 650);
}

function moveToken(color, tokenIndex, tokenElement = null) {
    if (window.v137OnlineActive && !window.v137OnlineCanAct()) return;
    if (v72GameOver) return;
    if (window.v143ManualDiceEnabled && !window.v143ManualDiceApplying && !window.v143ManualDiceChosenValues &&
        window.v143ManualDicePool && window.v143ManualDicePool.length) {
        const manualActiveColor = activePlayers[currentPlayerIndex];
        if (color !== manualActiveColor && !vPairPartnerCanMove(manualActiveColor, color)) return;
        if (!window.v143CanTokenUsePool(color, tokenIndex)) return;

        // V47: a token still in its base must leave automatically on a six.
        // Do not show the manual-dice picker for a base token; reserve the
        // picker for tokens that are already on the board.
        const manualPool = window.v143ManualDicePool;
        const tappedToken = tokens[color] && tokens[color][tokenIndex];
        if (tappedToken && tappedToken.pos === -1 && manualPool.includes(6)) {
            const sixIndex = manualPool.indexOf(6);
            window.v143ManualDiceChosenValues = [6];
            diceValue = 6;
            hasRolled = true;
            moveToken(color, tokenIndex, tokenElement);
            return;
        }

        // V57: when exactly one die remains, always apply that die directly
        // to the tapped legal token. Never show the manual-dice popup for a
        // single remaining value (including a lone 6). This is shared by
        // single and doubles because the team-token eligibility check above
        // already permits the active partner in doubles mode.
        if (manualPool.length === 1) {
            window.v143ManualDiceChosenValues = [manualPool[0]];
            diceValue = manualPool[0];
            hasRolled = true;
            moveToken(color, tokenIndex, tokenElement);
            return;
        }

        if (typeof window.v143ShowManualDiceChoices === 'function') {
            window.v143ShowManualDiceChoices(color, tokenIndex, tokenElement);
        }
        return;
    }
    /* V42: movement animation is triggered after DOM position update */
    const activeColor = activePlayers[currentPlayerIndex];
    if (!hasRolled || isMoving || (color !== activeColor && !vPairPartnerCanMove(activeColor, color))) return;

    const token = tokens[color] && tokens[color][tokenIndex];
    if (!token) return;
    // Ignore taps on tokens that cannot legally use this roll. In particular,
    // a home-lane token that overshoots must not consume the dice or end turn.
    const singleMovable = getMovable(color).some(item => item.idx === tokenIndex);
    // V154: pair Double is hold-only - a plain tap never opens the
    // double/single popup, and a token that cannot move single does
    // not move on tap (hold it instead on an even roll).
    if (!singleMovable) {
        if (window.v143ManualDiceEnabled && window.v143ManualDiceChosenValues &&
            !window.__v153HoldManual) window.v143ManualDiceChosenValues = null;
        // V154: lane token tapped, back auto-off (all unfinished in
        // lane) and no forward move anywhere - pass the dice on.
        if (token.pos >= v99LaneStart(token) && token.pos < v99HomePos(token) &&
            !v154BackAvailableFor(color) && !v164TeamAnyLegalMove(color) &&
            !(window.v143ManualDiceEnabled && window.v143ManualDicePool &&
              window.v143ManualDicePool.length)) {
            bonusTurn = false;
            hasRolled = false;
            nextTurn();
        }
        return;
    }

    // Home-lane tokens retain the existing Forward/Backward choice.
    if (token.pos >= v99LaneStart(token) && token.pos < v99HomePos(token)) {
        askHomeDirection(color, tokenIndex, tokenElement);
        return;
    }

    // V154: no automatic pair popup on tap in any mode (manual sum
    // chosen or plain roll) - tap = normal single move; press-and-
    // hold on an even roll reveals double/single (v152TryHold).
    executeTokenMove(color, tokenIndex, 1);
}

// ঘুটি কাটা গেলে উল্টো পথে আস্তে আস্তে হোমে ফেরা
function checkCut(currentColor, pos, onComplete, movingGroupSize = 1) {
    // V74:
    // ON  = automatic capture, just like a computer player.
    // OFF = no automatic capture; the player keeps control.

    const currentActualPos = (pos + startOffsets[currentColor]) % commonPath.length;
    const key = `${commonPath[currentActualPos][0]}-${commonPath[currentActualPos][1]}`;

    // Star নিরাপদ স্থান
    if (specialCells[key] && specialCells[key].includes('star-cell')) {
        onComplete();
        return;
    }

    const opponents = [];
    activePlayers.forEach(otherColor => {
        if (otherColor === currentColor || vPairIsTeammate(currentColor, otherColor)) return;
        tokens[otherColor].forEach(t => {
            if (tokenPathKey(otherColor, t) === key) {
                opponents.push({color: otherColor, token: t});
            }
        });
    });

    if (!opponents.length) {
        onComplete();
        return;
    }

    // V152: pair-block trap — record a single landing on a pair, and
    // cut BOTH sitting tokens when the attacker's next token lands
    // after the pair split (see v152PairTraps comment).
    if (v152TryPairTrapCut(currentColor, pos, key, opponents, movingGroupSize, onComplete)) return;
    v152RecordPairTrap(currentColor, key, opponents, movingGroupSize);

    const grouped = {};
    opponents.forEach(item => {
        // V105: in Double Player mode the two colours of one team form
        // a single group — a mixed team pair (e.g. red + yellow on one
        // cell) is protected like a same-colour pair and can only be
        // cut by a double move, which then cuts both tokens.
        const gk = (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled &&
            activePlayers.length === 4 && typeof vPairTeamKey === 'function')
            ? vPairTeamKey(item.color) : item.color;
        if (!grouped[gk]) grouped[gk] = [];
        grouped[gk].push(item.token);
    });

    let cutColor = null;
    let cutTokens = [];

    Object.keys(grouped).some(groupKey => {
        const group = grouped[groupKey];
        if (group.length >= 2) {
            // A double/block can only be cut by a double move.
            if (movingGroupSize >= 2) {
                cutTokens = group;
                for (const c of activePlayers) {
                    if ((tokens[c] || []).includes(group[0])) { cutColor = c; break; }
                }
                return true;
            }
            return false;
        }
        cutTokens = group;
        for (const c of activePlayers) {
            if ((tokens[c] || []).includes(group[0])) { cutColor = c; break; }
        }
        return true;
    });

    if (!cutColor || !cutTokens.length) {
        updateLog('🛡️ সামনে ডাবল গুটি আছে—দুই গুটি দিয়ে কাটতে হবে।');
        onComplete();
        return;
    }

    // V106: capture choice popup removed. When a human player manually
    // selects and moves a token onto a legal capture cell, capture it directly.
    // The separate Auto Capture setting still controls automatic token selection
    // before a move; with it OFF, the player chooses the token themselves.
    v72PerformCapture(currentColor, cutColor, cutTokens, onComplete);
}

function v72PerformCapture(currentColor, cutColor, cutTokens, onComplete) {
    // V135: ৬-এর দানে গুটি কাটলেও capture-এর আলাদা bonus দেওয়া হবে না।
    // ৬-এর জন্য যে স্বাভাবিক extra turn আছে, শুধু সেটিই কার্যকর থাকবে।
    const captureBonus = diceValue !== 6;
    updateLog(captureBonus
        ? `💥 ${playerNames[currentColor]} কেটে দিল ${playerNames[cutColor]}-এর ${cutTokens.length}টি গুটি! + বোনাস দান`
        : `💥 ${playerNames[currentColor]} কেটে দিল ${playerNames[cutColor]}-এর ${cutTokens.length}টি গুটি!`);
    bonusTurn = captureBonus;
    playTokenCaptureSound();

    let remaining = cutTokens.length;
    function animateReturnOne(i) {
        if (i >= cutTokens.length) {
            renderTokens();
            onComplete();
            return;
        }
        const cutToken = cutTokens[i];
        if (cutToken.pos > 0) {
            cutToken.pos--;
            playTokenBackSound();
            renderTokens();
            setTimeout(() => animateReturnOne(i), 20);
        } else {
            cutToken.pos = -1;
            cutToken.loopBack = false;
            remaining--;
            renderTokens();
            setTimeout(() => animateReturnOne(i + 1), 30);
        }
    }
    animateReturnOne(0);
}

function finishMove() {
    renderTokens();

    // V71: once all tokens are Home and a victory number is assigned,
    // this player is finished and must never receive another dice roll.
    const finishedColor = activePlayers[currentPlayerIndex];
    if (v71IsCompleted(finishedColor)) {
        hasRolled = false;
        isRolling = false;
        isMoving = false;
        v71ClearDice(finishedColor);
        updateLog(`🏆 ${playerNames[finishedColor] || finishedColor} আর দান পাবেন না — বিজয় সম্পন্ন।`);
        nextTurn();
        return;
    }

    // V143: consume only the selected dice values; unused banked dice remain available.
    if (window.v143ManualDiceEnabled && Array.isArray(window.v143ManualDiceChosenValues)) {
        const used = window.v143ManualDiceChosenValues.slice();
        used.forEach(value => {
            const at = window.v143ManualDicePool.indexOf(value);
            if (at >= 0) window.v143ManualDicePool.splice(at, 1);
        });
        const diceOwner = activePlayers[currentPlayerIndex];
        if (window.v143ManualDicePool.length) {
            v127RenderLastDice(diceOwner, window.v143ManualDicePool.join('+'));
        } else if (Number.isInteger(diceValue) && diceValue >= 1 && diceValue <= 6) {
            v127RenderLastDice(diceOwner, diceValue);
        }
        window.v143ManualDiceChosenValues = null;
        window.v143ManualDiceApplying = false;
        if (window.v143ManualDicePool.length) {
            hasRolled = true;
            renderTokens();
            // V104: dead pool — no token can spend any remaining value
            // (not even via Back): pass the turn instead of stalling.
            let anyUse = false;
            if (typeof window.v143CanTokenUsePool === 'function') {
                anyUse = (tokens[diceOwner] || []).some((t, i) => window.v143CanTokenUsePool(diceOwner, i));
                if (!anyUse && typeof vPairPartnerCanMove === 'function') {
                    // V164: remaining banked dice the PARTNER can spend
                    // keep the turn with the team (was: vPairPartnerCanMove
                    // called with no colours, always false, turn passed).
                    const v164Partner = v163PartnerOf(diceOwner);
                    if (v164Partner && vPairPartnerCanMove(diceOwner, v164Partner)) {
                        anyUse = (tokens[v164Partner] || []).some((t, i) =>
                            window.v143CanTokenUsePool(v164Partner, i));
                    }
                }
            }
            if (!anyUse) {
                updateLog('বাকি দান দিয়ে কোনো গুটি চালানো সম্ভব নয়। পরের খেলোয়াড়ের পালা।');
                setTimeout(() => {
                    if (hasRolled && !isMoving) {
                        bonusTurn = false;
                        hasRolled = false;
                        nextTurn();
                    }
                }, 600);
            }
            if (typeof v51SaveGame === 'function') v51SaveGame();
            return;
        }
        hasRolled = false;
        if (bonusTurn) {
            bonusTurn = false;
            updateLog(`${playerNames[activePlayers[currentPlayerIndex]]} বোনাস দান পেয়েছে!`);
            if (typeof v51SaveGame === 'function') v51SaveGame();
            return;
        }
        if (window.v143ManualDiceBonusRolls > 0) {
            if (typeof v51SaveGame === 'function') v51SaveGame();
            return;
        }
        nextTurn();
        return;
    }

    // ৬ পড়লে অতিরিক্ত দান। পরপর দুই ৬-এর পর তৃতীয় দান ১-৫ হবে।
    if (diceValue === 6) {
        hasRolled = false;
        const currentColor = activePlayers[currentPlayerIndex];
        if (consecutiveSixes >= 2) forceNonSixNext = true;
        if (botPlayers.includes(currentColor)) setTimeout(rollDice, 400);
        else if (typeof v150ScheduleAutoLastTokenDice === 'function') v150ScheduleAutoLastTokenDice();
        return;
    }

    // গুটি কাটলে বা সম্পূর্ণ Home-এ পৌঁছালে ১-৫ হলেও বোনাস দান।
    if (bonusTurn) {
        bonusTurn = false;
        hasRolled = false;
        const currentColor = activePlayers[currentPlayerIndex];
        updateLog(`${playerNames[currentColor]} বোনাস দান পেয়েছে!`);
        if (botPlayers.includes(currentColor)) setTimeout(rollDice, 400);
        else if (typeof v150ScheduleAutoLastTokenDice === 'function') v150ScheduleAutoLastTokenDice();
        return;
    }

    nextTurn();
}

function nextTurn() {
    // A first-six lock applies only to the roll that triggered the unlock.
    // End as soon as only one (or no) unfinished player remains.
    if (activePlayers.length > 0 && v70VictoryRanks.length >= Math.max(1, activePlayers.length - 1)) {
        v72ShowGameOver();
        return;
    }
    hasRolled = false;
    isRolling = false;
    consecutiveSixes = 0;
    if (window.v143ManualDicePool) window.v143ManualDicePool = [];
    window.v143ManualDiceChosenValues = null;
    window.v143ManualDiceBonusRolls = 0;
    window.v143ManualDiceApplying = false;
    const manualPopup = document.getElementById('v143-manual-dice-popup');
    if (manualPopup) manualPopup.remove();

    const oldColor = activePlayers[currentPlayerIndex];
    v71ClearDice(oldColor);

    const nextIndex = v71NextActiveIndex(currentPlayerIndex);
    if (nextIndex < 0) {
        // Everyone has won; no player receives another roll.
        renderTokens();
        updateLog('🏆 সব প্লেয়ার বিজয় সম্পন্ন করেছে। গেম শেষ।');
        return;
    }

    currentPlayerIndex = nextIndex;

    const currentColor = activePlayers[currentPlayerIndex];
    // Keep the previous roll visible for the incoming player until they tap the dice.
    // hasRolled remains false, so the displayed value cannot be used for a move.
    const handoffDiceValue = (Number.isInteger(window.v67LastVisibleDiceValue) &&
        window.v67LastVisibleDiceValue >= 1 && window.v67LastVisibleDiceValue <= 6)
        ? window.v67LastVisibleDiceValue : diceValue;
    if (handoffDiceValue > 0 && handoffDiceValue <= 6) {
        const nextDiceBox = document.getElementById(`dice-${currentColor}`);
        if (nextDiceBox) renderColoredDice(nextDiceBox, handoffDiceValue, currentColor);
    }
    renderTokens();

    if (v71IsCompleted(currentColor)) {
        nextTurn();
        return;
    }
    if (botPlayers.includes(currentColor)) setTimeout(rollDice, 400);
    else if (typeof v150ScheduleAutoLastTokenDice === 'function') v150ScheduleAutoLastTokenDice();
    // V137: share the turn handoff with the friend room.
    if (window.v137OnlineActive && typeof window.v137OnlinePush === 'function') window.v137OnlinePush();
}

function setTokenCount(count) {
    if (![1, 2, 4, 6, 8].includes(count)) return;
    tokenCount = count;
    document.getElementById('menu-dropdown').classList.remove('show');
    document.querySelectorAll('.menu-subitem').forEach(btn => {
        const t = btn.textContent;
        if (t.includes('১ গুটি')) btn.classList.toggle('selected', count === 1);
        else if (t.includes('২ গুটি')) btn.classList.toggle('selected', count === 2);
        else if (t.includes('৪ গুটি')) btn.classList.toggle('selected', count === 4);
        else if (t.includes('৬ গুটি')) btn.classList.toggle('selected', count === 6);
        else if (t.includes('৮ গুটি')) btn.classList.toggle('selected', count === 8);
    });
    resetGameData();
    updateLog(`প্রতি প্লেয়ারে ${count} গুটি সেট করা হয়েছে`);
}

function resetGameData() {
    // V33: a fresh doubles match requires each teammate to roll their own first six.
    if (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled &&
        typeof vPairFirstSixUnlocked !== 'undefined') {
        vPairFirstSixUnlocked = { blue: false, green: false, red: false, yellow: false };
    }
    v72GameOver = false;
    const go = document.getElementById('v72-game-over'); if (go) go.remove();
    const fw = document.getElementById('v72-fireworks'); if (fw) fw.remove();
    v70ResetRanks();
    tokens = {
        blue: makeTokens(),
        red: makeTokens(),
        green: makeTokens(),
        yellow: makeTokens()
    };

    ['blue', 'red', 'green', 'yellow'].forEach(c => document.getElementById(`dice-${c}`).innerHTML = '<span class="dice-visual neutral-dice" aria-hidden="true"></span>');
    window.v67LastVisibleDiceValue = 0;
    v127LastDice = {blue:null,red:null,green:null,yellow:null};
    try { localStorage.removeItem(V127_LAST_DICE_KEY); } catch (e) {}
    v127RenderAllLastDice();
    currentPlayerIndex = 0; 
    diceValue = 0;
    hasRolled = false;
    isMoving = false;
    isRolling = false;
    consecutiveSixes = 0;
    forceNonSixNext = false;
    bonusTurn = false;
    if (window.v143ManualDicePool) window.v143ManualDicePool = [];
    window.v143ManualDiceChosenValues = null;
    window.v143ManualDiceBonusRolls = 0;
    window.v143ManualDiceApplying = false;
    lastMoveGroupSize = 1;
    lastMoveSnapshot = null;
    v152PairTraps = {};
    Object.keys(v90SixBalance).forEach(k => delete v90SixBalance[k]);
    updateLog(`গেম মোড: ${activePlayers.length} প্লেয়ার`);
    v90SyncDicePrefsUI();
    renderTokens();
}

function resetGame() {
    if (confirm("নতুন গেম শুরু করতে চান?")) resetGameData();
}

// ডিফল্টভাবে ৪ জন প্লেয়ার মোডে গেম ওপেন হবে
setMode(4);
setTokenCount(4);


// V98: small Back / Forward popup beside a home-lane token. Shown only
// when the দান অপশন setting "পাকা গুটি ব্যাকে আনা" (homeBackEnabled) is on.
// ব্যাক sends the token back around the full board (sendHomeTokenBackToLap);
// সামনে moves it toward Home as usual. Closing the popup keeps the roll,
// except when the tapped token was the only movable one and cannot go
// forward — then closing passes the turn (the old popup's "না").
let v98HomeChoice = null;

function v98CloseHomeChoice(passIfStuck) {
    const pop = document.getElementById('v98-home-choice');
    const bd = document.getElementById('v98-home-choice-backdrop');
    if (pop) pop.classList.remove('show');
    if (bd) bd.classList.remove('show');
    const ctx = v98HomeChoice;
    v98HomeChoice = null;
    pendingMoveChoice = false;
    if (passIfStuck && ctx && !ctx.canForward && !isMoving && hasRolled) {
        // V104: pass the turn whenever the player has no forward move
        // at all — not only when the tapped token was the sole movable
        // one (two lane tokens that can only go Back blocked passing).
        // V164: in Double Player mode a teammate's forward move also
        // keeps the turn — closing the popup must not pass it away.
        if (!v164TeamAnyForwardMove(ctx.color)) {
            bonusTurn = false;
            hasRolled = false;
            nextTurn();
        }
    }
}

function v98ShowHomeChoice(color, tokenIndex, tokenElement, canForward, pairCtx = null) {
    if (!v154BackAvailableFor(color)) { // V154: no back popup when back is off
        if (canForward) executeTokenMove(color, tokenIndex, 1);
        return;
    }
    const pop = document.getElementById('v98-home-choice');
    const bd = document.getElementById('v98-home-choice-backdrop');
    const backBtn = document.getElementById('v98-hc-back');
    const fwdBtn = document.getElementById('v98-hc-forward');
    const dblBtn = document.getElementById('v98-hc-double');
    if (!pop || !bd || !backBtn || !fwdBtn) {
        if (canForward) executeTokenMove(color, tokenIndex, 1);
        else sendHomeTokenBackToLap(color, tokenIndex);
        return;
    }
    v98HomeChoice = { color: color, tokenIndex: tokenIndex, canForward: canForward, pairCtx: pairCtx };
    fwdBtn.style.display = canForward ? '' : 'none';
    const passBtn = document.getElementById('v98-hc-pass');
    if (passBtn) {
        // V104: offer Pass when this token cannot go forward and the
        // player has no forward move anywhere — the dice then go to
        // the next player instead of forcing a Back move.
        const canPass = !canForward && !v164TeamAnyForwardMove(color);
        passBtn.style.display = canPass ? '' : 'none';
        passBtn.onclick = () => {
            v98CloseHomeChoice(false);
            if (v164TeamAnyForwardMove(color)) return; // V164: teammate can still move
            bonusTurn = false;
            hasRolled = false;
            nextTurn();
        };
    }
    if (dblBtn) {
        dblBtn.style.display = pairCtx ? '' : 'none';
        dblBtn.onclick = () => {
            const c = v98HomeChoice;
            v98CloseHomeChoice(false);
            if (c && c.pairCtx) executeTokenGroupMove(c.color, [c.tokenIndex, c.pairCtx.partner], 2, c.pairCtx.half);
        };
    }
    backBtn.onclick = () => {
        const c = v98HomeChoice;
        v98CloseHomeChoice(false);
        if (c) sendHomeTokenBackToLap(c.color, c.tokenIndex);
    };
    fwdBtn.onclick = () => {
        const c = v98HomeChoice;
        v98CloseHomeChoice(false);
        if (c && tokens[c.color] && tokens[c.color][c.tokenIndex] &&
            tokens[c.color][c.tokenIndex].pos + diceValue <= v99HomePos(tokens[c.color][c.tokenIndex])) {
            executeTokenMove(c.color, c.tokenIndex, 1);
        }
    };
    bd.onclick = () => v98CloseHomeChoice(true);

    pop.classList.add('show');
    bd.classList.add('show');
    pendingMoveChoice = true;

    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = window.innerWidth / 2 - pw / 2;
    let top = window.innerHeight / 2 - ph / 2;
    if (tokenElement && tokenElement.getBoundingClientRect) {
        const r = tokenElement.getBoundingClientRect();
        left = r.left + r.width / 2 - pw / 2;
        top = r.top - ph - 8;
        if (top < 6) top = r.bottom + 8;
    }
    left = Math.max(6, Math.min(left, window.innerWidth - pw - 6));
    top = Math.max(6, Math.min(top, window.innerHeight - ph - 6));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
}

// V102: জোড়া গুটি (pair) moves, gated by the pair rule toggle
// (🧱 জোড়া বাধা নিয়ম, v136PairBlockEnabled). When it is on and an
// even roll lands on a token that shares its track cell with a
// teammate, the player picks from a small popup beside the token:
//   ডাবল   — both tokens move together by half the roll (2→1, 4→2,
//            6→3); a double can cut an opponent double and pass a
//            block (executeTokenGroupMove with groupSize 2).
//   সিঙ্গেল — only the tapped token moves, by the full roll.
// Odd rolls never show the choice: the single token moves directly.
// Bots keep their existing single moves; manual-dice applications
// and the home-lane Back/Forward choice are untouched. With the
// toggle off, everything follows the normal single-token rules.
function v102PairEnabled() {
    return typeof v136PairBlockEnabled !== 'undefined' && !!v136PairBlockEnabled &&
        v105IsLocalGame();
}

// V105: the options added after v93 for local play (pair Double/Single
// moves, home-lane Back, Pass) must never leak into Computer Ludo —
// a game with any computer player keeps the exact v93 behaviour.
function v105IsLocalGame() {
    return !(typeof botPlayers !== 'undefined' && Array.isArray(botPlayers) && botPlayers.length > 0);
}

function v105HomeBackActive() {
    return !!homeBackEnabled && v105IsLocalGame();
}

// V135: with the Back option on, a home-lane token is never
// auto-moved — the player chooses (tap forward, drag back).
// The last-unfinished-token auto path (v150) is separate and
// still auto-plays when only that one token remains.
function v135LaneChoicePending(token) {
    if (!token || !v105HomeBackActive()) return false;
    if (!(token.pos >= v99LaneStart(token) && token.pos < v99HomePos(token))) return false;
    // V154: all unfinished in lane -> back auto-off, normal auto/pass.
    for (const c of Object.keys(tokens || {})) {
        if ((tokens[c] || []).includes(token)) return !v154AllUnfinishedInLane(c);
    }
    return true;
}

// V109: token facing — in local play every token turns its face toward
// the court of the player whose turn it is, so each player sitting on
// their side of the phone sees the pins upright from their seat:
// blue (bottom) 0deg, red (left) 90deg, green (top) 180deg,
// yellow (right) -90deg. The angle lives in a CSS variable and is
// tweened in JS, because renderTokens() recreates the token elements
// on every render (a CSS transition would snap). Computer games keep
// the exact v93 upright look, like the other post-v93 local options.
// var (not const/let) so an early renderTokens() call can never hit a
// temporal-dead-zone error and break board rendering.
var V109_FACE_ANGLES = { blue: 0, red: 90, green: 180, yellow: -90 };
var v109FaceAngle = 0;
var v109FaceTween = 0;
function v109FacingActive() {
    return !!window.v109TokenFacing && v105IsLocalGame();
}
function v109UpdateFacing() {
    if (!V109_FACE_ANGLES) return;
    const color = (typeof activePlayers !== 'undefined' && activePlayers.length)
        ? activePlayers[currentPlayerIndex] : null;
    const on = v109FacingActive();
    if (document.body) document.body.classList.toggle('v109-facing-on', on);
    let target = (on && color && V109_FACE_ANGLES[color] !== undefined)
        ? V109_FACE_ANGLES[color] : 0;
    // Always turn the short way round.
    while (target - v109FaceAngle > 180) target -= 360;
    while (target - v109FaceAngle < -180) target += 360;
    if (Math.abs(target - v109FaceAngle) < 0.01) {
        document.documentElement.style.setProperty('--v109-face', v109FaceAngle + 'deg');
        return;
    }
    const from = v109FaceAngle;
    const start = performance.now();
    const DURATION = 550;
    cancelAnimationFrame(v109FaceTween);
    const step = (now) => {
        const p = Math.min(1, (now - start) / DURATION);
        const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        v109FaceAngle = from + (target - from) * eased;
        document.documentElement.style.setProperty('--v109-face', v109FaceAngle + 'deg');
        if (p < 1) v109FaceTween = requestAnimationFrame(step);
    };
    v109FaceTween = requestAnimationFrame(step);
}

function v102PairPartnerIndex(color, token) {
    if (!token) return -1;
    const key = tokenPathKey(color, token);
    if (!key) return -1;
    const list = tokens[color] || [];
    for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t && t !== token && tokenPathKey(color, t) === key) return i;
    }
    return -1;
}

function v102PairContext(color, token) {
    if (!v102PairEnabled()) return null;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return null;
    if (!token || diceValue % 2 !== 0) return null;
    const partner = v102PairPartnerIndex(color, token);
    if (partner < 0) return null;
    // V103: tokens stacked on a star (safe) cell never form a playable
    // pair — from a star, only single moves are offered.
    const key = tokenPathKey(color, token);
    if (key && typeof specialCells !== 'undefined' && specialCells[key] &&
        String(specialCells[key]).includes('star-cell')) return null;
    return { partner: partner, half: diceValue / 2 };
}

function v102PairDoubleLegal(color, token) {
    return v102PairDoubleLegalFor(color, token, diceValue);
}

// V110: a pair Double is a real choice the player must be allowed to
// make. No automatic move (single-legal auto-play, auto-capture,
// manual-dice sole-option) may fire while a Double is available for
// the roll — e.g. blue rolls 2, one single token can move and a pair
// can move as Double: the single must NOT auto-play.
function v110PairChoiceAvailable(color, value) {
    if (!v102PairEnabled() || !value || value % 2 !== 0) return false;
    const colors = [color];
    if (typeof doublePlayerEnabled !== 'undefined' && doublePlayerEnabled &&
        typeof activePlayers !== 'undefined' && activePlayers.length === 4) {
        const partner = ({blue:'green', green:'blue', red:'yellow', yellow:'red'})[color];
        if (partner && typeof vPairPartnerCanMove === 'function' &&
            vPairPartnerCanMove(color, partner)) colors.push(partner);
    }
    return colors.some(c => (tokens[c] || []).some(t => t &&
        (v102PairDoubleLegalFor(c, t, value) ||
         (typeof v152StarPairLegalFor === 'function' && v152StarPairLegalFor(c, t, value)))));
}

// V103: is the pair Double move (both tokens, half the given sum)
// legal for this token? Covers track pairs (not on a star cell) and
// home-lane pairs. Used by the tap guard and by the manual-dice
// pool legality, so a banked even value a pair can spend as a
// Double is never discarded or auto-applied as a single.
function v102PairDoubleLegalFor(color, token, sum) {
    if (!v102PairEnabled()) return false;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return false;
    if (!token || !sum || sum % 2 !== 0) return false;
    const half = sum / 2;
    if (token.pos >= v99LaneStart(token) && token.pos < v99HomePos(token)) {
        const list = tokens[color] || [];
        const hasPartner = list.some(t => t && t !== token && t.pos === token.pos);
        return hasPartner && (token.pos + half <= v99HomePos(token));
    }
    if (v102PairPartnerIndex(color, token) < 0) {
        // V108: no same-colour partner — a mixed TEAM pair (one token
        // of each teammate on this cell) can also play the Double.
        return v108MixedDoubleLegalFor(color, token, sum);
    }
    const key = tokenPathKey(color, token);
    if (key && typeof specialCells !== 'undefined' && specialCells[key] &&
        String(specialCells[key]).includes('star-cell')) return false;
    return token.pos + half <= v99HomePos(token) &&
        !(typeof movementBlocked === 'function' && movementBlocked(color, token, half, 2));
}

// V108: mixed team pair — in Double Player mode the two teammates'
// tokens on one track cell form a pair too. Find the teammate token
// sharing this token's cell (if any).
function v108MixedPairPartner(color, token) {
    if (typeof doublePlayerEnabled === 'undefined' || !doublePlayerEnabled ||
        activePlayers.length !== 4 || !token) return null;
    if (token.pos < 0 || token.pos >= v99LaneStart(token)) return null;
    const mateColor = {blue: 'green', green: 'blue', red: 'yellow', yellow: 'red'}[color];
    if (!mateColor || !activePlayers.includes(mateColor)) return null;
    const key = tokenPathKey(color, token);
    if (!key) return null;
    const list = tokens[mateColor] || [];
    for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t && t.pos >= 0 && tokenPathKey(mateColor, t) === key) {
            return { partnerColor: mateColor, partnerIndex: i, partnerToken: t };
        }
    }
    return null;
}

// V108: the mixed pair Double (both tokens together, half the roll)
// is legal when the pair rule is on, the value is even, the pair is
// not on a star cell, and BOTH tokens stay on the shared track for
// the whole half move (neither enters its own home lane mid-move).
function v108MixedDoubleLegalFor(color, token, sum) {
    if (!v102PairEnabled()) return false;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return false;
    if (!token || !sum || sum % 2 !== 0) return false;
    const found = v108MixedPairPartner(color, token);
    if (!found) return false;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(found.partnerColor)) return false;
    const key = tokenPathKey(color, token);
    if (key && typeof specialCells !== 'undefined' && specialCells[key] &&
        String(specialCells[key]).includes('star-cell')) return false;
    const half = sum / 2;
    return token.pos + half < v99LaneStart(token) &&
        found.partnerToken.pos + half < v99LaneStart(found.partnerToken);
}

function v108MixedPairContext(color, token) {
    if (!token || diceValue % 2 !== 0) return null;
    if (!v108MixedDoubleLegalFor(color, token, diceValue)) return null;
    const found = v108MixedPairPartner(color, token);
    if (!found) return null;
    return { mixed: true, partnerColor: found.partnerColor,
             partner: found.partnerIndex, half: diceValue / 2 };
}

// V108: move a mixed team pair together by half the roll — both
// tokens step side by side along the shared track and capture as a
// double, exactly like a same-colour pair Double.
function v108ExecuteMixedPairMove(colorA, idxA, colorB, idxB, halfSteps) {
    const activeColor = activePlayers[currentPlayerIndex];
    if (!hasRolled || isMoving) return;
    if (activeColor !== colorA && !vPairPartnerCanMove(activeColor, colorA)) return;
    const tA = tokens[colorA] && tokens[colorA][idxA];
    const tB = tokens[colorB] && tokens[colorB][idxB];
    if (!tA || !tB) return;
    saveLastMoveSnapshot();
    isMoving = true;
    lastMoveGroupSize = 2;
    window.v94HopTokens = { color: colorA, idx: [idxA] };
    let stepsLeft = halfSteps;
    function stepBoth() {
        if (stepsLeft > 0) {
            const v152From = v152CaptureRects([{color: colorA, idx: idxA}, {color: colorB, idx: idxB}]);
            v58CreateTokenTrail(colorA, [idxA]);
            v58CreateTokenTrail(colorB, [idxB]);
            if (tA.pos >= 0 && tA.pos < v99HomePos(tA)) tA.pos++;
            if (tB.pos >= 0 && tB.pos < v99HomePos(tB)) tB.pos++;
            stepsLeft--;
            playStepSound();
            renderTokens();
            v152Glide(v152From, 140);
            setTimeout(stepBoth, 145);
            return;
        }
        window.v94HopTokens = null;
        checkCut(colorA, tA.pos, () => {
            checkCut(colorB, tB.pos, () => {
                isMoving = false;
                finishMove();
            }, 2);
        }, 2);
    }
    stepBoth();
}

// V103: pair context for two tokens stacked on one home-lane cell:
// with an even roll they can climb together by half the roll.
function v102LanePairContext(color, token) {
    if (!v102PairEnabled()) return null;
    if (typeof botPlayers !== 'undefined' && botPlayers.includes(color)) return null;
    if (!token || diceValue % 2 !== 0) return null;
    const list = tokens[color] || [];
    let partner = -1;
    for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t && t !== token && t.pos === token.pos) { partner = i; break; }
    }
    if (partner < 0) return null;
    if (token.pos + diceValue / 2 > v99HomePos(token)) return null;
    return { partner: partner, half: diceValue / 2 };
}

// V104: forward-move detection for the pass rule. A Back move does
// NOT count as a forward move: when a player has no forward move at
// all (only Back moves, or nothing), the turn may be passed to the
// next player instead of forcing a Back move.
function v104TokenForwardLegal(color, token, value) {
    if (!token || !value) return false;
    if (token.pos === -1) return value === 6;
    if (token.pos < v99LaneStart(token)) {
        return token.pos + value <= v99HomePos(token) &&
            !(typeof movementBlocked === 'function' && movementBlocked(color, token, value, 1));
    }
    return token.pos + value <= v99HomePos(token);
}

function v104AnyForwardMove(color) {
    const list = tokens[color] || [];
    if (window.v143ManualDiceEnabled && Array.isArray(window.v143ManualDicePool) &&
        window.v143ManualDicePool.length) {
        const pool = window.v143ManualDicePool;
        const sums = new Set();
        for (let mask = 1; mask < (1 << pool.length); mask++) {
            let s = 0;
            for (let i = 0; i < pool.length; i++) if (mask & (1 << i)) s += pool[i];
            sums.add(s);
        }
        return list.some(token => {
            for (const s of sums) {
                if (v104TokenForwardLegal(color, token, s)) return true;
                if (v102PairDoubleLegalFor(color, token, s)) return true;
            }
            return false;
        });
    }
    return list.some(token =>
        v104TokenForwardLegal(color, token, diceValue) ||
        v102PairDoubleLegalFor(color, token, diceValue));
}

let v102PairChoice = null;

function v102ClosePairChoice() {
    const pop = document.getElementById('v102-pair-choice');
    const bd = document.getElementById('v102-pair-choice-backdrop');
    if (pop) pop.classList.remove('show');
    if (bd) bd.classList.remove('show');
    v102PairChoice = null;
    pendingMoveChoice = false;
    // V153: manual-dice hold cancelled — give the banked dice back.
    if (window.__v153HoldManual) {
        window.__v153HoldManual = null;
        window.v143ManualDiceChosenValues = null;
    }
}

function v102ShowPairChoice(color, tokenIndex, tokenElement, singleMovable, ctxOverride = null) {
    const pop = document.getElementById('v102-pair-choice');
    const bd = document.getElementById('v102-pair-choice-backdrop');
    const dblBtn = document.getElementById('v102-pc-double');
    const sglBtn = document.getElementById('v102-pc-single');
    const ctx = ctxOverride || v102PairContext(color, tokens[color] && tokens[color][tokenIndex]) || v108MixedPairContext(color, tokens[color] && tokens[color][tokenIndex]);
    if (!pop || !bd || !dblBtn || !sglBtn || !ctx) {
        executeTokenMove(color, tokenIndex, 1);
        return;
    }
    v102PairChoice = { color: color, tokenIndex: tokenIndex, partner: ctx.partner, half: ctx.half, mixed: !!ctx.mixed, partnerColor: ctx.partnerColor || null };
    sglBtn.style.display = singleMovable ? '' : 'none';
    dblBtn.onclick = () => {
        const c = v102PairChoice;
        window.__v153HoldManual = null; // V153: move executes, dice spent in finishMove
        v102ClosePairChoice();
        if (!c) return;
        if (c.mixed) v108ExecuteMixedPairMove(c.color, c.tokenIndex, c.partnerColor, c.partner, c.half);
        else executeTokenGroupMove(c.color, [c.tokenIndex, c.partner], 2, c.half);
    };
    sglBtn.onclick = () => {
        const c = v102PairChoice;
        window.__v153HoldManual = null;
        v102ClosePairChoice();
        if (c) executeTokenMove(c.color, c.tokenIndex, 1);
    };
    bd.onclick = () => v102ClosePairChoice();

    pop.classList.add('show');
    bd.classList.add('show');
    pendingMoveChoice = true;

    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = window.innerWidth / 2 - pw / 2;
    let top = window.innerHeight / 2 - ph / 2;
    if (tokenElement && tokenElement.getBoundingClientRect) {
        const r = tokenElement.getBoundingClientRect();
        left = r.left + r.width / 2 - pw / 2;
        top = r.top - ph - 8;
        if (top < 6) top = r.bottom + 8;
    }
    left = Math.max(6, Math.min(left, window.innerWidth - pw - 6));
    top = Math.max(6, Math.min(top, window.innerHeight - ph - 6));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
}
