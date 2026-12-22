(function () {
  'use strict';
  const P = window.WorkoutParser;
  const fmtDur = P.formatDuration;
  const KEY = 'diario-allenamenti-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view');

  const EXAMPLE = `GAMBE E CORE
Riscaldamento:
Cyclette 10'
Affondi a corpo libero 2x10
Lavoro principale:
Squat 4x8 60kg rec 2'
Stacco rumeno 3x10 50kg rec 90"
lento in discesa
Leg curl 3 serie da 12 30kg rec 1'
Recupero 3'
Core:
Plank 3x40" rec 30"
Crunch 3x15 rec 45"`;

  /* ---------- Dati ---------- */
  let db = load();
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.workouts)) return d; } catch (e) {}
    return { version: 1, workouts: [] };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const byId = id => db.workouts.find(w => w.id === id);
  const sorted = () => db.workouts.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return new Date(+y, m - 1, +d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
  const fmtKg = w => (w == null || w === '' || isNaN(w)) ? '' : (Math.round(w * 100) / 100).toString().replace('.', ',') + ' kg';

  function normalizeWorkout(w) {
    w.id = w.id || uid();
    w.createdAt = w.createdAt || Date.now();
    w.date = w.date || today();
    w.title = w.title || 'Allenamento';
    w.notes = w.notes || '';
    w.exercises = (w.exercises || []).map(e => ({
      name: e.name || 'Esercizio', section: e.section || '', notes: e.notes || '',
      rest: e.rest == null || e.rest === '' ? null : +e.rest,
      sets: (e.sets || []).map(s => ({
        reps: s.reps == null ? '' : String(s.reps),
        weight: s.weight == null || s.weight === '' || isNaN(s.weight) ? null : +s.weight,
        time: s.time == null || s.time === '' ? null : +s.time,
        done: !!s.done
      }))
    }));
    return w;
  }

  function setText(s) {
    const parts = [];
    if (s.reps) parts.push(s.reps + ' rip');
    if (s.time) parts.push(fmtDur(s.time));
    if (s.weight != null) parts.push(fmtKg(s.weight));
    return parts.join(' · ') || 'serie';
  }
  function exSummary(e) {
    const n = e.sets.length;
    if (!n) return '';
    const same = e.sets.every(s => s.reps === e.sets[0].reps && s.time === e.sets[0].time && s.weight === e.sets[0].weight);
    let t;
    if (same) {
      const s = e.sets[0];
      t = n + '×' + (s.reps || (s.time ? fmtDur(s.time) : '?'));
      if (s.weight != null) t += ' ' + fmtKg(s.weight);
    } else {
      t = e.sets.map(s => (s.reps || fmtDur(s.time) || '?') + (s.weight != null ? '@' + s.weight : '')).join(', ');
    }
    if (e.rest) t += ' · rec ' + fmtDur(e.rest);
    return t;
  }
  function workoutToText(w) {
    const out = [w.title + ' — ' + fmtDate(w.date)];
    let sec = null;
    for (const e of w.exercises) {
      if (e.section !== sec) { sec = e.section; if (sec) out.push('', sec.toUpperCase() + ':'); }
      out.push('- ' + e.name + (e.sets.length ? ' ' + exSummary(e) : '') + (e.notes ? ' (' + e.notes + ')' : ''));
    }
    if (w.notes) out.push('', 'Note: ' + w.notes);
    return out.join('\n');
  }
  function stats(w) {
    let tot = 0, done = 0;
    w.exercises.forEach(e => e.sets.forEach(s => { tot++; if (s.done) done++; }));
    return { tot, done };
  }

  /* ---------- UI helpers ---------- */
  let toastTimer;
  function toast(msg, actionLabel, action) {
    const t = $('#toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button>' + esc(actionLabel) + '</button>' : '');
    t.hidden = false;
    if (actionLabel) t.querySelector('button').onclick = () => { t.hidden = true; action(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, actionLabel ? 6000 : 2500);
  }
  function header(title, back) {
    $('#pageTitle').textContent = title;
    const b = $('#backBtn');
    b.hidden = !back;
    b.onclick = () => { location.hash = back; };
  }
  function setTab(name) {
    document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === name));
  }

  /* ---------- Timer ---------- */
  const timer = { end: 0, int: null, label: '' };
  let audioCtx;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach(t => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(0.3, audioCtx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.2);
        o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.2);
      });
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }
  function startTimer(sec, label) {
    if (!sec) return;
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
    timer.end = Date.now() + sec * 1000;
    timer.label = label;
    const el = $('#timer');
    el.hidden = false; el.classList.remove('finished');
    $('#timerLabel').textContent = label;
    clearInterval(timer.int);
    tick();
    timer.int = setInterval(tick, 250);
  }
  function tick() {
    const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
    $('#timerTime').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (left === 0) {
      clearInterval(timer.int); timer.int = null;
      $('#timer').classList.add('finished');
      $('#timerLabel').textContent = timer.label + ' — finito!';
      beep();
      setTimeout(() => { if (!timer.int) $('#timer').hidden = true; }, 4000);
    }
  }
  $('#timerStop').onclick = () => { clearInterval(timer.int); timer.int = null; $('#timer').hidden = true; };
  $('#timerPlus').onclick = () => { if (timer.int) timer.end += 15000; tick(); };
  $('#timerMinus').onclick = () => { if (timer.int) timer.end = Math.max(Date.now(), timer.end - 15000); tick(); };

  /* ---------- Viste ---------- */
  function viewList() {
    header('Allenamenti'); setTab('list');
    const list = sorted();
    if (!list.length) {
      view.innerHTML = `<div class="empty"><p>Nessun allenamento salvato.</p>
        <p class="small">Incolla il testo di una scheda e l'app lo trasforma in esercizi e serie.</p>
        <a class="btn primary" href="#/new">＋ Nuovo allenamento</a></div>`;
      return;
    }
    view.innerHTML = list.map(w => {
      const s = stats(w);
      const pct = s.tot ? Math.round(s.done / s.tot * 100) : 0;
      return `<a class="card w-item" href="#/w/${w.id}">
        <div class="title">${esc(w.title)}</div>
        <div class="meta">${esc(fmtDate(w.date))} · ${w.exercises.length} esercizi · ${s.done}/${s.tot} serie</div>
        ${s.tot ? `<div class="progressbar"><i style="width:${pct}%"></i></div>` : ''}
      </a>`;
    }).join('');
  }

  let draft = null;
  function viewNew() {
    header('Nuovo allenamento', '#/'); setTab('new');
    view.innerHTML = `
      <div class="card">
        <label class="field"><span>Incolla o scrivi l'allenamento</span>
          <textarea id="txt" placeholder="Es.\nSquat 4x8 60kg rec 2'\nPlank 3x40&quot; rec 30&quot;"></textarea></label>
        <div class="row">
          <button class="btn sm" id="ex">Prova con un esempio</button>
          <span class="grow"></span>
          <button class="btn sm" id="blank">Vuoto</button>
        </div>
      </div>
      <div id="preview"></div>`;
    const txt = $('#txt');
    if (draft) txt.value = draft;
    const update = () => { draft = txt.value; renderPreview(txt.value); };
    txt.addEventListener('input', update);
    $('#ex').onclick = () => { txt.value = EXAMPLE; update(); };
    $('#blank').onclick = () => {
      const w = normalizeWorkout({ title: 'Allenamento', exercises: [] });
      db.workouts.push(w); save(); draft = null;
      location.hash = '#/edit/' + w.id;
    };
    update();
  }
  function renderPreview(text) {
    const box = $('#preview');
    if (!text.trim()) { box.innerHTML = ''; return; }
    const w = normalizeWorkout(P.parseWorkout(text));
    let sec = null, html = '';
    for (const e of w.exercises) {
      if (e.section !== sec) { sec = e.section; if (sec) html += `<div class="section-title">${esc(sec)}</div>`; }
      html += `<div class="card ex"><div class="ex-name">${esc(e.name)}</div>
        <div class="ex-notes">${esc(exSummary(e) || 'nessuna serie')}${e.notes ? ' · ' + esc(e.notes) : ''}</div></div>`;
    }
    box.innerHTML = `<h2>Anteprima</h2>
      <div class="card">
        <label class="field"><span>Titolo</span><input type="text" id="pTitle" value="${esc(w.title)}"></label>
        <label class="field"><span>Data</span><input type="date" id="pDate" value="${esc(w.date)}"></label>
      </div>
      ${html || '<p class="muted small">Nessun esercizio riconosciuto.</p>'}
      <button class="btn primary block" id="saveNew">Salva allenamento</button>
      <p class="muted small">Dopo il salvataggio puoi correggere tutto con «Modifica».</p>`;
    $('#saveNew').onclick = () => {
      w.title = $('#pTitle').value.trim() || 'Allenamento';
      w.date = $('#pDate').value || today();
      w.source = text;
      db.workouts.push(w); save(); draft = null;
      toast('Allenamento salvato');
      location.hash = '#/w/' + w.id;
    };
  }

  function viewWorkout(id) {
    const w = byId(id);
    if (!w) { location.hash = '#/'; return; }
    header(w.title, '#/'); setTab('list');
    let sec = null, html = '';
    w.exercises.forEach((e, ei) => {
      if (e.section !== sec) { sec = e.section; if (sec) html += `<div class="section-title">${esc(sec)}</div>`; }
      html += `<div class="card ex"><div class="ex-name">${esc(e.name)}</div>
        ${e.notes || e.rest ? `<div class="ex-notes">${e.rest ? 'rec ' + fmtDur(e.rest) : ''}${e.rest && e.notes ? ' · ' : ''}${esc(e.notes)}</div>` : ''}
        <div class="sets">${e.sets.map((s, si) => `
          <div class="set ${s.done ? 'done' : ''}">
            <span class="n">${si + 1}</span>
            <span class="desc">${esc(setText(s))}</span>
            ${s.time ? `<button class="play" data-play="${ei}:${si}" aria-label="Avvia timer">▶</button>` : ''}
            <button class="check" data-set="${ei}:${si}" aria-label="Fatto">${s.done ? '✓' : ''}</button>
          </div>`).join('')}</div></div>`;
    });
    const s = stats(w);
    view.innerHTML = `<div class="muted small" style="margin:0 4px 8px">${esc(fmtDate(w.date))} · ${s.done}/${s.tot} serie fatte</div>
      ${html || '<div class="empty">Nessun esercizio. Tocca «Modifica» per aggiungerne.</div>'}
      ${w.notes ? `<div class="card"><div class="muted small">Note</div>${esc(w.notes)}</div>` : ''}
      <div class="actions">
        <a class="btn" href="#/edit/${w.id}">✎ Modifica</a>
        <button class="btn" id="dup">⧉ Ripeti oggi</button>
        <button class="btn" id="share">↗ Condividi</button>
        <button class="btn" id="reset">↺ Azzera spunte</button>
      </div>
      <button class="btn danger block" id="del" style="margin-top:8px">Elimina</button>`;

    view.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const [ei, si] = b.dataset.set.split(':').map(Number);
      const e = w.exercises[ei], st = e.sets[si];
      st.done = !st.done; save();
      const allDone = w.exercises.every(x => x.sets.every(y => y.done));
      if (st.done && e.rest && !allDone) startTimer(e.rest, 'Recupero · ' + e.name);
      if (allDone && st.done) toast('Allenamento completato! 💪');
      const y = window.scrollY; viewWorkout(id); window.scrollTo(0, y);
    });
    view.querySelectorAll('[data-play]').forEach(b => b.onclick = () => {
      const [ei, si] = b.dataset.play.split(':').map(Number);
      const e = w.exercises[ei];
      startTimer(e.sets[si].time, e.name + ' · serie ' + (si + 1));
    });
    $('#dup').onclick = () => {
      const c = normalizeWorkout(JSON.parse(JSON.stringify(w)));
      c.id = uid(); c.createdAt = Date.now(); c.date = today();
      c.exercises.forEach(e => e.sets.forEach(x => { x.done = false; }));
      db.workouts.push(c); save();
      toast('Copia creata con la data di oggi');
      location.hash = '#/w/' + c.id;
    };
    $('#share').onclick = async () => {
      const text = workoutToText(w);
      if (navigator.share) { try { await navigator.share({ title: w.title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(text); toast('Testo copiato negli appunti'); }
      catch (e) { prompt('Copia il testo:', text); }
    };
    $('#reset').onclick = () => { w.exercises.forEach(e => e.sets.forEach(x => { x.done = false; })); save(); viewWorkout(id); };
    $('#del').onclick = () => {
      const idx = db.workouts.indexOf(w);
      db.workouts.splice(idx, 1); save();
      location.hash = '#/';
      toast('Allenamento eliminato', 'Annulla', () => { db.workouts.splice(idx, 0, w); save(); location.hash = '#/w/' + w.id; });
    };
  }

  function viewEdit(id) {
    const orig = byId(id);
    if (!orig) { location.hash = '#/'; return; }
    const w = JSON.parse(JSON.stringify(orig));
    header('Modifica', '#/w/' + id); setTab('list');

    function render() {
      view.innerHTML = `
        <div class="card">
          <label class="field"><span>Titolo</span><input type="text" data-f="title" value="${esc(w.title)}"></label>
          <label class="field"><span>Data</span><input type="date" data-f="date" value="${esc(w.date)}"></label>
          <label class="field"><span>Note</span><input type="text" data-f="notes" value="${esc(w.notes)}"></label>
        </div>
        ${w.exercises.map((e, ei) => `
          <div class="card edit-ex">
            <div class="row"><input class="grow" type="text" data-e="${ei}" data-k="name" value="${esc(e.name)}" placeholder="Esercizio">
              <button class="x" data-delex="${ei}" aria-label="Rimuovi esercizio">✕</button></div>
            <div class="row" style="margin-top:6px">
              <input class="grow" type="text" data-e="${ei}" data-k="section" value="${esc(e.section)}" placeholder="Sezione (facoltativa)">
              <input style="width:110px" type="text" data-e="${ei}" data-k="rest" value="${esc(fmtDur(e.rest))}" placeholder="Rec. 90&quot;">
            </div>
            <input style="margin-top:6px" type="text" data-e="${ei}" data-k="notes" value="${esc(e.notes)}" placeholder="Note">
            <div class="edit-head" style="margin-top:10px"><span>#</span><span>Rip.</span><span>Kg</span><span>Tempo</span><span>Fatta</span><span></span></div>
            ${e.sets.map((s, si) => `
              <div class="edit-set">
                <span class="muted small">${si + 1}</span>
                <input type="text" inputmode="numeric" data-s="${ei}:${si}" data-k="reps" value="${esc(s.reps)}">
                <input type="text" inputmode="decimal" data-s="${ei}:${si}" data-k="weight" value="${s.weight == null ? '' : esc(String(s.weight).replace('.', ','))}">
                <input type="text" data-s="${ei}:${si}" data-k="time" value="${esc(fmtDur(s.time))}" placeholder="30&quot;">
                <input type="checkbox" data-s="${ei}:${si}" data-k="done" ${s.done ? 'checked' : ''}>
                <button class="x" data-delset="${ei}:${si}" aria-label="Rimuovi serie">−</button>
              </div>`).join('')}
            <div class="row"><button class="btn sm" data-addset="${ei}">＋ Serie</button>
              ${ei > 0 ? `<button class="btn sm" data-up="${ei}">↑</button>` : ''}
              ${ei < w.exercises.length - 1 ? `<button class="btn sm" data-down="${ei}">↓</button>` : ''}</div>
          </div>`).join('')}
        <button class="btn block" id="addEx">＋ Aggiungi esercizio</button>
        <div class="actions"><a class="btn" href="#/w/${id}">Annulla</a><button class="btn primary" id="saveEdit">Salva</button></div>`;

      view.querySelectorAll('[data-f]').forEach(i => i.oninput = () => { w[i.dataset.f] = i.value; });
      view.querySelectorAll('[data-e]').forEach(i => i.oninput = () => {
        const e = w.exercises[+i.dataset.e];
        if (i.dataset.k === 'rest') e.rest = parseTime(i.value); else e[i.dataset.k] = i.value;
      });
      view.querySelectorAll('[data-s]').forEach(i => {
        const handler = () => {
          const [ei, si] = i.dataset.s.split(':').map(Number);
          const s = w.exercises[ei].sets[si], k = i.dataset.k;
          if (k === 'done') s.done = i.checked;
          else if (k === 'weight') { const v = parseFloat(i.value.replace(',', '.')); s.weight = isNaN(v) ? null : v; }
          else if (k === 'time') s.time = parseTime(i.value);
          else s.reps = i.value.trim();
        };
        i.oninput = handler; i.onchange = handler;
      });
      view.querySelectorAll('[data-delex]').forEach(b => b.onclick = () => { w.exercises.splice(+b.dataset.delex, 1); render(); });
      view.querySelectorAll('[data-delset]').forEach(b => b.onclick = () => { const [ei, si] = b.dataset.delset.split(':').map(Number); w.exercises[ei].sets.splice(si, 1); render(); });
      view.querySelectorAll('[data-addset]').forEach(b => b.onclick = () => {
        const e = w.exercises[+b.dataset.addset], last = e.sets[e.sets.length - 1];
        e.sets.push(last ? { ...last, done: false } : { reps: '', weight: null, time: null, done: false }); render();
      });
      view.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [w.exercises[i - 1], w.exercises[i]] = [w.exercises[i], w.exercises[i - 1]]; render(); });
      view.querySelectorAll('[data-down]').forEach(b => b.onclick = () => { const i = +b.dataset.down; [w.exercises[i + 1], w.exercises[i]] = [w.exercises[i], w.exercises[i + 1]]; render(); });
      $('#addEx').onclick = () => {
        const prev = w.exercises[w.exercises.length - 1];
        w.exercises.push({ name: '', section: prev ? prev.section : '', notes: '', rest: null, sets: [{ reps: '', weight: null, time: null, done: false }] });
        render();
        const inputs = view.querySelectorAll('[data-k="name"]'); inputs[inputs.length - 1].focus();
      };
      $('#saveEdit').onclick = () => {
        const clean = normalizeWorkout(w);
        Object.assign(orig, clean); save();
        toast('Modifiche salvate');
        location.hash = '#/w/' + id;
      };
    }
    render();
  }
  function parseTime(v) {
    v = String(v || '').trim();
    if (!v) return null;
    if (/^\d+$/.test(v)) return +v;
    const d = P.parseDuration(v.replace(/[’′]/g, "'").replace(/[”″]/g, '"'));
    return d;
  }

  let progSel = null;
  function viewProgress() {
    header('Progressi'); setTab('progress');
    const map = new Map();
    for (const w of db.workouts) for (const e of w.exercises) {
      const key = e.name.trim().toLowerCase();
      const ws = e.sets.map(s => s.weight).filter(x => x != null);
      if (!key) continue;
      if (!map.has(key)) map.set(key, { name: e.name.trim(), pts: [] });
      if (ws.length) map.get(key).pts.push({ date: w.date, max: Math.max(...ws), sets: e.sets.length });
    }
    const exs = [...map.values()].filter(x => x.pts.length).sort((a, b) => b.pts.length - a.pts.length || a.name.localeCompare(b.name));
    if (!exs.length) {
      view.innerHTML = '<div class="empty">Qui vedrai il carico massimo per esercizio nel tempo.<br>Salva qualche allenamento con i pesi (es. «Squat 4x8 60kg»).</div>';
      return;
    }
    if (!progSel || !exs.find(x => x.name.toLowerCase() === progSel)) progSel = exs[0].name.toLowerCase();
    const cur = exs.find(x => x.name.toLowerCase() === progSel);
    // max per data
    const byDate = new Map();
    cur.pts.forEach(p => byDate.set(p.date, Math.max(byDate.get(p.date) || 0, p.max)));
    const pts = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const best = Math.max(...pts.map(p => p[1]));
    view.innerHTML = `
      <div class="chips">${exs.map(x => `<button class="chip ${x === cur ? 'active' : ''}" data-ex="${esc(x.name.toLowerCase())}">${esc(x.name)}</button>`).join('')}</div>
      <div class="card"><div class="row"><div class="grow"><div class="ex-name" style="font-weight:700">${esc(cur.name)}</div>
        <div class="muted small">Carico massimo per allenamento</div></div>
        <div style="text-align:right"><div class="muted small">Record</div><div style="font-weight:800;font-size:20px">${fmtKg(best)}</div></div></div>
        ${chart(pts)}</div>
      <div class="card"><table class="hist">${pts.slice().reverse().map(p => `<tr><td>${esc(fmtDate(p[0]))}</td><td>${fmtKg(p[1])}</td></tr>`).join('')}</table></div>`;
    view.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { progSel = b.dataset.ex; viewProgress(); });
  }
  function chart(pts) {
    const W = 600, H = 220, pl = 40, pr = 12, pt = 14, pb = 28;
    const vals = pts.map(p => p[1]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (lo === hi) { lo = Math.max(0, lo - 5); hi = hi + 5; }
    const pad = (hi - lo) * 0.1; lo = Math.max(0, lo - pad); hi += pad;
    const x = i => pts.length === 1 ? (pl + W - pr) / 2 : pl + i * (W - pl - pr) / (pts.length - 1);
    const y = v => pt + (hi - v) * (H - pt - pb) / (hi - lo);
    const ticks = [lo, (lo + hi) / 2, hi];
    const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
    const short = iso => { const [, m, d] = iso.split('-'); return d + '/' + m; };
    const step = Math.ceil(pts.length / 6);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafico del carico massimo">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}" stroke="#333842"/><text x="${pl - 6}" y="${y(t) + 4}" text-anchor="end">${Math.round(t)}</text>`).join('')}
      <path d="${path}" fill="none" stroke="#ff7a3d" stroke-width="3" stroke-linejoin="round"/>
      ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[1])}" r="4.5" fill="#ff7a3d"/>`).join('')}
      ${pts.map((p, i) => i % step === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${short(p[0])}</text>` : '').join('')}
    </svg>`;
  }

  function viewSettings() {
    header('Dati e backup'); setTab('settings');
    const n = db.workouts.length;
    view.innerHTML = `
      <div class="card"><p style="margin-top:0">I dati restano solo su questo telefono, dentro il browser. Nessun account, nessun server.</p>
        <p class="muted small">Se cancelli i dati di Safari/Chrome o disinstalli l'app perdi gli allenamenti: esporta un backup ogni tanto.</p>
        <p class="small">Allenamenti salvati: <b>${n}</b></p></div>
      <button class="btn primary block" id="exp">⬇ Esporta backup (JSON)</button>
      <div style="height:8px"></div>
      <label class="btn block">⬆ Importa backup<input type="file" id="imp" accept="application/json,.json" hidden></label>
      <h2>Installazione</h2>
      <div class="card small">
        <p style="margin-top:0"><b>iPhone (Safari):</b> tasto Condividi → «Aggiungi alla schermata Home».</p>
        <p style="margin-bottom:0"><b>Android (Chrome):</b> menu ⋮ → «Installa app» o «Aggiungi a schermata Home».</p>
      </div>`;
    $('#exp').onclick = async () => {
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const name = 'allenamenti-' + today() + '.json';
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Backup allenamenti' }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $('#imp').onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const list = Array.isArray(data) ? data : data.workouts;
        if (!Array.isArray(list)) throw new Error('formato');
        const ids = new Set(db.workouts.map(w => w.id));
        let added = 0;
        list.forEach(w => { if (!ids.has(w.id)) { db.workouts.push(normalizeWorkout(w)); added++; } });
        save(); toast(added + ' allenamenti importati'); viewSettings();
      } catch (e) { toast('File non valido'); }
    };
  }

  /* ---------- Router ---------- */
  function route() {
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (parts[0] === 'new') viewNew();
    else if (parts[0] === 'w' && parts[1]) viewWorkout(parts[1]);
    else if (parts[0] === 'edit' && parts[1]) viewEdit(parts[1]);
    else if (parts[0] === 'progress') viewProgress();
    else if (parts[0] === 'settings') viewSettings();
    else viewList();
  }
  window.addEventListener('hashchange', route);
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
