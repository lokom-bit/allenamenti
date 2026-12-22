/* Parser del testo degli allenamenti: trasforma un testo libero in una struttura.
   Esempi riconosciuti:
     Leg press 4x10 80kg rec 2'
     Hip thrust 3 x 8 @100 kg recupero 90"
     Plank 3x30" rec 30"
     Squat 5x5 60/70/80/80/80kg
     Corsa 10'
     Recupero 5'
*/
(function (global) {
  'use strict';

  const DUR = String.raw`(\d+)\s*'\s*(\d+)\s*(?:''|")?|(\d+)\s*(?:''|"|s\b|sec\b|secondi\b)|(\d+)\s*(?:'|min\b|minuti\b)`;

  function normalize(s) {
    return s
      .replace(/[’‘´`′]/g, "'")
      .replace(/[”“″]/g, '"')
      .replace(/\u00a0/g, ' ')
      .replace(/[–—]/g, '-');
  }

  function durFromMatch(m, off) {
    if (m[off] !== undefined) return (+m[off]) * 60 + (+m[off + 1]);
    if (m[off + 2] !== undefined) return +m[off + 2];
    if (m[off + 3] !== undefined) return (+m[off + 3]) * 60;
    return null;
  }

  function parseDuration(str) {
    const m = new RegExp('^\\s*(?:' + DUR + ')\\s*$', 'i').exec(str);
    return m ? durFromMatch(m, 1) : null;
  }

  function formatDuration(sec) {
    if (sec == null || sec === '') return '';
    sec = Math.round(+sec);
    if (sec < 60) return sec + '"';
    const m = Math.floor(sec / 60), s = sec % 60;
    return s ? `${m}'${String(s).padStart(2, '0')}"` : `${m}'`;
  }

  function num(s) { return parseFloat(String(s).replace(',', '.')); }

  function parseLine(raw) {
    let line = normalize(raw).trim()
      .replace(/^[-*•·>]+\s*/, '')
      .replace(/^\d+[.)]\s+/, '');
    if (!line) return null;
    const out = { name: '', sets: [], rest: null, notes: [] };

    // Recupero
    const restRe = new RegExp(String.raw`\b(?:rec(?:upero)?|rest|pausa|riposo)\b\.?\s*:?\s*(?:` + DUR + ')', 'i');
    let m = restRe.exec(line);
    if (m) {
      out.rest = durFromMatch(m, 1);
      line = (line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)).trim();
    }

    // Peso (anche lista 60/70/80 kg)
    let weights = null;
    const wRe = /((?:\d+(?:[.,]\d+)?\s*[\/-]\s*)*\d+(?:[.,]\d+)?)\s*(?:kg|kili|chili)\b|@\s*(\d+(?:[.,]\d+)?)(?:\s*(?:kg|kili|chili)\b)?/i;
    m = wRe.exec(line);
    if (m) {
      weights = (m[1] || m[2]).split(/\s*[\/-]\s*/).map(num);
      line = (line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)).trim();
    }

    // Serie x ripetizioni / durata
    let count = null, reps = '', time = null, idx = -1, len = 0;
    const sxRe = new RegExp(String.raw`(\d+)\s*[x×*]\s*(?:(?:` + DUR + String.raw`)|(\d+\s*-\s*\d+|\d+|max)\b)`, 'i');
    m = sxRe.exec(line);
    if (m) {
      count = +m[1];
      const d = durFromMatch(m, 2);
      if (d != null) time = d; else reps = m[6].replace(/\s+/g, '');
      idx = m.index; len = m[0].length;
    } else {
      const serieRe = /(\d+)\s*serie(?:\s*(?:da|di)\s*(\d+(?:\s*-\s*\d+)?|max))?/i;
      m = serieRe.exec(line);
      if (m) {
        count = +m[1]; reps = (m[2] || '').replace(/\s+/g, '');
        idx = m.index; len = m[0].length;
      } else {
        const dRe = new RegExp('(?:^|\\s)(?:' + DUR + ')(?=\\s|$|[,.;])', 'i');
        m = dRe.exec(line);
        if (m) {
          time = durFromMatch(m, 1); count = 1;
          idx = m.index; len = m[0].length;
        }
      }
    }

    let name, rest;
    if (idx >= 0) {
      name = line.slice(0, idx);
      rest = line.slice(idx + len);
    } else {
      name = line; rest = '';
    }
    name = name.replace(/[\s:;,\-]+$/, '').replace(/^[\s:;,\-]+/, '').trim();
    rest = rest.replace(/^[\s:;,\-]+/, '').replace(/[\s:;,\-]+$/, '').trim();
    if (!name && rest && idx === 0) { name = rest; rest = ''; }
    if (rest) out.notes.push(rest);

    if (count) {
      for (let i = 0; i < Math.min(count, 50); i++) {
        let w = null;
        if (weights) w = weights.length === count ? weights[i] : weights[Math.min(i, weights.length - 1)];
        out.sets.push({ reps, weight: w, time, done: false });
      }
    } else if (weights) {
      out.notes.unshift(weights.join('/') + ' kg');
    }
    out.name = name;
    return out;
  }

  function isHeader(line) {
    const t = normalize(line).trim().replace(/^[-*•#]+\s*/, '');
    if (/:$/.test(t)) return true;
    const letters = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
    return letters.length >= 3 && letters === letters.toUpperCase() && !/\d\s*[x×]/i.test(t);
  }

  function findDate(text) {
    const m = /\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/.exec(text);
    if (!m) return null;
    let [_, d, mo, y] = m;
    const now = new Date();
    y = y ? (y.length === 2 ? 2000 + +y : +y) : now.getFullYear();
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function parseWorkout(text) {
    const lines = String(text || '').split(/\r?\n/);
    const w = { title: '', date: findDate(text), notes: '', exercises: [] };
    let section = '';
    let last = null;
    for (const rawLine of lines) {
      const raw = rawLine.trim();
      if (!raw) continue;
      const p = parseLine(raw);
      if (!p) continue;
      const hasData = p.sets.length > 0 || p.rest != null;

      if (!hasData && !w.title && w.exercises.length === 0) {
        w.title = p.name.replace(/:$/, '');
        continue;
      }
      if (!hasData && isHeader(raw)) {
        section = normalize(raw).trim().replace(/^[-*•#]+\s*/, '').replace(/:$/, '').trim();
        continue;
      }
      // Riga di solo recupero: va all'esercizio precedente
      if (p.sets.length === 0 && p.rest != null && (!p.name || /^(e|poi|tra)\b/i.test(p.name))) {
        if (last) {
          if (last.rest == null && last.sets.length === 0) last.rest = p.rest;
          last.notes = [last.notes, 'recupero ' + formatDuration(p.rest)].filter(Boolean).join(' · ');
        }
        continue;
      }
      // Riga di sola nota (es. "lento in discesa") dopo un esercizio
      if (!hasData && last && /^[a-zà-ÿ(]/.test(p.name)) {
        last.notes = [last.notes, p.name].filter(Boolean).join(' · ');
        continue;
      }
      const ex = {
        name: p.name || 'Esercizio',
        section,
        notes: p.notes.join(' · '),
        rest: p.rest,
        sets: p.sets
      };
      w.exercises.push(ex);
      last = ex;
    }
    if (!w.title) w.title = 'Allenamento';
    return w;
  }

  global.WorkoutParser = { parseWorkout, parseLine, parseDuration, formatDuration };
})(typeof window !== 'undefined' ? window : globalThis);
