
/* ===== V51 persistent game state ===== */
const V51_SAVE_KEY = 'eLudu_saved_game_v51'; // legacy slot for one-time migration
const V51_STANDARD_SAVE_KEY = 'eLudu_saved_game_standard_v09';
const V51_COMPUTER_SAVE_KEY = 'eLudu_saved_game_computer_v09';

function v51ResolveSaveKey(mode) {
    if (mode === 'standard') return V51_STANDARD_SAVE_KEY;
    if (mode === 'computer') return V51_COMPUTER_SAVE_KEY;
    return (Array.isArray(botPlayers) && botPlayers.length > 0)
        ? V51_COMPUTER_SAVE_KEY : V51_STANDARD_SAVE_KEY;
}

function v51GameIsVisible() {
    const game = document.getElementById('game-wrapper');
    return !!(game && game.style.display !== 'none' && game.getAttribute('aria-hidden') !== 'true');
}

function v51GetGameState() {
    return {
        tokens: JSON.parse(JSON.stringify(tokens)),
        activePlayers: [...activePlayers],
        botPlayers: [...botPlayers],
        tokenCount: (typeof tokenCount === 'number' ? tokenCount : 4),
        playerNames: (typeof playerNames === 'object' ? {...playerNames} : {}),
        doublePlayerEnabled: (typeof doublePlayerEnabled !== 'undefined' ? !!doublePlayerEnabled : false),
        pairFirstSixUnlocked: (typeof vPairFirstSixUnlocked !== 'undefined' ? {...vPairFirstSixUnlocked} : null),
        currentPlayerIndex,
        diceValue,
        hasRolled,
        consecutiveSixes,
        forceNonSixNext,
        bonusTurn,
        lastMoveGroupSize,
        lastMoveSnapshot: lastMoveSnapshot ? JSON.parse(JSON.stringify(lastMoveSnapshot)) : null,
        manualDiceEnabled: !!window.v143ManualDiceEnabled,
        manualDicePool: Array.isArray(window.v143ManualDicePool) ? window.v143ManualDicePool.slice() : [],
        manualDiceBonusRolls: Number(window.v143ManualDiceBonusRolls || 0)
    };
}

function v51SaveGame() {
    try {
        // V137: in a friend online game, sync instead of overwriting
        // the saved local match.
        if (window.v137OnlineActive) {
            if (typeof window.v137OnlinePush === 'function') window.v137OnlinePush();
            return;
        }
        // Do not overwrite a saved match while the user is on Home or a setup screen.
        if (!v51GameIsVisible()) return;
        const key = v51ResolveSaveKey();
        localStorage.setItem(key, JSON.stringify(v51GetGameState()));
        if (typeof updateComputerResumeButton === 'function') updateComputerResumeButton();
        if (typeof updateStandardResumeButton === 'function') updateStandardResumeButton();
    } catch (e) {}
}

function v51RestoreGame(mode) {
    try {
        const key = v51ResolveSaveKey(mode);
        let raw = localStorage.getItem(key);
        // Migrate the older shared save once, based on whether it contains computer players.
        if (!raw) {
            const legacyRaw = localStorage.getItem(V51_SAVE_KEY);
            if (legacyRaw) {
                const legacy = JSON.parse(legacyRaw);
                const legacyMode = (legacy && Array.isArray(legacy.botPlayers) && legacy.botPlayers.length > 0)
                    ? 'computer' : 'standard';
                if (legacyMode === mode || (!mode && key === v51ResolveSaveKey(legacyMode))) {
                    raw = legacyRaw;
                    localStorage.setItem(key, legacyRaw);
                }
            }
        }
        if (!raw) return false;
        const s = JSON.parse(raw);
        if (!s || !s.tokens || !Array.isArray(s.activePlayers)) return false;

        tokens = s.tokens;
        activePlayers = s.activePlayers;
        botPlayers = s.botPlayers || [];
        if (Number.isInteger(s.tokenCount)) tokenCount = s.tokenCount;
        if (s.playerNames && typeof s.playerNames === 'object') playerNames = {...playerNames, ...s.playerNames};
        if (typeof doublePlayerEnabled !== 'undefined') doublePlayerEnabled = !!s.doublePlayerEnabled;
        if (typeof vPairFirstSixUnlocked !== 'undefined' && s.pairFirstSixUnlocked) vPairFirstSixUnlocked = {...vPairFirstSixUnlocked, ...s.pairFirstSixUnlocked};
        currentPlayerIndex = Number.isInteger(s.currentPlayerIndex) ? s.currentPlayerIndex : 0;
        diceValue = Number.isInteger(s.diceValue) ? s.diceValue : 0;
        hasRolled = !!s.hasRolled;
        consecutiveSixes = s.consecutiveSixes || 0;
        forceNonSixNext = !!s.forceNonSixNext;
        bonusTurn = !!s.bonusTurn;
        lastMoveGroupSize = s.lastMoveGroupSize || 1;
        lastMoveSnapshot = s.lastMoveSnapshot || null;
        if (typeof window.v143ManualDiceEnabled !== 'undefined') {
            window.v143ManualDiceEnabled = (typeof s.manualDiceEnabled === 'boolean') ? s.manualDiceEnabled : !!window.v143ManualDiceEnabled;
            if (window.v148BanglaOn === false) window.v143ManualDiceEnabled = false; /* V148 master switch */
            window.v143ManualDicePool = Array.isArray(s.manualDicePool) ? s.manualDicePool.filter(v => Number.isInteger(v) && v >= 1 && v <= 6) : [];
            window.v143ManualDiceBonusRolls = Number(s.manualDiceBonusRolls || 0);
            window.v143ManualDiceChosenValues = null;
            window.v143ManualDiceApplying = false;
            try { localStorage.setItem('ludo_v143_manual_dice_enabled', String(window.v143ManualDiceEnabled)); } catch(e) {}
            if (typeof window.v143SyncManualDiceUI === 'function') window.v143SyncManualDiceUI();
        }

        isMoving = false;
        isRolling = false;

        if (typeof renderTokens === 'function') renderTokens();

        if (diceValue > 0 && diceValue <= 6 && typeof renderColoredDice === 'function') {
            const color = activePlayers[currentPlayerIndex];
            const box = document.getElementById(`dice-${color}`);
            if (box) renderColoredDice(box, diceValue, color);
        }

        if (typeof updateLog === 'function') {
            updateLog(`💾 আগের গেমের অবস্থান থেকে গেম চালু হয়েছে।`);
        }
        if (typeof window.v150SyncAutoLastTokenDiceUI === 'function') window.v150SyncAutoLastTokenDiceUI();
        if (!hasRolled && typeof window.v150ScheduleAutoLastTokenDice === 'function') {
            setTimeout(window.v150ScheduleAutoLastTokenDice, 350);
        }
        return true;
    } catch (e) {
        return false;
    }
}

function v51ClearSavedGame(mode) {
    try {
        localStorage.removeItem(v51ResolveSaveKey(mode));
        if (typeof updateComputerResumeButton === 'function') updateComputerResumeButton();
        if (typeof updateStandardResumeButton === 'function') updateStandardResumeButton();
    } catch (e) {}
}



/* ===== V137 friend online bridge (used only by online.js) ===== */
window.v137CurrentColor = function () {
    return (Array.isArray(activePlayers) && activePlayers[currentPlayerIndex]) || null;
};
window.v137Snapshot = function () {
    const s = v51GetGameState();
    s.manualDiceEnabled = false;
    s.manualDicePool = [];
    s.manualDiceBonusRolls = 0;
    s.victoryRanks = (typeof v70VictoryRanks !== 'undefined' && Array.isArray(v70VictoryRanks))
        ? JSON.parse(JSON.stringify(v70VictoryRanks)) : [];
    return s;
};
window.v137FreshSnapshot = function (players) {
    const names = {};
    players.forEach(p => { names[p.color] = p.name; });
    const freshTokens = {};
    ['blue', 'red', 'green', 'yellow'].forEach(c => {
        freshTokens[c] = [0, 1, 2, 3].map(id => ({ id, pos: -1, loopBack: false }));
    });
    return {
        tokens: freshTokens,
        activePlayers: players.map(p => p.color),
        botPlayers: [],
        tokenCount: 4,
        playerNames: names,
        doublePlayerEnabled: false,
        pairFirstSixUnlocked: { blue: false, green: false, red: false, yellow: false },
        currentPlayerIndex: 0,
        diceValue: 0,
        hasRolled: false,
        consecutiveSixes: 0,
        forceNonSixNext: false,
        bonusTurn: false,
        lastMoveGroupSize: 1,
        lastMoveSnapshot: null,
        manualDiceEnabled: false,
        manualDicePool: [],
        manualDiceBonusRolls: 0,
        victoryRanks: []
    };
};
window.v137ApplySnapshot = function (s) {
    if (!s || !s.tokens || !Array.isArray(s.activePlayers)) return false;
    tokens = s.tokens;
    activePlayers = s.activePlayers;
    botPlayers = [];
    tokenCount = 4;
    if (s.playerNames && typeof s.playerNames === 'object') playerNames = { ...playerNames, ...s.playerNames };
    if (typeof doublePlayerEnabled !== 'undefined') doublePlayerEnabled = false;
    if (typeof vPairFirstSixUnlocked !== 'undefined') {
        vPairFirstSixUnlocked = { blue: false, green: false, red: false, yellow: false };
    }
    currentPlayerIndex = Number.isInteger(s.currentPlayerIndex) ? s.currentPlayerIndex : 0;
    diceValue = Number.isInteger(s.diceValue) ? s.diceValue : 0;
    hasRolled = !!s.hasRolled;
    consecutiveSixes = s.consecutiveSixes || 0;
    forceNonSixNext = !!s.forceNonSixNext;
    bonusTurn = !!s.bonusTurn;
    lastMoveGroupSize = s.lastMoveGroupSize || 1;
    lastMoveSnapshot = s.lastMoveSnapshot || null;
    window.v143ManualDiceEnabled = false;
    window.v143ManualDicePool = [];
    window.v143ManualDiceBonusRolls = 0;
    window.v143ManualDiceChosenValues = null;
    window.v143ManualDiceApplying = false;
    if (typeof v70VictoryRanks !== 'undefined' && Array.isArray(s.victoryRanks)) {
        v70VictoryRanks = s.victoryRanks;
    }
    if (typeof v72GameOver !== 'undefined') v72GameOver = false;
    isMoving = false;
    isRolling = false;
    const gw = document.getElementById('game-wrapper');
    if (gw) gw.classList.toggle('two-player-mode', activePlayers.length === 2);
    ['blue', 'red', 'green', 'yellow'].forEach(c => {
        const card = document.getElementById('card-' + c);
        if (card) card.style.display = activePlayers.includes(c) ? 'flex' : 'none';
        const title = document.getElementById('title-' + c);
        if (title) title.innerText = playerNames[c] || c;
    });
    if (typeof renderTokens === 'function') renderTokens();
    if (diceValue > 0 && diceValue <= 6 && typeof renderColoredDice === 'function') {
        const color = activePlayers[currentPlayerIndex];
        const box = document.getElementById('dice-' + color);
        if (box) renderColoredDice(box, diceValue, color);
    }
    if (Array.isArray(s.victoryRanks) && activePlayers.length > 1 &&
        s.victoryRanks.length >= activePlayers.length - 1 &&
        typeof v72ShowGameOver === 'function') {
        setTimeout(v72ShowGameOver, 400);
    }
    return true;
};
