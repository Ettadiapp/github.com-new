/* ===== V146 single bottom dice (friend mode, colour per turn, board never rotates) + native notifications bridge / V145 deep audit fix (digit/link corruption excluded, status line,
   independent presence+inbox loop, name-addressed invites, board rotation
   own court at bottom) / V144 message everywhere + presence registry + silent invite / V143 persistent player identity + multi-invite + admin kick/add / V142 auto-start + invite confirm / V141 ফ্রেন্ড অনলাইন (saved friends + invites) / V137 (room code + share link + browser play) =====
   Completely free: uses the existing e-ludu Firebase project (Spark).
   Local / computer games are untouched; this module only activates
   when a friend room is created or joined. */
const firebaseConfig = {
 apiKey: "AIzaSyDGNYc-vsAAAzbK_mstNwCVVNUZ3WblZIg",
 authDomain: "e-ludu.firebaseapp.com",
 projectId: "e-ludu",
 storageBucket: "e-ludu.firebasestorage.app",
 messagingSenderId: "950846783619",
 appId: "1:950846783619:web:ac8979407c5efcbcf05bb6",
 measurementId: "G-W5NH7TZWQ4"
};

/* Firebase SDK loads lazily so the friend modal still opens offline
   and can explain that internet is needed. */
let FB = null, auth = null, db = null;
async function loadFirebase() {
  if (FB) return FB;
  const [appMod, authMod, fsMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
  ]);
  FB = { ...appMod, ...authMod, ...fsMod };
  const app = FB.initializeApp(firebaseConfig, "ludo-online");
  auth = FB.getAuth(app);
  db = FB.getFirestore(app);
  return FB;
}

/* V138: 2 players sit diagonally (blue+green), never same side. */
function colorsFor(n) {
  if (n === 2) return ["blue", "green"];
  if (n === 3) return ["blue", "red", "green"];
  return ["blue", "red", "green", "yellow"];
}
const COLOR_BN = { blue: "নীল", red: "লাল", green: "সবুজ", yellow: "হলুদ" };
const COLOR_HEX = { blue: "#3287df", red: "#e52d2d", green: "#21b957", yellow: "#f5c400" };
const SHARE_BASE = "https://ettadiapp.github.io/github.com-new/eludu.html";
/* V145: Bengali digits typed/pasted by the user must parse as Latin. */
function normalizeDigits(t) {
  return String(t == null ? "" : t).replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d));
}
/* V145 diagnostics shown in the message panel for screenshots. */
let stNet = navigator.onLine !== false, stServer = false, stOnline = false, stErr = "";
function renderStatus() {
  const el = document.getElementById("v145-status");
  if (!el) return;
  el.textContent = "নেট " + (stNet ? "✅" : "❌") +
    " · সার্ভার " + (stServer ? "✅" : "❌") +
    " · অনলাইন " + (stOnline ? "✅" : "❌") +
    (getMyName() ? " · " + getMyName() : " · নাম সেভ নেই") + (stErr ? " · " + stErr : "");
}
window.addEventListener("online", () => { stNet = true; renderStatus(); });
window.addEventListener("offline", () => { stNet = false; stOnline = false; renderStatus(); });

let myUid = null;
function getPlayerId() {
  try {
    let id = localStorage.getItem("eLudu_player_id");
    if (!id) {
      id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("eLudu_player_id", id);
    }
    return id;
  } catch (e) { return "p" + Math.random().toString(36).slice(2, 12); }
}
let myName = "";
let myColor = null;
let roomCode = null;
let roomData = null;
let unsubRoom = null;
let lastSeenSeq = -1;
let lastSyncedHash = "";
let applyingRemote = false;
let gameStarted = false;
let createCount = 4;
let pollTimer = null;
let knownPlayerUids = null;
let seenChatCount = 0;
/* V140 global lobby: always-on message board in ludorooms/__lobby__
   (reuses the ludorooms rules — no new rules paste needed; real room
   codes are 6 digits so __lobby__ can never collide). */
const LOBBY_ID = "__lobby__";
let lobbyData = null;
let lobbyUnsub = null;
let lobbyPoll = null;
let lobbyStarted = false;
let seenLobbyCount = 0;
let chatMode = "lobby";
let msgTarget = "all"; /* V173: all | friends */
function cleanChatEntry(c){ if(!c||typeof c!=="object") return null;
  const name=String(c.name||"").slice(0,30), text=String(c.text||"").slice(0,300);
  if(!name||!text) return null;
  return {name:name,text:text,at:Number(c.at)||Date.now(),pid:String(c.pid||"").slice(0,40),id:String(c.id||(name+"-"+(Number(c.at)||0))).slice(0,60)}; }
let autoStartRoom = null; let silentInvite = false; /* V144 */ /* V142: room code already auto-started */ /* "lobby" | "room" */

window.v137OnlineActive = false;
window.v137OnlineCanAct = function () {
  if (!window.v137OnlineActive || applyingRemote) return !window.v137OnlineActive;
  const cur = (typeof window.v137CurrentColor === "function") ? window.v137CurrentColor() : null;
  if (cur && cur === myColor) return true;
  if (typeof updateLog === "function" && roomData) {
    const p = (roomData.players || []).find(x => x.color === cur);
    updateLog("⏳ " + (p ? p.name : "অন্যের") + "-এর পালা, অপেক্ষা করুন");
  }
  return false;
};

/* ---------- UI (built once, inline styles, 360dp-safe) ---------- */
const css = document.createElement("style");
css.textContent = `
#v137-friend{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(6,16,34,.72);box-sizing:border-box;font-family:Arial,sans-serif}
#v137-friend *{box-sizing:border-box}
#v137-card{position:relative;width:min(100%,380px);max-height:92vh;overflow:auto;background:linear-gradient(160deg,#ffffff,#eef4ff);border-radius:20px;padding:20px 18px;box-shadow:0 18px 55px rgba(0,0,0,.35);color:#17243b}
#v137-card h2{margin:0 0 4px;font-size:23px;text-align:center}
#v137-card .sub{text-align:center;color:#5b6b82;font-size:13px;margin-bottom:14px}
#v137-card label{display:block;font-size:13px;font-weight:700;color:#3c4c63;margin:10px 0 5px}
#v137-card input{width:100%;height:48px;border:1.5px solid #c9d6ea;border-radius:12px;padding:0 14px;font-size:17px;outline:none;background:#fff;color:#17243b}
#v137-card input:focus{border-color:#216bd0}
.v137-row{display:flex;gap:8px}
.v137-count{flex:1;height:46px;border:1.5px solid #c9d6ea;border-radius:12px;background:#fff;font-size:16px;font-weight:700;color:#3c4c63;cursor:pointer}
.v137-count.sel{background:#1769cf;border-color:#1769cf;color:#fff}
.v137-big{width:100%;height:52px;margin-top:12px;border:0;border-radius:13px;background:linear-gradient(135deg,#21b957,#128a3e);color:#fff;font-size:18px;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(18,138,62,.35)}
.v137-big.blue{background:linear-gradient(135deg,#2f8cff,#1769cf);box-shadow:0 6px 16px rgba(23,105,207,.35)}
.v137-big:disabled{opacity:.45;box-shadow:none}
.v137-ghost{width:100%;height:44px;margin-top:10px;border:1.5px solid #c9d6ea;border-radius:12px;background:#fff;color:#3c4c63;font-size:15px;font-weight:700;cursor:pointer}
#v137-code{font-size:42px;font-weight:900;letter-spacing:8px;text-align:center;color:#1769cf;margin:6px 0 2px}
.v137-player{display:flex;align-items:center;gap:10px;padding:9px 12px;margin-top:8px;background:#fff;border:1.5px solid #e1eaf6;border-radius:12px;font-size:16px;font-weight:700}
.v137-dot{width:20px;height:20px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px #b9c8dd;flex:none}
#v137-msg{min-height:20px;margin-top:10px;text-align:center;font-size:14px;color:#c62828;font-weight:700}
.v137-link{word-break:break-all;background:#eef4ff;border:1px dashed #9db9dd;border-radius:10px;padding:9px 11px;font-size:13px;color:#1769cf;margin-top:8px}
#v137-chat-btn{width:48px;height:48px;min-width:48px;border-radius:50%;border:3px solid #fff;background:linear-gradient(135deg,#2f8cff,#1769cf);color:#fff;font-size:21px;box-shadow:0 6px 16px rgba(0,0,0,.3);cursor:pointer;margin-left:10px;vertical-align:middle}
#v137-chat{position:fixed;right:8px;bottom:72px;z-index:2147483655;width:min(340px,calc(100vw - 16px));height:min(560px,86vh);height:min(560px,86dvh);max-height:86vh;max-height:86dvh;display:none;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 16px 45px rgba(0,0,0,.35);overflow:hidden;font-family:Arial,sans-serif}
#v137-chat-head{background:#1769cf;color:#fff;font-weight:800;padding:10px 14px;font-size:15px;display:flex;align-items:center;justify-content:space-between;flex:none}
.v138-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#fdecec;color:#c62828;font-size:16px;font-weight:900;cursor:pointer;line-height:1}
#v138-chat-x{border:0;background:rgba(255,255,255,.2);color:#fff;width:28px;height:28px;border-radius:50%;font-size:13px;font-weight:900;cursor:pointer;line-height:1}
#v138-msg-top{padding:10px 12px;background:#eef4ff;border-bottom:1px solid #dbe7f7;font-size:13px;color:#22314a;overflow-y:auto;flex:0 1 auto;max-height:46%;-webkit-overflow-scrolling:touch}
#v145-status{flex:none;padding:5px 12px;background:#fff8e1;border-bottom:1px solid #f0dfae;font-size:12px;font-weight:700;color:#6b5a1e;text-align:center}
#v138-msg-top .v137-link{margin-top:6px}
.v138-mini{height:36px;padding:0 14px;border:0;border-radius:9px;background:#1769cf;color:#fff;font-weight:800;font-size:13px;cursor:pointer}
.v138-join-link{display:inline-block;margin-top:4px;padding:6px 12px;border:0;border-radius:9px;background:#21b957;color:#fff;font-weight:800;font-size:13px;cursor:pointer}
#v137-chat-list{flex:1 1 auto;min-height:70px;overflow-y:auto;padding:10px 12px;background:#f4f8ff;-webkit-overflow-scrolling:touch}
.v137-msg-line{margin-bottom:7px;font-size:14px;color:#22314a;word-break:break-word}
.v137-msg-line b{color:#1769cf}
#v137-chat-form{display:flex;gap:6px;padding:8px;background:#fff;border-top:1px solid #e1eaf6;flex:none}
#v137-chat-input{flex:1;min-width:0;height:42px;border:1.5px solid #c9d6ea;border-radius:10px;padding:0 10px;font-size:15px;outline:none}
#v137-chat-send{height:42px;padding:0 16px;border:0;border-radius:10px;background:#21b957;color:#fff;font-weight:800;font-size:15px;cursor:pointer}
#v137-chat-btn{position:relative}
#v139-chat-badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:99px;background:#e52d2d;color:#fff;font-size:12px;font-weight:900;display:none;align-items:center;justify-content:center;padding:0 5px;border:2px solid #fff}
#v138-download-app{position:static !important;flex:none;position:relative;z-index:5;cursor:pointer;pointer-events:auto !important;-webkit-tap-highlight-color:transparent;background:linear-gradient(135deg,#21b957,#128a3e);color:#fff;font-family:Arial,sans-serif;font-weight:800;font-size:12px;line-height:1;padding:13px 14px;border-radius:999px;text-decoration:none;box-shadow:0 4px 12px rgba(0,0,0,.3);white-space:nowrap}
#v03-fixed-shortcuts{justify-content:flex-start !important;gap:8px;width:100% !important;left:0 !important;right:0 !important;box-sizing:border-box}
#v03-fixed-shortcuts #menu-trigger-container{margin-left:auto !important}
#v139-confirm{position:fixed;inset:0;z-index:2147483650;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(6,16,34,.72);box-sizing:border-box;font-family:Arial,sans-serif}
#v139-confirm-card{width:min(100%,340px);background:#fff;border-radius:18px;padding:22px 18px;text-align:center;color:#17243b;box-shadow:0 18px 55px rgba(0,0,0,.35)}
#v139-confirm-card p{margin:0 0 16px;font-size:17px;font-weight:700}
#v139-confirm .v137-row button{flex:1}
.v140-tabs{display:flex;gap:6px;margin-bottom:8px}
.v140-tab{flex:1;height:34px;border:1.5px solid #c9d6ea;border-radius:9px;background:#fff;color:#3c4c63;font-weight:800;font-size:13px;cursor:pointer}
.v140-tab.sel{background:#1769cf;border-color:#1769cf;color:#fff}
.v140-tab:disabled{opacity:.4}
#v140-lobby-name{display:flex;gap:6px;margin-top:8px}
#v140-lobby-name input{flex:1;min-width:0;height:38px;border:1.5px solid #c9d6ea;border-radius:9px;padding:0 10px;font-size:15px;outline:none}
/* V140: bottom row pinned — back far left, 💬 left of ⋮, ⋮ far right corner */
#v03-fixed-shortcuts{position:fixed !important;left:0 !important;right:0 !important;bottom:calc(10px + env(safe-area-inset-bottom,0px)) !important;display:flex !important;align-items:center !important;z-index:2147483640 !important}
#v03-fixed-shortcuts #menu-trigger-container.v03-bottom-menu{margin:0 0 0 auto !important;display:flex !important;align-items:center !important;justify-content:flex-end !important}
#v137-chat-btn{margin-left:0 !important;margin-right:10px !important;flex:none}
#menu-trigger{flex:none}
#v142-dl-hint{position:fixed;left:50%;bottom:78px;transform:translateX(-50%);z-index:2147483670;width:min(92vw,340px);background:#17243b;color:#fff;font-family:Arial,sans-serif;font-size:14px;font-weight:700;text-align:center;padding:12px 14px;border-radius:14px;box-shadow:0 12px 35px rgba(0,0,0,.4);display:none}
/* V144: 💬 reachable from EVERY page; toast for silent invites */
#v03-fixed-shortcuts{display:flex !important;visibility:visible !important;opacity:1 !important;pointer-events:none !important}
#v03-fixed-shortcuts button,#v03-fixed-shortcuts #menu-dropdown{pointer-events:auto !important}
#v137-chat-btn{pointer-events:auto !important}
#v144-toast{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:2147483680;width:min(92vw,340px);background:#128a3e;color:#fff;font-family:Arial,sans-serif;font-size:15px;font-weight:800;text-align:center;padding:12px 14px;border-radius:14px;box-shadow:0 12px 35px rgba(0,0,0,.4);display:none}
/* V141 saved friends + invite popup */
.v143-presence-dot{width:15px;height:15px;border-radius:50%;background:#c9d6ea;flex:none;box-shadow:inset 0 0 0 2px #fff,0 0 0 1.5px #b9c8dd}
.v143-presence-dot.on{background:#21b957;box-shadow:inset 0 0 0 2px #fff,0 0 0 1.5px #128a3e,0 0 8px rgba(33,185,87,.8)}
.v143-check{width:22px;height:22px;flex:none;accent-color:#128a3e}
.v143-kick{margin-left:8px;width:28px;height:28px;border:1.5px solid #f3c2c2;border-radius:8px;background:#fdecec;font-size:12px;cursor:pointer;flex:none}
.v141-friends{margin-top:12px}
.v141-friends h3{margin:0 0 2px;font-size:15px;color:#22314a}
.v141-friend{display:flex;align-items:center;gap:8px;padding:8px 10px;margin-top:7px;background:#fff;border:1.5px solid #e1eaf6;border-radius:12px;font-size:15px;font-weight:700;color:#22314a}
.v141-friend .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.v141-call{height:36px;padding:0 13px;border:0;border-radius:9px;background:linear-gradient(135deg,#21b957,#128a3e);color:#fff;font-weight:800;font-size:13px;cursor:pointer;flex:none}
.v141-del{width:36px;height:36px;border:1.5px solid #f3c2c2;border-radius:9px;background:#fdecec;font-size:15px;cursor:pointer;flex:none}
.v141-none{font-size:13px;color:#7a8aa0;margin-top:6px}
#v141-invite{position:fixed;inset:0;z-index:2147483660;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(6,16,34,.72);box-sizing:border-box;font-family:Arial,sans-serif}
#v141-invite-card{width:min(100%,340px);background:#fff;border-radius:18px;padding:22px 18px;text-align:center;color:#17243b;box-shadow:0 18px 55px rgba(0,0,0,.35)}
#v141-invite-card p{margin:0 0 16px;font-size:17px;font-weight:700}
#v141-invite .v137-row button{flex:1}
/* V146: board NEVER rotates in friend mode (user 2026-12-15).
   Single dice fixed at bottom, colour = current turn court. */
body.v146-online .card-dice-box{display:none !important}
#v146-dice{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:2147483645;display:none;flex-direction:column;align-items:center;gap:3px;padding:7px 10px 5px;border-radius:16px;background:rgba(255,255,255,.94);border:3px solid #3287df;box-shadow:0 8px 22px rgba(0,0,0,.4);cursor:pointer;font-family:Arial,sans-serif;-webkit-tap-highlight-color:transparent}
body.v146-online #v146-dice{display:flex}
#v146-dice .dice-visual{width:56px;height:56px}
#v146-dice-slot{font-size:42px;line-height:1.1;display:flex;align-items:center;justify-content:center;min-width:56px;min-height:56px}
#v146-dice-name{font-size:12px;font-weight:900;color:#22314a;line-height:1}
#v146-notify{border:0;background:rgba(255,255,255,.2);color:#fff;height:28px;padding:0 10px;border-radius:99px;font-size:12px;font-weight:800;cursor:pointer;margin-left:auto;margin-right:8px}`;
document.head.appendChild(css);

const wrap = document.createElement("div");
wrap.id = "v137-friend";
wrap.setAttribute("data-no-translate", "1"); /* V145 */
wrap.innerHTML = `
<div id="v137-card">
  <button type="button" class="v138-x" id="v138-friend-x" aria-label="বন্ধ করুন">❌</button>
  <h2>❤️ ফ্রেন্ড টু</h2>
  <div class="sub">বন্ধুর সাথে অনলাইনে খেলুন — সম্পূর্ণ ফ্রি · v173</div>
  <div id="v137-home-view">
    <label>আপনার নাম (বাধ্যতামূলক)</label>
    <input id="v137-name" maxlength="20" placeholder="নাম লিখুন — লগইন সেভ হবে">
    <label>মোবাইল নম্বর (ইচ্ছামতো)</label>
    <input id="v171-phone" maxlength="20" inputmode="tel" placeholder="নম্বর যোগ করুন">
    <label>ঠিকানা (ইচ্ছামতো)</label>
    <input id="v171-address" maxlength="80" placeholder="ঠিকানা যোগ করুন">
    <button type="button" class="v137-ghost" id="v171-save-profile">💾 লগইন সেভ করুন</button>
    <label>কতজন খেলবে?</label>
    <div class="v137-row">
      <button type="button" class="v137-count" data-n="2">২ জন</button>
      <button type="button" class="v137-count" data-n="3">৩ জন</button>
      <button type="button" class="v137-count sel" data-n="4">৪ জন</button>
    </div>
    <button type="button" class="v137-big" id="v137-create">রুম তৈরি</button>
    <label>অথবা বন্ধুর কোড দিয়ে জয়েন</label>
    <input id="v137-join-code" maxlength="6" inputmode="numeric" placeholder="৬ সংখ্যার কোড">
    <button type="button" class="v137-big blue" id="v137-join">কোড দিয়ে জয়েন</button>
    <div class="v141-friends" id="v141-friends-home"></div>
    <button type="button" class="v137-ghost" id="v137-close">বন্ধ করুন</button>
  </div>
  <div id="v137-room-view" style="display:none">
    <div class="sub" style="margin-bottom:0">রুম কোড — বন্ধুকে পাঠান</div>
    <div id="v137-code">------</div>
    <div class="v137-link" id="v137-link"></div>
    <div class="v137-row">
      <button type="button" class="v137-big blue" id="v137-copy" style="margin-top:10px">লিংক কপি</button>
      <button type="button" class="v137-big" id="v137-share" style="margin-top:10px">শেয়ার</button>
    </div>
    <div id="v137-players"></div>
    <button type="button" class="v137-big" id="v137-start" disabled>এখনই শুরু করুন</button>
    <div class="sub" id="v137-wait-note" style="margin-top:8px"></div>
    <button type="button" class="v137-ghost" id="v137-leave">রুম ছাড়ুন</button>
  </div>
  <div id="v137-msg"></div>
</div>`;
document.body.appendChild(wrap);

const chatBtn = document.createElement("button");
chatBtn.id = "v137-chat-btn"; chatBtn.type = "button"; chatBtn.textContent = "💬";
chatBtn.title = "মেসেজ";
chatBtn.innerHTML = "💬<span id=\"v139-chat-badge\"></span>";
/* V139 bottom row order: back (far left) | download (web only) | 💬 | ⋮ (far right).
   Message button sits LEFT of the three-dot menu. */
(function placeChatBtn() {
  const nav = document.getElementById("v03-fixed-shortcuts");
  const menuBox = document.getElementById("menu-trigger-container");
  const trigger = document.getElementById("menu-trigger");
  if (menuBox && trigger) menuBox.insertBefore(chatBtn, trigger);
  else if (menuBox) menuBox.appendChild(chatBtn);
  else {
    chatBtn.style.position = "fixed"; chatBtn.style.right = "76px";
    chatBtn.style.bottom = "12px"; chatBtn.style.zIndex = "2147483500";
    document.body.appendChild(chatBtn);
  }
  const dl = document.getElementById("v138-download-app");
  const back = document.getElementById("v03-back-button");
  if (dl && nav && back) nav.insertBefore(dl, back.nextSibling);
  /* V142: APK download must actually start — explicit handler +
     Bengali hint for Chrome's "keep / download anyway" warning. */
  if (dl) {
    dl.setAttribute("download", "eB-Ludu.apk");
    dl.addEventListener("click", ev => {
      ev.preventDefault();
      let hint = document.getElementById("v142-dl-hint");
      if (!hint) { hint = document.createElement("div"); hint.id = "v142-dl-hint"; document.body.appendChild(hint); }
      hint.textContent = "📥 ডাউনলোড শুরু হচ্ছে… সতর্কবার্তা এলে ‘তবুও ডাউনলোড করুন’ চাপুন";
      hint.style.display = "block";
      setTimeout(() => { hint.style.display = "none"; }, 9000);
      window.location.href = dl.href;
    });
  }
})();
const chatBox = document.createElement("div");
chatBox.id = "v137-chat";
chatBox.setAttribute("data-no-translate", "1"); /* V145 */
chatBox.innerHTML = `<div id="v137-chat-head"><span>💬 মেসেজ <small style="opacity:.85">v173</small></span><button type="button" id="v146-notify">🔔 নোটিফিকেশন চালু</button><button type="button" id="v138-chat-x" aria-label="বন্ধ করুন">❌</button></div>
<div id="v145-status"></div>
<div id="v138-msg-top"></div><div id="v137-chat-list"></div><div id="v173-target" style="display:flex;gap:6px;padding:6px 8px 0;background:#fff"><button type="button" id="v173-to-all" class="v140-tab sel">🌍 সবার উদ্দেশ্যে</button><button type="button" id="v173-to-friends" class="v140-tab">✅ ফ্রেন্ড মার্ক করে</button></div>
<form id="v137-chat-form"><input id="v137-chat-input" maxlength="200" placeholder="মেসেজ / কোড / লিংক লিখুন"><button id="v137-chat-send" type="submit">পাঠান</button></form>`;
document.body.appendChild(chatBox);

const confirmBox = document.createElement("div");
confirmBox.id = "v139-confirm";
confirmBox.setAttribute("data-no-translate", "1"); /* V145 */
confirmBox.innerHTML = `<div id="v139-confirm-card"><p id="v139-confirm-text"></p>
<div class="v137-row"><button type="button" class="v137-big" id="v139-confirm-ok" style="margin-top:0;background:linear-gradient(135deg,#e52d2d,#b71c1c)">হ্যাঁ, বের হবো</button>
<button type="button" class="v137-ghost" id="v139-confirm-cancel" style="margin-top:0;flex:1">না, থাকবো</button></div></div>`;
document.body.appendChild(confirmBox);
let confirmResolve = null;
function askConfirm(text) {
  return new Promise(res => {
    confirmResolve = res;
    $("v139-confirm-text").textContent = text;
    confirmBox.style.display = "flex";
  });
}
function closeConfirm(v) {
  confirmBox.style.display = "none";
  if (confirmResolve) { const r = confirmResolve; confirmResolve = null; r(v); }
}

const $ = id => document.getElementById(id);
function msg(t) { $("v137-msg").textContent = t || ""; }
let toastTimer = null;
function toast(t) {
  let el = document.getElementById("v144-toast");
  if (!el) { el = document.createElement("div"); el.id = "v144-toast"; el.setAttribute("data-no-translate", "1"); document.body.appendChild(el); }
  el.textContent = t; el.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 4000);
}
function busy(on) {
  ["v137-create", "v137-join"].forEach(id => { const b = $(id); if (b) b.disabled = !!on; });
}
let authPromise = null;
async function ensureAuth() {
  if (myUid && auth && auth.currentUser) return myUid;
  if (authPromise) return authPromise;
  authPromise = (async () => {
    try { await loadFirebase(); }
    catch (e) { throw new Error("ইন্টারনেট সংযোগ লাগবে — অনলাইন খেলতে নেট চালু করুন"); }
    try { await FB.setPersistence(auth, FB.browserLocalPersistence); } catch (e) {}
    if (!auth.currentUser) await FB.signInAnonymously(auth);
    stServer = true; renderStatus();
  /* V143: identity = persistent player ID, NOT the anonymous-auth uid.
     Auth uid changes across app/browser/reinstall, which made saved
     friends, presence dots and invites go stale (dot never green,
     invite never arrived). Auth is only for Firestore rules. */
    myUid = getPlayerId();
    return myUid;
  })();
  try { return await authPromise; }
  catch (e) { authPromise = null; stServer = false; renderStatus(); throw e; }
}
/* V172: a cached anonymous user can go stale (token revoked/expired):
   server looks OK but every write fails. On auth-type write failure,
   sign out, sign in fresh once, retry the write. */
async function writeRetry(fn) {
  try { return await fn(); }
  catch (e) {
    const code = (e && (e.code || "")) + "";
    if (!/permission|unauthenticated|invalid-credential|user-token|network/.test(code)) throw e;
    try { await FB.signOut(auth); } catch (e2) {}
    authPromise = null; myUid = null;
    await ensureAuth();
    return await fn();
  }
}
function readName() {
  myName = ($("v137-name").value || "").trim().slice(0, 20) || getMyName();
  if (!myName) { msg("আগে আপনার নাম লিখুন"); $("v137-name").focus(); return false; }
  try { localStorage.setItem("eLudu_friend_name", myName);
    const ph=$("v171-phone"), ad=$("v171-address");
    if(ph) localStorage.setItem("eB_profile_phone",(ph.value||"").trim().slice(0,20));
    if(ad) localStorage.setItem("eB_profile_address",(ad.value||"").trim().slice(0,80));
    localStorage.setItem("eLudu_notify","1"); /* V171 notifications auto-on at setup */
  } catch (e) {}
  return true;
}
function shareLink() { return SHARE_BASE + "?room=" + roomCode; }

function showRoom() {
  $("v137-home-view").style.display = "none";
  $("v137-room-view").style.display = "block";
  $("v137-code").textContent = roomCode;
  $("v137-link").textContent = shareLink();
  renderMsgTop();
  msg("");
}
async function kickPlayer(p) {
  if (!roomData || roomData.hostUid !== myUid || p.uid === myUid) return;
  if (!(await askConfirm(p.name + "-কে খেলা থেকে বাদ দেবেন?"))) return;
  try {
    const players = (roomData.players || []).filter(x => x.uid !== p.uid);
    const patch = { players,
      chat: FB.arrayUnion({ name: "📢", text: "❌ " + p.name + "-কে খেলা থেকে বাদ দেওয়া হয়েছে", at: Date.now(), sys: true, id: myUid + "-" + Date.now() }) };
    if (roomData.status === "playing" && roomData.state) {
      const s = JSON.parse(roomData.state);
      const idx = s.activePlayers.indexOf(p.color);
      if (idx >= 0) {
        s.activePlayers.splice(idx, 1);
        if (s.currentPlayerIndex >= s.activePlayers.length) s.currentPlayerIndex = 0;
        else if (idx < s.currentPlayerIndex) s.currentPlayerIndex--;
        s.hasRolled = false; s.bonusTurn = false;
      }
      if (s.tokens[p.color]) s.tokens[p.color] = s.tokens[p.color].map(t => ({ ...t, pos: -1, loopBack: false }));
      patch.state = JSON.stringify(s);
      patch.seq = (roomData.seq || 0) + 1; patch.updatedBy = myUid;
    }
    await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), patch);
  } catch (e) { msg("বাদ দেওয়া যায়নি: " + (e.message || e.code || e)); }
}
function renderPlayers() {
  const list = $("v137-players"); list.innerHTML = "";
  (roomData.players || []).forEach(p => {
    const d = document.createElement("div");
    d.className = "v137-player";
    d.innerHTML = `<span class="v137-dot" style="background:${COLOR_HEX[p.color]}"></span>` +
      `<span></span><span style="margin-left:auto;color:#7a8aa0;font-size:13px">${COLOR_BN[p.color]}${p.uid === myUid ? " (আপনি)" : ""}</span>`;
    d.children[1].textContent = p.name;
    if (roomData.hostUid === myUid && p.uid !== myUid) {
      const kb = document.createElement("button");
      kb.type = "button"; kb.className = "v143-kick"; kb.textContent = "❌";
      kb.title = "বাদ দিন";
      kb.addEventListener("click", () => kickPlayer(p));
      d.appendChild(kb);
    }
    list.appendChild(d);
  });
  const isHost = roomData.hostUid === myUid;
  const n = (roomData.players || []).length;
  $("v137-start").style.display = isHost ? "block" : "none";
  $("v137-start").disabled = n < 2;
  const full = n >= (roomData.maxPlayers || 4);
  $("v137-wait-note").textContent = full
    ? "সবাই এসেছে — খেলা নিজে থেকেই শুরু হচ্ছে…"
    : (isHost
      ? (n < 2 ? "বন্ধু জয়েন করলেই খেলা নিজে থেকে শুরু হবে" : n + " জন এসেছে — সবাই এলে নিজে থেকে শুরু হবে, চাইলে এখনই শুরু করুন")
      : "সবাই জয়েন করলেই খেলা নিজে থেকে শুরু হবে…");
}
function extractRoomCode(text) {
  const t = normalizeDigits(text); /* V145 */
  const m = t.match(/room=(\d{6})/) || t.match(/\b(\d{6})\b/);
  return m ? m[1] : null;
}
function joinFromMessage(code) {
  chatBox.style.display = "none";
  window.openFriendLudo();
  $("v137-join-code").value = code;
  try {
    if (localStorage.getItem("eLudu_friend_name")) { joinRoom(code); return; }
  } catch (e) {}
  msg("নাম লিখে ‘কোড দিয়ে জয়েন’ চাপুন");
  $("v137-msg").style.color = "#1769cf";
}
function getMyName() {
  if (myName) return myName;
  try { myName = (localStorage.getItem("eLudu_friend_name") || "").trim(); } catch (e) {}
  return myName;
}
function updateBadge() {
  const badge = $("v139-chat-badge"); if (!badge) return;
  const open = chatBox.style.display === "flex";
  const roomArr = (roomData && roomData.chat) || [];
  const lobbyArr = (lobbyData && lobbyData.chat) || [];
  if (open && chatMode === "room") seenChatCount = roomArr.length;
  if (open && chatMode === "lobby") seenLobbyCount = lobbyArr.length;
  const unread = Math.max(0, roomArr.length - seenChatCount) +
                 Math.max(0, lobbyArr.length - seenLobbyCount) +
                 (pendingInvite ? 1 : 0);
  badge.textContent = unread > 9 ? "৯+" : String(unread);
  badge.style.display = unread > 0 ? "flex" : "none";
}
function renderMsgTop() {
  const top = $("v138-msg-top"); if (!top) return;
  top.innerHTML = "";
  /* V140 tabs: 🌍 লবি (সবসময়) | ❤️ রুম */
  const tabs = document.createElement("div"); tabs.className = "v140-tabs";
  const lt = document.createElement("button"); lt.type = "button";
  lt.className = "v140-tab" + (chatMode === "lobby" ? " sel" : "");
  lt.textContent = "🌍 লবি মেসেজ";
  lt.addEventListener("click", () => { chatMode = "lobby"; startLobby(); renderMsgTop(); renderChat(); });
  const rt = document.createElement("button"); rt.type = "button";
  rt.className = "v140-tab" + (chatMode === "room" ? " sel" : "");
  rt.textContent = roomCode ? "❤️ রুম " + roomCode : "❤️ রুম";
  rt.disabled = !roomCode;
  rt.addEventListener("click", () => { chatMode = "room"; renderMsgTop(); renderChat(); });
  tabs.appendChild(lt); tabs.appendChild(rt);
  top.appendChild(tabs);
  if (chatMode === "room" && roomCode) {
    const t = document.createElement("div");
    t.innerHTML = "<b>রুম কোড: " + roomCode + "</b> — লিংক/কোড বন্ধুকে পাঠান";
    const l = document.createElement("div"); l.className = "v137-link"; l.textContent = shareLink();
    const row = document.createElement("div"); row.className = "v137-row"; row.style.marginTop = "8px";
    const sh = document.createElement("button"); sh.type = "button"; sh.className = "v138-mini";
    sh.textContent = "শেয়ার"; sh.style.flex = "1"; sh.addEventListener("click", shareRoom);
    const cp = document.createElement("button"); cp.type = "button"; cp.className = "v138-mini";
    cp.textContent = "লিংক কপি"; cp.style.flex = "1"; cp.style.background = "#21b957";
    cp.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(shareLink()); } catch (e) {}
    });
    row.appendChild(sh); row.appendChild(cp);
    top.appendChild(t); top.appendChild(l); top.appendChild(row);
    /* V143 admin: player list, kick, add new player mid-game. */
    const plist = document.createElement("div");
    (roomData && roomData.players || []).forEach(p => {
      const r = document.createElement("div");
      r.style.cssText = "display:flex;align-items:center;gap:8px;margin-top:6px;font-weight:700";
      const dot = document.createElement("span");
      dot.className = "v137-dot"; dot.style.background = COLOR_HEX[p.color];
      dot.style.width = "14px"; dot.style.height = "14px";
      const nm = document.createElement("span"); nm.textContent = p.name + (p.uid === myUid ? " (আপনি)" : "");
      r.appendChild(dot); r.appendChild(nm);
      if (roomData.hostUid === myUid && p.uid !== myUid) {
        const kb = document.createElement("button");
        kb.type = "button"; kb.className = "v143-kick"; kb.textContent = "❌ বাদ";
        kb.style.width = "auto"; kb.style.padding = "0 8px"; kb.style.marginLeft = "auto";
        kb.addEventListener("click", () => kickPlayer(p));
        r.appendChild(kb);
      }
      plist.appendChild(r);
    });
    top.appendChild(plist);
    if (roomData && roomData.hostUid === myUid && (roomData.players || []).length < 4) {
      const add = document.createElement("button");
      add.type = "button"; add.className = "v138-mini";
      add.style.cssText = "width:100%;margin-top:8px;background:#21b957";
      add.textContent = "➕ নতুন প্লেয়ার যোগ করুন (সেভ করা বন্ধু ডাকুন)";
      add.addEventListener("click", () => { chatBox.style.display = "none"; window.openFriendLudo(); });
      top.appendChild(add);
    }
  } else {
    const fr = document.createElement("div");
    fr.className = "v141-friends"; fr.id = "v141-friends-panel";
    fr.style.maxHeight = "none"; fr.style.overflow = "visible";
    top.appendChild(fr);
    friendsHTML(fr);
    if (!getMyName()) {
      const row = document.createElement("div"); row.id = "v140-lobby-name";
      const inp = document.createElement("input");
      inp.id = "v140-name-input"; inp.maxLength = 20; inp.placeholder = "আপনার নাম লিখুন";
      const sv = document.createElement("button"); sv.type = "button"; sv.className = "v138-mini";
      sv.textContent = "সেভ";
      sv.addEventListener("click", () => {
        const v = (inp.value || "").trim().slice(0, 20);
        if (!v) { inp.focus(); return; }
        myName = v;
        try { localStorage.setItem("eLudu_friend_name", v); } catch (e) {}
        renderMsgTop();
      });
      row.appendChild(inp); row.appendChild(sv);
      top.appendChild(row);
    }
  }
}
function renderChat() {
  const list = $("v137-chat-list"); list.innerHTML = "";
  const chatArr = chatMode === "room"
    ? ((roomData && roomData.chat) || [])
    : ((lobbyData && lobbyData.chat) || []);
  updateBadge();
  if (!chatArr.length) {
    const d = document.createElement("div");
    d.className = "v137-msg-line"; d.style.color = "#7a8aa0";
    d.textContent = chatMode === "lobby"
      ? "এখনো কোনো মেসেজ নেই — প্রথম মেসেজটা আপনিই পাঠান।"
      : "রুমে এখনো কোনো মেসেজ নেই।";
    list.appendChild(d);
  }
  chatArr.forEach(c => {
    const d = document.createElement("div");
    d.className = "v137-msg-line";
    const b = document.createElement("b"); b.textContent = c.name + ": ";
    d.appendChild(b); d.appendChild(document.createTextNode(c.text));
    const code = extractRoomCode(c.text);
    if (code && code !== roomCode) {
      d.appendChild(document.createElement("br"));
      const jb = document.createElement("button");
      jb.type = "button"; jb.className = "v138-join-link";
      jb.textContent = "🎲 রুমে জয়েন (" + code + ")";
      jb.addEventListener("click", () => joinFromMessage(code));
      d.appendChild(jb);
    }
    list.appendChild(d);
  });
  list.scrollTop = list.scrollHeight;
}

/* ---------- V141 saved friends, presence, code-free invites ---------- */
const inviteBox = document.createElement("div");
inviteBox.id = "v141-invite";
inviteBox.setAttribute("data-no-translate", "1"); /* V145 */
inviteBox.innerHTML = `<div id="v141-invite-card"><p id="v141-invite-text"></p>
<div class="v137-row"><button type="button" class="v137-big" id="v141-invite-join" style="margin-top:0">✅ OK, জয়েন</button>
<button type="button" class="v137-ghost" id="v141-invite-later" style="margin-top:0;flex:1">পরে</button></div></div>`;
document.body.appendChild(inviteBox);

function loadFriends() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("eLudu_saved_friends") || "[]"); }
  catch (e) { list = []; }
  /* V143: dedupe by id and by name, keep most recent (fixes duplicates
     created when a friend's old auth uid changed). */
  const byKey = {};
  list.forEach(f => {
    if (!f || !f.uid || !f.name) return;
    [f.uid, "name:" + f.name].forEach(k => {
      if (!byKey[k] || (f.at || 0) > (byKey[k].at || 0)) byKey[k] = f;
    });
  });
  const seen = new Set(), out = [];
  list.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).forEach(f => {
    if (!f || !f.uid || !f.name || seen.has(f)) return;
    if (byKey[f.uid] !== f || byKey["name:" + f.name] !== f) return;
    seen.add(f); out.push(f);
  });
  if (out.length !== list.length) storeFriends(out);
  return out;
}
function storeFriends(list) {
  try { localStorage.setItem("eLudu_saved_friends", JSON.stringify(list.slice(0, 50))); } catch (e) {}
}
/* Anyone who plays in a room with me is auto-saved as a friend. */
function saveFriendsFromRoom(players) {
  if (!myUid || !players || players.length < 2) return;
  const list = loadFriends();
  let changed = false;
  players.forEach(p => {
    if (!p.uid || p.uid === myUid) return;
    const old = list.find(f => f.uid === p.uid) || list.find(f => f.name === p.name);
    if (old) {
      if (old.name !== p.name || old.uid !== p.uid) {
        old.name = p.name; old.uid = p.uid; old.at = Date.now(); changed = true;
      }
    }
    else { list.unshift({ uid: p.uid, name: p.name, at: Date.now() }); changed = true; }
  });
  if (changed) { storeFriends(list); renderFriends(); }
}
/* V144 presence REGISTRY: everyone online publishes {pid:{name,at}}
   into ludorooms/__presence__. Saved friends match by playerId OR by
   name (old entries hold stale ids), and the saved id self-heals. */
let presenceRegistry = {};
let presenceFetchedAt = 0;
async function fetchPresenceRegistry(force) {
  if (!force && Date.now() - presenceFetchedAt < 10000) return presenceRegistry;
  try {
    await ensureAuth();
    const snap = await FB.getDoc(FB.doc(db, "ludorooms", "__presence__"));
    presenceRegistry = (snap.exists() && snap.data().map) || {};
    presenceFetchedAt = Date.now();
    /* self-heal saved ids by name */
    const list = loadFriends(); let changed = false;
    Object.keys(presenceRegistry).forEach(pid => {
      const e = presenceRegistry[pid];
      if (!e || !e.name || pid === myUid) return;
      const f = list.find(x => x.name === e.name && x.uid !== pid);
      if (f && Date.now() - (e.at || 0) < 90000) { f.uid = pid; f.at = Date.now(); changed = true; }
    });
    if (changed) storeFriends(list);
  } catch (e) {}
  return presenceRegistry;
}
async function friendOnline(friend) {
  const uid = typeof friend === "string" ? friend : friend.uid;
  const name = typeof friend === "string" ? "" : friend.name;
  const reg = await fetchPresenceRegistry(false);
  const now = Date.now();
  if (reg[uid] && now - (reg[uid].at || 0) < 90000) return true;
  const byName = Object.keys(reg).some(pid =>
    reg[pid] && reg[pid].name === name && now - (reg[pid].at || 0) < 90000);
  if (byName) return true;
  /* legacy per-user doc fallback */
  try {
    const snap = await FB.getDoc(FB.doc(db, "ludorooms", "presence_" + uid));
    return snap.exists() && now - (snap.data().at || 0) < 90000;
  } catch (e) { return false; }
}
function friendsHTML(container) {
  const list = loadFriends();
  container.innerHTML = "";
  const h = document.createElement("h3");
  h.textContent = "👥 সেভ করা বন্ধু";
  container.appendChild(h);
  if (!list.length) {
    const d = document.createElement("div");
    d.className = "v141-none";
    d.textContent = "কারো সাথে একবার খেললেই তার নাম এখানে সেভ হয়ে থাকবে — পরে কোড ছাড়াই ডাকতে পারবেন।";
    container.appendChild(d);
    onlinePlayersHTML(container);
    return;
  }
  list.forEach(f => {
    const row = document.createElement("div"); row.className = "v141-friend";
    const dot = document.createElement("span");
    dot.className = "v143-presence-dot"; dot.title = "অফলাইন";
    const chk = document.createElement("input");
    chk.type = "checkbox"; chk.className = "v143-check"; chk.dataset.uid = f.uid;
    chk.title = "সিলেক্ট করুন";
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = f.name;
    const call = document.createElement("button");
    call.type = "button"; call.className = "v141-call"; call.textContent = "🎲 ডাকুন";
    call.addEventListener("click", () => inviteFriend(f, call));
    const del = document.createElement("button");
    del.type = "button"; del.className = "v141-del"; del.textContent = "🗑";
    del.title = "মুছে ফেলুন";
    del.addEventListener("click", () => {
      storeFriends(loadFriends().filter(x => x.uid !== f.uid));
      renderFriends();
    });
    row.appendChild(chk); row.appendChild(dot); row.appendChild(nm); row.appendChild(call); row.appendChild(del);
    container.appendChild(row);
    friendOnline(f).then(on => {
      dot.classList.toggle("on", !!on);
      dot.title = on ? "অনলাইন" : "অফলাইন";
    });
  });
  const selBtn = document.createElement("button");
  selBtn.type = "button"; selBtn.className = "v137-big";
  selBtn.style.height = "44px"; selBtn.style.fontSize = "15px";
  selBtn.textContent = "🎲 সিলেক্ট করা বন্ধুদের ডাকুন";
  selBtn.addEventListener("click", () => inviteSelected(container));
  container.appendChild(selBtn);
  onlinePlayersHTML(container);
}
function inviteSelected(container) {
  const uids = Array.from(container.querySelectorAll(".v143-check:checked"))
    .map(c => c.dataset.uid).slice(0, 3);
  const list = loadFriends().filter(f => uids.includes(f.uid));
  if (!list.length) { toast("আগে বন্ধু সিলেক্ট করুন (নামের পাশের বাক্সে টিক দিন)"); return; }
  inviteFriends(list, null);
}
/* V171: all online players (app + internet), search, message, add friend */
async function sendDirectMessage(friend){
  if(!readName()){ toast("আগে নাম দিয়ে লগইন সেভ করুন"); return; }
  const text=(prompt(friend.name+"-কে মেসেজ / কোড / লিংক লিখুন","")||"").trim().slice(0,300);
  if(!text) return;
  try{
    await ensureAuth();
    const entry={id:myUid+"-m-"+Date.now(),type:"message",fromUid:myUid,fromName:myName,text:text,at:Date.now()};
    await FB.setDoc(FB.doc(db,"ludorooms","inbox_"+friend.uid),{invites:FB.arrayUnion(entry)},{merge:true});
    await FB.setDoc(FB.doc(db,"ludorooms","inbox_name_"+encodeURIComponent(friend.name)),{invites:FB.arrayUnion(entry)},{merge:true});
    saveFriendsFromRoom([{uid:myUid},{uid:friend.uid,name:friend.name}]);
    toast("✅ "+friend.name+"-কে মেসেজ পাঠানো হয়েছে");
  }catch(e){ toast("মেসেজ যায়নি — ইন্টারনেট দেখুন"); }
}
function onlinePlayersHTML(container){
  const now=Date.now();
  const merged={};
  Object.keys(presenceRegistry||{}).forEach(pid=>{const e=presenceRegistry[pid]||{};
    if(e.name) merged[pid]={uid:pid,name:e.name,at:e.at||0};});
  ((lobbyData&&lobbyData.chat)||[]).forEach(c=>{ if(c&&c.pid&&c.name&&now-(c.at||0)<600000&&!merged[c.pid])
    merged[c.pid]={uid:c.pid,name:c.name,at:c.at}; });
  const all=Object.values(merged)
    .filter(p=>p.name && p.uid!==myUid && now-p.at<600000)
    .sort((a,b)=>a.name.localeCompare(b.name));
  const box=document.createElement("div"); box.className="v141-friends";
  const h=document.createElement("h3"); h.textContent="🟢 অনলাইন প্লেয়ার ("+all.length+") — সবাইকে মেসেজ/ডাকুন";
  box.appendChild(h);
  const search=document.createElement("input");
  search.placeholder="🔍 নাম সার্চ করুন"; search.maxLength=30;
  search.style.cssText="width:100%;height:40px;border:1.5px solid #c9d6ea;border-radius:10px;padding:0 10px;font-size:15px;box-sizing:border-box;margin:6px 0";
  box.appendChild(search);
  const listBox=document.createElement("div"); box.appendChild(listBox);
  const draw=()=>{
    const q=(search.value||"").trim().toLowerCase(); listBox.innerHTML="";
    const rows=all.filter(p=>!q||p.name.toLowerCase().includes(q));
    if(!rows.length){const d=document.createElement("div");d.className="v141-none";
      d.textContent=q?"এই নামে অনলাইন প্লেয়ার পাওয়া যায়নি।":"এখন কেউ অনলাইনে নেই — ইন্টারনেট চালু থাকলে এখানে দেখা যাবে।";
      listBox.appendChild(d);return;}
    rows.forEach(p=>{
      const row=document.createElement("div"); row.className="v141-friend";
      const dot=document.createElement("span"); dot.className="v143-presence-dot on";
      const nm=document.createElement("span"); nm.className="nm"; nm.textContent=p.name;
      const mb=document.createElement("button"); mb.type="button"; mb.className="v141-call";
      mb.style.background="linear-gradient(135deg,#2f8cff,#1769cf)"; mb.textContent="💬";
      mb.title="মেসেজ পাঠান"; mb.addEventListener("click",()=>sendDirectMessage(p));
      const add=document.createElement("button"); add.type="button"; add.className="v141-call";
      add.textContent="➕ বন্ধু"; add.addEventListener("click",()=>{
        saveFriendsFromRoom([{uid:myUid},{uid:p.uid,name:p.name}]); renderFriends();
        toast("✅ "+p.name+" বন্ধু হিসেবে সেভ হয়েছে");});
      const call=document.createElement("button"); call.type="button"; call.className="v141-call";
      call.textContent="🎲 ডাকুন"; call.addEventListener("click",()=>inviteFriend(p,call));
      row.appendChild(dot);row.appendChild(nm);row.appendChild(mb);row.appendChild(add);row.appendChild(call);
      listBox.appendChild(row);
    });
  };
  search.addEventListener("input",draw); draw();
  container.appendChild(box);
}
function renderFriends() {
  const home = $("v141-friends-home");
  if (home) friendsHTML(home);
  const panel = $("v141-friends-panel");
  if (panel) friendsHTML(panel);
}
/* Invite without code: reuse my waiting room or create one, then drop
   the invite into the friend's inbox doc (ludorooms rules already allow). */
async function inviteFriend(friend, btn) { return inviteFriends([friend], btn); }
async function inviteFriends(friends, btn) {
  if (!getMyName()) {
    toast("আগে আপনার নাম লিখুন, তারপর ডাকুন");
    window.openFriendLudo();
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "ডাকা হচ্ছে…"; }
  try {
    await ensureAuth();
    /* V143: room size = invited + host, so auto-start fires when all accept. */
    createCount = Math.min(4, friends.length + 1);
    document.querySelectorAll(".v137-count").forEach(x =>
      x.classList.toggle("sel", Number(x.dataset.n) === createCount));
    silentInvite = true;
    let code = (roomCode && roomData && roomData.status === "waiting") ? roomCode : null;
    if (!code) {
      code = await createRoom();
      if (!code) throw new Error("রুম তৈরি হয়নি");
    } else if ((roomData.maxPlayers || 4) !== createCount) {
      await FB.updateDoc(FB.doc(db, "ludorooms", code), { maxPlayers: createCount });
    }
    /* V144: resolve each friend's CURRENT player id from the presence
       registry by name (saved id may be stale), then send silently. */
    const reg = await fetchPresenceRegistry(true);
    for (const friend of friends) {
      let targetId = friend.uid;
      const fresh = Object.keys(reg).find(pid =>
        reg[pid] && reg[pid].name === friend.name &&
        Date.now() - (reg[pid].at || 0) < 90000);
      if (fresh) targetId = fresh;
      const entry = { fromName: myName, fromUid: myUid, code, at: Date.now(),
                      id: myUid + "-" + Date.now() + "-" + targetId };
      await FB.setDoc(FB.doc(db, "ludorooms", "inbox_" + targetId),
        { invites: FB.arrayUnion(entry) }, { merge: true });
      /* V145: name-addressed copy — reaches the friend even if their
         saved player id is stale (the old invite-never-arrives bug). */
      try {
        await FB.setDoc(FB.doc(db, "ludorooms", "inbox_name_" + encodeURIComponent(friend.name)),
          { invites: FB.arrayUnion(entry) }, { merge: true });
      } catch (e) {}
      if (targetId !== friend.uid) {
        const list = loadFriends();
        const f2 = list.find(x => x.name === friend.name);
        if (f2) { f2.uid = targetId; f2.at = Date.now(); storeFriends(list); }
      }
    }
    if (btn) btn.textContent = "ডাকা হয়েছে ✓";
    /* V144: NO code screen — stay on current page, small toast only.
       Host auto-enters board when invitee accepts / game starts
       (listenRoom handles status playing). */
    /* V145 fallback channel: lobby message with join button, so the
       invite is visible even if an inbox doc is missed. */
    try {
      const le = { name: myName, pid: myUid, at: Date.now(),
        id: myUid + "-" + Date.now() + "-inv",
        text: "🎲 " + friends.map(f => f.name).join(", ") +
          "-কে খেলায় ডাকছি — কোড " + code + " " + SHARE_BASE + "?room=" + code };
      await FB.setDoc(FB.doc(db, "ludorooms", LOBBY_ID),
        { chat: FB.arrayUnion(le) }, { merge: true });
    } catch (e) {}
    toast("📨 " + friends.map(f => f.name).join(", ") + "-কে ডাক পাঠানো হয়েছে");
    setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = "🎲 ডাকুন"; } }, 2500);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "🎲 ডাকুন"; }
    toast("ডাকা যায়নি: " + (e.message || e.code || e));
  }
}
/* Presence heartbeat (~30s) + inbox polling ride along with the lobby. */
let presenceTimer = null;
async function heartbeat() {
  try {
    await ensureAuth();
    const entry = { name: getMyName() || "", at: Date.now() };
    /* V172: own small doc first — if this lands we ARE online even if
       the shared registry doc is bloated/failing. */
    await writeRetry(() => FB.setDoc(FB.doc(db, "ludorooms", "presence_" + myUid), entry, { merge: true }));
    stOnline = true; stErr = ""; renderStatus();
    try {
      /* Registry: prune stale entries so the doc never bloats to the
         1MB limit (which silently breaks every presence write). */
      const snap = await FB.getDoc(FB.doc(db, "ludorooms", "__presence__"));
      const old = (snap.exists() && snap.data().map) || {};
      const now = Date.now(); const clean = {};
      Object.keys(old).forEach(pid => {
        const e = old[pid];
        if (e && e.name && now - (e.at || 0) < 600000)
          clean[String(pid).slice(0,40)] = { name: String(e.name).slice(0,30), at: Number(e.at) || 0 };
      });
      const keys = Object.keys(clean).sort((a,b) => clean[b].at - clean[a].at).slice(0, 200);
      Object.keys(clean).forEach(k => { if (!keys.includes(k)) delete clean[k]; });
      clean[myUid] = entry;
      await FB.setDoc(FB.doc(db, "ludorooms", "__presence__"), { map: clean });
      presenceRegistry = clean; presenceFetchedAt = now;
    } catch (e) { /* own doc already proves online */ }
  } catch (e) {
    stOnline = false; stErr = (e && e.code) || "write-failed"; renderStatus();
  }
}
function startPresence() {
  if (presenceTimer) return;
  heartbeat();
  presenceTimer = setInterval(heartbeat, 30000);
}
let pendingInvite = null;
function dismissedInvites() {
  try { return JSON.parse(localStorage.getItem("eLudu_dismissed_invites") || "[]"); }
  catch (e) { return []; }
}
function dismissInvite(id) {
  const list = dismissedInvites(); list.push(id);
  try { localStorage.setItem("eLudu_dismissed_invites", JSON.stringify(list.slice(-50))); } catch (e) {}
}
async function checkInbox() {
  if (!myUid || !db) return;
  try {
    /* V145: id inbox + name inbox (stale-id proof). */
    const boxes = ["inbox_" + myUid];
    if (getMyName()) boxes.push("inbox_name_" + encodeURIComponent(getMyName()));
    let all = [];
    for (const b of boxes) {
      try {
        const snap = await FB.getDoc(FB.doc(db, "ludorooms", b));
        if (snap.exists()) all = all.concat(snap.data().invites || []);
      } catch (e) {}
    }
    if (!all.length) return;
    const dismissed = dismissedInvites();
    const msgs=all.filter(i=>i&&i.type==="message"&&i.fromUid!==myUid&&!dismissed.includes(i.id)&&Date.now()-(i.at||0)<86400000);
    if(msgs.length){ const m=msgs[msgs.length-1]; dismissInvite(m.id);
      saveFriendsFromRoom([{uid:myUid},{uid:m.fromUid,name:m.fromName}]);
      toast("💬 "+m.fromName+": "+m.text);
      try{ if(typeof playGameSound==="function") playGameSound("safe",0.9);}catch(e){}
      try{ if(navigator.vibrate) navigator.vibrate([120,60,120]);}catch(e){}
    }
    const fresh = all.filter(i =>
      i && i.code && i.type!=="message" && i.fromUid !== myUid && !dismissed.includes(i.id) &&
      Date.now() - (i.at || 0) < 30 * 60 * 1000);
    if (!fresh.length || pendingInvite) return;
    pendingInvite = fresh[fresh.length - 1];
    /* Inviter becomes a saved friend too. */
    saveFriendsFromRoom([{ uid: myUid }, { uid: pendingInvite.fromUid, name: pendingInvite.fromName }]);
    $("v141-invite-text").textContent =
      "🎲 " + pendingInvite.fromName + " আপনাকে খেলায় ডাকছে। জয়েন করবেন?";
    inviteBox.style.display = "flex";
    updateBadge();
    /* V142: invite confirm pops over home/local game with a sound. */
    try { if (typeof playGameSound === "function") playGameSound("safe", 0.9); } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) {}
  } catch (e) {}
}

/* ---------- V140 global lobby (always on with internet) ---------- */
function onLobbyData(data) {
  lobbyData = data || { chat: [] };
  /* V143: a saved friend seen in lobby with a new player id -> update. */
  (lobbyData.chat || []).forEach(c => {
    if (c && c.pid && c.name && c.pid !== myUid) {
      const f = loadFriends().find(x => x.name === c.name && x.uid !== c.pid);
      if (f) saveFriendsFromRoom([{ uid: myUid }, { uid: c.pid, name: c.name }]);
    }
  });
  if (chatMode === "lobby") renderChat(); else updateBadge();
  /* keep lobby capped at ~50 messages */
  const arr = lobbyData.chat || [];
  if (arr.length > 80 && db) {
    FB.updateDoc(FB.doc(db, "ludorooms", LOBBY_ID), { chat: arr.slice(-50) }).catch(() => {});
  }
}
async function startLobby() {
  if (lobbyStarted) return;
  lobbyStarted = true;
  try {
    await ensureAuth();
    const ref = FB.doc(db, "ludorooms", LOBBY_ID);
    const snap = await FB.getDoc(ref);
    if (!snap.exists()) {
      await FB.setDoc(ref, { chat: [], createdAt: FB.serverTimestamp() });
    } else {
      onLobbyData(snap.data());
      seenLobbyCount = ((snap.data() && snap.data().chat) || []).length;
      updateBadge();
    }
    lobbyUnsub = FB.onSnapshot(ref, s => { if (s.exists()) onLobbyData(s.data()); },
      err => {
        console.warn("[v140] lobby listener error, polling fallback", err);
        setTimeout(() => { lobbyStarted = false; startLobby(); }, 3000);
      });
    startPresence(); /* V141 */
    checkInbox();
    lobbyPoll = setInterval(async () => {
      if (!db) return;
      try {
        const s = await FB.getDoc(FB.doc(db, "ludorooms", LOBBY_ID));
        if (s.exists()) onLobbyData(s.data());
      } catch (e) {}
      checkInbox(); /* V141: code-free invites */
    }, 5000);
  } catch (e) {
    lobbyStarted = false;
    console.warn("[v140] lobby start failed", e);
  }
}
async function sendLobby(text) {
  if (!getMyName()) {
    renderMsgTop();
    const inp = $("v140-name-input");
    if (inp) inp.focus();
    return false;
  }
  await ensureAuth();
  const entry = { name: myName, text, at: Date.now(), pid: myUid, id: myUid + "-" + Date.now() + "-" + Math.floor(Math.random() * 1e6) };
  if (!lobbyData) lobbyData = { chat: [] };
  lobbyData.chat = (lobbyData.chat || []).concat([entry]);
  seenLobbyCount = lobbyData.chat.length;
  renderChat();
  await writeRetry(async () => {
    try {
      await FB.updateDoc(FB.doc(db, "ludorooms", LOBBY_ID), { chat: FB.arrayUnion(entry) });
    } catch (e) {
      if (e && /permission|unauthenticated/.test(e.code || "")) throw e;
      /* V173 invalid-argument: lobby doc bloated or holds legacy
         entries Firestore rejects on rewrite. Rewrite ONLY sanitized
         plain entries, capped at 30 — drops whatever was invalid. */
      const cur = ((lobbyData && lobbyData.chat) || []).map(cleanChatEntry).filter(Boolean).slice(-30);
      if (!cur.some(c => c.id === entry.id)) cur.push(entry);
      try { await FB.setDoc(FB.doc(db, "ludorooms", LOBBY_ID), { chat: cur }); }
      catch (e2) { await FB.setDoc(FB.doc(db, "ludorooms", LOBBY_ID), { chat: [entry] }); }
      lobbyData = { chat: cur };
    }
  });
  stOnline = true; stErr = ""; renderStatus();
  return true;
}

function onRoomData(data) {
  const prevPlayers = knownPlayerUids;
  roomData = data;
  const players = roomData.players || [];
  const me = players.find(p => p.uid === myUid);
  if (me) myColor = me.color;
  /* V139: tell remaining players when someone leaves. */
  if (prevPlayers) {
    prevPlayers.forEach(old => {
      if (old.uid !== myUid && !players.find(p => p.uid === old.uid) &&
          typeof updateLog === "function") {
        updateLog("❌ " + old.name + " খেলা ছেড়ে বের হয়ে গেছে");
      }
    });
  }
  /* V143: I was removed by admin. */
  if (prevPlayers && prevPlayers.find(p => p.uid === myUid) && !me && roomCode) {
    knownPlayerUids = null;
    if (unsubRoom) { unsubRoom(); unsubRoom = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    roomCode = null; roomData = null; myColor = null; chatMode = "lobby"; gameStarted = false;
    window.v137OnlineActive = false;
    clearBoardRotation(); /* V145 */
    alert("আপনাকে খেলা থেকে বাদ দেওয়া হয়েছে");
    if (typeof window.openLudoHome === "function") window.openLudoHome();
    renderMsgTop();
    return;
  }
  knownPlayerUids = players.map(p => ({ uid: p.uid, name: p.name }));
  saveFriendsFromRoom(players); /* V141 */
  if (roomData.status === "waiting") {
    /* V144: silent invite -> no code screen for the host. */
    if (!silentInvite) { showRoom(); renderPlayers(); }
    /* V142: room full -> game starts by itself, no start button needed.
       Host starts at once; if host is gone, any player starts after 5s
       (transaction guards against double-start). */
    if (players.length >= 2 && players.length >= (roomData.maxPlayers || 4)) {
      if (roomData.hostUid === myUid) autoStart();
      else setTimeout(() => {
        if (roomData && roomData.status === "waiting" &&
            (roomData.players || []).length >= (roomData.maxPlayers || 4)) autoStart();
      }, 5000);
    } else if (players.length >= 2 && roomData.hostUid !== myUid) {
      /* V143: sender may never open/start (e.g. maxPlayers=4 chosen,
         only 2 joined). If host presence is stale, start without them
         waiting — code join must go straight into the game. */
      const codeAtJoin = roomCode;
      setTimeout(async () => {
        if (roomCode !== codeAtJoin || !roomData || roomData.status !== "waiting") return;
        if ((roomData.players || []).length < 2) return;
        const hostOn = await friendOnline(roomData.hostUid);
        if (!hostOn) autoStart(true);
      }, 8000);
    }
  }
  renderChat();
  if (chatBox.style.display === "flex" && chatMode === "room") renderMsgTop();
  if (roomData.status === "playing" && roomData.state) {
    silentInvite = false;
    const board = document.getElementById("game-wrapper");
    if (!gameStarted || (board && board.style.display === "none")) startOnlineGame();
    if (roomData.seq > lastSeenSeq && roomData.updatedBy !== myUid) {
      lastSeenSeq = roomData.seq;
      applyRemote(roomData.state);
    } else if (roomData.seq > lastSeenSeq) {
      lastSeenSeq = roomData.seq;
    }
  }
}
function listenRoom() {
  if (unsubRoom) unsubRoom();
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  const code = roomCode;
  unsubRoom = FB.onSnapshot(FB.doc(db, "ludorooms", code), snap => {
    if (code !== roomCode) return;
    if (!snap.exists()) { msg("রুমটি আর নেই"); return; }
    onRoomData(snap.data());
  }, err => {
    console.warn("[v139] listener error, polling fallback", err);
    setTimeout(() => { if (code === roomCode) listenRoom(); }, 2500);
  });
  /* V139: poll fallback — some WebViews stall the live listener, which
     made chat/state appear "sent but never arriving" on the other phone. */
  pollTimer = setInterval(async () => {
    if (code !== roomCode || !db) return;
    try {
      const snap = await FB.getDoc(FB.doc(db, "ludorooms", code));
      if (snap.exists() && code === roomCode) onRoomData(snap.data());
    } catch (e) {}
  }, 4000);
}

/* V145: rotate the board so MY court is bottom-left on my phone.
   Courts: blue BL(0) red TL(270) green TR(180) yellow BR(90). */
function applyBoardRotation() { clearBoardRotation(); } /* V146: never rotate */
function clearBoardRotation() {
  window.v145BoardRot = 0;
  [90, 180, 270].forEach(r => document.body.classList.remove("v145-rot-" + r));
}
function enterBoardWaiting(data) {
  applyBoardRotation(); /* V145 */
  wrap.style.display = "none";
  const setup = document.getElementById("standard-ludo-setup");
  if (setup) setup.style.display = "none";
  if (typeof window.openLudoHome === "function") window.openLudoHome();
  try {
    const players = (data && data.players) || (roomData && roomData.players) || [];
    if (players.length && typeof window.v137ApplySnapshot === "function") {
      applyingRemote = true;
      window.v137ApplySnapshot(window.v137FreshSnapshot(players));
      applyingRemote = false;
    }
  } catch (e) { applyingRemote = false; }
  if (typeof updateLog === "function")
    updateLog("❤️ রুমে ঢুকেছেন — সবাই জয়েন করলেই খেলা নিজে থেকে শুরু হবে");
}
function startOnlineGame() {
  applyBoardRotation(); /* V145 */
  gameStarted = true;
  window.v137OnlineActive = true;
  wrap.style.display = "none";
  const setup = document.getElementById("standard-ludo-setup");
  if (setup) setup.style.display = "none";
  const comp = document.getElementById("computer-setup");
  if (comp) comp.style.display = "none";
  if (typeof window.openLudoHome === "function") window.openLudoHome();
  if (roomData.state) applyRemote(roomData.state, true);
  if (typeof updateLog === "function") {
    const p = (roomData.players || []).find(x => x.uid === myUid);
    updateLog("❤️ ফ্রেন্ড খেলা শুরু! আপনার রং " + (p ? COLOR_BN[p.color] : ""));
  }
}
function applyRemote(stateJson, force) {
  try {
    const s = JSON.parse(stateJson);
    applyingRemote = true;
    if (typeof window.v137ApplySnapshot === "function") window.v137ApplySnapshot(s);
    lastSyncedHash = stateJson;
    applyingRemote = false;
    if (typeof updateLog === "function" && !force) {
      const cur = window.v137CurrentColor && window.v137CurrentColor();
      if (cur === myColor) updateLog("🎲 আপনার পালা — দান দিন");
    }
  } catch (e) { applyingRemote = false; }
}

/* Push my completed roll/move. Hash guard stops echoes and duplicates. */
window.v137OnlinePush = function () {
  if (!window.v137OnlineActive || !roomCode || applyingRemote) return;
  if (!roomData || roomData.status !== "playing") return;
  if (typeof window.v137Snapshot !== "function") return;
  let json;
  try { json = JSON.stringify(window.v137Snapshot()); } catch (e) { return; }
  if (json === lastSyncedHash) return;
  lastSyncedHash = json;
  const nextSeq = (roomData.seq || 0) + 1;
  lastSeenSeq = Math.max(lastSeenSeq, nextSeq);
  FB.updateDoc(FB.doc(db, "ludorooms", roomCode), {
    state: json, seq: nextSeq, updatedBy: myUid
  }).catch(e => console.warn("[v137] push failed", e));
};

async function createRoom() {
  if (!readName()) return;
  busy(true); msg("রুম তৈরি হচ্ছে…");
  try {
    await ensureAuth();
    let code = null;
    for (let i = 0; i < 8 && !code; i++) {
      const cand = String(Math.floor(100000 + Math.random() * 900000));
      const snap = await FB.getDoc(FB.doc(db, "ludorooms", cand));
      if (!snap.exists()) code = cand;
    }
    if (!code) throw new Error("কোড বানানো যাচ্ছে না, আবার চেষ্টা করুন");
    roomCode = code; myColor = "blue"; chatMode = "room"; gameStarted = false; autoStartRoom = null; lastSeenSeq = -1; lastSyncedHash = ""; knownPlayerUids = null; seenChatCount = 0;
    await FB.setDoc(FB.doc(db, "ludorooms", code), {
      createdAt: FB.serverTimestamp(), hostUid: myUid, maxPlayers: createCount,
      status: "waiting",
      players: [{ uid: myUid, name: myName, color: "blue" }],
      seq: 0, state: null, updatedBy: myUid, chat: []
    });
    listenRoom();
    msg(""); /* V145: no stuck "রুম তৈরি হচ্ছে…" behind the panel */
    if (silentInvite) wrap.style.display = "none";
    return code;
  } catch (e) {
    msg("রুম তৈরি হয়নি: " + (e.code === "permission-denied"
      ? "সার্ভার অনুমতি এখনো চালু হয়নি" : (e.message || e.code || e)));
  } finally { busy(false); }
  return null;
}

async function joinRoom(code) {
  if (!readName()) return;
  code = normalizeDigits(code).replace(/\D/g, ""); /* V145 */
  if (code.length !== 6) { msg("৬ সংখ্যার কোড দিন"); return; }
  busy(true); msg("জয়েন হচ্ছে…");
  try {
    await ensureAuth();
    const ref = FB.doc(db, "ludorooms", code);
    const snap = await FB.getDoc(ref);
    if (!snap.exists()) { msg("এই কোডের রুম পাওয়া যায়নি"); return; }
    const data = snap.data();
    const players = data.players || [];
    let already = players.find(p => p.uid === myUid);
    /* V139: browser guests can get a fresh anonymous uid on reload;
       same name = same player, adopt the seat so play can continue. */
    if (!already) {
      const byName = players.find(p => p.name === myName);
      if (byName) {
        byName.uid = myUid;
        await FB.updateDoc(ref, { players });
        already = byName;
      }
    }
    if (!already) {
      if (players.length >= 4) { msg("রুম পূর্ণ হয়ে গেছে"); return; }
      if (data.status === "waiting" && players.length >= (data.maxPlayers || 4)) { msg("রুম পূর্ণ হয়ে গেছে"); return; }
      const used = players.map(p => p.color);
      /* V143: mid-game add — any free colour. */
      const color = (data.status === "playing"
        ? ["blue", "red", "green", "yellow"]
        : colorsFor(data.maxPlayers || 4)).find(c => !used.includes(c));
      if (!color) { msg("রুম পূর্ণ হয়ে গেছে"); return; }
      players.push({ uid: myUid, name: myName, color });
      const patch = { players };
      if (data.status === "playing" && data.state) {
        try {
          const s = JSON.parse(data.state);
          if (!s.activePlayers.includes(color)) s.activePlayers.push(color);
          s.playerNames = s.playerNames || {}; s.playerNames[color] = myName;
          s.tokens[color] = [0, 1, 2, 3].map(id => ({ id, pos: -1, loopBack: false }));
          patch.state = JSON.stringify(s);
          patch.seq = (data.seq || 0) + 1; patch.updatedBy = myUid;
          patch.chat = FB.arrayUnion({ name: "📢", text: "➕ " + myName + " খেলায় যোগ দিয়েছে", at: Date.now(), sys: true, id: myUid + "-" + Date.now() });
        } catch (e) {}
      }
      await FB.updateDoc(ref, patch);
      myColor = color;
    } else {
      myColor = already.color;
    }
    roomCode = code; chatMode = "room"; gameStarted = false; autoStartRoom = null; lastSeenSeq = -1; lastSyncedHash = ""; knownPlayerUids = null; seenChatCount = 0;
    listenRoom();
    /* V143: code + OK = straight onto the board, no waiting for the
       sender to open/start. Board shows waiting state until start. */
    if (data.status === "waiting") enterBoardWaiting(data);
  } catch (e) {
    msg("জয়েন হয়নি: " + (e.code === "permission-denied"
      ? "সার্ভার অনুমতি এখনো চালু হয়নি" : (e.message || e.code || e)));
  } finally { busy(false); }
}

async function autoStart(force) {
  if (!roomCode || autoStartRoom === roomCode) return;
  autoStartRoom = roomCode;
  const code = roomCode;
  try {
    await FB.runTransaction(db, async tx => {
      const ref = FB.doc(db, "ludorooms", code);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const d = snap.data();
      const players = d.players || [];
      if (d.status !== "waiting" || players.length < 2 ||
          (!force && players.length < (d.maxPlayers || 4))) return;
      const json = JSON.stringify(window.v137FreshSnapshot(players));
      tx.update(ref, { status: "playing", state: json,
        seq: (d.seq || 0) + 1, updatedBy: myUid });
    });
  } catch (e) { console.warn("[v142] auto-start failed", e); autoStartRoom = null; }
}
async function hostStart() {
  if (!roomData || roomData.hostUid !== myUid) return;
  const players = roomData.players || [];
  if (players.length < 2) return;
  try {
    const fresh = window.v137FreshSnapshot(players);
    const json = JSON.stringify(fresh);
    lastSyncedHash = json; lastSeenSeq = (roomData.seq || 0) + 1;
    await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), {
      status: "playing", state: json,
      seq: (roomData.seq || 0) + 1, updatedBy: myUid
    });
    roomData = { ...roomData, status: "playing", state: json };
    startOnlineGame();
  } catch (e) { msg("খেলা শুরু হয়নি: " + (e.message || e.code || e)); }
}

async function leaveRoom() {
  try {
    if (roomCode && roomData) {
      const players = (roomData.players || []).filter(p => p.uid !== myUid);
      const patch = {
        players,
        chat: FB.arrayUnion({ name: "📢", text: "❌ " + (myName || "একজন") + " খেলা ছেড়ে বের হয়ে গেছে", at: Date.now(), sys: true, id: myUid + "-" + Date.now() })
      };
      if (roomData.hostUid === myUid && players.length) patch.hostUid = players[0].uid;
      /* If it was my turn, hand the turn to the next player. */
      if (roomData.status === "playing" && roomData.state && players.length) {
        try {
          const s = JSON.parse(roomData.state);
          if (Array.isArray(s.activePlayers) && s.activePlayers[s.currentPlayerIndex] === myColor) {
            s.currentPlayerIndex = (s.currentPlayerIndex + 1) % s.activePlayers.length;
            s.hasRolled = false;
            patch.state = JSON.stringify(s);
            patch.seq = (roomData.seq || 0) + 1;
            patch.updatedBy = myUid;
          }
        } catch (e) {}
      }
      await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), patch);
    }
  } catch (e) {}
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  roomCode = null; roomData = null; myColor = null; chatMode = "lobby"; gameStarted = false; autoStartRoom = null;
  knownPlayerUids = null; seenChatCount = 0;
  window.v137OnlineActive = false;
  clearBoardRotation(); /* V145 */
  chatBox.style.display = "none"; renderMsgTop();
  $("v137-room-view").style.display = "none";
  $("v137-home-view").style.display = "block";
  msg("");
}

/* ---------- wiring ---------- */
document.querySelectorAll(".v137-count").forEach(b => {
  b.addEventListener("click", () => {
    createCount = Number(b.dataset.n);
    document.querySelectorAll(".v137-count").forEach(x => x.classList.toggle("sel", x === b));
  });
});
$("v137-create").addEventListener("click", createRoom);
const v171sp=$("v171-save-profile");
if(v171sp) v171sp.addEventListener("click",()=>{ if(readName()){ msg(""); toast("✅ লগইন সেভ হয়েছে: "+myName); heartbeat(); } });
$("v137-join").addEventListener("click", () => joinRoom($("v137-join-code").value));
$("v137-start").addEventListener("click", hostStart);
async function confirmLeave() {
  if (!roomCode) return true;
  return askConfirm("খেলা ছেড়ে বের হয়ে যাবেন?");
}
$("v137-leave").addEventListener("click", async () => {
  if (await confirmLeave()) { await leaveRoom(); wrap.style.display = "none"; }
});
$("v141-invite-join").addEventListener("click", () => {
  const inv = pendingInvite; pendingInvite = null;
  inviteBox.style.display = "none"; updateBadge();
  if (!inv) return;
  dismissInvite(inv.id);
  joinFromMessage(inv.code);
});
$("v141-invite-later").addEventListener("click", () => {
  if (pendingInvite) dismissInvite(pendingInvite.id);
  pendingInvite = null;
  inviteBox.style.display = "none"; updateBadge();
});
$("v139-confirm-ok").addEventListener("click", () => closeConfirm(true));
$("v139-confirm-cancel").addEventListener("click", () => closeConfirm(false));
/* V139: back button inside a joined room/game asks first. */
(function guardBack() {
  const orig = window.v03GoBack;
  if (typeof orig !== "function") return;
  window.v03GoBack = async function () {
    if (roomCode) {
      if (!(await confirmLeave())) return;
      await leaveRoom();
    }
    orig();
  };
})();
$("v137-close").addEventListener("click", () => { wrap.style.display = "none"; });
$("v137-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(shareLink()); msg("লিংক কপি হয়েছে ✓"); }
  catch (e) { msg("কপি হয়নি — লিংকটা চেপে ধরে কপি করুন"); }
  $("v137-msg").style.color = "#128a3e";
});
async function shareRoom() {
  const text = "e-LUDU ফ্রেন্ড খেলায় জয়েন করুন! রুম কোড: " + roomCode + "\n" + shareLink();
  /* V138: Android share sheet (WhatsApp/Messenger/…) via native bridge. */
  try {
    if (window.AndroidBridge && window.AndroidBridge.shareText) {
      window.AndroidBridge.shareText(text); return;
    }
  } catch (e) {}
  if (navigator.share) { try { await navigator.share({ title: "e-LUDU ফ্রেন্ড", text }); return; } catch (e) {} }
  try { await navigator.clipboard.writeText(text); msg("শেয়ার লেখা কপি হয়েছে ✓"); } catch (e) {}
}
$("v137-share").addEventListener("click", shareRoom);
$("v138-friend-x").addEventListener("click", async () => {
  if (roomCode) {
    if (!(await confirmLeave())) return;
    await leaveRoom();
  }
  wrap.style.display = "none";
});
$("v138-chat-x").addEventListener("click", () => { chatBox.style.display = "none"; });
chatBtn.addEventListener("click", () => {
  chatBox.style.display = chatBox.style.display === "flex" ? "none" : "flex";
  if (chatBox.style.display === "flex") {
    startLobby();
    renderStatus(); /* V145 */
    heartbeat().then(()=>fetchPresenceRegistry(true)).then(() => renderFriends()).catch(() => {});
    renderMsgTop(); renderChat();
  }
});
$("v173-to-all").addEventListener("click",()=>{msgTarget="all";
  $("v173-to-all").classList.add("sel");$("v173-to-friends").classList.remove("sel");});
$("v173-to-friends").addEventListener("click",()=>{msgTarget="friends";
  $("v173-to-friends").classList.add("sel");$("v173-to-all").classList.remove("sel");
  toast("উপরে বন্ধুর নামের পাশের বাক্সে টিক দিয়ে মেসেজ পাঠান");});
$("v137-chat-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const input = $("v137-chat-input");
  const text = (input.value || "").trim().slice(0, 200);
  if (!text) return;
  if ((chatMode === "lobby" || !roomCode) && msgTarget === "friends") {
    const uids = Array.from(document.querySelectorAll(".v143-check:checked")).map(c=>c.dataset.uid);
    const list = loadFriends().filter(f=>uids.includes(f.uid));
    if (!list.length) { toast("আগে বন্ধুর নামের পাশের বাক্সে টিক দিন"); return; }
    if (!getMyName()) { toast("আগে নাম সেভ করুন"); return; }
    input.value = "";
    try {
      await ensureAuth();
      for (const friend of list) {
        const entry={id:myUid+"-m-"+Date.now()+"-"+friend.uid,type:"message",fromUid:myUid,fromName:getMyName(),text:text,at:Date.now()};
        await writeRetry(()=>FB.setDoc(FB.doc(db,"ludorooms","inbox_"+friend.uid),{invites:FB.arrayUnion(entry)},{merge:true}));
        try{ await FB.setDoc(FB.doc(db,"ludorooms","inbox_name_"+encodeURIComponent(friend.name)),{invites:FB.arrayUnion(entry)},{merge:true}); }catch(e){}
      }
      toast("✅ মার্ক করা "+list.length+" বন্ধুকে মেসেজ পাঠানো হয়েছে");
    } catch(e){ input.value=text; toast("মেসেজ যায়নি ("+((e&&e.code)||"error")+") — আবার পাঠান"); }
    return;
  }
  if (chatMode === "lobby" || !roomCode) {
    input.value = "";
    try {
      const ok = await sendLobby(text);
      if (!ok) input.value = text;
    } catch (e) {
      console.warn("[v140] lobby send failed", e);
      const list = $("v137-chat-list");
      const d = document.createElement("div");
      d.className = "v137-msg-line"; d.style.color = "#c62828";
      d.textContent = "⚠️ মেসেজ যায়নি (" + ((e && e.code) || "error") + ") — আবার পাঠান";
      list.appendChild(d); list.scrollTop = list.scrollHeight;
    }
    return;
  }
  input.value = "";
  try { await ensureAuth(); } catch (e) { input.value = text; }
  const entry = { name: getMyName() || "খেলোয়াড়", text, at: Date.now(), pid: myUid, id: myUid + "-" + Date.now() + "-" + Math.floor(Math.random() * 1e6) };
  /* Optimistic: show instantly, server copy replaces it via listener. */
  if (roomData) { roomData.chat = (roomData.chat || []).concat([entry]); seenChatCount = roomData.chat.length; renderChat(); }
  try {
    await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), { chat: FB.arrayUnion(entry) });
    stOnline = true; renderStatus();
  } catch (e) {
    console.warn("[v139] chat failed", e);
    input.value = text; /* V145: give the message back to resend */
    const list = $("v137-chat-list");
    const d = document.createElement("div");
    d.className = "v137-msg-line"; d.style.color = "#c62828";
    d.textContent = "⚠️ মেসেজ যায়নি — ইন্টারনেট দেখে আবার পাঠান";
    list.appendChild(d); list.scrollTop = list.scrollHeight;
  }
});

window.openFriendLudo = function () {
  try { $("v137-name").value = localStorage.getItem("eLudu_friend_name") || "";
    if($("v171-phone")) $("v171-phone").value = localStorage.getItem("eB_profile_phone") || "";
    if($("v171-address")) $("v171-address").value = localStorage.getItem("eB_profile_address") || "";
    localStorage.setItem("eLudu_notify","1");
  } catch (e) {}
  if(!getMyName()) setTimeout(()=>{const n=$("v137-name"); if(n)n.focus(); msg("আগে নাম দিয়ে লগইন সেভ করুন");},80);
  if (!roomCode) {
    $("v137-room-view").style.display = "none";
    $("v137-home-view").style.display = "block";
  }
  msg("");
  renderFriends(); /* V141 */
  wrap.style.display = "flex";
};

/* V140: lobby message stays on whenever internet is available —
   start quietly after load so new messages badge the 💬 button
   even on home / local game screens. */
setTimeout(() => { if (navigator.onLine !== false) { startLobby(); startPresence(); } }, 1500);
/* V145: presence + inbox run on their OWN loop with retry. Before,
   they rode on the lobby: if lobby start failed once, the green dot
   and ডাকুন invites silently never worked all session. */
let v145LoopStarted = false;
function startOnlineLoop() {
  if (v145LoopStarted) return;
  v145LoopStarted = true;
  const tick = async () => {
    if (navigator.onLine === false) { stNet = false; renderStatus(); return; }
    stNet = true;
    try {
      await ensureAuth();
      await heartbeat();
      await checkInbox();
      if (wrap.style.display === "flex" || chatBox.style.display === "flex") {
        await fetchPresenceRegistry(true);
        renderFriends();
      }
      renderStatus();
    } catch (e) { stOnline = false; renderStatus(); }
  };
  setTimeout(tick, 1000);
  setInterval(tick, 6000);
}
startOnlineLoop();
renderStatus();
/* V143: refresh presence dots every 15s while friend modal/panel open. */
setInterval(async () => {
  if (wrap.style.display === "flex" || chatBox.style.display === "flex") {
    await fetchPresenceRegistry(true);
    renderFriends();
  }
}, 15000);
window.addEventListener("online", () => startLobby());

/* Browser guest link: ?room=CODE opens the friend modal prefilled. */
try {
  const roomParam = new URLSearchParams(location.search).get("room");
  if (roomParam && /^\d{6}$/.test(roomParam)) {
    window.v137GuestRoom = roomParam;
    const open = () => {
      window.openFriendLudo();
      $("v137-join-code").value = roomParam;
      let saved = "";
      try { saved = localStorage.getItem("eLudu_friend_name") || ""; } catch (e) {}
      if (saved) { joinRoom(roomParam); return; }
      msg("নাম লিখে ‘কোড দিয়ে জয়েন’ চাপুন");
      $("v137-msg").style.color = "#1769cf";
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(open, 400));
    else setTimeout(open, 400);
  }
} catch (e) {}

/* ===== V146: single bottom dice + notification bridge ===== */
(function(){
  const diceWrap = document.createElement("div");
  diceWrap.id = "v146-dice"; diceWrap.setAttribute("data-no-translate", "1");
  diceWrap.innerHTML = '<div id="v146-dice-slot"></div><div id="v146-dice-name"></div>';
  document.body.appendChild(diceWrap);
  const homes = {}; let inSlot = null;
  ["blue","red","green","yellow"].forEach(c => {
    const el = document.getElementById("dice-" + c);
    if (el) homes[c] = { parent: el.parentNode, next: el.nextSibling };
  });
  function restore(c){
    const el = document.getElementById("dice-" + c), h = homes[c];
    if (el && h && el.parentNode !== h.parent) h.parent.insertBefore(el, h.next);
  }
  diceWrap.addEventListener("click", () => {
    try {
      const cur = (typeof activePlayers !== "undefined") && activePlayers[currentPlayerIndex];
      if (cur && typeof handleDiceClick === "function") handleDiceClick(cur);
    } catch(e){}
  });
  function notifyOn(){ try { return localStorage.getItem("eLudu_notify") !== "0"; } catch(e){ return true; } }
  let lastBridge = "";
  function syncBridge(){
    const key = (myUid || "") + "|" + (getMyName() || "") + "|" + notifyOn();
    const b = document.getElementById("v146-notify");
    if (b) b.textContent = notifyOn() ? "🔔 নোটিফিকেশন চালু" : "🔕 নোটিফিকেশন বন্ধ";
    if (key === lastBridge) return;
    lastBridge = key;
    try {
      if (window.AndroidBridge && AndroidBridge.setIdentity)
        AndroidBridge.setIdentity(myUid || getPlayerId(), getMyName() || "");
      if (window.AndroidBridge && AndroidBridge.setNotifyEnabled)
        AndroidBridge.setNotifyEnabled(notifyOn());
    } catch(e){}
  }
  const nb = document.getElementById("v146-notify");
  if (nb) nb.addEventListener("click", () => {
    try { localStorage.setItem("eLudu_notify", notifyOn() ? "0" : "1"); } catch(e){}
    syncBridge();
    toast(notifyOn() ? "🔔 নোটিফিকেশন চালু হয়েছে" : "🔕 নোটিফিকেশন বন্ধ হয়েছে");
  });
  setInterval(() => {
    try {
      const on = !!(window.v137OnlineActive && gameStarted);
      document.body.classList.toggle("v146-online", on);
      if (on) {
        const cur = activePlayers[currentPlayerIndex];
        if (cur && inSlot !== cur) {
          if (inSlot) restore(inSlot);
          const el = document.getElementById("dice-" + cur);
          if (el) { document.getElementById("v146-dice-slot").appendChild(el); inSlot = cur; }
        }
        diceWrap.style.borderColor = COLOR_HEX[cur] || "#3287df";
        diceWrap.style.background = "linear-gradient(180deg,#ffffff," + (COLOR_HEX[cur] || "#3287df") + "33)";
        const nm = (typeof playerNames !== "undefined" && playerNames[cur]) || COLOR_BN[cur] || "";
        document.getElementById("v146-dice-name").textContent =
          (cur === myColor ? "🎲 আপনার দান" : ("⏳ " + nm + "-এর দান"));
      } else if (inSlot) { restore(inSlot); inSlot = null; }
    } catch(e){}
    syncBridge();
  }, 400);
  window.v146SyncBridge = syncBridge;
})();
