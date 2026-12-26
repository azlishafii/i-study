/* What does the question want? Finds the command words (define, explain, compare...) in a question,
   marks them green with a letter and says what each one asks for. Used by the essays and the `plan` block. */
(function (root) {
'use strict';
// [English at the start of a clause, Malay, meaning en, meaning ms]
const R = [
  ['define|definition of|(?:state |explain )?the meaning of', 'takrif(?:kan)?|definisikan|(?:nyatakan |terangkan )?maksud', 'a definition: one exact sentence, then a short example', 'definisi: satu ayat yang tepat, kemudian contoh pendek'],
  ['list', 'senaraikan', 'a list: short points only, no long explanation', 'senarai: isi pendek sahaja, tanpa huraian panjang'],
  ['identify', 'kenal pasti', 'the names of the items, each with a few words', 'nama setiap perkara, dengan beberapa patah kata'],
  ['outline(?=\\s+\\w)', 'gariskan|rangkakan', 'the main steps in order, briefly', 'langkah utama ikut turutan, secara ringkas'],
  ['summari[sz]e', 'ringkaskan|rumuskan', 'the main ideas only, in your own words', 'idea utama sahaja, dengan ayat sendiri'],
  ['state', 'nyatakan', 'a direct answer: the fact, without a long story', 'jawapan terus: faktanya, tanpa cerita panjang'],
  ['describe', 'huraikan|perihalkan', 'the details: what it is, its parts or its steps', 'butiran: apa ia, bahagiannya atau langkahnya'],
  ['explain', 'terangkan|jelaskan', 'point + why or how + example, for each point', 'isi + kenapa atau bagaimana + contoh, bagi setiap isi'],
  ['discuss', 'bincangkan', 'several points explained from more than one side, then a short conclusion', 'beberapa isi dihurai dari lebih satu sudut, kemudian kesimpulan pendek'],
  ['compare', 'bandingkan', 'both sides together: similarities and differences on the same feature', 'kedua-dua pihak bersama: persamaan dan perbezaan bagi ciri yang sama'],
  ['distinguish', 'bezakan', 'the differences, side by side', 'perbezaan, sebelah-menyebelah'],
  ['analy[sz]e', 'analisis(?:kan)?', 'break it into causes and effects, linked to the facts', 'pecahkan kepada punca dan kesan, dikaitkan dengan fakta'],
  ['evaluate|assess', 'nilaikan|nilai(?! (?:saksama|guna|semasa|pelupusan|sisa))', 'good and bad, then your judgement', 'baik dan buruk, kemudian penilaian anda'],
  ['justify', 'wajarkan|beri justifikasi|justifikasikan', 'a choice **and** the reasons for it', 'satu pilihan **dan** sebabnya'],
  ['recommend|suggest', 'cadangkan|syorkan', 'an action that solves the problem, with the reason', 'tindakan yang menyelesaikan masalah, dengan sebab'],
  ['give your opinion', 'beri(?:kan)? pendapat', 'your own view, supported by a reason', 'pandangan sendiri, disokong dengan sebab'],
  ['apply|adapt', 'gunakan|aplikasikan|terapkan|sesuaikan', 'the theory used on **this** situation, not the theory alone', 'teori diguna pada situasi **ini**, bukan teori semata'],
  ['compute|calculate|allocate', 'kira|hitung|agihkan|peruntukkan', 'a figure, with every step of the working', 'angka, dengan setiap langkah kiraan'],
  ['determine', 'tentukan', 'a decision or a figure, with the working or the reason', 'keputusan atau angka, dengan kiraan atau sebab'],
  ['(?:show|give|prepare) the (?:[\\w-]+ )*?(?:journals?|entry)', '(?:tunjuk(?:kan)?|beri(?:kan)?|sediakan|buat)(?: \\S+)?? (?:catatan )?jurnal', 'a journal: Dr, Cr, account names and amounts', 'jurnal: Dr, Cr, nama akaun dan amaun'],
  ['account for', '(?:per)?akaunkan', 'the accounting treatment, with figures and entries', 'layanan perakaunan, dengan angka dan jurnal'],
  ['write', 'tulis(?:kan)?', 'follow the exact length and format given', 'ikut panjang dan format yang diberi'],
  ['when', 'bila(?:kah)?', 'a time limit or a condition', 'had masa atau syarat'],
  ['what (?:is|are)', 'apakah', 'a direct answer to each part', 'jawapan terus bagi setiap bahagian'],
];
const START = { en: '(^|[.;:?)>]\\s*|,\\s*(?:and\\s+|then\\s+)?|\\b(?:and|then|also)\\s+)', ms: '(^|[.;:?)>]\\s*|,\\s*(?:dan\\s+|kemudian\\s+|serta\\s+)?|\\b(?:dan|serta|kemudian|lalu)\\s+)' };
const NUM = { en: 'two|three|four|five|six|seven|eight|nine|ten', ms: 'dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh' };
const NOUN = { en: 'payments?|units?|years?|YAs|dates?|of the|sections?|paragraphs?', ms: 'bayaran|unit|tahun|tarikh|perenggan' };
function parse(text, L, extra) {
  text = String(text || ''); const s = [];
  const add = (i, len, en, ms) => { if (i >= 0 && !s.some(x => i < x.i + x.n && x.i < i + len)) s.push({ i, n: len, w: text.substr(i, len), en, ms }); };
  (extra || []).forEach(k => add(text.indexOf(k.q[L]), k.q[L].length, k.en, k.ms));
  R.forEach(r => { const m = new RegExp(START[L] + '(' + r[L === 'ms' ? 1 : 0] + ')(?![\\w-])', 'i').exec(text); if (m) add(m.index + m[1].length, m[2].length, r[2], r[3]); });
  const from = s.length ? Math.min(...s.map(x => x.i)) : 0; // a number in the story before the command is not a quantity
  const q = new RegExp('(^|[\\s(])((?:' + NUM[L] + ')(?: \\(\\d\\))?)(?= (?!' + NOUN[L] + '))', 'i').exec((' '.repeat(from) + text.slice(from)).replace(/\bthree-|tiga langkah/gi, x => 'x'.repeat(x.length)));
  if (q && s.length) add(q.index + q[1].length, q[2].length, 'exactly this many points; extra ones earn nothing', 'tepat bilangan ini; isi lebih tidak menambah markah');
  s.sort((a, b) => a.i - b.i);
  let out = '', p = 0; s.forEach((x, k) => { x.l = String.fromCharCode(65 + k); out += text.slice(p, x.i) + `==${x.l}|${x.w}==`; p = x.i + x.n; });
  return { text: out + text.slice(p), keys: s };
}
const ASK = { parse };
if (typeof module !== 'undefined' && module.exports) module.exports = ASK; else root.ASK = ASK;
})(typeof window !== 'undefined' ? window : globalThis);
