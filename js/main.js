// ===== الربط: الشاشات، الروم، التحكم، والعرض =====
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AI_NAMES = ['بوشعيب', 'حميد', 'سعيد', 'عزيز', 'الشرقاوي', 'عبد السلام', 'رشيد', 'كمال', 'جواد', 'البيضاوي'];
const ROLES = ['حارس', 'مدافع', 'جناح', 'جناح', 'مهاجم'];
const EMOTES = ['عطيني!', 'برافو!', 'رجعو للدفاع!', 'سمح ليا'];
const LEVELS = ['ساهل', 'متوسط', 'واعر'];
let COARSE = matchMedia('(pointer: coarse)').matches;
addEventListener('touchstart', () => { if (!COARSE) { COARSE = true; if (inMatch()) showScreen(); } }, { passive: true });
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const wait = ms => new Promise(r => setTimeout(r, ms));

const cid = sessionStorage.tiran_cid || (sessionStorage.tiran_cid = Math.random().toString(36).slice(2, 11));
const A = {
  name: localStorage.tiran_name || '', net: null, lob: null, sim: null, buf: [], meta: null, off: null,
  pred: null, hist: [], seq: 0, bubbles: [], acc: 0, last: 0, snT: 0, paused: false, demo: null, goalT: 0, moving: false
};
const R = new Renderer($('cv'));
const isHost = () => !!A.lob && (A.lob.host === cid);
const inMatch = () => !!A.lob && A.lob.st === 'match';
const mySlot = () => A.lob ? A.lob.slots.findIndex(s => s && s.cid === cid) : -1;
const pname = i => { const s = A.lob && A.lob.slots[i]; return s ? s.name : AI_NAMES[i]; };
const kit = t => KITS[A.lob.kits[t]];

let toastT;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); }
function modal(html) { const m = $('modal'); m.hidden = !html; m.innerHTML = html ? `<div class="panel" role="dialog">${html}</div>` : ''; }
const busy = s => modal(`<div class="spin"></div><p>${s}</p>`);

// ---------- الروم ----------
function newLobby(code) {
  const saved = JSON.parse(localStorage.tiran_set || 'null') || {};
  return {
    code, epoch: 1, host: cid, st: 'lobby', kits: [0, 1],
    set: Object.assign({ dur: 300, lvl: 1, stad: 0, sw: true }, saved),
    slots: Array(10).fill(null), spect: [], order: [cid]
  };
}
const HH = {   // شنو كيدير الهوست ملي كيوصلو شي حاجة
  joined(id, name) {
    const L = A.lob;
    name = cleanName(name);
    if (!L.order.includes(id)) L.order.push(id);
    let i = L.slots.findIndex(s => s && s.cid === id);
    if (i < 0) i = seat(id, name);
    if (i >= 0 && A.sim && L.st === 'match') A.sim.setHuman(i, true);
    if (!L.spect.some(s => s.cid === id)) say(`${name} دخل`);
    pushLobby();
    if (L.st === 'match') A.net.send(id, { t: 'meta', m: metaOf() });
  },
  left(id) {
    const L = A.lob, i = L.slots.findIndex(s => s && s.cid === id);
    L.order = L.order.filter(c => c !== id); L.spect = L.spect.filter(s => s.cid !== id);
    if (i >= 0) { say(`${L.slots[i].name} خرج`); L.slots[i] = null; if (A.sim) A.sim.setHuman(i, false); }
    pushLobby();
  },
  input(id, buf) {
    if (!A.sim || !buf || (buf.byteLength !== 5 && buf.byteLength !== 6)) return;
    const d = new DataView(buf), i = A.lob.slots.findIndex(s => s && s.cid === id);
    if (i < 0) return;
    const h = A.sim.humans[i], seq = d.getUint16(0);
    if (h && h.seen && ((seq - h.ack) & 65535) > 32768) return;       // باكية قديمة
    if (h) h.seen = true;
    A.sim.input(i, clamp(d.getInt8(2) / 100, -1, 1), clamp(d.getInt8(3) / 100, -1, 1), d.getUint8(4), seq, buf.byteLength > 5 ? d.getUint8(5) : 0);
  },
  msg(id, m) {
    if (m.t === 'slot') takeSlot(id, m.i);
    else if (m.t === 'emo') emote(id, m.n);
  },
  async demote() {
    const { code } = A.lob; const old = A.net; A.net = null; A.sim = null;
    if (old) old.close();
    busy('كنرجعو للروم…');
    await wait(400); rejoin(code);
  }
};
const CH = {
  msg(m) {
    if (m.t === 'lob') setLobby(m.l);
    else if (m.t === 'ev') m.e.forEach(onEvent);
    else if (m.t === 'meta') A.meta = m.m;
    else if (m.t === 'toast') toast(m.s);
    else if (m.t === 'emo') bubble(m.i, EMOTES[m.n] || '');
  },
  snap(b) { if (b.byteLength === A.snapLen) pushSnap(decode(b)); },
  lost() { if (A.lob) onLost(); }
};
A.snapLen = new Sim().encode().byteLength;
const cleanName = n => String(n || '').replace(/[\u0000-\u001f‪-‮⁦-⁩]/g, '').trim().slice(0, 14) || 'لاعب';

function seat(id, name) {
  const L = A.lob, n = t => L.slots.filter((s, i) => s && (i < 5 ? 0 : 1) === t).length;
  const t = n(0) <= n(1) ? 0 : 1;
  for (const T of [t, 1 - t]) for (const r of [4, 2, 3, 1, 0]) if (!L.slots[T * 5 + r]) { L.slots[T * 5 + r] = { cid: id, name }; return T * 5 + r; }
  if (!L.spect.some(s => s.cid === id)) L.spect.push({ cid: id, name });
  return -1;
}
function takeSlot(id, i) {
  const L = A.lob;
  if (L.st !== 'lobby' || !(i >= 0 && i < 10) || L.slots[i]) return;
  const o = L.slots.findIndex(s => s && s.cid === id), sp = L.spect.find(s => s.cid === id);
  const who = o >= 0 ? L.slots[o] : sp;
  if (!who) return;
  if (o >= 0) L.slots[o] = null; else L.spect = L.spect.filter(s => s !== sp);
  L.slots[i] = who; pushLobby();
}
function pushLobby() { if (A.net && A.net.isHost) A.net.all({ t: 'lob', l: A.lob }); setLobby(A.lob); }
function say(s) { toast(s); if (A.net && A.net.isHost) A.net.all({ t: 'toast', s }); }
function setLobby(l) {
  const was = A.curSt;
  A.lob = l; A.curSt = l.st;
  if (l.st === 'match' && was !== 'match') startView();
  if (l.st !== 'match' && was === 'match') { modal(''); R.reset(); }
  if (was !== l.st || l.st !== 'match') showScreen();
  else hudNames();
}

async function createRoom() {
  if (!needName()) return;
  fullscreen(); busy('كنقادو الروم…');
  for (let k = 0; k < 4; k++) {
    const code = Array.from({ length: 4 }, () => ABC[(Math.random() * ABC.length) | 0]).join('');
    A.lob = newLobby(code); seat(cid, A.name);
    const h = new Net.Host(code, cid, 1, HH);
    try { await h.open(true); A.net = h; enter(code); modal(''); showScreen(); return; }
    catch (e) { A.lob = null; if (e.message !== 'taken') { modal(''); toast('ماقدرناش نتصلو. شوف الأنترنيت ديالك وعاود.'); return; } }
  }
  modal(''); toast('ماتقادتش الروم، عاود جرب.');
}
async function joinRoom(code) {
  code = code.trim().toUpperCase();
  if (!needName()) return;
  if (code.length !== 4) return toast('الكود فيه 4 ديال الحروف.');
  fullscreen(); busy('كندخلو للروم…');
  const c = new Net.Client(code, cid, A.name, CH); A.net = c;
  try { await c.open(9000); enter(code); modal(''); }
  catch (e) { A.net = null; A.lob = null; delete sessionStorage.tiran_room; if (e.message === 'nf') history.replaceState(null, '', url('')); modal(''); showScreen(); toast(e.message === 'nf' ? `ماكايناش روم بالكود ${code}.` : 'ماقدرناش نتصلو بالروم. عاود جرب.'); }
}
function enter(code) { sessionStorage.tiran_room = code; history.replaceState(null, '', url(code)); }
function url(code) { const q = new URLSearchParams(location.search); if (code) q.set('room', code); else q.delete('room'); const s = q.toString().replace(/=(&|$)/g, '$1'); return location.pathname + (s ? '?' + s : ''); }
function leave() {
  const n = A.net; A.net = null; A.lob = null; A.sim = null; A.buf = []; A.meta = null; A.curSt = null;
  if (n) n.close();
  delete sessionStorage.tiran_room; history.replaceState(null, '', url(''));
  modal(''); R.reset(); showScreen();
}
function solo() { if (!needName()) return; fullscreen(); A.net = null; A.lob = newLobby(''); seat(cid, A.name); showScreen(); }
function needName() { const n = cleanName($('nm') ? $('nm').value : A.name); if ($('nm') && !$('nm').value.trim()) { toast('كتب سميتك بعدا.'); $('nm').focus(); return false; } A.name = localStorage.tiran_name = n; return true; }

// الهوست خرج: كنحاولو نرجعو، وإلا ماكانش، اللاعب اللي موراه كيولي هوست والماتش كيكمل
async function onLost() {
  const L = A.lob, cand = L.order.filter(c => c !== L.host), i = Math.max(0, cand.indexOf(cid));
  A.net = null; busy('الهوست تقطع، كنكملو الماتش…');
  const same = () => A.lob && A.lob.code === L.code && !A.net;
  for (let k = 0; k < 3; k++) {
    const c = new Net.Client(L.code, cid, A.name, CH);
    try { await c.open(2600 + i * 2600); if (!same()) return c.close(); A.net = c; modal(''); return; }
    catch (e) {
      if (!same()) return;
      if (e.message === 'net') { await wait(1800); continue; }
      const h = new Net.Host(L.code, cid, L.epoch + 1, HH);
      L.epoch++; const oldHost = L.host; L.host = cid;
      const o = L.slots.findIndex(s => s && s.cid === oldHost); if (o >= 0) L.slots[o] = null;
      L.order = L.order.filter(x => x !== oldHost); L.spect = L.spect.filter(s => s.cid !== oldHost);
      if (L.st === 'match') {
        const s = A.buf[A.buf.length - 1];
        A.sim = new Sim(simOpt());
        if (s) A.sim.restore(s, A.meta);
        const m = mySlot(); if (m >= 0) A.sim.setHuman(m, true);
        if (s && m >= 0 && s.h[m].ctrl >= 0) A.sim.giveCtrl(m, s.h[m].ctrl);
        A.last = performance.now(); A.acc = 0;
      }
      try {
        await h.open(false); A.net = h; modal(''); pushLobby(); say('دابا ' + A.name + ' هو الهوست');
        setTimeout(() => { if (A.net !== h) return; for (const s of [...L.slots, ...L.spect]) if (s && s.cid !== cid && !h.peers.has(s.cid)) HH.left(s.cid); }, 15000);
        return;
      } catch (x) { A.sim = null; }
    }
  }
  const w = L.code; leave(); toast('تقطع الاتصال بالروم ' + w + '.');
}
async function rejoin(code) {
  const c = new Net.Client(code, cid, A.name, CH); A.net = c; A.buf = [];
  try { await c.open(9000); enter(code); modal(''); } catch (e) { leave(); toast('الروم تسدات.'); }
}

// ---------- الماتش (الهوست) ----------
const simOpt = () => ({ dur: A.lob.set.dur, lvl: A.lob.set.lvl, sw: A.lob.set.sw });
function startMatch() {
  if (!isHost()) return;
  fullscreen();
  A.sim = new Sim(simOpt());
  A.lob.slots.forEach((s, i) => s && A.sim.setHuman(i, true));
  A.lob.st = 'match'; A.lob.res = null; A.last = performance.now(); A.acc = 0; A.endT = 0; A.paused = false;
  pushLobby();
}
const metaOf = () => ({ goals: A.sim.goals, stats: A.sim.stats, ps: A.sim.ps });
function hostTick() {
  const s = A.sim;
  if (!s || !inMatch()) return;
  const now = performance.now(); let dt = (now - A.last) / 1000; A.last = now;
  if (A.paused) return;
  A.acc += Math.min(dt, 0.25);
  const me = mySlot(), inp = readInput();
  if (me >= 0) s.input(me, inp.mx, inp.my, inp.btn, undefined, inp.ext);
  while (A.acc >= 1 / 60) {
    A.acc -= 1 / 60; s.step(1 / 60);
    if (s.ev.length) {
      const e = s.ev; s.ev = [];
      if (A.net) { A.net.all({ t: 'ev', e }); if (e.some(x => x.k === 'goal')) A.net.all({ t: 'meta', m: metaOf() }); }
      e.forEach(onEvent);
    }
    if (++A.snT % 2 === 0) { const b = s.encode(); if (A.net) A.net.snap(b); pushSnap(decode(b)); }
  }
  if (s.phase === PH.END) { A.endT += dt; if (A.endT > 3.2) endMatch(); }
}
function endMatch() {
  const s = A.sim, L = A.lob;
  let best = 0, bs = -1;
  s.ps.forEach((p, i) => { const win = s.score[i < 5 ? 0 : 1] > s.score[i < 5 ? 1 : 0] ? 1 : 0, v = p.g * 4 + p.a * 2.5 + p.sv * 0.9 + p.st * 0.35 + p.ps * 0.06 + win; if (v > bs) { bs = v; best = i; } });
  L.res = {
    score: s.score, stats: s.stats, mvp: { n: pname(best), p: s.ps[best] },
    goals: s.goals.map(g => ({ team: g.team, own: g.own, t: g.t, n: who(g), as: g.as >= 0 ? pname(g.as) : '' }))
  };
  L.st = 'end'; A.sim = null; pushLobby();
}
// شكون سجل: إلا كان لاعب حقيقي كيتحكم فهاداك اللاعب، كنكتبو سميتو
const who = g => (g.h >= 0 && A.lob.slots[g.h] ? A.lob.slots[g.h].name : pname(g.i));
// العدّاد كيخدم فـ Worker باش الماتش ما يوقفش إلا الهوست بدل التاب
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })));
  w.onmessage = hostTick;
} catch (e) { setInterval(hostTick, 16); }

// ---------- الأحداث ----------
function onEvent(e) {
  if (e.k === 'call') { if (e.i !== undefined) bubble(e.i, EMOTES[0]); Sound.play('call'); return; }
  if (e.k === 'switch') { if (e.slot === mySlot()) Sound.play('switch'); return; }
  Sound.play(e.k, e);
  if (e.k === 'goal') {
    R.confetti(e.team); rumble(500, 0.8);
    banner('هدف!', e.own ? `${who(e)} سجل على راسو` : `${who(e)}${e.as >= 0 ? ' · باس ديال ' + pname(e.as) : ''}`, 2100);
  } else if (e.k === 'gold') banner('الهدف الذهبي', 'اللي سجل الأول كيربح', 2300);
  else if (e.k === 'end') banner('سالا الماتش', '', 3000);
  else if (e.k === 'post') { rumble(120, 0.5); R.shake = 0.5; R.ex = Math.max(R.ex, 0.6); }
  else if (e.k === 'save') R.ex = Math.max(R.ex, 0.6);
  else if (e.k === 'shot' && e.c > 0.5) R.shake = Math.max(R.shake, 0.22);
}
let banT;
function banner(a, b, ms) { const el = $('banner'); el.classList.remove('on'); void el.offsetWidth; el.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); el.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => el.classList.remove('on'), ms); }
function bubble(i, t) { A.bubbles = A.bubbles.filter(b => b.i !== i); A.bubbles.push({ i, t, age: 0 }); }
function emote(id, n) {
  const s = A.lob.slots.findIndex(x => x && x.cid === id); n |= 0;
  if (s < 0 || !EMOTES[n] || !inMatch() || !A.sim) return;
  const i = A.sim.humans[s] ? A.sim.humans[s].ctrl : s;
  if (n === 0) A.sim.call[i] = A.sim.t;
  bubble(i, EMOTES[n]); if (A.net) A.net.all({ t: 'emo', i, n });
}
function sendEmote(n) { if (!inMatch()) return; $('emo').hidden = true; if (isHost()) emote(cid, n); else if (A.net) A.net.send({ t: 'emo', n }); }

// ---------- التحكم ----------
const keys = new Set(), tch = { mx: 0, my: 0, sprint: false, pass: false, shoot: false };
const typing = e => e.target && e.target.tagName === 'INPUT';
addEventListener('keydown', e => {
  if (typing(e)) return;
  if (inMatch()) {
    if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    if (e.code === 'Escape') { $('modal').hidden ? pauseMenu() : resume(); return; }
    if (!e.repeat && /^(Digit|Numpad)[1-4]$/.test(e.code)) sendEmote(+e.code.slice(-1) - 1);
  }
  keys.add(e.code); padUse(null);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const K = (...c) => c.some(k => keys.has(k));
function readInput() {
  if (!$('modal').hidden) return { mx: 0, my: 0, btn: 0, ext: 0 };
  let mx = (K('ArrowRight', 'KeyD') ? 1 : 0) - (K('ArrowLeft', 'KeyA') ? 1 : 0), my = (K('ArrowDown', 'KeyS') ? 1 : 0) - (K('ArrowUp', 'KeyW') ? 1 : 0);
  if (mx && my) { mx *= 0.7071; my *= 0.7071; }
  let ext = 0, more = (K('KeyL') ? 8 : 0) | (K('KeyI') ? 16 : 0) | (K('KeyQ') ? 64 : 0), sp = K('ShiftLeft', 'ShiftRight'), pa = K('KeyJ', 'KeyX', 'KeyE'), sh = K('Space', 'KeyK', 'KeyC');
  if (tch.mx || tch.my) { mx = tch.mx; my = tch.my; }
  sp = sp || tch.sprint; pa = pa || tch.pass; sh = sh || tch.shoot;
  const g = getPad();
  if (g && !A.padWait) {
    const on = i => padOn(g, PMAP[i]);
    let x = g.axes[0] || 0, y = g.axes[1] || 0; const m = hyp(x, y);
    if (m < 0.2) x = y = 0; else { const k = Math.min(1, (m - 0.2) / 0.65) / m; x *= k; y *= k; }
    const rx = g.axes[2] || 0, ry = g.axes[3] || 0, rs = hyp(rx, ry) > 0.6 ? ((Math.round(Math.atan2(ry, rx) / (Math.PI / 4)) + 8) % 8) + 1 : 0;
    const b = (on(7) ? 1 : 0) | (on(0) ? 2 : 0) | (on(1) ? 4 : 0) | (on(2) ? 8 : 0) | (on(3) ? 16 : 0) | (on(5) ? 32 : 0) | (on(4) ? 64 : 0) | (on(6) ? 128 : 0);
    if (x || y || rs || b) padUse(g);
    if (A.pad) return { mx: clamp(x, -1, 1), my: clamp(y, -1, 1), btn: b, ext: 16 | rs };
  }
  return { mx: clamp(mx, -1, 1), my: clamp(my, -1, 1), btn: (sp ? 1 : 0) | (pa ? 2 : 0) | (sh ? 4 : 0) | more, ext };
}
// ---------- المانيطة (نفس أزرار فيفا) ----------
const padOn = (g, i) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.35); };
function getPad() {
  let first = null;
  for (const g of (navigator.getGamepads && navigator.getGamepads()) || []) {
    if (!g || !g.connected || g.buttons.length < 10) continue;
    if (A.padIx === g.index) return g;
    first = first || g;
  }
  return first;
}
// اللاعب كيستعمل المانيطة ولا الكلافيي؟
function padUse(g) {
  const t = !g ? '' : /054c|playstation|dualshock|dualsense|wireless controller/i.test(g.id) ? 'ps' : 'xb';
  if (g) A.padIx = g.index;
  if ((A.pad || '') === t) return;
  A.pad = t; if (t) A.padKind = t;
  if (inMatch()) { $('keys').innerHTML = t ? padHint() : $('keys').innerHTML; $('touch').hidden = !!t || !(COARSE && mySlot() >= 0); if (t) { $('keys').style.opacity = ''; clearTimeout(A.kt); A.kt = setTimeout(() => ($('keys').style.opacity = 0), 25000); } else showScreen(); }
}
const BN = { ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'], xb: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'] };
// التخصيص: كل حركة فأشمن زر (الترتيب: باس، تسديد، عالية، بينية، L1، R1، L2، سرعة، توقيف)
const PRESET = { fifa: [0, 1, 2, 3, 4, 5, 6, 7, 9], pes: [0, 2, 1, 3, 4, 7, 6, 5, 9] };
const PACT = ['باس / محاصرة', 'تسديد / دخلة واقفة', 'باس عالية / زحلقة', 'بينية / خروج الحارس', 'تبديل اللاعب / صيفط صاحبك', 'ملفوفة / صاحبك يضغط', 'حماية الكرة / دفاع مواجه', 'سرعة', 'توقيف الماتش'];
let PMAP = PRESET.fifa.slice();
try { const m = JSON.parse(localStorage.tiran_pad); if (Array.isArray(m) && m.length === 9 && new Set(m).size === 9 && m.every(i => Number.isInteger(i) && i >= 0 && i < 32 && i !== 16)) PMAP = m; } catch (e) {}
const bName = i => BN[A.padKind || 'ps'][i] || 'زر ' + (i + 1);
const padN = () => ({ a: bName(PMAP[0]), b: bName(PMAP[1]), x: bName(PMAP[2]), y: bName(PMAP[3]), lb: bName(PMAP[4]), rb: bName(PMAP[5]), lt: bName(PMAP[6]), rt: bName(PMAP[7]) });
function setMap(m) { PMAP = m; localStorage.tiran_pad = JSON.stringify(m); if (inMatch() && A.pad) $('keys').innerHTML = padHint(); remap(); }
function remap(focus) {
  const same = k => PRESET[k].every((v, i) => v === PMAP[i]);
  modal(`<h2>خصص الأزرار</h2><p>${getPad() ? 'ختار الحركة، ومن بعد ضغط الزر اللي بغيتي فالمانيطة.' : 'ربط المانيطة وضغط أي زر فيها باش تبدا.'}</p>
  <div class="seg"><button data-pre="fifa" class="${same('fifa') ? 'on' : ''}">بحال فيفا</button><button data-pre="pes" class="${same('pes') ? 'on' : ''}">بحال بيس</button></div>
  <div class="maps">${PACT.map((t, i) => `<button data-map="${i}" class="${A.cap === i ? 'on' : ''}"><span>${t}</span><kbd dir="${A.cap === i ? 'rtl' : 'ltr'}">${A.cap === i ? 'ضغط زر…' : bName(PMAP[i])}</kbd></button>`).join('')}</div>
  <button class="btn main" data-a="resume">صافي</button>`);
  if (focus !== undefined) { const e = document.querySelector(`[data-map="${focus}"]`); if (e) e.focus({ focusVisible: true }); }
}
// ملي كيختار حركة، أول زر كيتضغط كيولي ديالها. إلا كان عند حركة أخرى، كيتبادلو
function capture(cur, old) {
  if (A.padWait) { if (!cur.some(Boolean)) A.padWait = false; return; }
  const b = cur.findIndex((v, i) => v && !old[i] && i !== 16);
  if (b < 0) return;
  const i = A.cap, m = PMAP.slice(), j = m.indexOf(b);
  if (j >= 0) m[j] = m[i];
  m[i] = b; A.cap = null; A.padWait = true; setMap(m); remap(i);
}
function padHint() { const n = padN(); return `<div>باس / محاصرة <kbd>${n.a}</kbd></div><div>تسديد / دخلة <kbd>${n.b}</kbd></div><div>عالية / زحلقة <kbd>${n.x}</kbd></div><div>بينية / خروج الحارس <kbd>${n.y}</kbd></div><div>تبديل اللاعب <kbd>${n.lb}</kbd></div><div>سرعة <kbd>${n.rt}</kbd></div>`; }
function padHelp() {
  const n = padN(), r = (k, t) => `<dt dir="ltr">${k}</dt><dd>${t}</dd>`;
  A.cap = null;
  modal(`<h2>أزرار المانيطة</h2><div class="seg"><button data-pk="ps" class="${A.padKind !== 'xb' ? 'on' : ''}">PlayStation</button><button data-pk="xb" class="${A.padKind === 'xb' ? 'on' : ''}">Xbox</button></div>
  <div class="padc"><div><h3>الهجوم</h3><dl>${r(n.a, 'باس')}${r(n.b, 'تسديد')}${r(n.x, 'باس عالية')}${r(n.y, 'باس بينية')}${r(n.rt, 'سرعة')}${r(n.lt, 'حماية الكرة')}${r(n.rb + ' + ' + n.b, 'تسديدة ملفوفة')}${r(n.lb + ' + ' + n.b, 'تشيپ فوق الحارس')}${r(n.rb + ' + ' + n.a, 'باس قوية')}${r(n.lb + ' + ' + n.y, 'بينية عالية')}${r(n.lb, 'صيفط صاحبك يجري')}${r(n.b + ' → ' + n.a, 'تسديدة كاذبة')}${r('R', 'مراوغة')}</dl></div>
  <div><h3>الدفاع</h3><dl>${r(n.lb, 'تبديل اللاعب')}${r('R', 'تبديل للاعب فهاديك الجهة')}${r(n.a, 'محاصرة (بقى ضاغط)')}${r(n.b, 'دخلة واقفة')}${r(n.x, 'زحلقة')}${r(n.y, 'خروج الحارس')}${r(n.rb, 'صاحبك يضغط معاك')}${r(n.lt, 'دفاع مواجه للكرة')}${r(n.rt, 'سرعة')}</dl><p><small>طوّل الضغطة باش تزيد القوة. الأسهم ديال المانيطة: هضرة مع صحابك.</small></p><button class="btn" data-a="remap">خصص الأزرار</button></div></div><button class="btn main" data-a="resume">فهمت</button>`);
}
function rumble(ms, k) { const g = A.pad && getPad(), v = g && g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => {}); }
// المانيطة فالقوائم: الأسهم كيتحركو، ✕ كيختار، ○ كيرجع، Options كيوقف
function padUI() {
  const g = getPad(); if (!g) { A.padWait = false; return; }
  if ($('modal').hidden) A.cap = null;
  const cur = g.buttons.map((b, i) => padOn(g, i)), old = A.padOld || []; A.padOld = cur;
  const hit = i => cur[i] && !old[i], menu = !inMatch() || !$('modal').hidden;
  if (A.cap != null) return capture(cur, old);
  if (A.padWait && !cur.some(Boolean)) A.padWait = false;      // حتى يطلق الأزرار عاد يلعب
  if (hit(PMAP[8]) && inMatch()) { padUse(g); A.padWait = true; $('modal').hidden ? pauseMenu() : resume(); return; }
  if (!menu) { for (const [i, n] of [[12, 0], [15, 1], [13, 2], [14, 3]]) if (hit(i) && !PMAP.includes(i)) { padUse(g); sendEmote(n); } return; }
  const ax = Math.abs(g.axes[0]) > 0.6 ? [Math.sign(g.axes[0]), 0] : Math.abs(g.axes[1]) > 0.6 ? [0, Math.sign(g.axes[1])] : null;
  let d = hit(12) ? [0, -1] : hit(13) ? [0, 1] : hit(14) ? [-1, 0] : hit(15) ? [1, 0] : null;
  if (ax && performance.now() > (A.padRep || 0)) { d = ax; A.padRep = performance.now() + 230; } else if (!ax) A.padRep = 0;
  const root = $('modal').hidden ? $('ui') : $('modal');
  const all = [...root.querySelectorAll('button:not(:disabled),input')];
  if (!all.length) return;
  let f = all.includes(document.activeElement) ? document.activeElement : null;
  if (d) {
    padUse(g);
    if (!f) f = root.querySelector('.main') || all[0];
    else {
      const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(f); let best = null, bs = 1e9;
      for (const e of all) { if (e === f) continue; const q = c(e), dx = q[0] - x, dy = q[1] - y, al = dx * d[0] + dy * d[1], pe = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (al < 6) continue; const s = al + pe * 1.8; if (s < bs) { bs = s; best = e; } }
      if (best) f = best;
    }
    f.focus({ focusVisible: true }); f.scrollIntoView({ block: 'nearest' });
  } else if (hit(0)) {
    padUse(g); A.padWait = true;
    if (!f) { f = root.querySelector('.main') || all[0]; f.focus({ focusVisible: true }); }
    else {
      const ds = Object.entries(f.dataset)[0], v = f.dataset.v; f.click();
      // الفيستيير كيتعاود يترسم: كنرجعو لنفس الزر
      if (ds && !document.contains(f)) { const e = [...document.querySelectorAll(`[data-${ds[0]}="${ds[1]}"]`)].find(z => z.dataset.v === v && !z.disabled); if (e) e.focus({ focusVisible: true }); }
    }
  } else if (hit(1) && !$('modal').hidden && !root.querySelector('.spin')) { A.padWait = true; resume(); }
}
addEventListener('gamepadconnected', e => { padUse(e.gamepad); toast('المانيطة مربوطة.'); if ($('modal').querySelector('.maps')) remap(); });
addEventListener('gamepaddisconnected', () => { if (A.pad) { padUse(null); if (inMatch() && !A.net && $('modal').hidden) pauseMenu(); } });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') padUse(null); });
// الجويستيك
(() => {
  const z = $('stickZone'), st = $('stick'), kn = $('knob'); let id = null, cx = 0, cy = 0;
  const move = e => {
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = hyp(dx, dy), m = 48;
    if (d > m) { dx *= m / d; dy *= m / d; }
    kn.style.transform = `translate(${dx}px,${dy}px)`;
    const q = Math.min(1, d / 34); tch.mx = d < 8 ? 0 : dx / Math.min(d, m) * q; tch.my = d < 8 ? 0 : dy / Math.min(d, m) * q;
  };
  z.addEventListener('pointerdown', e => {
    if (id !== null) return; id = e.pointerId; z.setPointerCapture(id);
    const r = z.getBoundingClientRect(); cx = clamp(e.clientX, 62, r.right); cy = Math.min(e.clientY, r.bottom - 62);
    st.style.left = cx - r.left - 62 + 'px'; st.style.bottom = 'auto'; st.style.top = cy - r.top - 62 + 'px'; move(e); e.preventDefault();
  });
  z.addEventListener('pointermove', e => e.pointerId === id && move(e));
  const up = e => { if (e.pointerId !== id) return; id = null; tch.mx = tch.my = 0; kn.style.transform = ''; st.style.left = st.style.top = st.style.bottom = ''; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
  for (const [b, k] of [['bSprint', 'sprint'], ['bPass', 'pass'], ['bShoot', 'shoot']]) {
    const el = $(b);
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} tch[k] = true; el.classList.add('on'); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { tch[k] = false; el.classList.remove('on'); });
  }
  $('bEmo').addEventListener('click', () => { $('emo').hidden = !$('emo').hidden; });
  $('emo').innerHTML = EMOTES.map((t, i) => `<button data-emo="${i}">${t}</button>`).join('');
  for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => !typing(e) && e.preventDefault(), { passive: false });
})();

// ---------- الصور اللي جاية من الهوست ----------
function pushSnap(s) {
  const b = A.buf, l = b[b.length - 1];
  if (l && s.t <= l.t) { if (l.t - s.t > 2) b.length = 0; else return; }
  if (s.phase === PH.GOAL && (!l || l.phase !== PH.GOAL)) A.goalT = s.t;
  b.push(s); while (b.length > 400) b.shift();
  const o = s.t - performance.now() / 1000;
  if (A.off === null || Math.abs(o - A.off) > 1) { A.off = o; A.jit = 0.02; }
  else { A.jit += (Math.abs(o - A.off) - A.jit) * 0.05; A.off += (o - A.off) * (o > A.off ? 0.25 : 0.02); }
  if (!isHost()) reconcile(s);
}
const lerp = (a, b, t) => a + (b - a) * t;
function viewAt(t) {
  const b = A.buf; if (!b.length) return null;
  let i = b.length - 1; while (i > 0 && b[i].t > t) i--;
  const p = b[i], n = b[i + 1] || p, k = n === p ? 0 : clamp((t - p.t) / (n.t - p.t), 0, 1);
  const jump = p.phase !== n.phase && n.phase === PH.KICK, ex = n === p ? clamp(t - p.t, 0, 0.12) : 0;
  const v = Object.assign({}, p, { phT: p.phT - (t - p.t), clock: p.clock, p: [], b: {} });
  for (const f of ['x', 'y', 'z']) v.b[f] = jump ? p.b[f] : lerp(p.b[f], n.b[f], k);
  v.b.vx = p.b.vx; v.b.vy = p.b.vy;
  if (ex && p.phase === PH.PLAY) { v.b.x += p.b.vx * ex; v.b.y += p.b.vy * ex; }
  p.p.forEach((a, j) => { const c = jump ? a : n.p[j]; v.p.push({ x: lerp(a.x, c.x, k) + a.vx * ex, y: lerp(a.y, c.y, k) + a.vy * ex, vx: a.vx, vy: a.vy, dir: a.dir + angDiff(c.dir, a.dir) * k, st: a.st, kick: a.kick, tired: a.tired, hold: a.hold, stam: a.stam }); });
  return v;
}
function simView(s, ex) {
  if (s.phase === PH.KICK || s.phase === PH.END) ex = 0;
  return {
    t: s.t, phase: s.phase, phT: s.phT, clock: s.clock, gold: s.gold, score: s.score, owner: s.owner,
    b: { x: s.b.x + s.b.vx * ex, y: s.b.y + s.b.vy * ex, z: Math.max(0, s.b.z + s.b.vz * ex), vx: s.b.vx, vy: s.b.vy },
    p: s.p.map(p => ({ x: p.x + p.vx * ex, y: p.y + p.vy * ex, vx: p.vx, vy: p.vy, dir: p.dir, st: p.st, kick: p.kickT > 0, tired: p.tired, hold: s.gkHold(p), stam: p.stam })),
    h: s.humans.map(h => ({ ctrl: h ? h.ctrl : -1 }))
  };
}
// ---------- اللاعب ديالي كيتحرك فالحين (بلا ما يتسنى الهوست) ----------
function predTick() {
  const inp = readInput(), seq = (A.seq = (A.seq + 1) & 65535), P = A.pred;
  if (P) {
    const r = assist(P, P.i < 5 ? 1 : -1, inp.btn, inp.ext & 16, inp.mx, inp.my, P.own, P.b);
    r.sp = r.sp && !P.tired && P.stam > 0.01; r.fx = P.b.x; r.fy = P.b.y; assistMove(P, r, P.has, 1 / 60); A.hist[seq & 255] = { s: seq, x: P.x, y: P.y }; }
  const ch = inp.btn !== A.lastBtn || inp.ext !== A.lastExt || (!inp.mx && !inp.my) !== A.lastStill;
  if (A.net && (ch || A.dup > 0 || seq % 2 === 0)) {
    A.dup = ch ? 2 : A.dup - 1;                                  // الأزرار كيتصيفطو 3 المرات باش ما يضيعوش
    const d = new DataView(new ArrayBuffer(6)); d.setUint8(5, inp.ext); d.setUint16(0, seq); d.setInt8(2, Math.round(inp.mx * 100)); d.setInt8(3, Math.round(inp.my * 100)); d.setUint8(4, inp.btn);
    A.net.input(d.buffer, ch);
  }
  A.lastBtn = inp.btn; A.lastExt = inp.ext; A.lastStill = !inp.mx && !inp.my;
}
function reconcile(s) {
  const m = mySlot(), h = m >= 0 ? s.h[m] : null;
  if (!h || h.ctrl < 0 || s.phase !== PH.PLAY) { A.pred = null; return; }
  const p = s.p[h.ctrl];
  if (p.st) { A.pred = null; return; }
  if (!A.pred || A.pred.i !== h.ctrl) { A.pred = { i: h.ctrl, x: p.x, y: p.y, vx: p.vx, vy: p.vy, dir: p.dir, stam: p.stam }; A.hist = []; }
  const P = A.pred; P.stam = p.stam; P.tired = p.tired; P.has = s.owner === h.ctrl; P.b = s.b;
  P.own = s.owner < 0 ? 0 : P.has ? 1 : (s.owner < 5) === (h.ctrl < 5) ? 2 : s.p[s.owner].hold ? 0 : 3;
  const o = A.hist[h.ack & 255];
  if (o && o.s === h.ack) {
    const ex = p.x - o.x, ey = p.y - o.y, e = hyp(ex, ey);
    if (e > 150) { P.x = p.x; P.y = p.y; P.vx = p.vx; P.vy = p.vy; A.hist = []; }
    else { const k = e > 45 ? 0.22 : 0.1; P.x += ex * k; P.y += ey * k; for (const q of A.hist) if (q) { q.x += ex * k; q.y += ey * k; } }
  }
}

// ---------- العرض ----------
function startView() {
  if (COARSE && innerWidth < innerHeight) toast('دوّر التيليفون باش تشوف التيران أحسن.');
  A.buf = []; A.off = null; A.pred = null; A.acc2 = 0; A.ofs = { x: 0, y: 0 }; A.shown = null; A.bubbles = []; A.charge = 0; A.cd = 0;
  R.reset(); modal(''); $('banner').classList.remove('on');
  try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (A.fl || now)) / 1000, 0.1); A.fl = now; padUI();
  if (inMatch()) matchFrame(dt); else demoFrame(dt);
}
function demoFrame(dt) {
  // ماتش ديال الذكاء الاصطناعي ورا الواجهة
  const L = A.lob, stad = L ? L.set.stad : 0, kits = L ? L.kits : [0, 1];
  if (!A.demo || A.demo.phase === PH.END) { A.demo = new Sim({ dur: 600, lvl: 2, sw: false }); A.demo.phT = 0.5; A.dacc = 0; }
  A.dacc += dt; while (A.dacc > 1 / 60) { A.dacc -= 1 / 60; A.demo.step(1 / 60); for (const e of A.demo.ev) if (e.k === 'goal') R.confetti(e.team); A.demo.ev.length = 0; }
  Sound.ambience(0); R.scene(stad, kits); R.draw(simView(A.demo, A.dacc), { me: -1, menu: true }, dt);
}
function matchFrame(dt) {
  const L = A.lob; hostTick();
  if (!inMatch()) return;
  const host = isHost() && A.sim; let v;
  if (host) v = simView(A.sim, A.paused ? 0 : A.acc);
  else {
    A.acc2 += dt; while (A.acc2 >= 1 / 60) { A.acc2 -= 1 / 60; predTick(); }
    const delay = A.net && A.net.relay ? 0.16 : clamp(0.045 + (A.jit || 0) * 2, 0.05, 0.14);
    v = viewAt(performance.now() / 1000 + (A.off || 0) - delay);
  }
  R.scene(L.set.stad, L.kits);
  if (!v) return;
  const ms = mySlot(), me = ms >= 0 && v.h[ms] ? v.h[ms].ctrl : -1;
  if (!host && me >= 0) {
    const raw = v.p[me], P = A.pred && A.pred.i === me ? A.pred : null, src = P ? 'p' + me : 'i' + me, t = P || raw;
    if (A.src !== src) { if (A.shown && A.src && A.src.slice(1) === String(me)) { const ox = A.shown.x - t.x, oy = A.shown.y - t.y; A.ofs = hyp(ox, oy) < 150 ? { x: ox, y: oy } : { x: 0, y: 0 }; } else A.ofs = { x: 0, y: 0 }; A.src = src; }
    const f = Math.exp(-dt * 9); A.ofs.x *= f; A.ofs.y *= f;
    const x = t.x + A.ofs.x, y = t.y + A.ofs.y;
    if (v.owner === me) { v.b.x += x - raw.x; v.b.y += y - raw.y; }
    A.shown = { x, y }; v.p[me] = Object.assign(raw, { x, y }, P ? { vx: P.vx, vy: P.vy, dir: P.dir } : null);
  }
  // الشحنة ديال التسديد
  const inp = readInput();
  const cb = inp.btn & (inp.ext & 16 ? 30 : 4), fake = (inp.btn & 4) && (inp.btn & 2);
  A.charge = v.owner === me && me >= 0 && v.phase === PH.PLAY && cb && !fake && (A.charge > 0 || !A.prevSh) ? Math.min((A.charge || 0) + dt / 0.75, cb & 4 ? 1 : 0.9) : 0; A.prevSh = !!cb;
  for (const b of A.bubbles) b.age += dt; A.bubbles = A.bubbles.filter(b => b.age < 2.2);
  const humans = v.h.map((h, i) => ({ ctrl: h.ctrl, name: L.slots[i] && L.slots[i].name })).filter(h => h.ctrl >= 0);
  // الإعادة
  const el = GOAL_TOTAL - GOAL_LIVE - v.phT, rep = v.phase === PH.GOAL && el > 0;
  if (rep && A.goalT) {
    const r = viewAt(A.goalT - 2.75 + el * 0.7);
    if (r) { if (!A.rep) { R.reset(); $('banner').classList.remove('on'); } A.rep = true; R.draw(r, { me: -1, humans: r.h.map((h, i) => ({ ctrl: h.ctrl, name: L.slots[i] && L.slots[i].name })).filter(h => h.ctrl >= 0), zoom: 1.35, replay: true }, dt * 0.7); }
  } else {
    if (A.rep) { A.rep = false; R.reset(); }
    const heat = clamp(1 - (F.W / 2 - Math.abs(v.b.x)) / 380, 0, 1);
    Sound.ambience(Math.round((0.05 + heat * 0.05) * 50) / 50);
    R.draw(v, { me, humans, charge: A.charge, bubbles: A.bubbles, heat, map: true, touch: !$('touch').hidden, safe: A.safe, mapY: innerWidth < 640 ? 64 : innerHeight < 480 ? 12 : 16 }, dt);
  }
  $('rep').classList.toggle('on', !!A.rep); document.body.classList.toggle('replay', !!A.rep);
  // اللوحة
  txt('s0', v.score[0]); txt('s1', v.score[1]);
  const c = Math.ceil(v.clock); txt('clk', `${(c / 60) | 0}:${String(c % 60).padStart(2, '0')}`); $('clk').classList.toggle('hot', !!v.gold || c <= 20);
  if (v.phase === PH.KICK && v.phT > 0.05) { const n = Math.ceil(v.phT); if (v.phT <= 3 && n !== A.cd && (A.cd || n === 3)) { A.cd = n; banner(String(n), n === 3 && me >= 0 ? (ms < 5 ? 'كتهاجم لليمين ⟶' : '⟵ كتهاجم لليسار') : '', 900); Sound.play('tick'); } }
  else if (v.phase === PH.PLAY) A.cd = 0;
  const mate = v.owner >= 0 && me >= 0 && (v.owner < 5) === (me < 5);
  if (me >= 0 && !$('touch').hidden) { txt('bShoot', mate ? 'تسديد' : me % 5 === 0 ? 'ارتمي' : 'زحلق'); txt('bPass', v.owner === me ? 'باس' : mate ? 'عطيني' : L.set.sw && ms % 5 ? 'بدّل' : 'باس'); }
  if (A.net && !A.net.isHost) txt('net', A.net.relay ? 'اتصال عبر السيرفر' : ''); else txt('net', '');
}
const tc = {}; function txt(id, s) { if (tc[id] !== s) { tc[id] = s; $(id).textContent = s; } }

// ---------- الشاشات ----------
function hudNames() { for (const t of [0, 1]) { const e = $('tm' + t), k = kit(t); e.textContent = k.n; e.style.background = k.a; e.style.color = k.t; } }
function showScreen() {
  const L = A.lob, u = $('ui'), m = inMatch();
  $('hud').hidden = !m; document.body.classList.toggle('tch', COARSE); $('touch').hidden = !(m && COARSE && !A.pad && mySlot() >= 0); $('emo').hidden = true;
  if (m) {
    u.innerHTML = ''; hudNames();
    $('keys').innerHTML = A.pad ? padHint() : `<div>الحركة <kbd>WASD</kbd> أو <kbd>← ↑ ↓ →</kbd></div><div>باس (طوّل: عالية) <kbd>J</kbd></div><div>تسديد / زحلقة <kbd>Space</kbd></div><div>سرعة <kbd>Shift</kbd></div>`;
    clearTimeout(A.kt); $('keys').style.opacity = ''; A.kt = setTimeout(() => ($('keys').style.opacity = 0), 25000);
    return;
  }
  if (!L) return home();
  if (L.st === 'end' && L.res) return result();
  lobby();
}
function home() {
  const code = new URLSearchParams(location.search).get('room') || '';
  $('ui').innerHTML = `<div class="home">
    <h1>تيران</h1><p class="sub">كورة 5 ضد 5 مع صحابك. اللي ناقص كيعوضو الذكاء الاصطناعي.</p>
    <div class="panel">
      <label>سميتك<input type="text" id="nm" maxlength="14" autocomplete="off" value="${esc(A.name)}"></label>
      ${code ? `<button class="btn main" data-a="joinurl">دخل للروم ${esc(code.slice(0, 4).toUpperCase())}</button><button class="btn" data-a="create">قاد روم جديدة</button>`
      : `<button class="btn main" data-a="create">قاد روم</button><div class="or">ولا عندك كود؟</div><form class="join" id="jf"><input type="text" id="cd" maxlength="4" placeholder="الكود" autocomplete="off" autocapitalize="characters" aria-label="كود الروم"><button class="btn">دخل</button></form>`}
      <button class="btn" data-a="solo">لعب بوحدك</button>
    </div>
    <p class="credit"><button class="linkb" data-a="help">كيفاش كتلعب</button> <button class="linkb" data-a="pad">أزرار المانيطة</button><br>برمجة: المهدي وهبي</p></div>`;
  if ($('jf')) $('jf').onsubmit = e => { e.preventDefault(); joinRoom($('cd').value); };
}
const POS = [[7, 50], [20, 50], [32, 20], [32, 80], [42, 50]];
function lobby() {
  const L = A.lob, h = isHost(), n = L.slots.filter(Boolean).length, dis = h ? '' : 'disabled';
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-set="${k}" data-v="${v}" class="${String(L.set[k]) === String(v) ? 'on' : ''}" ${dis}>${t}</button>`).join('')}</div>`;
  const team = t => { const c = L.slots.filter((s, i) => s && (i < 5 ? 0 : 1) === t).length, b = `${shirtSVG(kit(t), false, t, '')}<span>${kit(t).n}<small>${h ? 'بدّل القميص' : c + ' لاعبين حقيقيين'}</small></span>`; return h ? `<button data-kit="${t}">${b}</button>` : `<div>${b}</div>`; };
  const top = $('ui').scrollTop;
  $('ui').innerHTML = `<div class="panel lobby">
    <div class="lhead">${L.code ? `<div><p>كود الروم</p><div class="code">${esc(L.code)}</div></div><button class="btn" data-a="share">صيفط الرابط</button>` : '<h2 style="font:400 30px/1 var(--disp)">ماتش بوحدك</h2>'}
      <span class="sp"></span><p>${L.code ? `${n} من 10 داخلين. ${10 - n ? 'الباقي كيلعب بلاصتهم الذكاء الاصطناعي.' : 'التيران عامر!'}` : 'الذكاء الاصطناعي كيلعب معاك وضدك.'}<br>كليكي على قميص خاوي باش تبدل بلاصتك.</p></div>
    <div class="teams">${team(0)}<span class="vs">ضد</span>${team(1)}</div>
    <div class="field">${L.slots.map((s, i) => { const t = i < 5 ? 0 : 1, p = POS[i % 5], u = t ? 100 - p[0] : p[0], me = s && s.cid === cid; return `<button class="slot ${s ? (me ? 'me' : '') : 'ai'}" style="--u:${u}%;--v:${p[1]}%" data-slot="${i}" ${s ? 'disabled' : ''} aria-label="${ROLES[i % 5]}">${shirtSVG(kit(t), i % 5 === 0, t, [1, 4, 7, 11, 9][i % 5])}<span>${s ? esc(s.name) : ROLES[i % 5] + ' AI'}</span></button>`; }).join('')}</div>
    ${L.spect.length ? `<p class="spec">كيتفرجو: ${L.spect.map(s => esc(s.name)).join('، ')}</p>` : ''}
    <div class="sets">
      <div class="set"><span>التيران</span>${seg('stad', STADS.map((s, i) => [i, s.replace('تيران ', '').replace('الملعب ', '')]))}</div>
      <div class="set"><span>المدة</span>${seg('dur', [[180, '3 د'], [300, '5 د'], [480, '8 د']])}</div>
      <div class="set"><span>مستوى الذكاء الاصطناعي</span>${seg('lvl', LEVELS.map((s, i) => [i, s]))}</div>
      <div class="set"><span>التحكم</span>${seg('sw', [[true, 'كتبدل بين اللاعبين'], [false, 'لاعب واحد']])}</div>
    </div>
    <div class="lfoot">${h ? '<button class="btn main" data-a="start">بدا الماتش</button>' : `<div class="wait">كنتسناو ${esc((L.slots.find(s => s && s.cid === L.host) || L.spect.find(s => s.cid === L.host) || { name: 'الهوست' }).name)} يبدا الماتش</div>`}<button class="btn" data-a="help">كيفاش كتلعب</button><button class="btn" data-a="leave">خرج</button></div></div>`;
  $('ui').scrollTop = top;
}
function result() {
  const L = A.lob, r = L.res, s = r.score, ms = mySlot(), w = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1, k0 = kit(0), k1 = kit(1);
  const head = w < 0 ? 'تعادل' : ms < 0 ? `ربحو ${kit(w).n}` : (ms < 5 ? 0 : 1) === w ? 'ربحتو!' : 'خسرتو هاد المرة';
  const tt = r.stats.poss[0] + r.stats.poss[1] || 1, ps = Math.round(r.stats.poss[0] / tt * 100);
  const vis = c => (c === '#23242e' ? '#6b6d7c' : c);
  const st = (n, a, b, u) => `<div class="stat">${a}${u || ''}<div>${n}<i><u style="flex:${a + (a + b ? 0 : 1)};background:${vis(k0.a)}"></u><u style="flex:${b + (a + b ? 0 : 1)};background:${vis(k1.a)}"></u></i></div>${b}${u || ''}</div>`;
  const gl = t => r.goals.filter(g => g.team === t).map(g => `<p>${esc(g.n)}${g.own ? ' (على راسو)' : ''} <small>${Math.floor(g.t / 60) + 1}'${g.as ? ' · باس ' + esc(g.as) : ''}</small></p>`).join('');
  const m = r.mvp, mt = [m.p.g && `${m.p.g} أهداف`, m.p.a && `${m.p.a} باسات حاسمة`, m.p.sv && `${m.p.sv} تصديات`, m.p.st && `${m.p.st} استرجاع كرة`].filter(Boolean).slice(0, 3).join(' · ');
  $('ui').innerHTML = `<div class="panel res"><h2>${head}</h2>
    <div class="fin"><div>${shirtSVG(k0, false, 0, '')}${k0.n}</div><b>${s[0]} - ${s[1]}</b><div>${shirtSVG(k1, false, 1, '')}${k1.n}</div></div>
    ${r.goals.length ? `<div class="gl"><div>${gl(0)}</div><div>${gl(1)}</div></div>` : ''}
    <div>${st('الاستحواذ', ps, 100 - ps, '%')}${st('التسديدات', ...r.stats.shots)}${st('الباسات', ...r.stats.passes)}${st('التصديات', ...r.stats.saves)}</div>
    <p class="mvp">أحسن لاعب <b>${esc(m.n)}</b>${mt ? `<br><small>${mt}</small>` : ''}</p>
    <div class="lfoot">${isHost() ? '<button class="btn main" data-a="start">ماتش آخر</button><button class="btn" data-a="back">رجع للفيستيير</button>' : '<div class="wait">كنتسناو الهوست</div>'}<button class="btn" data-a="leave">خرج</button></div></div>`;
}
function pauseMenu() {
  if (!inMatch()) return;
  A.paused = !A.net;
  modal(`<h2>${A.paused ? 'الماتش واقف' : 'القائمة'}</h2><button class="btn main" data-a="resume">كمل اللعب</button><button class="btn" data-a="mute">${Sound.muted ? 'شعل الصوت' : 'طفي الصوت'}</button><button class="btn" data-a="help">كيفاش كتلعب</button><button class="btn" data-a="pad">أزرار المانيطة</button><button class="btn" data-a="full">الشاشة كاملة</button>${isHost() ? '<button class="btn" data-a="stop">سالي الماتش</button>' : ''}<button class="btn bad" data-a="leave">خرج من ${A.net ? 'الروم' : 'الماتش'}</button>`);
}
function resume() { A.paused = false; A.last = performance.now(); modal(''); }
function help() {
  if (A.pad) return padHelp();
  modal(`<h2>كيفاش كتلعب</h2><dl>${COARSE
    ? '<dt>الجويستيك</dt><dd>الحركة، حط صبعك فين بغيتي فالجهة ديال ليسر</dd><dt>باس</dt><dd>ضغطة: باس فالأرض. طوّل: باس عالية</dd><dt>تسديد</dt><dd>طوّل باش تقوى. إلا حمارت غادي تطلع الفوق</dd><dt>سرعة</dt><dd>ضغط عليها باش تجري، ورد البال للنفس</dd>'
    : '<dt>الحركة</dt><dd>WASD أو الأسهم</dd><dt>باس</dt><dd>J أو X. ضغطة: فالأرض. طوّل: عالية</dd><dt>تسديد</dt><dd>Space أو K. طوّل باش تقوى. إلا حمارت غادي تطلع الفوق</dd><dt>سرعة</dt><dd>Shift، ورد البال للنفس</dd><dt>هضرة</dt><dd>1 حتى 4</dd><dt>زيادة</dt><dd>L باس عالية، I بينية، Q تبديل اللاعب</dd>'}
    <dt>بلا كرة</dt><dd>زر الباس كيبدل اللاعب ولا كيطلب الكرة، وزر التسديد كيدير زحلقة</dd><dt>الحارس</dt><dd>فالمربع ديالو كيشد الكرة بيديه، وزر التسديد كيخليه يرتمي</dd><dt>الجناب</dt><dd>ماكاينش التماس: الكرة كتضرب فالحيط وكترجع</dd></dl><button class="btn main" data-a="resume">فهمت</button>`);
}
async function share() {
  const u = location.origin + url(A.lob.code), t = `يلاه نلعبو كورة 5 ضد 5! الكود: ${A.lob.code}`;
  if (navigator.share && COARSE) { try { await navigator.share({ title: 'تيران', text: t, url: u }); } catch (e) {} return; }
  try { await navigator.clipboard.writeText(`${t}\n${u}`); toast('الرابط تكوبيا، صيفطو لصحابك.'); } catch (e) { toast(u); }
}
function fullscreen(force) {
  if (!force && !COARSE) return; const d = document.documentElement;
  if (document.fullscreenElement) { if (force) document.exitFullscreen(); return; }
  if (d.requestFullscreen) d.requestFullscreen().then(() => screenLock()).catch(() => {}); else if (force) toast('هاد المتصفح ما كيدعمش الشاشة الكاملة.');
}
function screenLock() { try { window.screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset, L = A.lob;
  if (b.closest('#ui,#modal,#emo')) Sound.play('ui');
  if (d.pre) { A.cap = null; setMap(PRESET[d.pre].slice()); document.querySelector(`[data-pre="${d.pre}"]`).focus(); return; }
  if (d.map) {
    if (!getPad()) return toast('ربط المانيطة وضغط أي زر فيها بعدا.');
    A.cap = A.cap === +d.map ? null : +d.map; A.padWait = true; return remap(+d.map);
  }
  if (d.pk) { A.padKind = d.pk; return padHelp(); }
  if (d.emo) return sendEmote(+d.emo);
  if (d.slot && L) return isHost() ? takeSlot(cid, +d.slot) : A.net && A.net.send({ t: 'slot', i: +d.slot });
  if (d.set && isHost()) { L.set[d.set] = d.v === 'true' ? true : d.v === 'false' ? false : +d.v; localStorage.tiran_set = JSON.stringify(L.set); return pushLobby(); }
  if (d.kit && isHost()) { const t = +d.kit; do L.kits[t] = (L.kits[t] + 1) % KITS.length; while (L.kits[0] === L.kits[1]); return pushLobby(); }
  if (b.id === 'menuBtn') return pauseMenu();
  switch (d.a) {
    case 'create': createRoom(); break;
    case 'joinurl': joinRoom(new URLSearchParams(location.search).get('room') || ''); break;
    case 'solo': solo(); break;
    case 'start': startMatch(); break;
    case 'back': L.st = 'lobby'; L.res = null; pushLobby(); break;
    case 'share': share(); break;
    case 'leave': leave(); break;
    case 'help': help(); break;
    case 'pad': padHelp(); break;
    case 'remap': A.cap = null; remap(); break;
    case 'resume': resume(); break;
    case 'mute': Sound.toggle(); pauseMenu(); break;
    case 'full': fullscreen(true); break;
    case 'stop': modal(''); A.paused = false; A.last = performance.now(); if (A.sim && A.sim.phase !== PH.END) A.sim.finish(); break;
  }
});
const safeL = () => { R.size(); A.safe = parseFloat(getComputedStyle($('hud')).paddingLeft) || 0; };
addEventListener('resize', safeL); safeL();
addEventListener('pagehide', () => { if (A.net) { if (A.net.isHost) A.net.all({ t: 'bye' }); else if (A.net.sig) A.net.sig.send('bye', {}); } });
// القمصان كيتعاودو يترسمو ملي كيوصل الخط
document.fonts && Promise.all([document.fonts.load('20px Lalezar', 'تيران'), document.fonts.load('700 20px Rubik', '9')]).then(() => { R.kk = null; R.stad = undefined; }).catch(() => {});
showScreen(); requestAnimationFrame(frame);
// رفريش: كيرجع للروم بوحدو
if (sessionStorage.tiran_room && A.name && new URLSearchParams(location.search).get('room') === sessionStorage.tiran_room) joinRoom(sessionStorage.tiran_room);
