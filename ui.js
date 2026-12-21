/* UI, storage and journal. Needs window.APP and window.MT */
(function () {
  const APP = window.APP, MT = window.MT, $ = (id) => document.getElementById(id);
  const KINDS = { books: { sheet: 'SURVEY SHEET 01', title: 'The reading massif', unit: 'books', cat: 'Books' } };
  const kind = 'books';
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  /* ---------- storage: db when available, localStorage as backup ---------- */
  const store = { data: { books: {} }, db: null, loaded: { books: false }, timers: {} };
  function readLocal(k) { try { return JSON.parse(localStorage.getItem('mt-' + k) || '{}'); } catch (e) { return {}; } }
  function writeLocal(k) { try { localStorage.setItem('mt-' + k, JSON.stringify(store.data[k])); } catch (e) { /* storage may be blocked */ } }
  function save(k) {
    writeLocal(k);
    if (!store.db || !store.loaded[k]) return;
    clearTimeout(store.timers[k]);
    store.timers[k] = setTimeout(() => { try { store.db.doc('progress/' + k).set({ s: store.data[k], v: 1 }).catch(() => {}); } catch (e) { /* ignore */ } }, 500);
  }
  function apply(k) { APP.mountains[k].setStatus(store.data[k]); }
  async function initStore() {
    ['books'].forEach((k) => { store.data[k] = readLocal(k); apply(k); });
    refresh();
    try { store.db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { store.db = null; }
    if (!store.db) return;
    for (const k of ['books']) {
      try {
        const snap = await Promise.race([store.db.doc('progress/' + k).get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
        if (snap && snap.exists) { store.data[k] = (snap.data() || {}).s || {}; writeLocal(k); apply(k); }
        store.loaded[k] = true;
        if (snap && !snap.exists && Object.keys(store.data[k]).length) save(k);
      } catch (e) { /* stay on local data */ }
    }
    refresh();
  }

  function setStatus(idx, st) {
    const m = APP.mountains[kind], it = m.items[idx], map = store.data[kind], prev = m.st(it);
    if (st === prev) return;
    if (st === it.def) delete map[it.key]; else map[it.key] = { st, at: new Date().toISOString() };
    save(kind); m.setStatus(map);
    if (st === 'done') m.celebrate(idx);
    refresh();
  }

  /* ---------- header, stats, next chip ---------- */
  function refresh() {
    const m = APP.mountains[kind], c = m.counts(), K = KINDS[kind];
    $('sheetNo').textContent = K.sheet; $('sheetTitle').textContent = K.title;
    $('stats').innerHTML = '<b>' + c.done + '</b> of ' + c.total + ' summited · <b>' + c.reading + '</b> climbing now<br>Altitude reached <b>' + m.items[m.atIdx].elev.toLocaleString() + ' m</b> of 5,000';
    const nx = $('next');
    if (m.nextIdx >= 0) { const it = m.items[m.nextIdx]; nx.hidden = false; nx.textContent = 'Next climb: ' + it.title; const s = document.createElement('small'); s.textContent = it.sub; nx.appendChild(s); }
    else { nx.hidden = false; nx.textContent = 'Every camp on this mountain is climbed'; }
    $('jCount').textContent = c.done;
    renderCard(); renderRoute(); renderLegend(); if (!$('journal').hidden) renderJournal();
  }

  /* ---------- card ---------- */
  function renderCard() {
    const m = APP.mountains[kind], idx = APP.selected, card = $('card');
    document.body.classList.toggle('card-open', idx >= 0);
    if (idx < 0) { card.hidden = true; return; }
    const it = m.items[idx], s = m.st(it); card.hidden = false;
    $('cChip').textContent = it.genre; $('cChip').style.background = it.color;
    $('cElev').textContent = 'Camp ' + (idx + 1) + ' of ' + it.n + ' · ' + it.elev.toLocaleString() + ' m';
    $('cTitle').textContent = it.title; $('cSub').textContent = it.sub;
    $('cWhy').textContent = kind === 'books' ? 'Why this altitude: ' + it.why + '.' : it.why;
    card.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.s === s));
  }
  $('card').querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { if (APP.selected >= 0) setStatus(APP.selected, b.dataset.s); }));
  $('cClose').addEventListener('click', () => APP.select(-1));

  /* ---------- legend ---------- */
  function renderLegend() {
    const L = $('legend'); L.textContent = '';
    const h = document.createElement('h3'); h.textContent = 'Genre colour'; L.appendChild(h);
    Object.values(MT.FAM).forEach((f) => { const r = document.createElement('div'); r.className = 'row'; const sw = document.createElement('i'); sw.className = 'sw'; sw.style.background = f.c; r.appendChild(sw); r.appendChild(document.createTextNode(f.n)); L.appendChild(r); });
    L.appendChild(document.createElement('hr'));
    ['Dim tent, low flag: to climb', 'Glowing tent, high flag: finished', 'Campfire: reading now'].forEach((t) => { const r = document.createElement('div'); r.textContent = t; L.appendChild(r); });
  }

  /* ---------- route sheet ---------- */
  function renderRoute() {
    if ($('route').hidden) return;
    const m = APP.mountains[kind], q = $('rSearch').value.trim().toLowerCase(), ol = $('rList'); ol.textContent = '';
    for (let i = m.items.length - 1; i >= 0; i--) {
      const it = m.items[i]; if (q && !(it.title + ' ' + it.sub).toLowerCase().includes(q)) continue;
      const li = document.createElement('li'); li.className = i === APP.selected ? 'sel' : '';
      const d = document.createElement('i'); d.className = 'dot ' + m.st(it);
      const t = document.createElement('div'); t.className = 't'; t.textContent = it.title; const sm = document.createElement('small'); sm.textContent = it.sub; t.appendChild(sm);
      const e = document.createElement('span'); e.className = 'e'; e.textContent = it.elev.toLocaleString() + ' m';
      li.append(d, t, e); li.addEventListener('click', () => { APP.select(i, true); if (matchMedia('(max-width:760px)').matches) $('route').hidden = true; });
      ol.appendChild(li);
    }
  }
  $('bRoute').addEventListener('click', () => { $('route').hidden = !$('route').hidden; renderRoute(); });
  $('rClose').addEventListener('click', () => { $('route').hidden = true; });
  $('rSearch').addEventListener('input', renderRoute);

  /* ---------- toolbar ---------- */
  $('bFollow').addEventListener('click', (e) => { APP.follow = !APP.follow; e.currentTarget.setAttribute('aria-pressed', APP.follow); if (APP.follow) APP.flyToClimber(); });
  $('bSpin').addEventListener('click', (e) => { APP.setSpin(!APP.spin); e.currentTarget.setAttribute('aria-pressed', APP.spin); });
  $('bYou').addEventListener('click', () => APP.flyToClimber());
  $('bReset').addEventListener('click', () => APP.reset());
  $('next').addEventListener('click', () => { const m = APP.mountains[kind]; if (m.nextIdx >= 0) APP.select(m.nextIdx, true); });

  /* ---------- journal ---------- */
  let jKind = 'books', jView = 0; const PER = 7;
  const perView = () => (matchMedia('(max-width:760px)').matches ? 1 : 2);
  function entries(k) {
    const m = APP.mountains[k];
    const done = m.items.filter((it) => m.st(it) === 'done').map((it) => ({ it, at: (store.data[k][it.key] || {}).at || null }));
    done.sort((a, b) => (a.at && b.at ? (a.at < b.at ? 1 : -1) : a.at ? -1 : b.at ? 1 : b.it.idx - a.it.idx));
    return done;
  }
  function pageEl(el, list, pageNo, k, first) {
    el.textContent = '';
    const h = document.createElement('h3'); h.textContent = first ? 'Summit log · ' + KINDS[k].cat : 'Summit log · page ' + (pageNo + 1); el.appendChild(h);
    if (first && pageNo === 0 && !list.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Nothing logged yet. Mark a camp as summited and it lands here with the date.'; el.appendChild(p); return; }
    list.forEach((e, i) => {
      const row = document.createElement('div'); row.className = 'entry';
      const n = document.createElement('div'); n.className = 'n'; n.textContent = 'Nº ' + String(pageNo * PER + i + 1).padStart(2, '0');
      const body = document.createElement('div');
      const b = document.createElement('b'); b.textContent = e.it.title;
      const s1 = document.createElement('span'); s1.textContent = e.it.sub + ' · ' + e.it.genre + ' · ' + e.it.elev.toLocaleString() + ' m';
      const st = document.createElement('span'); st.className = 'stamp'; st.textContent = e.at ? 'SUMMITED ' + fmtDate(e.at).toUpperCase() : 'BEFORE THIS LOG';
      body.append(b, s1, st); row.append(n, body); el.appendChild(row);
    });
  }
  function renderJournal(turn) {
    const list = entries(jKind), pages = Math.max(1, Math.ceil(list.length / PER)), pv = perView(), views = Math.ceil(pages / pv);
    jView = Math.min(jView, views - 1);
    const a = jView * pv, L = $('pgL'), R = $('pgR');
    pageEl(L, list.slice(a * PER, (a + 1) * PER), a, jKind, true);
    if (pv === 2) { if (a + 1 < pages) pageEl(R, list.slice((a + 1) * PER, (a + 2) * PER), a + 1, jKind, false); else { R.textContent = ''; } }
    if (turn) [L, R].forEach((p) => { p.classList.remove('turn'); void p.offsetWidth; p.classList.add('turn'); });
    $('jPos').textContent = list.length + ' logged · page ' + (a + 1) + (pv === 2 && a + 1 < pages ? '–' + (a + 2) : '') + ' of ' + pages;
    $('jPrev').disabled = jView === 0; $('jNextP').disabled = jView >= views - 1;
  }
  $('jBtn').addEventListener('click', () => { jKind = kind; jView = 0; $('journal').hidden = false; renderJournal(true); $('jClose').focus(); });
  $('jClose').addEventListener('click', () => { $('journal').hidden = true; });
  $('journal').addEventListener('click', (e) => { if (e.target === $('journal')) $('journal').hidden = true; });
  $('jPrev').addEventListener('click', () => { jView--; renderJournal(true); });
  $('jNextP').addEventListener('click', () => { jView++; renderJournal(true); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('journal').hidden) $('journal').hidden = true; else if (APP.selected >= 0) APP.select(-1); } });

  /* ---------- boot ---------- */
  APP.onChange(() => { renderCard(); renderRoute(); });
  APP.setActive('books'); initStore(); APP.start();
  window.__mt = { setStatus, store, refresh };
})();
