// parser.js — trasforma il testo di un allenamento (stile "scheda del coach") in dati,
// e i dati di nuovo in testo. Nessuna dipendenza: usato dall'app e dai test.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const num = v => {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
export const normName = s => String(s || '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
export const fmtKg = n => String(Math.round(n * 100) / 100).replace('.', ',');
const pad = n => String(n).padStart(2, '0');

// Apostrofi e virgolette "tipografiche" (tastiera iPhone) -> ASCII; × -> x
export const normQuotes = s => String(s || '')
  .replace(/\u00a0/g, ' ')
  .replace(/[’‘′´`]/g, "'")
  .replace(/[”“″„]/g, '"')
  .replace(/''/g, '"')
  .replace(/×/g, 'x');

// Dove finisce il nome dell'esercizio: al primo "2x", "x6", "90kg", "70%", "5\"", "p3'"
const TOKEN = /(?:^|\s)(?:\d+\s*x(?=[\s\d]|$)|x\s*\d|\d+(?:[.,]\d+)?\s*(?:kg|%|"|')|(?:p|rec\.?|recupero)\s*\d+\s*['"])/i;
const SIDE = /(?:^|\s)per\s+(gamba|lato|braccio|arto)\b/i;
const DATE = /^(?:[a-zà-ú]+\s+)?(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/i;
const END = '(?=[\\s,.;)]|$)';
const RE_REST = new RegExp(`\\s(?:p|rec\\.?|recupero|riposo)\\s*(\\d+(?:[.,]\\d+)?)\\s*('|"|min|sec|s)?${END}`, 'i');
const RE_REPS_KG = new RegExp(`\\s(\\d+)\\s*x\\s*(\\d+(?:[.,]\\d+)?)\\s*kg${END}`, 'i');
const RE_SETS = new RegExp(`(\\s)(\\d+)?\\s*x\\s*(\\d+(?:-\\d+)?)?\\s*(rip|reps?|sec|min|s|"|')?${END}`, 'i');
const RE_KG = new RegExp(`\\s(\\d+(?:[.,]\\d+)?)\\s*kg${END}`, 'i');
const RE_PCT = /\s(\d+(?:[.,]\d+)?)\s*%/;
const RE_TIME = new RegExp(`\\s(\\d+(?:-\\d+)?)\\s*("|')${END}`);

// Secondi di recupero. Senza unità: fino a 10 sono minuti (p3), oltre secondi (p90).
const restSec = (n, u) => {
  const v = num(n);
  if (v == null) return null;
  if (u === "'" || u === 'min') return Math.round(v * 60);
  if (u) return Math.round(v);
  return v <= 10 ? Math.round(v * 60) : Math.round(v);
};

function isHeader(t) {
  if (t.length > 40 || TOKEN.test(' ' + t)) return false;
  if (/:$/.test(t)) return true;
  const letters = t.replace(/[^a-zà-ÿ]/gi, '');
  return letters.length >= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

export const newRow = (o = {}) => ({
  id: uid(), sets: 1, val: '', unit: 'rip', kg: null, pct: null, rest: null, done: 0, ...o,
});

// Un pezzo di prescrizione: "x6 70% 125kg p3'", "3x180kg", "4x5\"", "massimale 216kg"
function parseSeg(seg) {
  let t = ' ' + seg + ' ';
  const r = newRow();
  let set = false, any = false;
  t = t.replace(RE_REST, (m, n, u) => {
    r.rest = restSec(n, u && u.toLowerCase());
    any = true;
    return ' ';
  });
  t = t.replace(RE_REPS_KG, (m, a, b) => { // 3x180kg = 3 ripetizioni con 180 kg
    r.val = a; r.kg = num(b); set = true;
    return ' ';
  });
  if (!set) t = t.replace(RE_SETS, (m, sp, a, b, u) => {
    if (!a && !b) return m;
    r.sets = a ? parseInt(a, 10) : 1;
    if (b) r.val = b;
    if (u) {
      u = u.toLowerCase();
      r.unit = u === '"' || u === 's' || u === 'sec' ? 'sec' : u === "'" || u === 'min' ? 'min' : 'rip';
    }
    set = true;
    return ' ';
  });
  t = t.replace(RE_KG, (m, n) => { r.kg = num(n); any = true; return ' '; });
  t = t.replace(RE_PCT, (m, n) => { r.pct = num(n); any = true; return ' '; });
  if (!set) t = t.replace(RE_TIME, (m, n, u) => {
    r.val = n; r.unit = u === '"' ? 'sec' : 'min'; set = true;
    return ' ';
  });
  return { r, set, any, text: t.replace(/\s+/g, ' ').trim() };
}

export function parseLine(raw) {
  let s = normQuotes(raw).trim().replace(/^[-•·*–]\s+/, '');
  const notes = [];
  s = s.replace(/\(([^)]*)\)?/g, (m, t) => { if (t.trim()) notes.push(t.trim()); return ' '; });
  s = s.replace(/\*/g, ' ').replace(/\s+/g, ' ').trim();
  const ex = { id: uid(), name: '', side: '', note: '', done: false, rows: [] };

  const p = ' ' + s;
  const idx = p.search(TOKEN);
  let name = idx < 0 ? s : p.slice(0, idx).trim();
  let rest = idx < 0 ? '' : p.slice(idx).trim();

  const sm = rest.match(SIDE);
  if (sm) { ex.side = 'per ' + sm[1].toLowerCase(); rest = rest.replace(SIDE, ' '); }
  const sn = name.match(/\s+per\s+(gamba|lato|braccio|arto)$/i);
  if (!ex.side && sn) { ex.side = 'per ' + sn[1].toLowerCase(); name = name.slice(0, sn.index); }

  // proteggi gli intervalli (15-20) e le parole composte (super-lento) prima di dividere su + e -
  const prot = rest
    .replace(/(\d)\s*-\s*(\d+)(?!\s*x)/gi, '$1~$2')
    .replace(/(^|\s)([a-zà-ú]+)-(?=[a-zà-ú])/gi, '$1$2¬');
  const segs = prot.split(/\s*[+;–—-]\s*|,\s+/)
    .map(x => x.replace(/~/g, '-').replace(/¬/g, '-').trim())
    .filter(Boolean);

  const extra = [];
  for (const seg of segs) {
    const { r, set, any, text } = parseSeg(seg);
    if (set || (any && !text && (r.kg != null || r.pct != null))) {
      ex.rows.push(r);
      if (text) extra.push(text);
    } else if (any && !text && r.rest && ex.rows.length) {
      ex.rows[ex.rows.length - 1].rest = r.rest; // "+ p3'" da solo: recupero della riga prima
    } else {
      extra.push(seg); // informazione, es. "massimale 216kg"
    }
  }

  // un recupero scritto nelle note vale per le righe che non ne hanno uno proprio
  for (const n of notes) {
    const m = (' ' + n).match(RE_REST);
    if (m) {
      const sec = restSec(m[1], m[2] && m[2].toLowerCase());
      ex.rows.forEach(r => { if (r.rest == null) r.rest = sec; });
    }
  }

  if (!name && extra.length) name = extra.shift();
  ex.name = cap(name.trim());
  ex.note = [...extra, ...notes].join(' · ');
  return ex;
}

export function parseWorkout(text) {
  const lines = normQuotes(text).replace(/\r/g, '').split('\n');
  let title = '', date = '', cur = null;
  const blocks = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { cur = null; continue; }
    const dm = line.match(DATE);
    if (dm) {
      const d = +dm[1], m = +dm[2];
      let y = dm[3] ? +dm[3] : new Date().getFullYear();
      if (y < 100) y += 2000;
      if (d >= 1 && d <= 31 && m >= 1 && m <= 12) { date = `${y}-${pad(m)}-${pad(d)}`; continue; }
    }
    if (isHeader(line)) {
      const h = line.replace(/:$/, '').trim();
      if (!title && !blocks.length) title = h;
      else { cur = { id: uid(), name: h, items: [] }; blocks.push(cur); }
      continue;
    }
    const ex = parseLine(line);
    if (!ex.name && !ex.rows.length) continue;
    if (!cur) { cur = { id: uid(), name: '', items: [] }; blocks.push(cur); }
    cur.items.push(ex);
  }
  return { title: title || 'Allenamento', date, blocks: blocks.filter(b => b.items.length) };
}

// ---------- formattazione ----------

export const usym = u => (u === 'sec' ? '″' : u === 'min' ? '′' : '');

export function fmtRest(sec) {
  if (!sec) return '';
  if (sec % 60 === 0) return sec / 60 + '′';
  if (sec < 60) return sec + '″';
  return Math.floor(sec / 60) + '′' + pad(sec % 60) + '″';
}

export function restInput(sec) {
  if (!sec) return '';
  if (sec % 60 === 0) return sec / 60 + "'";
  if (sec < 60) return sec + '"';
  return Math.floor(sec / 60) + "'" + pad(sec % 60) + '"';
}

// "3'", "90\"", "1:30", "1'30", "3" (= 3 minuti), "90" (= 90 secondi)
export function parseRest(str) {
  const s = normQuotes(str).trim().toLowerCase().replace(/^(p|rec\.?|recupero)\s*/, '');
  if (!s) return null;
  let m = s.match(/^(\d+)\s*[:']\s*(\d{1,2})\s*"?$/);
  if (m) return +m[1] * 60 + +m[2];
  m = s.match(/^(\d+(?:[.,]\d+)?)\s*('|"|min|m|sec|s)?$/);
  if (m) return restSec(m[1], m[2] === 'm' ? 'min' : m[2] === 's' ? 'sec' : m[2]);
  return null;
}

export const spec = r => (r.val ? `${r.sets || 1} × ${r.val}${usym(r.unit)}` : `${r.sets || 1} serie`);

export const rowLabel = r => [
  spec(r),
  r.kg != null && fmtKg(r.kg) + ' kg',
  r.pct != null && fmtKg(r.pct) + '%',
  r.rest && 'rec ' + fmtRest(r.rest),
].filter(Boolean).join(' · ');

// durata in secondi di una riga a tempo ("15-20" -> 20)
export function durSec(r) {
  if (r.unit === 'rip') return 0;
  const m = String(r.val).match(/(\d+(?:[.,]\d+)?)\s*$/);
  if (!m) return 0;
  const v = num(m[1]);
  return Math.round(r.unit === 'min' ? v * 60 : v);
}

// riga nel formato della scheda: "2x10", "x6 125kg 70% p3'", "4x5\""
export function rowText(r) {
  const u = r.unit === 'sec' ? '"' : r.unit === 'min' ? "'" : '';
  const n = r.sets || 1;
  let s = r.val ? (n > 1 ? n : '') + 'x' + r.val + u : n > 1 || r.kg == null ? n + 'x' : '';
  if (r.kg != null) s += (s ? ' ' : '') + fmtKg(r.kg) + 'kg';
  if (r.pct != null) s += ' ' + fmtKg(r.pct) + '%';
  if (r.rest) s += ' p' + restInput(r.rest);
  return s.trim();
}

export function workoutText(w) {
  const [y, m, d] = w.date.split('-');
  const out = [w.title || 'Allenamento', `${d}/${m}/${y}`];
  for (const b of w.blocks) {
    out.push('');
    if (b.name) out.push(b.name.toUpperCase());
    for (const e of b.items) {
      const line = [e.name, e.rows.map(rowText).join(' + '), e.side].filter(Boolean).join(' ');
      out.push(line + (e.note ? ` (${e.note})` : ''));
    }
  }
  if (w.note) out.push('', 'Note: ' + w.note);
  return out.join('\n');
}
