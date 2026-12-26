/* i-Study – vocabulary EN→BM. Tap a word anywhere to see its meaning above it, save it, and open its
   example-sentence page. The dictionary (content/vocab.json) is part of the app, so it works offline. */
window.IS_VOCAB = function (X) {
'use strict';
const { S, LIB, save, render, routes, $, esc } = X;
const T = (en, ms) => S.lang === 'en' ? en : ms; // one language only: the bubble must stay small
let D = { d: {}, irr: {}, x: {}, stop: [] }, stop = new Set(), malay = new Set();
const MS_STOP = new Set('yang dan di ke dari daripada untuk dengan ini itu adalah ialah tidak pada akan atau dalam oleh jika boleh telah sebagai mesti kerana bukan tetapi juga setiap sahaja ada satu lebih apabila hanya perlu mana sudah belum atas bagi kepada semua sama anda guna cukai syarikat'.split(' '));
const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const RULES = [['ies', 'y'], ['ied', 'y'], ['es', ''], ['es', 'e'], ['s', ''], ['ing', ''], ['ing', 'e'], ['ed', ''], ['ed', 'e'], ['ly', ''], ['ily', 'y'], ['ally', 'al'], ['ably', 'able'], ['ibly', 'ible'], ['iest', 'y'], ['ier', 'y'], ['est', ''], ['est', 'e'], ['er', ''], ['er', 'e']];

/* ------------------------------------------------------------- lookup */
const list = () => S.vocab;
const entry = (k) => list().find(e => e.k === k);
const clean = (w) => w.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
// base form of a word: "contemplating" → "contemplate"; an unknown word stays as it is
let lemCache = new Map();
function lemma(raw) {
  const w = clean(raw); let r = lemCache.get(w);
  if (r === undefined) { r = find(w) || find(w.replace(/iz(?=e|i|a)/, 'is')) || w; lemCache.set(w, r); }
  return r;
}
function find(w) {
  const ok = (q) => has(D.d, q) || !!entry(q);
  if (ok(w)) return w;
  if (has(D.irr, w)) return D.irr[w];
  for (const [a, b] of RULES) {
    if (!w.endsWith(a) || w.length - a.length < 2) continue;
    const r = w.slice(0, -a.length) + b;
    if (ok(r)) return r;
    if (r.length > 3 && r[r.length - 1] === r[r.length - 2] && ok(r.slice(0, -1))) return r.slice(0, -1);
  }
  return '';
}
const meaning = (k) => (entry(k) || {}).m || (has(D.d, k) ? D.d[k] : '');

/* ---------------------------------------------- English or Malay text? */
const langCache = new WeakMap();
function isMalay(el) {
  const b = el.closest('.ms,.en,p,li,td,th,h1,h2,h3,h4,button,a,summary') || el;
  if (langCache.has(b)) return langCache.get(b);
  let en = 0, ms = 0;
  for (const w of (b.textContent.slice(0, 1500).toLowerCase().match(/[a-z]+/g) || [])) { if (stop.has(w)) en++; if (MS_STOP.has(w)) ms++; }
  const r = en === ms ? !!b.closest('.ms') : ms > en;
  langCache.set(b, r); return r;
}
// words the user can look up; in a Malay sentence only the English terms count
function usable(raw, el) {
  const w = clean(raw);
  if (w.length < 2 || stop.has(w)) return false;
  const known = !!meaning(lemma(w));
  if (isMalay(el) && (!known || malay.has(w))) return false;
  if (!known && raw === raw.toUpperCase()) return false; // short forms such as MFRS, WHT
  return true;
}

/* ------------------------------------------------- word under the finger */
function wordAt(root, x, y) {
  const inside = (r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 2 && y <= r.bottom + 2;
  const rg = document.createRange();
  const hit = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 1) {
        if (/^(script|style|input|textarea|select)$/i.test(n.nodeName)) continue;
        const r = n.getBoundingClientRect();
        if ((r.width || r.height) && !inside(r) && getComputedStyle(n).display !== 'contents') continue;
        const f = hit(n); if (f) return f;
      } else if (n.nodeType === 3 && n.data.trim()) {
        rg.selectNodeContents(n);
        if (![...rg.getClientRects()].some(inside)) continue;
        // a saved phrase ("set off") wins over a single word
        for (const e of list().filter(e => /\s/.test(e.k))) {
          const re = new RegExp('\\b' + e.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '\\b', 'gi'); let m;
          while ((m = re.exec(n.data))) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const rc = [...rg.getClientRects()].find(inside); if (rc) return { raw: m[0], k: e.k, rect: rc, el }; }
        }
        for (const m of n.data.matchAll(WORD)) {
          rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
          const rc = [...rg.getClientRects()].find(inside);
          if (rc) return usable(m[0], el) ? { raw: m[0], k: lemma(m[0]), rect: rc, el } : null;
        }
      }
    }
    return null;
  };
  return hit(root);
}
// things that already do something when tapped keep doing it; there the word opens with a long press
function interactive(el, view) {
  for (let e = el; e && e !== view; e = e.parentElement) if (e.onclick || /^(a|button|summary|label|input|textarea|select)$/i.test(e.nodeName) || e.isContentEditable) return true;
  return false;
}

/* ------------------------------------------------------------- bubble */
let bub = null;
const close = () => { if (bub) { bub.remove(); bub = null; } };
function place(r) {
  const w = bub.offsetWidth, h = bub.offsetHeight, vw = document.documentElement.clientWidth;
  const left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)), under = r.top - h - 10 < 60;
  bub.style.left = left + scrollX + 'px';
  bub.style.top = (under ? r.bottom + 10 : r.top - h - 10) + scrollY + 'px';
  bub.classList.toggle('under', under);
  bub.style.setProperty('--ax', Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left)) + 'px');
}
const href = (k) => '#/vocab/' + encodeURIComponent(k);
function open(h, added) {
  close();
  const e = entry(h.k), m = meaning(h.k), w = clean(h.raw), base = h.k !== w ? ` <small>(${esc(h.k)})</small>` : '';
  bub = document.createElement('div'); bub.className = 'vbub'; bub.setAttribute('role', 'dialog'); bub.setAttribute('aria-label', 'Vocabulary');
  bub.innerHTML = e
    ? `<p class="vw">${esc(w)}${base}</p><p class="vm">${esc(e.m || '–')}</p>${added ? `<p class="vok">✓ ${T('Added to Vocabulary', 'Sudah masuk Vocabulary')}</p>` : ''}<div class="va"><a class="vb pri" href="${href(h.k)}">📖 ${T('Example sentences', 'Contoh ayat')}</a></div>`
    : `<p class="vw">${esc(w)}${base}</p>${m ? `<p class="vm">${esc(m)}</p>` : `<p class="vq">${T('Not in the dictionary. Type the meaning:', 'Tiada dalam kamus. Taip maksudnya:')}</p><input class="vin" id="vmean" placeholder="Maksud BM" autocomplete="off"><p class="vq"><a target="_blank" rel="noopener" href="https://translate.google.com/?sl=en&tl=ms&text=${encodeURIComponent(w)}">Google Translate ↗</a></p>`}
      <p class="vq">${T('Add this word to Vocabulary?', 'Masukkan perkataan ini dalam Vocabulary?')}</p><div class="va"><button class="vb pri" id="vadd">＋ ${T('Add', 'Tambah')}</button><button class="vb" id="vno">${T('No', 'Tidak')}</button></div>`;
  document.body.appendChild(bub); place(h.rect);
  if (!e) {
    $('#vno').onclick = close;
    $('#vadd').onclick = () => {
      const i = $('#vmean'), mm = m || (i ? i.value.trim() : '');
      if (!mm) { i.focus(); return; }
      add(w, h.k, mm); open(h, true);
    };
  }
}
function add(w, k, m) {
  if (!entry(k)) list().unshift({ w, k, m, at: Date.now() });
  lemCache = new Map(); save(); paint();
}

/* ------------------------------------------------------------- events */
let press = null, block = false;
const viewOf = (t) => t instanceof Element ? t.closest('#view') : null;
document.addEventListener('pointerdown', (ev) => {
  block = false; clearTimeout(press && press.t); press = null;
  const v = viewOf(ev.target); if (!v || S.vtap === false || ev.button) return;
  if (!interactive(ev.target, v)) return;
  const p = press = { x: ev.clientX, y: ev.clientY };
  p.t = setTimeout(() => { press = null; const h = wordAt(ev.target, p.x, p.y); if (h) { block = true; open(h); } }, 500);
}, true);
document.addEventListener('pointermove', (ev) => { if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 10) { clearTimeout(press.t); press = null; } }, true);
['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { if (press) { clearTimeout(press.t); press = null; } if (block) setTimeout(() => { block = false; }, 350); }, true));
document.addEventListener('contextmenu', (ev) => { if (block) ev.preventDefault(); }, true);
document.addEventListener('click', (ev) => {
  if (block) { block = false; ev.preventDefault(); ev.stopPropagation(); return; }
  if (bub && bub.contains(ev.target)) return;
  close();
  const v = viewOf(ev.target); if (!v || S.vtap === false || (!ev.clientX && !ev.clientY)) return;
  if (interactive(ev.target, v)) return;
  const sel = getSelection(); if (sel && !sel.isCollapsed) return; // the user is selecting text
  const h = wordAt(ev.target, ev.clientX, ev.clientY);
  if (h) open(h);
}, true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
addEventListener('hashchange', close); addEventListener('resize', () => { if (!bub || !bub.contains(document.activeElement)) close(); });

/* ------------------------- underline saved words (where the browser can) */
let pt = 0;
function paint() { clearTimeout(pt); pt = setTimeout(paintNow, 150); }
function paintNow() {
  if (!window.Highlight || !window.CSS || !CSS.highlights) return;
  const v = $('#view'); CSS.highlights.delete('vocab');
  if (!v || S.vtap === false || !list().length || location.hash.startsWith('#/vocab')) return;
  const keys = new Set(list().map(e => e.k)), out = [], tw = document.createTreeWalker(v, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) for (const m of n.data.matchAll(WORD)) {
    if (m[0].length < 2 || !keys.has(lemma(m[0])) || !usable(m[0], n.parentElement)) continue;
    const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); out.push(r);
  }
  if (out.length) CSS.highlights.set('vocab', new Highlight(...out));
}

/* ------------------------------------- example sentences from the notes */
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/==(?:[\w?]+\|)?/g, '').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim(); // "==1|" opens a yellow clue
const split = (s) => String(s).split(/<br\s*\/?>|<\/?(?:p|li|ul|ol|div)[^>]*>|\n/).flatMap(l => plain(l).split(/(?<=[a-z0-9)”"][.?!])\s+(?=[A-Z“"])/)).map(x => x.trim()).filter(Boolean);
function hits(txt, k) { return / /.test(k) ? txt.toLowerCase().includes(k) : (txt.match(WORD) || []).some(w => lemma(w) === k); }
function fromNotes(k, max) {
  const out = [], seen = new Set();
  for (const sj of LIB.subjects) for (const c of sj.chapters) {
    const push = (en, ms, sec) => {
      const E = split(en), M = ms && ms !== en ? split(ms) : [], same = E.length === M.length;
      E.forEach((s, i) => {
        const n = s.split(' ').length;
        if (n < 5 || n > 45 || seen.has(s) || !hits(s, k)) return;
        const low = (s.toLowerCase().match(/[a-z]+/g) || []); // skip Malay text kept in an English field
        if (low.filter(w => MS_STOP.has(w)).length > low.filter(w => stop.has(w)).length) return;
        seen.add(s); const tr = same ? M[i] : '';
        out.push({ en: s, ms: tr, c, sec, score: (tr ? 4 : 0) + (/[.?!]$/.test(s) ? 3 : 0) + (/^[A-Z“"]/.test(s) ? 1 : 0) + (n >= 8 && n <= 26 ? 2 : 0) });
      });
    };
    const walk = (x, sec, key) => {
      if (typeof x === 'string') { if (!/^(id|uid|icon|ref|t|ms|src|kind|type)$/.test(key)) push(x, '', sec); return; }
      if (Array.isArray(x)) { x.forEach(y => walk(y, sec, key)); return; }
      if (!x || typeof x !== 'object') return;
      if (typeof x.en === 'string') { push(x.en, x.ms, sec); return; }
      if (Array.isArray(x.en)) { x.en.forEach((e, i) => typeof e === 'string' ? push(e, (Array.isArray(x.ms) && x.ms.length === x.en.length) ? x.ms[i] : '', sec) : walk(e, sec, key)); return; }
      for (const f in x) walk(x[f], sec, f);
    };
    c.sections.forEach(s => walk({ title: s.title, blocks: s.blocks }, s.id));
    ['quiz', 'essay', 'cards'].forEach(g => c[g].forEach(q => walk(Object.assign({}, q, { id: '', t: '' }), c.sections.some(s => s.id === q.t) ? q.t : '')));
  }
  out.sort((a, b) => b.score - a.score);
  const per = {}, a = [], rest = []; // show different chapters first
  out.forEach(o => { per[o.c.uid] = (per[o.c.uid] || 0) + 1; (per[o.c.uid] <= 2 ? a : rest).push(o); });
  return a.concat(rest).slice(0, max);
}
const mark = (s, k) => / /.test(k) ? esc(s).replace(new RegExp('(' + esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark class="vhl">$1</mark>')
  : s.split(/([A-Za-z]+(?:['’][A-Za-z]+)?)/).map((p, i) => i % 2 && lemma(p) === k ? `<mark class="vhl">${esc(p)}</mark>` : esc(p)).join('');

/* -------------------------------------------------------------- pages */
routes.vocab = function (v, a) { a[0] ? wordPage(v, a[0]) : listPage(v); };
function listPage(v) {
  v.innerHTML = `<h1>🔤 Vocabulary EN – BM</h1>
  <p class="muted">${T('Tap any English word in notes or questions to see its meaning and add it here. On buttons, quiz options and flashcards, press and hold the word.', 'Ketik mana-mana perkataan English dalam nota atau soalan untuk lihat maksud dan tambah ke sini. Pada butang, pilihan kuiz dan kad ingatan, tekan dan tahan perkataan itu.')}</p>
  <label class="sw"><input type="checkbox" id="vtap" ${S.vtap === false ? '' : 'checked'}> ${T('Show meaning when I tap a word', 'Tunjuk maksud bila saya ketik perkataan')}</label>
  <section class="card form"><h2>${T('Add a word', 'Tambah perkataan')}</h2><div class="grid gap-x-3 sm:grid-cols-2"><label>English<input id="vw" autocomplete="off" autocapitalize="off" placeholder="e.g. contemplating"></label><label>Bahasa Melayu<input id="vm" autocomplete="off"></label></div><p class="muted" id="vmsg"></p><button class="btn" id="vsave">＋ ${T('Add', 'Tambah')}</button></section>
  <input class="search" id="vs" placeholder="${T('Search', 'Cari')}…" aria-label="${T('Search', 'Cari')}"><p class="muted" id="vn"></p><div id="vl"></div>`;
  const draw = () => {
    const q = $('#vs').value.trim().toLowerCase(), L = list().filter(e => !q || (e.w + ' ' + e.k + ' ' + e.m).toLowerCase().includes(q));
    $('#vn').textContent = `${list().length} ${T('words', 'perkataan')}`;
    $('#vl').innerHTML = L.length ? L.map(e => `<a class="vrow" href="${href(e.k)}"><span class="grow"><b>${esc(e.w)}</b><span class="vmean">${esc(e.m)}</span></span><span class="vgo">📖 ${T('Examples', 'Contoh ayat')} →</span></a>`).join('') : `<p class="muted">${T('No words.', 'Tiada perkataan.')}</p>`;
  };
  const w = $('#vw'), m = $('#vm'); let auto = '';
  w.oninput = () => { const k = lemma(w.value.trim()), d = w.value.trim() ? meaning(k) : ''; if (!m.value || m.value === auto) { m.value = d; auto = d; } };
  $('#vsave').onclick = () => {
    const x = w.value.trim().replace(/\s+/g, ' ').toLowerCase(), msg = $('#vmsg');
    if (!/[a-z]/.test(x) || !m.value.trim()) { msg.textContent = T('Fill in both the word and the meaning.', 'Isi perkataan dan maksudnya.'); return; }
    const k = / /.test(x) ? x : lemma(x);
    if (entry(k)) { msg.textContent = T('This word is already in the list.', 'Perkataan ini sudah ada dalam senarai.'); return; }
    add(x, k, m.value.trim()); w.value = m.value = auto = ''; msg.textContent = '✓ ' + x; draw();
  };
  $('#vs').oninput = draw; $('#vtap').onchange = (ev) => { S.vtap = ev.target.checked; save(); paint(); };
  draw();
}
function wordPage(v, k0) {
  const k = / /.test(k0) ? k0 : lemma(k0), e = entry(k), x = has(D.x, k) ? D.x[k] : null, m = meaning(k), ex = (x && x.ex) || [], own = (e && e.ex) || [], auto = fromNotes(k, 6);
  const S1 = (o, link) => `<li class="vex"><p class="vea">${mark(o.en, k)}</p>${o.ms ? `<p class="vem">${esc(o.ms)}</p>` : ''}${link || ''}</li>`;
  const src = (o) => `<a class="vsrc" data-ch="${esc(o.c.uid)}" data-to="/${o.sec ? 'notes/' + encodeURIComponent(o.sec) : 'home'}" href="#/${o.sec ? 'notes/' + encodeURIComponent(o.sec) : 'home'}">${esc(o.c.subj.code)} · ${esc(o.c.title.en)} →</a>`;
  v.innerHTML = `<a class="back" href="#/vocab">← Vocabulary</a>
  <section class="card !mt-3"><h1>${esc(e ? e.w : k)}</h1><p class="vbig">${esc(m || '–')}</p>
    ${e && e.w !== k ? `<p class="muted">${T('Base word', 'Kata dasar')}: <b>${esc(k)}</b></p>` : ''}
    ${x ? `<p class="muted">${T('Type', 'Jenis')}: ${T(x.pos.en, x.pos.ms)} · ${T('Forms', 'Bentuk')}: ${x.forms.map(esc).join(', ')}</p><p class="muted">${T('How to use', 'Cara guna')}: ${T(esc(x.use.en), esc(x.use.ms))}</p><p class="muted">${T('Similar words', 'Perkataan serupa')}: ${x.syn.map(esc).join(', ')}</p>` : ''}
    <div class="actions">${e ? `<button class="btn ghost" id="vedit">✏️ ${T('Edit meaning', 'Ubah maksud')}</button><button class="btn ghost" id="vdel">🗑 ${T('Remove', 'Buang')}</button>` : `<button class="btn" id="vadd2" ${m ? '' : 'disabled'}>＋ ${T('Add to Vocabulary', 'Tambah ke Vocabulary')}</button>`}</div><div id="vebox"></div></section>
  ${ex.length ? `<section class="card"><h2>📝 ${T('Example sentences', 'Contoh ayat')}</h2><ol class="vlist">${ex.map(o => S1({ en: o[0], ms: o[1] })).join('')}</ol></section>` : ''}
  <section class="card"><h2>📘 ${T('From your notes and questions', 'Daripada nota dan soalan anda')}</h2>${auto.length ? `<ol class="vlist">${auto.map(o => S1(o, src(o))).join('')}</ol>` : `<p class="muted">${T('No sentence with this word yet.', 'Belum ada ayat dengan perkataan ini.')}</p>`}</section>
  ${e ? `<section class="card form"><h2>✍️ ${T('My own sentences', 'Ayat saya sendiri')}</h2><ol class="vlist">${own.map((o, i) => S1(o, `<button class="vsrc" data-x="${i}">${T('Remove', 'Buang')}</button>`)).join('')}</ol>
    <label>English<input id="ve1" autocomplete="off"></label><label>Bahasa Melayu<input id="ve2" autocomplete="off"></label><button class="btn" id="veadd">＋ ${T('Add sentence', 'Tambah ayat')}</button></section>` : ''}`;
  if (!e) { $('#vadd2').onclick = () => { add(k, k, m); render(); }; return; }
  $('#veadd').onclick = () => { const s = $('#ve1').value.trim(); if (!s) { $('#ve1').focus(); return; } e.ex = own.concat({ en: s, ms: $('#ve2').value.trim() }); save(); render(); };
  v.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { e.ex.splice(+b.dataset.x, 1); save(); render(); });
  $('#vedit').onclick = () => { $('#vebox').innerHTML = `<div class="form mt-3"><label>Bahasa Melayu<input id="vem" autocomplete="off"></label><button class="btn" id="vems">${T('Save', 'Simpan')}</button></div>`; const i = $('#vem'); i.value = e.m; i.focus(); $('#vems').onclick = () => { if (i.value.trim()) { e.m = i.value.trim(); save(); render(); } }; };
  $('#vdel').onclick = () => { if (!confirm(T('Remove this word?', 'Buang perkataan ini?'))) return; S.vocab = list().filter(y => y !== e); lemCache = new Map(); save(); location.hash = '#/vocab'; };
}

/* --------------------------------------------------------------- load */
new MutationObserver(paint).observe($('#view'), { childList: true, subtree: true });
return fetch('content/vocab.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
  D = j; stop = new Set(j.stop); lemCache = new Map();
  Object.values(j.d).forEach(m => (m.toLowerCase().match(/[a-z]+/g) || []).forEach(w => malay.add(w)));
  paint();
}).catch(() => {});
};
