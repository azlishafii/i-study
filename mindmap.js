/* Brainstorm (mind map) view of the notes. Built automatically from a section's blocks, so every
   chapter (built-in or imported) gets one; no extra content is needed.
   MM.build(section)      -> { branches, stickies }  (pure)
   MM.section / MM.chapter -> HTML string;  MM.mount(root, model, h) wires taps and draws the lines. */
(function () {
'use strict';
/* first match wins; tested against the English branch title, then its leaves */
const ICONS = [
  [/hajj|tabung haji/i, '🕋'], [/gift|donat|exempt|relief/i, '🎁'], [/inherit|deceased|family/i, '👪'], [/rpgt|real property|house|residence|bungalow/i, '🏠'], [/industrial|factory|building|warehouse|property/i, '🏭'],
  [/plant|crop|farm|agricult|bearer|tree|biological|harvest/i, '🌱'], [/animal|livestock|cattle|dairy/i, '🐄'], [/vehicle|car\b|lorry|motor/i, '🚗'],
  [/land\b/i, '🏞️'], [/goodwill|brand|trademark|patent|intangible|licen[cs]e/i, '💠'], [/research|r&d|development phase|experiment/i, '🔬'],
  [/software|computer|digital|technolog|online|website|social media|electronic/i, '💻'], [/email|e-mail|letter|memo|mail\b/i, '✉️'], [/phone|telephone|call\b|voice/i, '📞'],
  [/meeting|team|group|collaborat|colleague/i, '👥'], [/listen/i, '👂'], [/nonverbal|gesture|body language|facial/i, '🤝'], [/cultur|global|international|foreign|language/i, '🌏'],
  [/ethic|honest|legal|law\b|act\b|section \d|s\d+\(/i, '⚖️'], [/audience|reader|customer|recipient|stakeholder/i, '🎯'], [/interview|resume|résumé|cv\b|applicant|employ|job|career/i, '💼'],
  [/present(ation|er)\b|speak|speech/i, '🎤'], [/visual|chart|graph|diagram|figure/i, '📊'], [/writ|draft|revis|proofread|edit|sentence|paragraph|word/i, '✍️'],
  [/negative|bad.news|refus|reject|complain/i, '🙁'], [/positive|good.news|goodwill message|congratulat/i, '🙂'], [/persua|aida|sales|market|advert/i, '📣'], [/report|proposal|document|file\b|record/i, '📑'],
  [/conflict|resistance|barrier|difficult|problem/i, '🧗'], [/feedback|question|ask/i, '❓'], [/perce|think|mind|understand/i, '🧠'],
  [/disclos|present|statement of/i, '📋'], [/derecogni|dispos|sale\b|sell|sold|retire/i, '🔁'], [/deprecia|amorti|useful life/i, '📉'], [/revalu|fair value|increase|surplus|gain/i, '📈'],
  [/impair|loss|decrease|write/i, '🔻'], [/recogni[sz]|criteria|condition|eligib|qualif|test\b/i, '✅'], [/not |exclu|prohibit|disallow|except|non-/i, '🚫'], [/measure|carrying|valu/i, '📏'],
  [/deferred tax|tax|cukai|cp204|allowance/i, '🧾'], [/rate|percent|%/i, '💹'], [/grant/i, '🎁'], [/penal|fine\b|late|offence/i, '⛔'],
  [/interest|loan|borrow|financ|payment|pay\b|cash/i, '💵'], [/cost|expens|price|consideration|rm\b/i, '💰'], [/lease|lessee|lessor|rent/i, '🔑'], [/insur|protect|risk/i, '🛡️'],
  [/date|year|period|time|when|annual|deadline/i, '📅'], [/transfer|change|convert|movement/i, '🔄'], [/journal|entries|entry|double/i, '📒'], [/calculat|comput|formula|working/i, '🧮'],
  [/plan|purpose|objective|goal|aim/i, '🎯'], [/definition|mean|what is|overview|scope|concept/i, '📖'], [/type|categor|classif|kind/i, '🗂️'], [/step|process|procedure|stage|how to/i, '👣'],
  [/advantage|benefit|strength/i, '👍'], [/disadvantage|weakness|limit/i, '👎'], [/compar|differ|versus| vs\b/i, '🆚'], [/example|question|\bq\d/i, '📌']
];
const SPARE = ['💡', '🔎', '🧩', '⭐', '🪄', '📎', '🚀', '🌟'];
function iconFor(title, leaves, i) {
  for (const t of [title, leaves]) { const m = t && ICONS.find(x => x[0].test(t)); if (m) return m[1]; }
  return SPARE[i % SPARE.length];
}

/* ---- text helpers. Strings may hold **bold** and simple tags such as <br>. */
const clean = (s) => String(s == null ? '' : s).replace(/==\w+\|(.+?)==/g, '$1').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const escT = (s) => String(s).replace(/==\w+\|(.+?)==/g, '$1').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* shorten at a word; a shortened text always ends with … so the reader knows to open the full note */
function clip(s, max) {
  s = clean(s);
  if (s.length <= max) return { t: s, cut: false };
  let t = s.slice(0, max); t = t.slice(0, Math.max(t.lastIndexOf(' '), max * 0.6)).replace(/[\s,;:(–—-]+$/, '');
  if ((t.match(/\*\*/g) || []).length % 2) t += '**';
  return { t: t + '…', cut: true };
}
/* "Key: rest", "**Key** rest" -> [key, rest] */
function keyed(s) {
  s = clean(s);
  let m = s.match(/^\*\*(.{2,60}?)\*\*[:.,]?\s*(?:[=—–:]\s*)?(.*)$/);
  if (!m) m = s.match(/^([^.;]{3,52}?)(?::| —| –| =| →)\s+(.+)$/);
  return m ? [m[1].replace(/\*\*/g, '').replace(/:$/, ''), m[2]] : null;
}
const both = (o, f) => { const en = f(o.en), ms = f(o.ms == null ? o.en : o.ms); return { en: en.t, ms: ms.t, cut: en.cut || ms.cut }; };
const at = (b, i) => ({ en: b.en[i], ms: (b.ms || b.en)[i] });

const isResult = (b) => b.k === 'table' && b.rows.length > 2 && b.head.en.length === 2 && /item|layout/i.test(b.head.en[0]) && /rm/i.test(b.head.en[1]);
/* with 3+ columns every value keeps its column name, otherwise "30% · 30%" says nothing */
function rowText(r, head) { return (L) => { const hd = head && (head[L] || head.en), c = (r[L] || r.en).map(x => x.split('\n')[0]).map((x, i) => x.trim() ? (hd && hd.length > 2 && i && hd[i].trim() ? escT(hd[i]) + ' = ' : '') + escT(x) : '').filter(Boolean); return c.length > 1 ? '**' + c[0] + '**: ' + c.slice(1).join(' · ') : c[0] || ''; }; }

function leavesOf(blocks) {
  // a worked question: the map shows its numbered clues (or the reading steps), the rest is in the full note
  const co = blocks.find(b => b.k === 'coach');
  const pl = blocks.find(b => b.k === 'plan'), one = (o, n, max) => Object.assign(both(o, s => clip(s, max)), n ? { n } : {});
  const want = pl ? [one({ en: '🎯 ' + pl.en, ms: '🎯 ' + pl.ms }, 0, 150)] : [];
  if (pl && !co) return { list: want.concat((pl.list || { en: [] }).en.map((_, i) => one(at(pl.list, i), i + 1, 120))), hidden: true };
  if (co) {
    const list = co.clues ? co.clues.map((x, i) => one({ en: '**' + escT(x.q.en) + '** → ' + x.en, ms: '**' + escT(x.q.ms) + '** → ' + x.ms }, i + 1, 170)) : co.steps.en.map((_, i) => one(at(co.steps, i), i + 1, 150));
    return { list: want.concat(list), hidden: true };
  }
  const out = []; let hidden = false;
  const results = blocks.filter(isResult), lastResult = results[results.length - 1];
  blocks.forEach(b => {
    const add = (o, max, n) => { const l = both(o, s => clip(s, max)); if (l.en) out.push(Object.assign(l, n ? { n } : {})); };
    if (b.k === 'ul') b.en.forEach((_, i) => add(at(b, i), 120));
    else if (b.k === 'flow') b.en.forEach((_, i) => add(at(b, i), 120, i + 1));
    else if (b.k === 'p') add(b, 150);
    else if (b.k === 'calc') { add(b, 150); }
    else if (b.k === 'ex') add({ en: b.en.replace(/^\*\*Question\*\*(<br>)?/, ''), ms: (b.ms || b.en).replace(/^\*\*(Soalan|Question)\*\*(<br>)?/, '') }, 120);
    else if (b.k === 'je') { b.lines.forEach(l => { const t = { t: '**' + l[0] + '** ' + escT(l[1]) + ' · ' + escT(l[2]), cut: false }; out.push({ en: t.t, ms: t.t }); }); }
    else if (b.k === 'table') {
      if (isResult(b)) { hidden = true; if (b === lastResult) { const f = rowText(b.rows[b.rows.length - 1]); out.push({ en: '🏁 ' + f('en'), ms: '🏁 ' + f('ms') }); } }
      else b.rows.forEach(r => { const f = rowText(r, b.head); add({ en: f('en'), ms: f('ms') }, b.head.en.length > 2 ? 210 : 120); });
    } else if (b.k === 'note') hidden = true;
  });
  return { list: out, hidden };
}
const MAX = 6;
function branch(title, blocks, extra) {
  const { list, hidden } = leavesOf(blocks);
  // keep the final answer visible even when the list is long
  let shown = list.length === MAX + 1 ? list : list.slice(0, MAX); const last = list[list.length - 1];
  if (list.length > shown.length && last.en.startsWith('🏁')) shown = list.slice(0, MAX - 1).concat(last);
  return Object.assign({ title, leaves: shown, more: list.length - shown.length, blocks, open: hidden || list.length > shown.length || shown.some(l => l.cut) || !!title.cut || blocks.some(b => b.x) }, extra);
}

/* ---- slide numbers. "Slides 1, 3–9" (section ref), "(slide 24)" (heading) or a block's "s": "24" / ["2","3"] per list item */
function nums(list) { const o = new Set(); for (const m of String(list).matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?/g)) for (let i = +m[1]; i <= +(m[2] || m[1]) && i < 1000; i++) o.add(i); return [...o]; }
function slides(text) { const o = []; for (const m of String(text || '').matchAll(/\bslides?\s+(\d[\d\s,–-]*)/gi)) o.push(...nums(m[1])); return uniq(o); }
const uniq = (a) => [...new Set(a)].sort((x, y) => x - y);
const range = (a) => { const o = []; uniq(a).forEach(n => { const l = o[o.length - 1]; if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); }); return o.map(x => x[0] === x[1] ? x[0] : x[0] + '–' + x[1]).join(', '); };
const ofBlock = (b) => uniq([...(b.s ? nums([].concat(b.s).join(', ')) : []), ...(b.k === 'h' || b.k === 'h2' ? slides(b.en) : [])]);
const N = { plan: { en: 'What the question wants', ms: 'Apa soalan nak' }, coach: { en: 'Read the case, get the A', ms: 'Baca kes, dapatkan A' }, key: { en: 'Key idea', ms: 'Idea utama' }, pts: { en: 'Key points', ms: 'Perkara penting' }, step: { en: 'Step by step', ms: 'Langkah demi langkah' }, ex: { en: 'Example', ms: 'Contoh' }, calc: { en: 'Working', ms: 'Kiraan' } };
function build(s) {
  const groups = [], stickies = []; let cur = { title: null, blocks: [] };
  s.blocks.forEach(b => {
    if (b.k === 'info' || b.k === 'fmt') return; // already a summary, stays in the full notes
    if (b.k === 'h' || b.k === 'h2') { groups.push(cur); cur = { title: b, blocks: [] }; }
    else if (b.k === 'tip') stickies.push(b);
    else if (b.k === 'note' && !cur.title) stickies.push(b);
    else cur.blocks.push(b);
  });
  groups.push(cur);
  const headed = groups.some(g => g.title), branches = [];
  groups.forEach(g => {
    if (g.title) { if (g.blocks.length) branches.push(branch(both(g.title, x => clip(x, 90)), g.blocks, { slides: uniq([g.title, ...g.blocks].flatMap(ofBlock)) })); return; }
    const uls = g.blocks.filter(b => b.k === 'ul').reduce((a, b) => a + b.en.length, 0);
    let lead = null; // a paragraph ending with ":" names the list or table after it
    g.blocks.forEach((b, i) => {
      const nx = g.blocks[i + 1];
      if ((b.k === 'p' || b.k === 'ex') && nx && (nx.k === 'ul' || nx.k === 'table' || nx.k === 'flow') && /:\s*(\*\*)?$/.test(clean(b.en))) { lead = b; return; }
      const L = lead; lead = null;
      const name = L ? both({ en: L.en, ms: L.ms }, x => clip(x.replace(/:\s*(\*\*)?$/, '$1'), 90)) : null;
      const bl = L ? [L, b] : [b];
      const mk = (t, ex) => { const r = branch(name || t, [b], ex); r.generic = !name && Object.values(N).includes(t); r.blocks = bl; r.slides = uniq(bl.flatMap(ofBlock)); branches.push(r); };
      if (b.k === 'ul' && !name && !headed && uls <= 10) {
        b.en.forEach((_, j) => {
          const o = at(b, j), ke = keyed(o.en), km = keyed(o.ms), one = [{ k: 'ul', en: [o.en], ms: [o.ms], ...(b.x && b.x[j] ? { x: [b.x[j]] } : {}) }], sl = nums((Array.isArray(b.s) ? b.s[j] : b.s) || '');
          if (ke && km) { const r = both({ en: ke[1], ms: km[1] }, x => clip(x, 170)); branches.push({ title: { en: ke[0], ms: km[0] }, leaves: r.en ? [r] : [], more: 0, blocks: one, open: r.cut || !!one[0].x, slides: sl }); }
          else { const t = both(o, x => clip(x, 150)); branches.push({ title: t, leaves: [], more: 0, blocks: one, open: t.cut || !!one[0].x, say: true, slides: sl }); }
        });
      } else if (b.k === 'ul') mk(N.pts);
      else if (b.k === 'p') mk(N.key, { icon: '💡' });
      else if (b.k === 'flow') mk(N.step, { icon: '👣' });
      else if (b.k === 'ex') mk(N.ex, { icon: '📌' });
      else if (b.k === 'plan') mk(N.plan, { icon: '🎯' });
      else if (b.k === 'coach') mk(N.coach, { icon: '🔍' });
      else if (b.k === 'calc') mk(N.calc, { icon: '🧮' });
      else if (b.k === 'je') mk({ en: escT(b.title), ms: escT(b.title) }, { icon: '📒' });
      else if (b.k === 'table') { const h = (l) => { const a = (b.head[l] || b.head.en).filter(x => x.trim()), k = a.filter(x => !/^\(?[+−-]?\)?\s*RM\b/.test(x)); if (b.title) return escT(b.title[l]); return (k.length ? k : a).slice(0, 3).map(escT).join(' → '); }; mk({ en: h('en'), ms: h('ms') }); }
    });
  });
  branches.forEach((b, i) => { if (!b.icon) b.icon = iconFor(clean(b.title.en).replace(/\((slides?|table|figure)[^)]*\)/gi, ''), b.leaves.map(l => l.en).join(' '), i); });
  return { branches, stickies };
}
const chapterModel = (c) => ({ stickies: [], branches: c.sections.map(s => {
  const br = build(s).branches, lv = br.slice(0, 4).map(b => both(b.generic && b.leaves[0] ? b.leaves[0] : b.title, x => clip(x, 90)));
  return { title: s.title, icon: s.icon, leaves: lv, more: Math.max(0, br.length - 4), id: s.id, slides: slides(s.ref) };
}) });

/* ---- view */
const star = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 25 : 31, a = Math.PI * i / 12; return (32 + r * Math.cos(a)).toFixed(1) + ',' + (32 + r * Math.sin(a)).toFixed(1); }).join(' ');
const SHAPES = [
  '<circle cx="32" cy="32" r="29"/>', '<path d="M32 3 57 17.5v29L32 61 7 46.5v-29z"/>', `<polygon points="${star}"/>`,
  '<rect x="11" y="11" width="42" height="42" rx="7" transform="rotate(45 32 32)"/>', '<path d="M17 53a14 14 0 0 1-2-28 18 18 0 0 1 34-3 16 16 0 0 1 0 31z"/>',
  '<path d="M32 3 57 12v20c0 15-12 24-25 29C19 56 7 47 7 32V12z"/>', '<rect x="5" y="5" width="54" height="54" rx="16"/>', '<path d="M32 3 61 25 50 59H14L3 25z"/>'
];
const HUES = [172, 262, 24, 212, 338, 142, 45, 192, 292, 5];
/* h = { lang, md, renderBlock, T, accent } */
const txt = (o, h) => h.lang === 'en' || o.en === o.ms ? h.md(o.en) : h.lang === 'ms' ? h.md(o.ms) : `${h.md(o.en)}<small>${h.md(o.ms)}</small>`;
function node(b, i, h) {
  const tag = b.id ? 'a' : 'section';
  const btn = b.id ? `<span class="bm-go">${h.T('Open', 'Buka')} →</span>` : b.open ? `<button type="button" class="bm-go" data-bm="${i}" aria-expanded="false">＋ ${b.more ? b.more + ' ' + h.T('more', 'lagi') + ' · ' : ''}${h.T('Full note', 'Nota penuh')}</button>` : '';
  return `<${tag} class="bm-n${b.say ? ' say' : ''}" ${b.id ? `href="#/notes/${encodeURIComponent(b.id)}"` : ''} style="--h:${HUES[i % HUES.length]};order:${i}" data-i="${i}">
    <span class="bm-s"><svg viewBox="0 0 64 64" aria-hidden="true">${SHAPES[i % SHAPES.length]}</svg><i>${b.icon}</i></span>
    <div class="bm-t"><b>${txt(b.title, h)}</b>${b.done ? '<em>✓</em>' : ''}${b.slides && b.slides.length ? `<span class="sl">🎞️ ${h.T('Slide', 'Slaid')} ${range(b.slides)}</span>` : ''}</div>
    ${b.leaves.length ? `<ul class="bm-v">${b.leaves.map(l => `<li${l.n ? ` data-n="${l.n}"` : ''}><span>${txt(l, h)}</span></li>`).join('')}</ul>` : ''}
    ${btn}<div class="bm-d" hidden></div></${tag}>`;
}
function html(m, core, h) {
  const side = (k) => `<div class="bm-c">${m.branches.map((b, i) => i % 2 === k ? node(b, i, h) : '').join('')}</div>`;
  const st = m.stickies.map(b => {
    const c = both(b, x => clip(x, 90)), long = clean(b.en).length > 230, ic = b.k === 'tip' ? '💡' : '📍';
    const full = h.renderBlock({ k: 'p', en: b.en, ms: b.ms == null ? b.en : b.ms });
    return `<div class="bm-p ${b.k}"><span class="pin">${ic}</span>${long ? `<details><summary>${txt(c, h)}</summary>${full}</details>` : full}</div>`;
  }).join('');
  return `<div class="bm" style="--ac:${h.accent}"><svg class="bm-l" aria-hidden="true"></svg><div class="bm-core"><span>${core.icon}</span><b>${txt(core.title, h)}</b></div>${side(0)}${side(1)}</div>${st ? `<div class="bm-ps">${st}</div>` : ''}`;
}
function draw(root) {
  const bm = root.querySelector('.bm'); if (!bm || !bm.isConnected) return;
  const o = bm.getBoundingClientRect(), svg = bm.querySelector('.bm-l'), core = bm.querySelector('.bm-core').getBoundingClientRect();
  const ns = [...bm.querySelectorAll('.bm-n')].sort((a, b) => a.dataset.i - b.dataset.i);
  const wide = getComputedStyle(bm).display === 'grid';
  svg.setAttribute('width', o.width); svg.setAttribute('height', o.height);
  let px = core.left + core.width / 2 - o.left, py = core.bottom - o.top - 6;
  svg.innerHTML = ns.map(n => {
    const s = n.querySelector('.bm-s').getBoundingClientRect(), r = n.getBoundingClientRect();
    const x = s.left + s.width / 2 - o.left, y = s.top + s.height / 2 - o.top, c = `hsl(${n.style.getPropertyValue('--h')} 70% 52%)`;
    let d;
    if (wide) { const cx = core.left + core.width / 2 - o.left, cy = core.top + core.height / 2 - o.top; d = `M${cx} ${cy}C${(cx + x) / 2} ${cy} ${(cx + x) / 2} ${y} ${x} ${y}`; }
    else { d = `M${px} ${py}C${px} ${py + 34} ${x} ${y - 62} ${x} ${y}`; px = x; py = r.bottom - o.top - 4; }
    return `<path d="${d}" stroke="${c}"/>`;
  }).join('');
}
function mount(root, m, h) {
  root.querySelectorAll('[data-bm]').forEach(bt => bt.addEventListener('click', () => {
    const box = bt.nextElementSibling, open = box.hidden;
    if (open && !box.innerHTML) box.innerHTML = m.branches[bt.dataset.bm].blocks.map(h.renderBlock).join('');
    if (!bt.dataset.l) bt.dataset.l = bt.textContent;
    box.hidden = !open; bt.setAttribute('aria-expanded', open); bt.textContent = open ? '－ ' + h.T('Close', 'Tutup') : bt.dataset.l;
    draw(root);
  }));
  draw(root);
  if (window.ResizeObserver) new ResizeObserver(() => draw(root)).observe(root.querySelector('.bm'));
}
const MM = { slides, range, ofBlock, build, chapterModel, html, mount, iconFor };
if (typeof module !== 'undefined') module.exports = MM; else window.MM = MM;
})();
