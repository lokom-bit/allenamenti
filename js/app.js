// app.js — interfaccia del Diario allenamenti.
import {
  parseWorkout, uid, num, normName, fmtKg, fmtRest, restInput, parseRest,
  spec, rowLabel, usym, durSec, workoutText, newRow,
} from './parser.js';
import { db } from './store.js';

// ---------- utilità ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const last = a => a[a.length - 1];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = n => String(n).padStart(2, '0');
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const toDate = iso => { const [y, m, d] = String(isISO(iso) ? iso : todayISO()).split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (iso, o) => new Intl.DateTimeFormat('it-IT', o).format(toDate(iso));
const fmtShort = iso => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const grow = t => { if (!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
const keepScroll = fn => { const y = scrollY; fn(); scrollTo(0, y); };

const P = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  chart: '<path d="M4 4v16h16"/><path d="M8 15l3.5-4 3 2.5L20 7"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
  share: '<path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  paste: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a1 1 0 011 1v14a1 1 0 01-1 1H6a1 1 0 01-1-1V6a1 1 0 011-1h2M9 12h6M9 16h4"/>',
  download: '<path d="M12 3v13M7 11l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 17V4M7 9l5-5 5 5M4 21h16"/>',
  reset: '<path d="M3 12a9 9 0 103-6.7L3 8M3 3v5h5"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

// bilanciere con dischi: l'illustrazione degli stati vuoti
const BARBELL = `<svg class="art" viewBox="0 0 320 140" aria-hidden="true">
<rect x="6" y="66" width="308" height="8" rx="4" fill="currentColor" opacity=".3"/>
<rect x="44" y="14" width="22" height="112" rx="5" fill="var(--p1)"/><rect x="68" y="24" width="18" height="92" rx="5" fill="var(--p2)"/>
<rect x="88" y="36" width="14" height="68" rx="4" fill="var(--p3)"/><rect x="104" y="54" width="10" height="32" rx="3" fill="currentColor" opacity=".55"/>
<rect x="254" y="14" width="22" height="112" rx="5" fill="var(--p1)"/><rect x="234" y="24" width="18" height="92" rx="5" fill="var(--p2)"/>
<rect x="218" y="36" width="14" height="68" rx="4" fill="var(--p3)"/><rect x="206" y="54" width="10" height="32" rx="3" fill="currentColor" opacity=".55"/></svg>`;

const EXAMPLE = `FORZA
Mob warm up
Bird dog 2x10 per gamba
plank lat + abd hip 2x10
2 leg curl Swiss ball 2x8
Shell clam 2x8 per lato
Trazioni  2x8
Leg press 2x8 *90kg* (spinta 2 gambe / ritorno 1 gamba ultra lento)

Hip thrust  x6 70% 125kg p3’ + 3x180kg- 2x190kg - 2x210kg-massimale 216kg (carico in crescendo p5’)
Squat jump 4x (iso 4")

Calf iso 4x5" per gamba tre posizioni con giubbotto
Rebound 4x15-20" con giubbotto (alternare con Calf iso)`;

const SYNTAX = [
  ['2x10', '2 serie da 10 ripetizioni'],
  ['x6', '1 serie da 6 ripetizioni'],
  ['3x180kg', '3 ripetizioni con 180 kg'],
  ['4x5"', '4 serie da 5 secondi'],
  ['70%', 'percentuale del massimale'],
  ["p3'", 'recupero di 3 minuti'],
  ['per gamba, per lato', 'esercizio su un lato'],
  ['+  oppure  -', 'separano serie diverse dello stesso esercizio'],
  ['( … )', 'nota'],
  ['riga vuota', 'nuovo blocco'],
  ['RIGA IN MAIUSCOLO', 'titolo, poi nome del blocco'],
  ['21/12/2026', 'data dell’allenamento'],
];
const SIDES = ['', 'per gamba', 'per lato', 'per braccio'];

// ---------- stato ----------
const S = {
  ws: [], settings: { autoRest: true, sound: true }, route: { name: 'list' },
  q: '', pq: '', edit: null, sheet: null, bsel: null, installEvt: null,
  lastBackup: null, toastFn: null, ro: null, dateTouched: false,
};
let depth = 0;

const normRow = r => ({
  id: r?.id || uid(),
  sets: Math.max(1, parseInt(r?.sets, 10) || 1),
  val: String(r?.val ?? ''),
  unit: ['rip', 'sec', 'min'].includes(r?.unit) ? r.unit : 'rip',
  kg: num(r?.kg), pct: num(r?.pct), rest: num(r?.rest),
  done: Math.max(0, parseInt(r?.done, 10) || 0),
});
const normEx = e => ({
  id: e?.id || uid(), name: String(e?.name ?? ''), side: String(e?.side ?? ''),
  note: String(e?.note ?? ''), done: !!e?.done,
  rows: Array.isArray(e?.rows) ? e.rows.map(normRow) : [],
});
const normW = w => ({
  id: String(w.id || uid()), title: String(w.title ?? 'Allenamento'),
  date: isISO(w.date) ? w.date : todayISO(), note: String(w.note ?? ''),
  source: String(w.source ?? ''), created: +w.created || Date.now(), updated: +w.updated || Date.now(),
  blocks: (Array.isArray(w.blocks) ? w.blocks : []).map(b => ({
    id: b?.id || uid(), name: String(b?.name ?? ''),
    items: Array.isArray(b?.items) ? b.items.map(normEx) : [],
  })),
});

const sorted = () => [...S.ws].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
const curW = () => S.ws.find(w => w.id === S.route.id);
function findEx(w, eid) {
  if (!w) return null;
  for (const b of w.blocks) {
    const i = b.items.findIndex(e => e.id === eid);
    if (i >= 0) return { b, i, e: b.items[i] };
  }
  return null;
}
function stats(w) {
  let tot = 0, done = 0;
  for (const b of w.blocks) for (const e of b.items) {
    if (!e.rows.length) { tot++; if (e.done) done++; continue; }
    for (const r of e.rows) { tot += r.sets; done += Math.min(r.done, r.sets); }
  }
  return { tot, done, pct: tot ? Math.round(done / tot * 100) : 0 };
}

// ---------- salvataggio ----------
const pending = new Map();
function touch(w) {
  w.updated = Date.now();
  clearTimeout(pending.get(w.id));
  pending.set(w.id, setTimeout(() => { pending.delete(w.id); db.put(w).catch(saveErr); }, 250));
}
function flush() {
  for (const [id, t] of pending) {
    clearTimeout(t);
    const w = S.ws.find(x => x.id === id);
    if (w) db.put(w).catch(saveErr);
  }
  pending.clear();
}
const cancelSave = id => { clearTimeout(pending.get(id)); pending.delete(id); };
const saveErr = () => toast('Salvataggio non riuscito: spazio pieno o archivio non disponibile');
let asked = false;
function addW(w) {
  S.ws.push(w);
  db.put(w).catch(saveErr);
  if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); }
}
addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (!$('#timer').hidden) tick(); });
addEventListener('pagehide', flush);

// ---------- navigazione ----------
function parseHash() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [a, ...b] = h.split('/');
  const id = b.join('/');
  if (a === 'w' && id) return { name: 'workout', id };
  if (a === 'x' && id) return { name: 'exercise', key: id };
  if (a === 'nuovo') return { name: 'new' };
  if (a === 'progressi') return { name: 'progress' };
  if (a === 'altro') return { name: 'more' };
  return { name: 'list' };
}
function nav(h, replace) {
  if (replace) { history.replaceState(null, '', h); route(); }
  else if (location.hash === h) route();
  else { depth++; location.hash = h; }
}
function route() { S.route = parseHash(); closeSheet(true); render(); scrollTo(0, 0); }
addEventListener('hashchange', route);

function render() {
  S.ro?.disconnect(); S.ro = null;
  const n = S.route.name;
  const tab = { list: 0, workout: 0, new: 0, progress: 1, exercise: 1, more: 2 }[n] ?? 0;
  $$('#tabs a').forEach((a, i) => (i === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  ({ list: vList, workout: vWorkout, new: vNew, progress: vProgress, exercise: vExercise, more: vMore }[n] || vList)();
}
const main = html => { $('#main').innerHTML = html; };
function setBar(title, back, actions = '') {
  $('#bar').innerHTML = (back ? `<button class="ib" data-act="back" data-to="${esc(back)}" aria-label="Indietro">${ic('back')}</button>` : '')
    + `<h1${back ? '' : ' class="solo"'}>${esc(title)}</h1>${actions}`;
}

// ---------- vista: elenco ----------
function hint() {
  let off = false;
  try { off = localStorage.getItem('diario-allenamenti:hint') === '1'; } catch { /* */ }
  if (standalone() || off) return '';
  const how = isIOS()
    ? 'In Safari tocca Condividi, poi «Aggiungi alla schermata Home».'
    : 'Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home».';
  return `<div class="hint"><p><b>Installala sul telefono.</b> ${how} Funziona anche senza rete.</p><button class="ib sm" data-act="hideHint" aria-label="Nascondi suggerimento">${ic('x')}</button></div>`;
}

function vList() {
  setBar('Allenamenti');
  if (!S.ws.length) {
    return main(`${hint()}<div class="empty">${BARBELL}<h2>Il tuo diario è vuoto</h2>
      <p>Incolla un allenamento così come te lo scrive il coach: l’app riconosce esercizi, serie, ripetizioni, carichi e recuperi.</p>
      <a class="btn pri wide" href="#/nuovo">${ic('paste')}Incolla un allenamento</a>
      <button class="btn wide" data-act="newBlank">${ic('plus')}Crea allenamento vuoto</button></div>`);
  }
  main(`${hint()}<div class="search"><input id="q" class="fld" type="search" placeholder="Cerca per titolo o esercizio" value="${esc(S.q)}" aria-label="Cerca allenamenti"></div>
    <div id="lb">${listBody()}</div>
    <button class="fab" data-act="newMenu">${ic('plus')}Nuovo</button>`);
}
function listBody() {
  const q = normName(S.q);
  const ws = sorted().filter(w => !q || normName(w.title).includes(q)
    || w.blocks.some(b => b.items.some(e => normName(e.name).includes(q))));
  if (!ws.length) return '<p class="muted center">Nessun allenamento trovato.</p>';
  let out = '', m0 = '';
  for (const w of ws) {
    const m = cap(fmt(w.date, { month: 'long', year: 'numeric' }));
    if (m !== m0) { out += `<h2 class="month">${esc(m)}</h2>`; m0 = m; }
    out += wCard(w);
  }
  return out;
}
function wCard(w) {
  const st = stats(w);
  const names = w.blocks.flatMap(b => b.items.map(e => e.name)).filter(Boolean);
  const more = names.length > 4 ? ` +${names.length - 4}` : '';
  return `<a class="wcard" href="#/w/${esc(w.id)}">
    <div class="day"><b>${toDate(w.date).getDate()}</b><span>${esc(fmt(w.date, { weekday: 'short' }))}</span></div>
    <div class="wbody"><h3>${esc(w.title || 'Allenamento')}</h3><p>${esc(names.slice(0, 4).join(', ') + more)}</p>
    <div class="prog" title="${st.done} di ${st.tot} serie fatte"><i style="width:${st.pct}%"></i></div></div>
    <span class="cnt">${st.done}/${st.tot}</span></a>`;
}

// ---------- vista: incolla ----------
const DKEY = 'diario-allenamenti:bozza';
const draft = () => { try { return JSON.parse(localStorage.getItem(DKEY)) || {}; } catch { return {}; } };
const saveDraft = d => { try { localStorage.setItem(DKEY, JSON.stringify(d)); } catch { /* */ } };

function vNew() {
  setBar('Incolla allenamento', '#/');
  const d = draft();
  S.dateTouched = !!d.dateTouched;
  const p = parseWorkout(d.text || '');
  main(`<p class="muted">Incolla il testo così com’è: una riga per esercizio, una riga vuota tra un blocco e l’altro.</p>
    <label class="lab" for="imText">Testo dell’allenamento</label>
    <textarea id="imText" class="fld mono" rows="9" placeholder="FORZA&#10;Bird dog 2x10 per gamba&#10;Leg press 2x8 90kg">${esc(d.text || '')}</textarea>
    <button id="exBtn" class="btn sm" data-act="example"${d.text ? ' hidden' : ''}>Prova con un esempio</button>
    <div class="two">
      <div><label class="lab" for="imTitle">Titolo</label><input id="imTitle" class="fld" value="${esc(d.title || '')}" placeholder="${esc(p.title)}"></div>
      <div><label class="lab" for="imDate">Data</label><input id="imDate" class="fld" type="date" value="${esc(d.date || p.date || todayISO())}"></div>
    </div>
    <h2 class="sec">Anteprima</h2><div id="imPrev">${preview(p)}</div>
    <button class="btn pri wide" data-act="imSave">${ic('check')}Salva allenamento</button>`);
  grow($('#imText'));
}
function preview(p) {
  if (!p.blocks.length) return '<p class="muted">Qui vedrai come l’app ha letto il testo.</p>';
  const n = p.blocks.reduce((a, b) => a + b.items.length, 0);
  return `<p class="muted"><b class="ink">${esc(p.title)}</b> · ${p.blocks.length} ${p.blocks.length === 1 ? 'blocco' : 'blocchi'} · ${n} esercizi</p>`
    + p.blocks.map((b, i) => `<div class="pv"><div class="bh small"><span class="plate" style="--c:var(--p${i % 4 + 1})"></span><b>${esc(b.name || 'Blocco ' + (i + 1))}</b></div>
      ${b.items.map(e => `<div class="pvx"><div><b>${esc(e.name)}</b>${e.side ? ` <span class="side">${esc(e.side)}</span>` : ''}</div>
        ${e.rows.length ? `<div class="chips">${e.rows.map(r => `<span class="tag">${esc(rowLabel(r))}</span>`).join('')}</div>` : ''}
        ${e.note ? `<p class="exnote">${esc(e.note)}</p>` : ''}</div>`).join('')}</div>`).join('');
}
function onImport() {
  const text = $('#imText').value;
  const p = parseWorkout(text);
  if (p.date && !S.dateTouched) $('#imDate').value = p.date;
  $('#imTitle').placeholder = p.title;
  $('#imPrev').innerHTML = preview(p);
  $('#exBtn').hidden = !!text.trim();
  saveDraft({ text, title: $('#imTitle').value, date: $('#imDate').value, dateTouched: S.dateTouched });
}

// ---------- vista: allenamento ----------
function vWorkout() {
  const w = curW();
  if (!w) { setBar('Allenamento', '#/'); return main('<p class="muted">Allenamento non trovato.</p>'); }
  setBar(cap(fmt(w.date, { weekday: 'long', day: 'numeric', month: 'long' })), '#/',
    `<button class="ib" data-act="share" aria-label="Condividi come testo">${ic('share')}</button><button class="ib" data-act="wMenu" aria-label="Altre azioni">${ic('more')}</button>`);
  const st = stats(w);
  main(`<input class="wt" data-f="title" value="${esc(w.title)}" placeholder="Titolo" aria-label="Titolo dell’allenamento">
    <div class="meta"><input type="date" class="fld date" data-f="date" value="${esc(w.date)}" aria-label="Data"><span id="wst">${st.done} di ${st.tot} serie fatte</span></div>
    <div class="prog big"><i id="wbar" style="width:${st.pct}%"></i></div>
    <textarea class="fld" data-f="note" rows="1" placeholder="Note: sensazioni, sonno, peso corporeo…" aria-label="Note">${esc(w.note)}</textarea>
    ${w.blocks.map(blockHtml).join('')}
    <div class="adds"><button class="btn" data-act="addBlock">${ic('plus')}Nuovo blocco</button></div>
    ${w.source ? `<details class="src"><summary>Testo originale</summary><pre>${esc(w.source)}</pre></details>` : ''}`);
  grow($('[data-f=note]'));
}
function blockHtml(b, i) {
  return `<section class="block" data-b="${esc(b.id)}">
    <div class="bh"><span class="plate" style="--c:var(--p${i % 4 + 1})"></span>
      <input data-bf="name" value="${esc(b.name)}" placeholder="Blocco ${i + 1}" aria-label="Nome del blocco">
      <button class="ib sm" data-act="bMenu" aria-label="Azioni sul blocco">${ic('more')}</button></div>
    ${b.items.map(exHtml).join('')}
    <button class="addex" data-act="addEx">${ic('plus')}Aggiungi esercizio</button></section>`;
}
function exHtml(e) {
  const rows = e.rows.length
    ? `<ul class="rows">${e.rows.map(rowHtml).join('')}</ul>`
    : `<div class="row"><span class="muted">Fatto?</span><div class="acts">${dotsHtml(e.done ? 1 : 0, 1, 'exDone')}</div></div>`;
  return `<article class="ex" data-e="${esc(e.id)}">
    <button class="exh" data-act="editEx" aria-label="Modifica ${esc(e.name || 'esercizio')}"><h3>${esc(e.name || 'Senza nome')}</h3>${e.side ? `<span class="side">${esc(e.side)}</span>` : ''}<span class="pen">${ic('pencil')}</span></button>
    ${e.note ? `<p class="exnote">${esc(e.note)}</p>` : ''}${rows}</article>`;
}
function rowHtml(r) {
  const t = r.val ? durSec(r) : 0;
  return `<li class="row" data-r="${esc(r.id)}">
    <div class="spec"><span class="rx">${esc(spec(r))}</span>${r.kg != null ? `<span class="kg">${fmtKg(r.kg)} kg</span>` : ''}${r.pct != null ? `<span class="pct">${fmtKg(r.pct)}%</span>` : ''}</div>
    <div class="acts">${t ? `<button class="chip" data-act="iso" aria-label="Avvia timer di ${esc(r.val)}${usym(r.unit)}">${ic('play')}${esc(r.val)}${usym(r.unit)}</button>` : ''}${r.rest ? `<button class="chip" data-act="rest" aria-label="Avvia recupero di ${fmtRest(r.rest)}">${ic('timer')}${fmtRest(r.rest)}</button>` : ''}${dotsHtml(r.done, r.sets, 'set')}</div></li>`;
}
function dotsHtml(done, n, act) {
  if (n > 10) return `<button class="chip cnt" data-act="${act}" data-i="-1" aria-label="Segna una serie">${Math.min(done, n)}/${n}</button>`;
  return `<div class="dots">${Array.from({ length: n }, (_, i) => `<button class="dot${i < done ? ' on' : ''}" data-act="${act}" data-i="${i}" aria-label="Serie ${i + 1}" aria-pressed="${i < done}">${ic('check')}</button>`).join('')}</div>`;
}
function refreshStats(w) {
  const st = stats(w);
  const a = $('#wst'), b = $('#wbar');
  if (a) a.textContent = `${st.done} di ${st.tot} serie fatte`;
  if (b) b.style.width = st.pct + '%';
}
function rowCtx(el) {
  const w = curW();
  const f = findEx(w, el.closest('[data-e]')?.dataset.e);
  const r = f?.e.rows.find(x => x.id === el.closest('[data-r]')?.dataset.r);
  return { w, e: f?.e, r };
}
function undoable(w, msg, mut) {
  const snap = JSON.stringify(w.blocks);
  mut(); touch(w); keepScroll(render);
  toast(msg, 'Annulla', () => { w.blocks = JSON.parse(snap); touch(w); keepScroll(render); });
}
function moveEx(w, eid, dir) {
  const f = findEx(w, eid);
  if (!f) return false;
  const bi = w.blocks.indexOf(f.b), j = f.i + dir;
  if (j >= 0 && j < f.b.items.length) {
    [f.b.items[f.i], f.b.items[j]] = [f.b.items[j], f.b.items[f.i]];
    return true;
  }
  const nb = w.blocks[bi + dir];
  if (!nb) return false;
  f.b.items.splice(f.i, 1);
  if (dir < 0) nb.items.push(f.e); else nb.items.unshift(f.e);
  return true;
}
function posText(w, eid) {
  const f = findEx(w, eid);
  if (!f) return '';
  const bi = w.blocks.indexOf(f.b);
  return `${f.b.name || 'Blocco ' + (bi + 1)} · posizione ${f.i + 1} di ${f.b.items.length}`;
}

// ---------- foglio di modifica esercizio ----------
function knownNames() {
  const m = new Map();
  for (const w of S.ws) for (const b of w.blocks) for (const e of b.items) if (e.name.trim()) m.set(normName(e.name), e.name.trim());
  return [...m.values()].sort((a, b) => a.localeCompare(b, 'it'));
}
function openEditor(eid, isNew) {
  S.edit = eid;
  $('#exNames').innerHTML = knownNames().map(n => `<option value="${esc(n)}">`).join('');
  drawEditor(isNew);
  if (isNew) setTimeout(() => $('#exName')?.focus(), 80);
}
function drawEditor(isNew) {
  const w = curW(), f = findEx(w, S.edit);
  if (!f) return closeSheet();
  const e = f.e;
  openSheet(`<div class="sh"><h2>${isNew ? 'Nuovo esercizio' : 'Modifica esercizio'}</h2><button class="btn pri sm" data-act="closeSheet">Fine</button></div>
    <label class="lab" for="exName">Nome</label>
    <input id="exName" class="fld" list="exNames" value="${esc(e.name)}" placeholder="es. Hip thrust" autocomplete="off" autocapitalize="sentences">
    <span class="lab">Lato</span>
    <div class="seg" role="group" aria-label="Lato">${SIDES.map(s => `<button data-act="side" data-v="${s}" aria-pressed="${e.side === s}">${s || 'Entrambi'}</button>`).join('')}</div>
    <label class="lab" for="exNote">Note</label>
    <textarea id="exNote" class="fld" rows="2" placeholder="Tecnica, tempo, attrezzi…">${esc(e.note)}</textarea>
    <h3 class="sec">Serie</h3>
    <div id="erows">${e.rows.map(erowHtml).join('')}</div>
    <button class="addex" data-act="addRow">${ic('plus')}Aggiungi riga</button>
    <p class="muted small" id="pos">${esc(posText(w, e.id))}</p>
    <div class="eacts">
      <button class="btn" data-act="moveEx" data-d="-1">${ic('up')}Su</button>
      <button class="btn" data-act="moveEx" data-d="1">${ic('down')}Giù</button>
      <button class="btn dng" data-act="delEx">${ic('trash')}Elimina</button>
    </div>`, 'editor');
  grow($('#exNote'));
}
function erowHtml(r) {
  const units = [['rip', 'rip.'], ['sec', 'sec'], ['min', 'min']];
  return `<div class="erow" data-r="${esc(r.id)}">
    <label><span>Serie</span><input data-rf="sets" inputmode="numeric" value="${r.sets}"></label>
    <label><span>${r.unit === 'rip' ? 'Ripetizioni' : 'Durata'}</span><input data-rf="val" value="${esc(r.val)}" placeholder="—"></label>
    <label><span>Unità</span><select data-rf="unit">${units.map(([v, l]) => `<option value="${v}"${r.unit === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label><span>Carico kg</span><input data-rf="kg" inputmode="decimal" value="${r.kg == null ? '' : fmtKg(r.kg)}" placeholder="—"></label>
    <label><span>% massimale</span><input data-rf="pct" inputmode="decimal" value="${r.pct == null ? '' : fmtKg(r.pct)}" placeholder="—"></label>
    <label><span>Recupero</span><input data-rf="rest" value="${esc(restInput(r.rest))}" placeholder="es. 3'"></label>
    <button class="ib sm del" data-act="delRow" aria-label="Elimina questa riga">${ic('trash')}</button></div>`;
}
function setRowField(r, k, v) {
  v = v.trim();
  if (k === 'sets') { r.sets = Math.max(1, parseInt(v, 10) || 1); r.done = Math.min(r.done, r.sets); }
  else if (k === 'val') r.val = v.replace(/\s+/g, '');
  else if (k === 'unit') r.unit = v;
  else if (k === 'kg' || k === 'pct') r[k] = num(v);
  else if (k === 'rest') r.rest = parseRest(v);
}

// ---------- fogli (menu e dialoghi) ----------
function openSheet(html, kind = 'menu') {
  $('#panel').innerHTML = '<div class="grab"></div>' + html;
  $('#sheet').hidden = false;
  document.body.classList.add('lock');
  S.sheet = kind;
}
function closeSheet(silent) {
  if ($('#sheet').hidden) return;
  $('#sheet').hidden = true;
  document.body.classList.remove('lock');
  const wasEditor = S.sheet === 'editor';
  S.sheet = null; S.edit = null;
  if (wasEditor && !silent) keepScroll(render);
}
let toastT;
function toast(msg, label, fn) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${label ? `<button data-act="toastAct">${esc(label)}</button>` : ''}`;
  S.toastFn = fn || null;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), label ? 6000 : 2800);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Testo copiato'); return; } catch { /* riserva sotto */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0';
  document.body.append(ta); ta.select();
  try { document.execCommand('copy'); toast('Testo copiato'); } catch { toast('Copia non riuscita'); }
  ta.remove();
}

// ---------- timer di recupero / tenuta ----------
const T = { end: 0, total: 0, label: '', kind: 'rest', h: 0, done: false, wl: null };
let ac = null;
function audio() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch { ac = null; }
}
function beep(t0, f, d) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(ac.destination);
  o.start(t0); o.stop(t0 + d + 0.05);
}
function alarm() {
  navigator.vibrate?.([250, 120, 250, 120, 450]);
  if (!S.settings.sound || !ac) return;
  try { const t = ac.currentTime + 0.05; beep(t, 880, 0.18); beep(t + 0.28, 880, 0.18); beep(t + 0.56, 1320, 0.4); } catch { /* */ }
}
async function wake(on) {
  try {
    if (on && 'wakeLock' in navigator && !T.wl) {
      T.wl = await navigator.wakeLock.request('screen');
      T.wl.addEventListener('release', () => { T.wl = null; });
    } else if (!on && T.wl) { await T.wl.release(); T.wl = null; }
  } catch { /* non supportato */ }
}
function startTimer(sec, label, kind = 'rest') {
  if (!sec) return;
  audio();
  Object.assign(T, { total: sec, end: Date.now() + sec * 1000, label, kind, done: false });
  $('#timer').hidden = false;
  $('#timer').classList.remove('end');
  document.body.classList.add('timer-on');
  wake(true);
  tick();
}
function tick() {
  clearTimeout(T.h);
  const left = Math.max(0, T.end - Date.now());
  const s = Math.ceil(left / 1000);
  $('#tTime').textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
  $('#tProg').style.width = (T.total ? 100 - (left / (T.total * 1000)) * 100 : 100) + '%';
  if (left > 0) { $('#tLabel').textContent = T.label; T.h = setTimeout(tick, 200); return; }
  if (!T.done) {
    T.done = true;
    $('#timer').classList.add('end');
    $('#tLabel').textContent = T.kind === 'rest' ? 'Recupero finito: vai!' : 'Tempo!';
    alarm(); wake(false);
    T.h = setTimeout(stopTimer, 10000);
  }
}
function addTime(d) {
  if (T.done) { T.done = false; T.end = Date.now(); T.total = 0; $('#timer').classList.remove('end'); wake(true); }
  T.end = Math.max(Date.now(), T.end + d * 1000);
  T.total = Math.max(1, T.total + d);
  tick();
}
function stopTimer() {
  clearTimeout(T.h);
  $('#timer').hidden = true;
  document.body.classList.remove('timer-on');
  wake(false);
}

// ---------- vista: progressi ----------
function exIndex() {
  const map = new Map();
  const ws = [...S.ws].sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  for (const w of ws) for (const b of w.blocks) for (const e of b.items) {
    const k = normName(e.name);
    if (!k) continue;
    let o = map.get(k);
    if (!o) map.set(k, (o = { key: k, name: '', per: [] }));
    o.name = e.name.trim();
    let p = last(o.per);
    if (!p || p.w !== w) o.per.push((p = { w, items: [], maxKg: null, reps: 0 }));
    p.items.push(e);
    for (const r of e.rows) {
      if (r.kg != null && (p.maxKg == null || r.kg > p.maxKg)) p.maxKg = r.kg;
      if (r.unit === 'rip' && /^\d+$/.test(r.val)) p.reps += r.sets * +r.val;
    }
  }
  for (const o of map.values()) {
    o.last = last(o.per).w.date;
    o.best = o.per.reduce((m, p) => (p.maxKg != null && (m == null || p.maxKg > m) ? p.maxKg : m), null);
  }
  return map;
}
function weeksHtml() {
  const now = new Date();
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const wk = Array.from({ length: 8 }, (_, i) => {
    const s = new Date(mon); s.setDate(s.getDate() - (7 - i) * 7);
    const e = new Date(s); e.setDate(e.getDate() + 7);
    return { s, e, n: 0 };
  });
  for (const w of S.ws) { const d = toDate(w.date); for (const k of wk) if (d >= k.s && d < k.e) k.n++; }
  const max = Math.max(1, ...wk.map(k => k.n));
  return `<div class="weeks" role="img" aria-label="Allenamenti nelle ultime 8 settimane: ${wk.map(k => k.n).join(', ')}">${wk.map((k, i) => `<div class="wk${i === 7 ? ' now' : ''}"><span class="wn">${k.n || ''}</span><div class="wb"><i style="height:${Math.max(k.n ? 6 : 2, k.n / max * 100)}%"></i></div><small>${i === 7 ? 'questa' : k.s.getDate() + '/' + (k.s.getMonth() + 1)}</small></div>`).join('')}</div>`;
}
function vProgress() {
  setBar('Progressi');
  if (!S.ws.length) {
    return main(`<div class="empty">${BARBELL}<h2>Ancora nessun dato</h2><p>Salva qualche allenamento: qui vedrai quante volte ti alleni e come crescono i carichi di ogni esercizio.</p></div>`);
  }
  const now = todayISO(), month = now.slice(0, 7);
  const inMonth = S.ws.filter(w => w.date.startsWith(month)).length;
  const last7 = S.ws.filter(w => w.date <= now && (toDate(now) - toDate(w.date)) / 864e5 < 7).length;
  main(`<div class="figs"><div><b>${S.ws.length}</b><span>allenamenti</span></div><div><b>${inMonth}</b><span>questo mese</span></div><div><b>${last7}</b><span>ultimi 7 giorni</span></div></div>
    <h2 class="sec">Allenamenti per settimana</h2>${weeksHtml()}
    <h2 class="sec">Esercizi</h2>
    <div class="search"><input id="pq" class="fld" type="search" placeholder="Cerca esercizio" value="${esc(S.pq)}" aria-label="Cerca esercizio"></div>
    <div id="pb">${progBody()}</div>`);
}
function progBody() {
  const q = normName(S.pq);
  const xs = [...exIndex().values()].filter(o => !q || o.key.includes(q))
    .sort((a, b) => b.last.localeCompare(a.last) || a.name.localeCompare(b.name, 'it'));
  if (!xs.length) return '<p class="muted">Nessun esercizio trovato.</p>';
  return `<div class="xlist">${xs.map(o => `<a class="xrow" href="#/x/${encodeURIComponent(o.key)}">
    <div class="xm"><b>${esc(o.name)}</b><span>${o.per.length} ${o.per.length === 1 ? 'sessione' : 'sessioni'} · ultima ${esc(fmtShort(o.last))}</span></div>
    ${o.best != null ? `<span class="best">${fmtKg(o.best)} kg</span>` : ''}${ic('chev')}</a>`).join('')}</div>`;
}

function vExercise() {
  const o = exIndex().get(S.route.key);
  setBar(o ? o.name : 'Esercizio', '#/progressi');
  if (!o) return main('<p class="muted">Esercizio non trovato.</p>');
  const pt = p => ({ t: +toDate(p.w.date), d: p.w.date });
  const kg = o.per.filter(p => p.maxKg != null).map(p => ({ ...pt(p), v: p.maxKg }));
  const reps = o.per.filter(p => p.reps > 0).map(p => ({ ...pt(p), v: p.reps }));
  const best = kg.reduce((m, p) => (!m || p.v > m.v ? p : m), null);
  const pts = kg.length >= 2 ? kg : reps.length >= 2 ? reps : null;
  const unit = pts === kg ? 'kg' : 'rip';
  const n = o.per.length, first = o.per[0].w.date;
  let hero;
  if (best) {
    const dl = kg.length >= 2 ? last(kg).v - kg[0].v : 0;
    hero = `<b>${fmtKg(best.v)}<small> kg</small></b><span>carico massimo, ${esc(fmtShort(best.d))}</span>`
      + (kg.length >= 2 ? `<em class="${dl > 0 ? 'up' : ''}">${dl > 0 ? '+' : ''}${fmtKg(dl)} kg dalla prima sessione</em>` : '');
  } else hero = `<b>${n}</b><span>${n === 1 ? 'sessione registrata' : 'sessioni registrate'}</span>`;
  main(`<div class="hero">${hero}</div>
    <p class="muted">${n} ${n === 1 ? 'sessione' : 'sessioni'} · ${first === o.last ? esc(fmtShort(first)) : `dal ${esc(fmtShort(first))} al ${esc(fmtShort(o.last))}`}</p>
    ${pts ? `<h2 class="sec">${unit === 'kg' ? 'Carico massimo per sessione, kg' : 'Ripetizioni totali per sessione'}</h2>
      <div class="chart" id="chart"><svg role="img" aria-label="${unit === 'kg' ? 'Andamento del carico massimo' : 'Andamento delle ripetizioni'}"></svg><div class="tip" hidden></div></div>`
    : '<p class="note">Il grafico compare dalla seconda sessione registrata.</p>'}
    <h2 class="sec">Storico</h2>
    ${o.per.slice().reverse().map(p => `<a class="hist" href="#/w/${esc(p.w.id)}"><div class="hd"><b>${esc(fmtShort(p.w.date))}</b><span>${esc(p.w.title)}</span>${ic('chev')}</div>
      ${p.items.map(e => `${e.rows.length ? `<div class="chips">${e.rows.map(r => `<span class="tag">${esc(rowLabel(r))}</span>`).join('')}</div>` : ''}${e.note ? `<p class="exnote">${esc(e.note)}</p>` : ''}`).join('')}</a>`).join('')}`);
  if (pts) mountChart(pts, unit);
}
function niceRange(a, b) {
  if (a === b) { const d = Math.max(1, Math.abs(a) * 0.1); a -= d; b += d; }
  const raw = (b - a) / 3, mag = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  let lo = Math.floor(a / st) * st;
  if (lo < 0 && a >= 0) lo = 0;
  return [lo, Math.ceil(b / st) * st, st];
}
function mountChart(pts, unit) {
  const box = $('#chart'), svg = box.querySelector('svg'), tip = box.querySelector('.tip');
  const multiYear = new Set(pts.map(p => p.d.slice(0, 4))).size > 1;
  const dl = d => fmt(d, multiYear ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });
  let pos = [];
  const draw = () => {
    const W = box.clientWidth;
    if (!W) return;
    const H = 220, L = 46, R = 18, Tp = 16, B = 30;
    let t0 = pts[0].t, t1 = last(pts).t;
    if (t0 === t1) { t0 -= 864e5; t1 += 864e5; }
    const vs = pts.map(p => p.v);
    const [v0, v1, st] = niceRange(Math.min(...vs), Math.max(...vs));
    const x = t => L + ((t - t0) / (t1 - t0)) * (W - L - R);
    const y = v => Tp + (1 - (v - v0) / (v1 - v0)) * (H - Tp - B);
    let g = '';
    for (let v = v0; v <= v1 + st / 2; v += st) {
      g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmtKg(v)}</text>`;
    }
    g += `<text class="ax" x="${x(pts[0].t)}" y="${H - 8}" text-anchor="start">${esc(dl(pts[0].d))}</text>`;
    g += `<text class="ax" x="${x(last(pts).t)}" y="${H - 8}" text-anchor="end">${esc(dl(last(pts).d))}</text>`;
    g += `<line class="xh" x1="0" x2="0" y1="${Tp}" y2="${H - B}" visibility="hidden"/>`;
    g += `<path class="ln" d="${pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ',' + y(p.v).toFixed(1)).join('')}"/>`;
    g += pts.map(p => `<circle class="pt" cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4.5"/>`).join('');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    svg.innerHTML = g;
    pos = pts.map(p => ({ X: x(p.t), Y: y(p.v), p }));
    tip.hidden = true;
  };
  S.ro = new ResizeObserver(draw);
  S.ro.observe(box);
  const show = ev => {
    if (!pos.length) return;
    const mx = ev.clientX - svg.getBoundingClientRect().left;
    const q = pos.reduce((a, b) => (Math.abs(b.X - mx) < Math.abs(a.X - mx) ? b : a));
    const xh = svg.querySelector('.xh');
    xh.setAttribute('x1', q.X); xh.setAttribute('x2', q.X); xh.setAttribute('visibility', 'visible');
    $$('.pt', svg).forEach((c, i) => c.classList.toggle('on', pos[i] === q));
    tip.textContent = `${fmtShort(q.p.d)} · ${fmtKg(q.p.v)} ${unit}`;
    tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(0, q.X - tw / 2), box.clientWidth - tw) + 'px';
    tip.style.top = (q.Y - 44 < 0 ? q.Y + 14 : q.Y - 44) + 'px';
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => {
    tip.hidden = true;
    svg.querySelector('.xh')?.setAttribute('visibility', 'hidden');
    $$('.pt.on', svg).forEach(c => c.classList.remove('on'));
  });
}

// ---------- vista: altro ----------
function vMore() {
  setBar('Altro');
  const tg = (k, l) => `<label class="tgl"><span>${l}</span><input type="checkbox" data-set="${k}"${S.settings[k] ? ' checked' : ''}><i aria-hidden="true"></i></label>`;
  const install = standalone()
    ? `<p class="ok">${ic('check')}L’app è installata su questo dispositivo.</p>`
    : `${S.installEvt ? `<button class="btn pri wide" data-act="install">${ic('download')}Installa l’app</button>` : ''}
      <ol class="steps"><li><b>iPhone e iPad.</b> Apri l’indirizzo dell’app con Safari, tocca Condividi e poi «Aggiungi alla schermata Home».</li>
      <li><b>Android.</b> Apri l’indirizzo con Chrome, menu ⋮ e poi «Installa app» o «Aggiungi a schermata Home».</li></ol>
      <p class="muted">Su iPhone usa sempre l’icona sulla Home: l’app installata ha un archivio separato da quello di Safari.</p>`;
  main(`<section class="card"><h2>Backup</h2>
      <p class="muted">I dati restano solo su questo telefono. Esporta un backup ogni tanto e conservalo in File, Drive o in una mail a te stesso.</p>
      <p><b>${S.ws.length}</b> allenamenti salvati · ultimo backup: <b>${S.lastBackup ? esc(fmtShort(S.lastBackup)) : 'mai'}</b></p>
      <button class="btn pri wide" data-act="export">${ic('download')}Esporta backup</button>
      <label class="btn wide" for="impFile">${ic('upload')}Importa backup</label>
      <input id="impFile" type="file" accept="application/json,.json" hidden></section>
    <section class="card"><h2>Timer</h2>${tg('autoRest', 'Avvia il recupero quando segni una serie')}${tg('sound', 'Suono a fine timer')}
      <p class="muted small">Il timer suona solo con l’app aperta: resta acceso lo schermo mentre corre, dove il telefono lo permette.</p></section>
    <section class="card"><h2>Installa sul telefono</h2>${install}</section>
    <section class="card"><h2>Come scrivere un allenamento</h2>
      <dl class="syn">${SYNTAX.map(([a, b]) => `<dt><code>${esc(a)}</code></dt><dd>${esc(b)}</dd>`).join('')}</dl></section>
    <section class="card"><h2>Dati</h2><p class="muted" id="persist"></p>
      <button class="btn dng wide" data-act="wipe">${ic('trash')}Cancella tutti i dati</button></section>
    <p class="muted center small">Diario allenamenti 1.0 · funziona anche offline</p>`);
  const el = $('#persist');
  Promise.all([navigator.storage?.persisted?.(), navigator.storage?.estimate?.()]).then(([p, est]) => {
    const kb = est?.usage ? ` Spazio usato: ${Math.max(1, Math.round(est.usage / 1024))} KB.` : '';
    el.textContent = (p ? 'Archivio protetto: il sistema non lo cancella per liberare spazio.' : 'Usa l’app dall’icona sulla schermata Home e fai backup regolari.') + kb;
  }).catch(() => {});
}
async function exportBackup() {
  flush();
  const data = JSON.stringify({ app: 'diario-allenamenti', v: 1, exported: new Date().toISOString(), workouts: S.ws }, null, 1);
  const name = `allenamenti-${todayISO()}.json`;
  const file = new File([data], name, { type: 'application/json' });
  const done = () => { S.lastBackup = todayISO(); db.set('lastBackup', S.lastBackup).catch(() => {}); if (S.route.name === 'more') keepScroll(render); };
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Backup allenamenti' });
      return done();
    }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  done();
}
async function importFile(inp) {
  const f = inp.files?.[0];
  if (!f) return;
  let d;
  try { d = JSON.parse(await f.text()); } catch { inp.value = ''; return toast('File non valido'); }
  inp.value = '';
  const arr = Array.isArray(d) ? d : d?.workouts;
  if (!Array.isArray(arr)) return toast('Nel file non ci sono allenamenti');
  let n = 0;
  for (const raw of arr) {
    if (!raw || typeof raw !== 'object' || !raw.id) continue;
    const w = normW(raw);
    const i = S.ws.findIndex(x => x.id === w.id);
    if (i >= 0 && S.ws[i].updated >= w.updated) continue;
    if (i >= 0) S.ws[i] = w; else S.ws.push(w);
    await db.put(w).catch(saveErr);
    n++;
  }
  toast(n ? `Importati ${n} allenamenti` : 'Nessun allenamento nuovo nel file');
  render();
}

// ---------- azioni ----------
const A = {
  back: el => { if (depth > 0) { depth--; history.back(); } else nav(el.dataset.to || '#/', true); },
  hideHint: el => { try { localStorage.setItem('diario-allenamenti:hint', '1'); } catch { /* */ } el.closest('.hint').remove(); },
  newMenu: () => openSheet(`<div class="sh"><h2>Nuovo allenamento</h2></div><div class="menu">
    <button data-act="goImport">${ic('paste')}Incolla il testo</button>
    <button data-act="newBlank">${ic('plus')}Allenamento vuoto</button>
    <button data-act="repeatMenu">${ic('copy')}Ripeti un allenamento</button></div>`),
  goImport: () => { closeSheet(true); nav('#/nuovo'); },
  newBlank: () => {
    const w = normW({ id: uid(), title: 'Allenamento', date: todayISO(), blocks: [{ name: '', items: [] }] });
    addW(w); closeSheet(true); nav('#/w/' + w.id);
  },
  repeatMenu: () => openSheet(`<div class="sh"><h2>Ripeti un allenamento</h2></div><p class="muted">Crea una copia con la data di oggi e le serie da fare.</p>
    <div class="menu">${sorted().slice(0, 25).map(w => `<button data-act="dup" data-id="${esc(w.id)}">${ic('copy')}<span><b>${esc(w.title)}</b><br><small class="muted">${esc(fmtShort(w.date))}</small></span></button>`).join('')}</div>`),
  dup: el => {
    const src = S.ws.find(w => w.id === el.dataset.id);
    if (!src) return;
    const w = normW(JSON.parse(JSON.stringify(src)));
    Object.assign(w, { id: uid(), date: todayISO(), note: '', created: Date.now(), updated: Date.now() });
    w.blocks.forEach(b => { b.id = uid(); b.items.forEach(e => { e.id = uid(); e.done = false; e.rows.forEach(r => { r.id = uid(); r.done = 0; }); }); });
    addW(w); closeSheet(true); nav('#/w/' + w.id);
    toast('Copia creata con la data di oggi');
  },
  example: () => { $('#imText').value = EXAMPLE; grow($('#imText')); onImport(); },
  imSave: () => {
    const text = $('#imText').value;
    const p = parseWorkout(text);
    if (!p.blocks.length) return toast('Non ho trovato esercizi nel testo');
    const w = normW({ id: uid(), title: $('#imTitle').value.trim() || p.title, date: $('#imDate').value || todayISO(), source: text.trim(), blocks: p.blocks });
    addW(w); saveDraft({}); nav('#/w/' + w.id, true);
    toast('Allenamento salvato');
  },
  share: async () => {
    const w = curW(), text = workoutText(w);
    if (navigator.share) {
      try { await navigator.share({ title: w.title, text }); } catch (e) { if (e.name !== 'AbortError') copy(text); }
    } else copy(text);
  },
  wMenu: () => {
    const w = curW();
    openSheet(`<div class="sh"><h2>${esc(w.title)}</h2></div><div class="menu">
      <button data-act="dup" data-id="${esc(w.id)}">${ic('copy')}Ripeti oggi (crea una copia)</button>
      <button data-act="copyText">${ic('paste')}Copia come testo</button>
      <button data-act="resetDone">${ic('reset')}Azzera le serie fatte</button>
      <button class="danger" data-act="delW">${ic('trash')}Elimina allenamento</button></div>`);
  },
  copyText: () => { closeSheet(true); copy(workoutText(curW())); },
  resetDone: () => {
    const w = curW(); closeSheet(true);
    undoable(w, 'Serie azzerate', () => w.blocks.forEach(b => b.items.forEach(e => { e.done = false; e.rows.forEach(r => { r.done = 0; }); })));
  },
  delW: () => {
    const w = curW(); closeSheet(true);
    cancelSave(w.id);
    S.ws = S.ws.filter(x => x !== w);
    db.del(w.id).catch(saveErr);
    nav('#/', true);
    toast('Allenamento eliminato', 'Annulla', () => { S.ws.push(w); db.put(w).catch(saveErr); nav('#/w/' + w.id); });
  },
  editEx: el => openEditor(el.closest('[data-e]').dataset.e),
  set: el => {
    const { w, e, r } = rowCtx(el);
    if (!r) return;
    const i = +el.dataset.i;
    const nd = i < 0 ? (r.done + 1) % (r.sets + 1) : r.done > i ? i : i + 1;
    const marked = nd > r.done;
    r.done = nd; touch(w);
    el.closest('.row').outerHTML = rowHtml(r);
    refreshStats(w);
    if (marked) navigator.vibrate?.(15);
    if (marked && r.rest && S.settings.autoRest) startTimer(r.rest, 'Recupero · ' + e.name, 'rest');
  },
  exDone: el => {
    const w = curW(), f = findEx(w, el.closest('[data-e]').dataset.e);
    f.e.done = !f.e.done; touch(w);
    el.closest('.ex').outerHTML = exHtml(f.e);
    refreshStats(w);
  },
  rest: el => { const { e, r } = rowCtx(el); if (r) startTimer(r.rest, 'Recupero · ' + e.name, 'rest'); },
  iso: el => { const { e, r } = rowCtx(el); if (r) startTimer(durSec(r), (r.unit === 'min' ? 'Lavoro · ' : 'Tenuta · ') + e.name, 'iso'); },
  addEx: el => {
    const w = curW(), b = w.blocks.find(x => x.id === el.closest('[data-b]').dataset.b);
    const e = normEx({ rows: [{ sets: 3, val: '10' }] });
    b.items.push(e); touch(w);
    keepScroll(render);
    openEditor(e.id, true);
  },
  addBlock: () => {
    const w = curW(), b = { id: uid(), name: '', items: [] };
    w.blocks.push(b); touch(w);
    keepScroll(render);
    const inp = $(`[data-b="${b.id}"] input`);
    inp?.scrollIntoView({ block: 'center' });
    inp?.focus();
  },
  bMenu: el => {
    const w = curW();
    S.bsel = el.closest('[data-b]').dataset.b;
    const i = w.blocks.findIndex(b => b.id === S.bsel);
    openSheet(`<div class="sh"><h2>${esc(w.blocks[i].name || 'Blocco ' + (i + 1))}</h2></div><div class="menu">
      <button data-act="bMove" data-d="-1"${i === 0 ? ' disabled' : ''}>${ic('up')}Sposta su</button>
      <button data-act="bMove" data-d="1"${i === w.blocks.length - 1 ? ' disabled' : ''}>${ic('down')}Sposta giù</button>
      <button class="danger" data-act="bDel">${ic('trash')}Elimina blocco</button></div>`);
  },
  bMove: el => {
    const w = curW(), i = w.blocks.findIndex(b => b.id === S.bsel), j = i + +el.dataset.d;
    closeSheet(true);
    if (i < 0 || j < 0 || j >= w.blocks.length) return;
    [w.blocks[i], w.blocks[j]] = [w.blocks[j], w.blocks[i]];
    touch(w); keepScroll(render);
  },
  bDel: () => {
    const w = curW(), id = S.bsel;
    closeSheet(true);
    undoable(w, 'Blocco eliminato', () => { w.blocks = w.blocks.filter(b => b.id !== id); });
  },
  side: el => {
    const w = curW(), f = findEx(w, S.edit);
    f.e.side = el.dataset.v; touch(w);
    $$('#panel [data-act=side]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  },
  addRow: () => {
    const w = curW(), f = findEx(w, S.edit), prev = last(f.e.rows);
    const r = prev ? normRow({ ...prev, id: null, done: 0 }) : newRow({ sets: 3, val: '10' });
    f.e.rows.push(r); touch(w);
    $('#erows').insertAdjacentHTML('beforeend', erowHtml(r));
  },
  delRow: el => {
    const w = curW(), f = findEx(w, S.edit), id = el.closest('[data-r]').dataset.r;
    f.e.rows = f.e.rows.filter(r => r.id !== id); touch(w);
    el.closest('.erow').remove();
  },
  moveEx: el => {
    const w = curW();
    if (moveEx(w, S.edit, +el.dataset.d)) { touch(w); keepScroll(render); $('#pos').textContent = posText(w, S.edit); }
  },
  delEx: () => {
    const w = curW(), id = S.edit;
    closeSheet(true);
    undoable(w, 'Esercizio eliminato', () => { w.blocks.forEach(b => { b.items = b.items.filter(e => e.id !== id); }); });
  },
  closeSheet: () => closeSheet(),
  tMinus: () => addTime(-15),
  tPlus: () => addTime(15),
  tStop: () => stopTimer(),
  toastAct: () => { const fn = S.toastFn; S.toastFn = null; $('#toast').classList.remove('show'); fn?.(); },
  export: () => exportBackup(),
  install: async () => {
    const e = S.installEvt;
    if (!e) return;
    e.prompt();
    try { await e.userChoice; } catch { /* */ }
    S.installEvt = null; render();
  },
  wipe: () => openSheet(`<div class="sh"><h2>Cancellare tutto?</h2></div>
    <p>Verranno eliminati tutti i ${S.ws.length} allenamenti salvati su questo dispositivo. Non si può annullare: esporta prima un backup se vuoi conservarli.</p>
    <div class="eacts"><button class="btn" data-act="closeSheet">Annulla</button><button class="btn pri" data-act="wipeOk">Cancella tutto</button></div>`),
  wipeOk: async () => {
    pending.forEach(t => clearTimeout(t)); pending.clear();
    await db.clear().catch(saveErr);
    S.ws = []; closeSheet(true); render();
    toast('Dati cancellati');
  },
};

// ---------- eventi ----------
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="#"]');
  if (a) { ev.preventDefault(); nav(a.getAttribute('href'), a.classList.contains('tab')); return; }
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = A[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el, ev); }
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') { S.q = t.value; $('#lb').innerHTML = listBody(); return; }
  if (t.id === 'pq') { S.pq = t.value; $('#pb').innerHTML = progBody(); return; }
  if (t.id === 'imText') { grow(t); onImport(); return; }
  if (t.id === 'imTitle') { onImport(); return; }
  if (t.id === 'imDate') { S.dateTouched = true; onImport(); return; }
  const w = curW();
  if (!w) return;
  if (t.dataset.f) {
    const k = t.dataset.f;
    if (k === 'date') { if (!isISO(t.value)) return; w.date = t.value; }
    else w[k] = t.value;
    if (k === 'note') grow(t);
    touch(w); return;
  }
  if (t.dataset.bf) {
    const b = w.blocks.find(x => x.id === t.closest('[data-b]').dataset.b);
    if (b) { b.name = t.value; touch(w); }
    return;
  }
  if (S.sheet !== 'editor') return;
  const f = findEx(w, S.edit);
  if (!f) return;
  if (t.id === 'exName') { f.e.name = t.value; touch(w); }
  else if (t.id === 'exNote') { f.e.note = t.value; grow(t); touch(w); }
  else if (t.dataset.rf) {
    const r = f.e.rows.find(x => x.id === t.closest('[data-r]').dataset.r);
    if (!r) return;
    setRowField(r, t.dataset.rf, t.value); touch(w);
    if (t.dataset.rf === 'unit') t.closest('.erow').querySelector('[data-rf=val]').previousElementSibling.textContent = r.unit === 'rip' ? 'Ripetizioni' : 'Durata';
  }
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.set) { S.settings[t.dataset.set] = t.checked; db.set('settings', { ...S.settings }).catch(() => {}); return; }
  if (t.id === 'impFile') { importFile(t); return; }
  if (t.dataset.f === 'date') { const w = curW(); if (w) keepScroll(render); return; }
  if (t.dataset.rf && S.sheet === 'editor') {
    const f = findEx(curW(), S.edit), r = f?.e.rows.find(x => x.id === t.closest('[data-r]').dataset.r);
    if (!r) return;
    const k = t.dataset.rf;
    if (k === 'rest') t.value = restInput(r.rest);
    if (k === 'kg' || k === 'pct') t.value = r[k] == null ? '' : fmtKg(r[k]);
    if (k === 'sets') t.value = r.sets;
  }
});

document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  S.installEvt = e;
  if (S.route.name === 'more') keepScroll(render);
});

// ---------- avvio ----------
async function init() {
  try {
    S.ws = (await db.all()).map(normW);
    const st = await db.get('settings');
    if (st) Object.assign(S.settings, st);
    S.lastBackup = (await db.get('lastBackup')) || null;
  } catch (e) {
    console.error(e);
    toast('Archivio non disponibile: i dati potrebbero non essere salvati');
  }
  S.route = parseHash();
  render();
  if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
