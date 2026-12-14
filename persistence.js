/* V42 DOM observer: detect token placement changes and animate smoothly.
   Base->board uses exit animation, Home uses finish animation, normal changes use move. */
(function initV42TokenAnimations(){
    const previous = new WeakMap();

    function classify(el) {
        const cls = (el.className || "").toString().toLowerCase();
        const txt = (el.textContent || "").toLowerCase();
        if (cls.includes("home-finished") || cls.includes("finished") || cls.includes("home-token")) return "finish";
        if (cls.includes("base") || cls.includes("yard") || txt.includes("base")) return "exit";
        return "move";
    }

    function watchToken(el) {
        if (!(el instanceof HTMLElement)) return;
        if (!el.matches(".token, .ludo-token, [data-token], [data-pawn]")) return;

        const pos = el.style.left + "|" + el.style.top + "|" + el.style.transform;
        const old = previous.get(el);
        if (old && old !== pos) {
            const type = classify(el);
            v42AnimateToken(el, type);
        }
        previous.set(el, pos);
    }

    const obs = new MutationObserver(mutations => {
        for (const mutation of mutations) {
            if (mutation.type === "attributes" && mutation.target instanceof HTMLElement) {
                // Ignore page-wide style/class churn. Only token position/state changes
                // are relevant to the movement animation observer.
                if (mutation.target.matches(".token, .ludo-token, [data-token], [data-pawn]")) {
                    watchToken(mutation.target);
                }
            }
            mutation.addedNodes.forEach(node => {
                if (!(node instanceof HTMLElement)) return;
                if (node.matches(".token, .ludo-token, [data-token], [data-pawn]")) {
                    watchToken(node);
                }
                node.querySelectorAll?.(".token, .ludo-token, [data-token], [data-pawn]")
                    .forEach(watchToken);
            });
        }
    });

    // Do not observe class changes across the whole app: menu, dice, modal and
    // animation classes can change frequently and create needless main-thread work.
    // Token placement is represented by inline style / position data attributes.
    obs.observe(document.body, {subtree:true, childList:true, attributes:true,
        attributeFilter:["style","data-position","data-index","data-state"]});

    document.querySelectorAll(".token, .ludo-token, [data-token], [data-pawn]")
        .forEach(el => previous.set(el, el.style.left + "|" + el.style.top + "|" + el.style.transform));

    window.v42AnimateToken = v42AnimateToken;
})();


// V42 public animation hooks:
// v42AnimateToken(element, "move"|"exit"|"home"|"finish"|"back")
window.v42TokenAnimations = {
    move: el => v42AnimateToken(el, "move"),
    exit: el => v42AnimateToken(el, "exit"),
    home: el => v42AnimateToken(el, "finish"),
    back: el => v42AnimateToken(el, "back")
};


/* V51: persist state after user actions */
(function(){
    function wrapSave(name, delay) {
        const original = window[name];
        if (typeof original !== 'function' || original.__v51Wrapped) return;
        const wrapped = function() {
            const result = original.apply(this, arguments);
            setTimeout(v51SaveGame, delay || 0);
            return result;
        };
        wrapped.__v51Wrapped = true;
        window[name] = wrapped;
    }
    wrapSave('executeTokenGroupMove', 250);
    wrapSave('sendHomeTokenBackToLap', 250);
    wrapSave('rollDice', 250);
})();


(function(){
    const originalResetGame = window.resetGame;
    if (typeof originalResetGame === 'function' && !originalResetGame.__v51Wrapped) {
        const wrappedReset = function() {
            v51ClearSavedGame();
            return originalResetGame.apply(this, arguments);
        };
        wrappedReset.__v51Wrapped = true;
        window.resetGame = wrappedReset;
    }
})();


window.addEventListener('load', function(){
    setTimeout(function(){
        if (typeof updateComputerResumeButton === 'function') updateComputerResumeButton();
        if (typeof updateStandardResumeButton === 'function') updateStandardResumeButton();
    }, 150);
});
document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'hidden') v51SaveGame();
});
window.addEventListener('pagehide', v51SaveGame);


/* V51: double-back to exit */
(function(){
    let v51BackArmed = false;
    let v51BackTimer = null;

    function v51HandleBack() {
        v51SaveGame();

        if (v51BackArmed) {
            clearTimeout(v51BackTimer);
            v51BackArmed = false;
            try {
                history.back();
            } catch(e) {
                window.close();
            }
            return;
        }

        v51BackArmed = true;
        if (typeof updateLog === 'function') {
            updateLog('⬅️ বের হতে আবার Back চাপুন।');
        }

        v51BackTimer = setTimeout(function(){
            v51BackArmed = false;
        }, 2000);
    }

    // Browser history guard.
    try { history.pushState({v51:true}, '', location.href); } catch(e) {}

    window.addEventListener('popstate', function(){
        if (v51BackArmed) {
            v51BackArmed = false;
            return;
        }
        try { history.pushState({v51:true}, '', location.href); } catch(e) {}
        v51HandleBack();
    });

    // Cordova/Capacitor/Android WebView style back event if available.
    document.addEventListener('backbutton', function(e){
        if (e && e.preventDefault) e.preventDefault();
        v51HandleBack();
    }, false);
})();




