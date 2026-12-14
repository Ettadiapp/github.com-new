// ===== V42 Smooth token animation helpers =====
function v42AnimateToken(el, type = "move") {
    if (!el) return;
    const cls = {
        move: "v42-move-animation",
        exit: "v42-exit-animation",
        home: "v42-home-animation",
        finish: "v42-finish-animation",
        back: "v42-back-animation"
    }[type] || "v42-move-animation";

    el.classList.remove(
        "v42-move-animation",
        "v42-exit-animation",
        "v42-home-animation",
        "v42-finish-animation",
        "v42-back-animation"
    );
    // Force reflow so the same animation can replay on consecutive moves.
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener("animationend", () => el.classList.remove(cls), {once:true});
}

function v42AnimateAllTokens(type = "move") {
    document.querySelectorAll(".token, .ludo-token").forEach(el => v42AnimateToken(el, type));
}

let activePlayers = ['blue', 'red', 'green', 'yellow']; // ডিফল্ট ৪ জন
let botPlayers = []; 
let playerNames = { blue: 'Player 1', red: 'Player 2', green: 'Player 3', yellow: 'Player 4' };

let currentPlayerIndex = 0;
let diceValue = 0;
let hasRolled = false;
let isMoving = false;
let isRolling = false; // prevents duplicate/stacked dice rolls
let consecutiveSixes = 0; // দুই ছক্কার ধারাবাহিকতা
let forceNonSixNext = false;
let bonusTurn = false; // গুটি কাটলে বা Home-এ পৌঁছালে অতিরিক্ত দান // দুইটি ৬-এর পর পরের দান অবশ্যই ১-৫ হবে
let tokenCount = 4; // প্রতি খেলোয়াড়ের গুটির সংখ্যা: 1 / 2 / 4 / 6 / 8
let homeBackEnabled = (() => { try { return localStorage.getItem('eLudu_home_back_v98') === 'true'; } catch (e) { return false; } })(); // V98: দান অপশনের টিক — পাকা গুটি ব্যাকে আনা (ডিফল্ট বন্ধ)

let lastMoveGroupSize = 1; // current move uses one token or a same-color pair/block
let lastMoveSnapshot = null;

function captureLastMoveSnapshot() {
    return {
        tokens: JSON.parse(JSON.stringify(tokens)),
        activePlayers: [...activePlayers],
        botPlayers: [...botPlayers],
        currentPlayerIndex, diceValue, hasRolled, consecutiveSixes,
        forceNonSixNext, bonusTurn, lastMoveGroupSize,
        // V105: undo must also restore the manual-dice bank (a move
        // spends chosen values from the pool — without this the spent
        // values, e.g. a 6 out of 6+5, were lost on undo), the team
        // first-six unlocks, and any victory state the move produced.
        manualDice: (typeof window !== 'undefined' && window.v143ManualDiceEnabled)
            ? { pool: Array.isArray(window.v143ManualDicePool) ? [...window.v143ManualDicePool] : [],
                bonusRolls: Number(window.v143ManualDiceBonusRolls || 0) }
            : null,
        pairUnlocked: (typeof vPairFirstSixUnlocked !== 'undefined' && vPairFirstSixUnlocked)
            ? {...vPairFirstSixUnlocked} : null,
        victoryRanks: (typeof v70VictoryRanks !== 'undefined')
            ? JSON.parse(JSON.stringify(v70VictoryRanks)) : null,
        gameOver: (typeof v72GameOver !== 'undefined') ? !!v72GameOver : null,
        logText: document.getElementById('game-log')?.innerText || ''
    };
}

function saveLastMoveSnapshot() { lastMoveSnapshot = captureLastMoveSnapshot(); }

function undoLastMove() {
    const menu = document.getElementById('menu-dropdown');
    if (menu) menu.classList.remove('show');
    if (!lastMoveSnapshot) { updateLog('↩️ ব্যাক করার মতো কোনো সর্বশেষ চাল নেই।'); return; }
    if (isMoving || isRolling) { updateLog('⏳ গুটি চলা শেষ হলে সর্বশেষ চাল ব্যাক করতে পারবেন।'); return; }
    const s = lastMoveSnapshot;
    tokens = JSON.parse(JSON.stringify(s.tokens));
    activePlayers = [...s.activePlayers];
    botPlayers = [...s.botPlayers];
    currentPlayerIndex = s.currentPlayerIndex;
    diceValue = s.diceValue; hasRolled = s.hasRolled; isRolling = false; isMoving = false;
    consecutiveSixes = s.consecutiveSixes; forceNonSixNext = s.forceNonSixNext;
    bonusTurn = s.bonusTurn; lastMoveGroupSize = s.lastMoveGroupSize;
    // V105: restore the manual-dice bank exactly as it was before the
    // move (full pool, e.g. 6+5 — not only the unspent remainder).
    if (s.manualDice && typeof window !== 'undefined' && window.v143ManualDiceEnabled) {
        window.v143ManualDicePool = [...s.manualDice.pool];
        window.v143ManualDiceBonusRolls = s.manualDice.bonusRolls;
        window.v143ManualDiceChosenValues = null;
        window.v143ManualDiceApplying = false;
    }
    if (s.pairUnlocked && typeof vPairFirstSixUnlocked !== 'undefined') {
        vPairFirstSixUnlocked = {...s.pairUnlocked};
    }
    if (s.victoryRanks && typeof v70VictoryRanks !== 'undefined') {
        v70VictoryRanks = JSON.parse(JSON.stringify(s.victoryRanks));
    }
    if (s.gameOver !== null && s.gameOver !== undefined && typeof v72GameOver !== 'undefined') {
        v72GameOver = !!s.gameOver;
    }
    ['blue','red','green','yellow'].forEach(c => {
        const box=document.getElementById(`dice-${c}`);
        if (box) { box.classList.remove('rolling'); box.innerHTML='<span class="dice-visual neutral-dice" aria-hidden="true"></span>'; }
    });
    if (diceValue > 0 && diceValue <= 6) {
        const color=activePlayers[currentPlayerIndex];
        const box=document.getElementById(`dice-${color}`);
        if (box) renderColoredDice(box,diceValue,color);
    }
    // V105: show the restored manual-dice bank (e.g. 6+5) again.
    if (s.manualDice && typeof window !== 'undefined' && window.v143ManualDiceEnabled &&
        Array.isArray(window.v143ManualDicePool) && window.v143ManualDicePool.length &&
        typeof v127RenderLastDice === 'function') {
        v127RenderLastDice(activePlayers[currentPlayerIndex], window.v143ManualDicePool.join('+'));
    }
    renderTokens();
    updateLog(`↩️ ${playerNames[activePlayers[currentPlayerIndex]]}-এর সর্বশেষ চাল ব্যাক করা হয়েছে।`);
    lastMoveSnapshot=null;
}


function toggleMenu(event) {
    event.stopPropagation();
    document.getElementById('menu-dropdown').classList.toggle('show');
    // V105: the home-lane Back option belongs to local play only —
    // never show it inside a Computer Ludo game.
    document.querySelectorAll('.v98-home-back-setting').forEach(el => {
        el.style.display = (Array.isArray(botPlayers) && botPlayers.length > 0) ? 'none' : 'flex';
    });
}

function toggleMenuCategory(id, button, event) {
    if (event) event.stopPropagation();
    const submenu = document.getElementById(id);
    if (!submenu) return;
    const willOpen = !submenu.classList.contains('show');
    document.querySelectorAll('#menu-dropdown .menu-submenu').forEach(el => el.classList.remove('show'));
    document.querySelectorAll('#menu-dropdown .menu-category').forEach(el => el.classList.remove('open'));
    if (willOpen) {
        submenu.classList.add('show');
        if (button) button.classList.add('open');
    }
}


window.addEventListener('click', () => {
    document.getElementById('menu-dropdown').classList.remove('show');
    document.querySelectorAll('#menu-dropdown .menu-submenu').forEach(el => el.classList.remove('show'));
    document.querySelectorAll('#menu-dropdown .menu-category').forEach(el => el.classList.remove('open'));
});

function setMode(mode) {
    document.getElementById('menu-dropdown').classList.remove('show');
    botPlayers = [];
    
    document.getElementById('game-wrapper').classList.toggle('two-player-mode', mode === 2);

    if (mode === 'vs2') {
        activePlayers = ['blue', 'green'];
        botPlayers = ['green'];
        playerNames = { blue: 'আপনি (Blue)', green: '🤖 Computer' };
    } else if (mode === 'vs') {
        activePlayers = ['blue', 'red', 'green', 'yellow'];
        botPlayers = ['red', 'green', 'yellow'];
        playerNames = { blue: 'আপনি (Blue)', red: '🤖 Computer 1', green: '🤖 Computer 2', yellow: '🤖 Computer 3' };
    } else if (mode === 2) {
        activePlayers = ['blue', 'green'];
        playerNames = { blue: 'Player 1 (Blue)', green: 'Player 2 (Green)' };
    } else if (mode === 3) {
        activePlayers = ['blue', 'red', 'green'];
        playerNames = { blue: 'Player 1', red: 'Player 2', green: 'Player 3' };
    } else if (mode === 4) {
        activePlayers = ['blue', 'red', 'green', 'yellow'];
        playerNames = { blue: 'Player 1', red: 'Player 2', green: 'Player 3', yellow: 'Player 4' };
    }

    ['blue', 'red', 'green', 'yellow'].forEach(c => {
        // Player 1/2/3/4 labels were intentionally removed from the courts.
        // Keep the player cards working without requiring title-* elements.
        const titleElem = document.getElementById(`title-${c}`);
        if (titleElem) titleElem.innerText = playerNames[c] || c;

        const cardElem = document.getElementById(`card-${c}`);
        if (cardElem) {
            cardElem.style.display = activePlayers.includes(c) ? 'flex' : 'none';
        }
    });

    resetGameData();
}

