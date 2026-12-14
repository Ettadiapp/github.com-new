/* ===== V137 ফ্রেন্ড অনলাইন (room code + share link + browser play) =====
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

let myUid = null;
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
#v137-chat{position:fixed;right:10px;bottom:86px;z-index:2147483500;width:min(320px,calc(100vw - 20px));height:340px;max-height:60vh;display:none;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 16px 45px rgba(0,0,0,.35);overflow:hidden;font-family:Arial,sans-serif}
#v137-chat-head{background:#1769cf;color:#fff;font-weight:800;padding:10px 14px;font-size:15px;display:flex;align-items:center;justify-content:space-between}
.v138-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#fdecec;color:#c62828;font-size:16px;font-weight:900;cursor:pointer;line-height:1}
#v138-chat-x{border:0;background:rgba(255,255,255,.2);color:#fff;width:28px;height:28px;border-radius:50%;font-size:13px;font-weight:900;cursor:pointer;line-height:1}
#v138-msg-top{padding:10px 12px;background:#eef4ff;border-bottom:1px solid #dbe7f7;font-size:13px;color:#22314a}
#v138-msg-top .v137-link{margin-top:6px}
.v138-mini{height:36px;padding:0 14px;border:0;border-radius:9px;background:#1769cf;color:#fff;font-weight:800;font-size:13px;cursor:pointer}
.v138-join-link{display:inline-block;margin-top:4px;padding:6px 12px;border:0;border-radius:9px;background:#21b957;color:#fff;font-weight:800;font-size:13px;cursor:pointer}
#v137-chat-list{flex:1;overflow:auto;padding:10px 12px;background:#f4f8ff}
.v137-msg-line{margin-bottom:7px;font-size:14px;color:#22314a;word-break:break-word}
.v137-msg-line b{color:#1769cf}
#v137-chat-form{display:flex;gap:6px;padding:8px;background:#fff;border-top:1px solid #e1eaf6}
#v137-chat-input{flex:1;min-width:0;height:42px;border:1.5px solid #c9d6ea;border-radius:10px;padding:0 10px;font-size:15px;outline:none}
#v137-chat-send{height:42px;padding:0 16px;border:0;border-radius:10px;background:#21b957;color:#fff;font-weight:800;font-size:15px;cursor:pointer}`;
document.head.appendChild(css);

const wrap = document.createElement("div");
wrap.id = "v137-friend";
wrap.innerHTML = `
<div id="v137-card">
  <button type="button" class="v138-x" id="v138-friend-x" aria-label="বন্ধ করুন">❌</button>
  <h2>❤️ ফ্রেন্ড টু</h2>
  <div class="sub">বন্ধুর সাথে অনলাইনে খেলুন — সম্পূর্ণ ফ্রি</div>
  <div id="v137-home-view">
    <label>আপনার নাম</label>
    <input id="v137-name" maxlength="20" placeholder="নাম লিখুন">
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
    <button type="button" class="v137-big" id="v137-start" disabled>খেলা শুরু</button>
    <div class="sub" id="v137-wait-note" style="margin-top:8px"></div>
    <button type="button" class="v137-ghost" id="v137-leave">রুম ছাড়ুন</button>
  </div>
  <div id="v137-msg"></div>
</div>`;
document.body.appendChild(wrap);

const chatBtn = document.createElement("button");
chatBtn.id = "v137-chat-btn"; chatBtn.type = "button"; chatBtn.textContent = "💬";
chatBtn.title = "মেসেজ";
/* V138: message button always sits beside the ⋮ menu button. */
(function placeChatBtn() {
  const menuBox = document.getElementById("menu-trigger-container");
  if (menuBox) { menuBox.appendChild(chatBtn); return; }
  chatBtn.style.position = "fixed"; chatBtn.style.right = "12px";
  chatBtn.style.bottom = "86px"; chatBtn.style.zIndex = "2147483500";
  document.body.appendChild(chatBtn);
})();
const chatBox = document.createElement("div");
chatBox.id = "v137-chat";
chatBox.innerHTML = `<div id="v137-chat-head"><span>💬 মেসেজ</span><button type="button" id="v138-chat-x" aria-label="বন্ধ করুন">❌</button></div>
<div id="v138-msg-top"></div><div id="v137-chat-list"></div>
<form id="v137-chat-form"><input id="v137-chat-input" maxlength="200" placeholder="মেসেজ / কোড / লিংক লিখুন"><button id="v137-chat-send" type="submit">পাঠান</button></form>`;
document.body.appendChild(chatBox);

const $ = id => document.getElementById(id);
function msg(t) { $("v137-msg").textContent = t || ""; }
function busy(on) {
  ["v137-create", "v137-join"].forEach(id => { const b = $(id); if (b) b.disabled = !!on; });
}
async function ensureAuth() {
  try { await loadFirebase(); }
  catch (e) { throw new Error("ইন্টারনেট সংযোগ লাগবে — অনলাইন খেলতে নেট চালু করুন"); }
  await FB.setPersistence(auth, FB.browserLocalPersistence);
  if (!auth.currentUser) await FB.signInAnonymously(auth);
  myUid = auth.currentUser.uid;
  return myUid;
}
function readName() {
  myName = ($("v137-name").value || "").trim().slice(0, 20);
  if (!myName) { msg("আগে আপনার নাম লিখুন"); $("v137-name").focus(); return false; }
  try { localStorage.setItem("eLudu_friend_name", myName); } catch (e) {}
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
function renderPlayers() {
  const list = $("v137-players"); list.innerHTML = "";
  (roomData.players || []).forEach(p => {
    const d = document.createElement("div");
    d.className = "v137-player";
    d.innerHTML = `<span class="v137-dot" style="background:${COLOR_HEX[p.color]}"></span>` +
      `<span></span><span style="margin-left:auto;color:#7a8aa0;font-size:13px">${COLOR_BN[p.color]}${p.uid === myUid ? " (আপনি)" : ""}</span>`;
    d.children[1].textContent = p.name;
    list.appendChild(d);
  });
  const isHost = roomData.hostUid === myUid;
  const n = (roomData.players || []).length;
  $("v137-start").style.display = isHost ? "block" : "none";
  $("v137-start").disabled = n < 2;
  $("v137-wait-note").textContent = isHost
    ? (n < 2 ? "বন্ধু জয়েন করলেই খেলা শুরু করা যাবে" : n + " জন এসেছে — খেলা শুরু করুন")
    : "হোস্ট খেলা শুরু করলে খেলা চালু হবে…";
}
function extractRoomCode(text) {
  const m = String(text || "").match(/room=(\d{6})/) || String(text || "").match(/\b(\d{6})\b/);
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
function renderMsgTop() {
  const top = $("v138-msg-top"); if (!top) return;
  top.innerHTML = "";
  if (roomCode) {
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
  } else {
    top.innerHTML = "বন্ধুর <b>কোড বা লিংক</b> নিচে বসিয়ে পাঠান চাপলেই খেলায় ঢুকবেন।";
  }
}
function renderChat() {
  const list = $("v137-chat-list"); list.innerHTML = "";
  ((roomData && roomData.chat) || []).forEach(c => {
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

function listenRoom() {
  if (unsubRoom) unsubRoom();
  unsubRoom = FB.onSnapshot(FB.doc(db, "ludorooms", roomCode), snap => {
    if (!snap.exists()) { msg("রুমটি আর নেই"); return; }
    roomData = snap.data();
    const me = (roomData.players || []).find(p => p.uid === myUid);
    if (me) myColor = me.color;
    if (roomData.status === "waiting") { showRoom(); renderPlayers(); }
    renderChat();
    if (roomData.status === "playing" && roomData.state) {
      if (!gameStarted) startOnlineGame();
      if (roomData.seq > lastSeenSeq && roomData.updatedBy !== myUid) {
        lastSeenSeq = roomData.seq;
        applyRemote(roomData.state);
      } else if (roomData.seq > lastSeenSeq) {
        lastSeenSeq = roomData.seq;
      }
    }
  }, err => { msg("সংযোগে সমস্যা: " + (err.code || err.message)); });
}

function startOnlineGame() {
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
    roomCode = code; myColor = "blue"; gameStarted = false; lastSeenSeq = -1; lastSyncedHash = "";
    await FB.setDoc(FB.doc(db, "ludorooms", code), {
      createdAt: FB.serverTimestamp(), hostUid: myUid, maxPlayers: createCount,
      status: "waiting",
      players: [{ uid: myUid, name: myName, color: "blue" }],
      seq: 0, state: null, updatedBy: myUid, chat: []
    });
    listenRoom();
  } catch (e) {
    msg("রুম তৈরি হয়নি: " + (e.code === "permission-denied"
      ? "সার্ভার অনুমতি এখনো চালু হয়নি" : (e.message || e.code || e)));
  } finally { busy(false); }
}

async function joinRoom(code) {
  if (!readName()) return;
  code = String(code || "").replace(/\D/g, "");
  if (code.length !== 6) { msg("৬ সংখ্যার কোড দিন"); return; }
  busy(true); msg("জয়েন হচ্ছে…");
  try {
    await ensureAuth();
    const ref = FB.doc(db, "ludorooms", code);
    const snap = await FB.getDoc(ref);
    if (!snap.exists()) { msg("এই কোডের রুম পাওয়া যায়নি"); return; }
    const data = snap.data();
    const players = data.players || [];
    const already = players.find(p => p.uid === myUid);
    if (!already) {
      if (data.status !== "waiting") { msg("খেলা ইতিমধ্যে শুরু হয়ে গেছে"); return; }
      if (players.length >= (data.maxPlayers || 4)) { msg("রুম পূর্ণ হয়ে গেছে"); return; }
      const used = players.map(p => p.color);
      const color = colorsFor(data.maxPlayers || 4).find(c => !used.includes(c));
      players.push({ uid: myUid, name: myName, color });
      await FB.updateDoc(ref, { players });
      myColor = color;
    } else {
      myColor = already.color;
    }
    roomCode = code; gameStarted = false; lastSeenSeq = -1; lastSyncedHash = "";
    listenRoom();
  } catch (e) {
    msg("জয়েন হয়নি: " + (e.code === "permission-denied"
      ? "সার্ভার অনুমতি এখনো চালু হয়নি" : (e.message || e.code || e)));
  } finally { busy(false); }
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
  } catch (e) { msg("খেলা শুরু হয়নি: " + (e.message || e.code || e)); }
}

async function leaveRoom() {
  try {
    if (roomCode && roomData && roomData.status === "waiting") {
      const players = (roomData.players || []).filter(p => p.uid !== myUid);
      await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), { players });
    }
  } catch (e) {}
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  roomCode = null; roomData = null; myColor = null; gameStarted = false;
  window.v137OnlineActive = false;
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
$("v137-join").addEventListener("click", () => joinRoom($("v137-join-code").value));
$("v137-start").addEventListener("click", hostStart);
$("v137-leave").addEventListener("click", leaveRoom);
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
$("v138-friend-x").addEventListener("click", () => { wrap.style.display = "none"; });
$("v138-chat-x").addEventListener("click", () => { chatBox.style.display = "none"; });
chatBtn.addEventListener("click", () => {
  chatBox.style.display = chatBox.style.display === "flex" ? "none" : "flex";
  if (chatBox.style.display === "flex") { renderMsgTop(); renderChat(); }
});
$("v137-chat-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const input = $("v137-chat-input");
  const text = (input.value || "").trim().slice(0, 200);
  if (!text) return;
  if (!roomCode) {
    const code = extractRoomCode(text);
    if (code) { input.value = ""; joinFromMessage(code); }
    return;
  }
  input.value = "";
  try {
    const snap = await FB.getDoc(FB.doc(db, "ludorooms", roomCode));
    if (!snap.exists()) return;
    const chat = (snap.data().chat || []).concat([{ name: myName, text, at: Date.now() }]).slice(-30);
    await FB.updateDoc(FB.doc(db, "ludorooms", roomCode), { chat });
  } catch (e) { console.warn("[v137] chat failed", e); }
});

window.openFriendLudo = function () {
  try { $("v137-name").value = localStorage.getItem("eLudu_friend_name") || ""; } catch (e) {}
  if (!roomCode) {
    $("v137-room-view").style.display = "none";
    $("v137-home-view").style.display = "block";
  }
  msg("");
  wrap.style.display = "flex";
};

/* Browser guest link: ?room=CODE opens the friend modal prefilled. */
try {
  const roomParam = new URLSearchParams(location.search).get("room");
  if (roomParam && /^\d{6}$/.test(roomParam)) {
    window.v137GuestRoom = roomParam;
    const open = () => {
      window.openFriendLudo();
      $("v137-join-code").value = roomParam;
      msg("নাম লিখে ‘কোড দিয়ে জয়েন’ চাপুন");
      $("v137-msg").style.color = "#1769cf";
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(open, 400));
    else setTimeout(open, 400);
  }
} catch (e) {}
