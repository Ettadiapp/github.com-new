
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
 getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
 getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
 apiKey: "AIzaSyDGNYc-vsAAAzbK_mstNwCVVNUZ3WblZIg",
 authDomain: "e-ludu.firebaseapp.com",
 projectId: "e-ludu",
 storageBucket: "e-ludu.firebasestorage.app",
 messagingSenderId: "950846783619",
 appId: "1:950846783619:web:ac8979407c5efcbcf05bb6",
 measurementId: "G-W5NH7TZWQ4"
};
const ADMIN_UID = "ezjRoIDpS9cfdGnxsrNxJiE1lEN2";
const app = initializeApp(firebaseConfig);
const auth = getAuth(app); // customer anonymous session
const db = getFirestore(app);
// Keep the admin login in a separate Firebase app so it never replaces
// the customer's anonymous UID used to redeem subscription codes.
const adminApp = initializeApp(firebaseConfig, "ludo-admin-v51");
const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp);
const $ = id => document.getElementById(id);
const gate = $("v50-license-gate");
const statusBox = $("v50-status");
let permitted = true; // V52: subscription never blocks opening the game offline or online.
let adminMode = false;
let currentLicenseCode = "";

function showGate(message) {
 gate.style.display = "block";
 statusBox.textContent = message;
 $("v50-user-actions").hidden = false;
 $("v50-continue").hidden = true;
}
function enterApp(message) {
 permitted = true;
 gate.style.display = "none";
 const home = $("main-home");
 if (home && typeof window.showMainHome === "function") window.showMainHome();
 if (message) console.info("[V50]", message);
}
function asDate(value) {
 if (!value) return null;
 if (typeof value.toDate === "function") return value.toDate();
 const d = new Date(value);
 return Number.isNaN(d.getTime()) ? null : d;
}
function activeUntil(expiry) {
 const d = asDate(expiry);
 return d && d.getTime() > Date.now() ? d : null;
}
function fmt(value) {
 const d = asDate(value);
 return d ? d.toLocaleString("bn-BD", {dateStyle:"medium",timeStyle:"short"}) : "তারিখ পাওয়া যায়নি";
}
async function ensureAnonymous() {
 await setPersistence(auth, browserLocalPersistence);
 if (!auth.currentUser) await signInAnonymously(auth);
 return auth.currentUser;
}
async function checkAccess() {
 const user = await ensureAnonymous();
 const savedCode = (localStorage.getItem("ludo_v50_license_code") || "").trim().toUpperCase();
 if (savedCode) {
  const licenseSnap = await getDoc(doc(db,"licenses",savedCode));
  if (licenseSnap.exists()) {
   const license = licenseSnap.data();
   const until = activeUntil(license.expiresAt);
   if (license.active === true && license.uid === user.uid && until) {
    return {ok:true, text:`আপনার লাইসেন্স চালু আছে। মেয়াদ শেষ: ${fmt(until)}`};
   }
  }
 }
 const trialRef = doc(db,"trials",user.uid);
 const trialSnap = await getDoc(trialRef);
 if (trialSnap.exists()) {
  const until = activeUntil(trialSnap.data().expiresAt);
  if (until) return {ok:true, text:`আপনার ফ্রি ট্রায়াল চালু আছে। মেয়াদ শেষ: ${fmt(until)}`};
 }
 return {ok:false, text:"আপনার ট্রায়াল শেষ হয়েছে অথবা এখনো শুরু হয়নি। লাইসেন্স কোড দিন অথবা ফ্রি ট্রায়াল শুরু করুন।"};
}
async function startTrial() {
 const user = await ensureAnonymous();
 const ref = doc(db,"trials",user.uid);
 const snap = await getDoc(ref);
 if (snap.exists()) {
  const until = activeUntil(snap.data().expiresAt);
  if (until) return {ok:true,text:`ট্রায়াল চালু আছে। মেয়াদ শেষ: ${fmt(until)}`};
  throw new Error("আপনার ৭ দিনের ট্রায়াল আগে ব্যবহার করা হয়েছে।");
 }
 const expiry = Timestamp.fromDate(new Date(Date.now()+7*86400000));
 await setDoc(ref,{uid:user.uid,startedAt:serverTimestamp(),expiresAt:expiry});
 localStorage.setItem("ludo_v50_trial_expiry",expiry.toDate().toISOString());
 return {ok:true,text:`৭ দিনের ট্রায়াল শুরু হয়েছে। মেয়াদ শেষ: ${fmt(expiry)}`};
}
async function activateCode() {
 const user = await ensureAnonymous();
 const code = $("v50-code").value.trim().toUpperCase();
 if (!/^[A-Z0-9-]{8,32}$/.test(code)) throw new Error("সঠিক লাইসেন্স কোড লিখুন।");
 const ref = doc(db,"licenses",code);
 const snap = await getDoc(ref);
 if (!snap.exists()) throw new Error("লাইসেন্স কোড পাওয়া যায়নি।");
 const data = snap.data();
 if (data.active !== true) throw new Error("এই লাইসেন্সটি বাতিল করা হয়েছে।");
 if (data.uid && data.uid !== user.uid) throw new Error("এই কোডটি অন্য একটি অ্যাকাউন্টে যুক্ত আছে।");
 if (data.uid === user.uid) {
  const until=activeUntil(data.expiresAt);
  if(until) {
   localStorage.setItem("ludo_v50_license_code",code);
   localStorage.setItem("ludo_v50_license_uid",user.uid);
   localStorage.setItem("ludo_v50_license_expiry",until.toISOString());
   return {ok:true,text:`লাইসেন্স চালু আছে। মেয়াদ শেষ: ${fmt(until)}`};
  }
 }
 const days = Number(data.durationDays);
 if (!Number.isInteger(days) || days < 1 || days > 3650)
  throw new Error("এই লাইসেন্সের মেয়াদ সঠিক নয়। Admin Panel থেকে কোডটি Reset করে নতুন কোড দিন।");
 const expiry = Timestamp.fromDate(new Date(Date.now()+days*86400000));
 await updateDoc(ref,{uid:user.uid,redeemedAt:serverTimestamp(),expiresAt:expiry});
 localStorage.setItem("ludo_v50_license_code",code);
 localStorage.setItem("ludo_v50_license_uid",user.uid);
 localStorage.setItem("ludo_v50_license_expiry",expiry.toDate().toISOString());
 return {ok:true,text:`লাইসেন্স সফলভাবে অ্যাক্টিভেট হয়েছে। মেয়াদ শেষ: ${fmt(expiry)}`};
}
function randomCode() {
 const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
 const bytes=new Uint8Array(16); crypto.getRandomValues(bytes);
 const s=[...bytes].map(b=>chars[b%chars.length]).join("");
 return s.match(/.{1,4}/g).join("-");
}
async function adminLogin() {
 const email=$("v50-admin-email").value.trim(), password=$("v50-admin-password").value;
 if(!email||!password) throw new Error("Admin email ও password দিন।");
 const cred=await signInWithEmailAndPassword(adminAuth,email,password);
 if(cred.user.uid!==ADMIN_UID){await signOut(adminAuth);throw new Error("এই অ্যাকাউন্ট Admin হিসেবে অনুমোদিত নয়।");}
 adminMode=true;
 $("v50-admin-tools").hidden=false;
 $("v50-admin-result").textContent="Admin Panel চালু হয়েছে।";
}
async function createLicense() {
 if(!adminMode||adminAuth.currentUser?.uid!==ADMIN_UID) throw new Error("আগে Admin Login করুন।");
 const code=randomCode(), days=Number($("v50-days").value);
 await setDoc(doc(adminDb,"licenses",code),{
  uid:null,active:true,durationDays:days,createdAt:serverTimestamp(),expiresAt:null,redeemedAt:null
 });
 $("v50-created-code").value=code;
 $("v50-copy-status").textContent=`${days} দিনের কোড তৈরি হয়েছে। কপি বাটনে চাপ দিন`;
}
async function copyGeneratedCode() {
 const code=$("v50-created-code").value.trim();
 if(!code) throw new Error("আগে একটি লাইসেন্স কোড তৈরি করুন।");
 let copied=false;
 try {
  if(navigator.clipboard && window.isSecureContext) {
   await navigator.clipboard.writeText(code);
   copied=true;
  }
 } catch(e) {}
 if(!copied) {
  const field=$("v50-created-code");
  field.focus(); field.select(); field.setSelectionRange(0,field.value.length);
  try { copied=document.execCommand("copy"); } catch(e) {}
 }
 $("v50-copy-status").textContent=copied
  ? "কোড কপি হয়েছে। এখন যেখানে প্রয়োজন Paste করুন।"
  : "অটো কপি হয়নি। কোডটি সিলেক্ট করা আছে—Copy নির্বাচন করুন।";
}
async function manageLicense(action) {
 if(!adminMode||adminAuth.currentUser?.uid!==ADMIN_UID) throw new Error("Admin Login প্রয়োজন।");
 const code=$("v50-manage-code").value.trim().toUpperCase();
 if(!code) throw new Error("লাইসেন্স কোড লিখুন।");
 const ref=doc(adminDb,"licenses",code), snap=await getDoc(ref);
 if(!snap.exists()) throw new Error("কোড পাওয়া যায়নি।");
 const data=snap.data();
 if(action==="check") {
  $("v50-admin-result").textContent=`কোড: ${code}\nActive: ${data.active}\nUID: ${data.uid||"এখনো ব্যবহার হয়নি"}\nমেয়াদ: ${data.durationDays} দিন\nExpiry: ${data.expiresAt?fmt(asDate(data.expiresAt)):"অ্যাক্টিভেশনের অপেক্ষায়"}`;
 } else if(action==="revoke") {
  await updateDoc(ref,{active:false});
  $("v50-admin-result").textContent="লাইসেন্স বাতিল করা হয়েছে।";
 } else if(action==="reset") {
  await updateDoc(ref,{uid:null,expiresAt:null,redeemedAt:null,active:true});
  $("v50-admin-result").textContent="লাইসেন্স Reset হয়েছে। এখন নতুন গ্রাহক এই কোড ব্যবহার করতে পারবেন।";
 } else if(action==="extend") {
  const days=Number($("v50-days").value);
  const base=activeUntil(data.expiresAt)||new Date();
  const expiry=Timestamp.fromDate(new Date(base.getTime()+days*86400000));
  await updateDoc(ref,{expiresAt:expiry,active:true,durationDays:Number(data.durationDays||0)+days});
  $("v50-admin-result").textContent=`মেয়াদ বাড়ানো হয়েছে। নতুন মেয়াদ: ${fmt(expiry)}`;
 }
}

function daysRemaining(expiry) {
 const ms=expiry.getTime()-Date.now();
 return Math.max(0,Math.ceil(ms/86400000));
}
function safeText(value) {
 return String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[ch]));
}
async function loadSubscriptionDetails() {
 const user=await ensureAnonymous();
 const body=$("v50-sub-body");
 body.textContent="তথ্য লোড হচ্ছে…";
 const code=(localStorage.getItem("ludo_v50_license_code")||"").trim().toUpperCase();
 let record=null, type="লাইসেন্স";
 if(code) {
  const snap=await getDoc(doc(db,"licenses",code));
  if(snap.exists()) {
   const d=snap.data();
   if(d.active===true && d.uid===user.uid) {
    const expiry=activeUntil(d.expiresAt);
    if(expiry) record={data:d,expiry,code,type:"লাইসেন্স"};
   }
  }
 }
 if(!record) {
  const snap=await getDoc(doc(db,"trials",user.uid));
  if(snap.exists()) {
   const d=snap.data(), expiry=activeUntil(d.expiresAt);
   if(expiry) record={data:d,expiry,code:"",type:"ফ্রি ট্রায়াল"};
  }
 }
 if(!record) {
  const cachedCode=(localStorage.getItem("ludo_v50_license_code")||"").trim();
  const cachedExpiry=asDate(localStorage.getItem("ludo_v50_license_expiry"));
  const cachedTrial=asDate(localStorage.getItem("ludo_v50_trial_expiry"));
  const cached=cachedExpiry&&cachedExpiry>Date.now()?{expiry:cachedExpiry,type:"লাইসেন্স"}:
    cachedTrial&&cachedTrial>Date.now()?{expiry:cachedTrial,type:"ফ্রি ট্রায়াল"}:null;
  if(!navigator.onLine && cached){
   body.innerHTML=`<div class="v50-sub-status">Active · ${safeText(cached.type)} (Offline)</div><div class="v50-sub-remaining">${daysRemaining(cached.expiry)} দিন বাকি</div><p>ইন্টারনেট সংযোগ হলে সার্ভারের তথ্য যাচাই হবে।</p>`;
   $("v50-user-actions").hidden=true; $("v50-payment-options").style.display="none";
   return;
  }
  body.innerHTML='<div class="v50-sub-status" style="background:#fee2e2;color:#991b1b">সক্রিয় নয় / যাচাই করা যায়নি</div><p>সাবস্ক্রিপশন চালু করতে লাইসেন্স কোড দিন অথবা WhatsApp-এ যোগাযোগ করুন। ইন্টারনেট সংযোগ ও Firebase Rules যাচাই করুন।</p>';
  $("v50-user-actions").hidden=false; $("v50-payment-options").style.display="block";
  return;
 }
 $("v50-user-actions").hidden=true; $("v50-payment-options").style.display="none";
 const d=record.data, expiry=record.expiry;
 const start=asDate(record.type==="ফ্রি ট্রায়াল"?d.startedAt:d.redeemedAt) || new Date();
 const total=Math.max(1,Number(d.durationDays)||(record.type==="ফ্রি ট্রায়াল"?7:1));
 const remaining=daysRemaining(expiry);
 const used=Math.min(total,Math.max(0,total-remaining));
 const percent=Math.max(0,Math.min(100,(used/total)*100));
 const packageName=record.type==="ফ্রি ট্রায়াল"?"৭ দিনের ফ্রি ট্রায়াল":`${total} দিনের প্যাকেজ`;
 body.innerHTML=`
  <div class="v50-sub-status">Active · ${safeText(record.type)}</div>
  <div class="v50-sub-remaining">${remaining} দিন বাকি</div>
  <div class="v50-sub-track"><div class="v50-sub-fill" style="width:${percent}%"></div></div>
  <div class="v50-sub-grid">
   <div class="v50-sub-cell"><small>প্যাকেজ</small><strong>${safeText(packageName)}</strong></div>
   <div class="v50-sub-cell"><small>ব্যবহৃত</small><strong>${used} দিন</strong></div>
   <div class="v50-sub-cell"><small>শুরুর তারিখ</small><strong>${safeText(fmt(start))}</strong></div>
   <div class="v50-sub-cell"><small>শেষের তারিখ</small><strong>${safeText(fmt(expiry))}</strong></div>
  </div>
  ${record.code?`<div class="v50-sub-cell"><small>লাইসেন্স কোড</small><div class="v50-sub-code">${safeText(record.code)}</div></div>`:""}
 `;
}
window.v50OpenSubscription=async function(event) {
 if(event){event.preventDefault();event.stopPropagation();}
 const dropdown=$("menu-dropdown"); if(dropdown)dropdown.classList.remove("show");
 const panel=$("v50-subscription-panel");
 if(!panel){console.error("Subscription panel is missing from index.html");return false;}
 panel.style.display="block";
 panel.setAttribute("aria-hidden","false");
 const body=$("v50-sub-body");
 if(body) body.textContent="সাবস্ক্রিপশনের তথ্য লোড হচ্ছে…";
 try{await loadSubscriptionDetails();}
 catch(e){
  const cachedExpiry=asDate(localStorage.getItem("ludo_v50_license_expiry"));
  const cachedTrial=asDate(localStorage.getItem("ludo_v50_trial_expiry"));
  const cached=cachedExpiry&&cachedExpiry>Date.now()?{expiry:cachedExpiry,type:"লাইসেন্স"}:
    cachedTrial&&cachedTrial>Date.now()?{expiry:cachedTrial,type:"ফ্রি ট্রায়াল"}:null;
  if(cached){
   $("v50-sub-body").innerHTML=`<div class="v50-sub-status">আগে অ্যাক্টিভ ছিল · ${safeText(cached.type)}</div><div class="v50-sub-remaining">${daysRemaining(cached.expiry)} দিন বাকি</div><p>সার্ভার যাচাই করা যায়নি। ইন্টারনেট সংযোগ হলে আবার যাচাই করুন।</p>`;
   $("v50-user-actions").hidden=true; $("v50-payment-options").style.display="none";
  } else {
   $("v50-sub-body").textContent=`তথ্য দেখানো যায়নি: ${e.message||e}`;
   $("v50-user-actions").hidden=false; $("v50-payment-options").style.display="block";
  }
 }
};
window.v50OpenSubscriptionFromSettings=function(event){
 if(event){event.preventDefault();event.stopPropagation();}
 if(typeof window.closeV55Settings==="function") window.closeV55Settings();
 // Open immediately; Firebase loading happens only after the panel is visible.
 if(typeof window.v50OpenSubscription==="function") window.v50OpenSubscription();
 return false;
};
window.v50CloseSubscription=function() {
 const panel=$("v50-subscription-panel");
 if(panel){panel.style.display="none";panel.setAttribute("aria-hidden","true");}
};
const subscriptionPanel=$("v50-subscription-panel");
if(subscriptionPanel){subscriptionPanel.addEventListener("click",e=>{if(e.target===subscriptionPanel)window.v50CloseSubscription();});}

async function run(action, fn) {
 try {
  statusBox.textContent="অপেক্ষা করুন…"; const inlineStatus=$("v50-sub-action-status"); if(inlineStatus)inlineStatus.textContent="অপেক্ষা করুন…";
  const result=await fn();
  statusBox.textContent=result?.text||"কাজ সম্পন্ন হয়েছে।"; const inlineStatus2=$("v50-sub-action-status"); if(inlineStatus2)inlineStatus2.textContent=statusBox.textContent;
  if(result?.ok){$("v50-continue").hidden=false;$("v50-user-actions").hidden=true; try{await loadSubscriptionDetails();}catch(e){}}
 } catch(e) {
  statusBox.textContent=`সমস্যা: ${e.message||e}\nFirestore Rules Publish করা হয়েছে কি না যাচাই করুন।`;
 }
}
$("v50-start-trial").addEventListener("click",()=>run("trial",startTrial));
$("v50-activate").addEventListener("click",()=>run("activate",activateCode));
$("v50-continue").addEventListener("click",()=>enterApp());
$("v50-admin-toggle").addEventListener("click",()=>{$("v50-admin-box").hidden=!$("v50-admin-box").hidden;});
$("v50-admin-login").addEventListener("click",async()=>{
 try{statusBox.textContent="Admin Login হচ্ছে…";await adminLogin();statusBox.textContent="Admin হিসেবে প্রবেশ করেছেন।";}
 catch(e){statusBox.textContent=`Admin Login ব্যর্থ: ${e.message||e}`;}
});
$("v50-create-code").addEventListener("click",async()=>{try{await createLicense();}catch(e){$("v50-admin-result").textContent=e.message||String(e);}});
$("v50-copy-code").addEventListener("click",async()=>{try{await copyGeneratedCode();}catch(e){$("v50-copy-status").textContent=e.message||String(e);}});
$("v50-check-code").addEventListener("click",()=>manageLicense("check").catch(e=>$("v50-admin-result").textContent=e.message||String(e)));
$("v50-revoke-code").addEventListener("click",()=>manageLicense("revoke").catch(e=>$("v50-admin-result").textContent=e.message||String(e)));
$("v51-reset-code").addEventListener("click",()=>manageLicense("reset").catch(e=>$("v50-admin-result").textContent=e.message||String(e)));
$("v50-extend-code").addEventListener("click",()=>manageLicense("extend").catch(e=>$("v50-admin-result").textContent=e.message||String(e)));

// V51: make the existing admin controls reachable from the active subscription screen.
const v51AdminSection = document.querySelector("#v50-license-gate .v50-admin");
const v51AdminSlot = $("v51-admin-slot");
if (v51AdminSection && v51AdminSlot) {
  v51AdminSlot.appendChild(v51AdminSection);
  v51AdminSection.style.display = "none";
}

$("v51-admin-gate-open")?.addEventListener("click", async () => {
  if (window.v50OpenSubscription) await window.v50OpenSubscription();
  if (v51AdminSection) v51AdminSection.style.display = "block";
  const toggle = $("v51-open-admin");
  if (toggle) toggle.textContent = "Admin Panel বন্ধ করুন";
});

const originalShowHome=window.showMainHome;
window.showMainHome=function(){
 if(permitted){if(originalShowHome)originalShowHome();return;}
 const home=$("main-home"), game=$("game-wrapper");
 if(home)home.style.display="none";
 if(game)game.style.display="none";
 gate.style.display="block";
};
// V52: subscription UI is opened only by the Settings shortcut.
const subCard=document.querySelector("#v50-subscription-panel .v50-sub-card");
if(subCard){
 const actions=$("v50-user-actions"), payments=$("v50-payment-options");
 const status=$("v50-status");
 const body=$("v50-sub-body");
 if(status){status.id="v50-sub-action-status";status.textContent="সাবস্ক্রিপশন যাচাই করতে ইন্টারনেট প্রয়োজন।";subCard.insertBefore(status,body.nextSibling);}
 if(actions)subCard.insertBefore(actions,status?status.nextSibling:body.nextSibling);
 if(payments)subCard.insertBefore(payments,actions?actions.nextSibling:body.nextSibling);
}
permitted=true;
enterApp("Game opened without subscription/network gate.");
// Verify in the background only. Network/Firebase errors never block the game.
(async()=>{try{await ensureAnonymous(); await checkAccess();}catch(e){console.warn("[V52] Subscription verification deferred:",e);}})();
