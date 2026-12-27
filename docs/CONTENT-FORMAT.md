# Content format (schema 1)

One JSON file = one chapter. The in-app importer validates it and lists errors with paths, e.g. `quiz[3].a: must be an integer index into "o"`.
The authoritative, AI-ready description (with an example) is [`content/ai-prompt.txt`](../content/ai-prompt.txt); a minimal valid file is [`content/template.json`](../content/template.json).

## Conventions

- **Bilingual text** is an object `{"en": "...", "ms": "..."}`. If `ms` (or `en`) is omitted, the other language is shown in both modes. `**bold**` is supported.
- **ids** (`subject.id`, chapter `id`, section `id`, flow `id`): lowercase letters, digits, hyphen; 1–24 chars. Card/quiz/essay ids are free-form strings, unique within the chapter.
- The app namespaces everything internally as `<subject>.<chapter>:<id>`, so ids may repeat across chapters; progress is stored per item.
- Subjects are created automatically from `subject` in the first imported chapter. Built-in subjects (from `content/index.json`) can receive imported chapters but a built-in chapter id cannot be overwritten.

## Top level

| Field | Required | Notes |
|---|---|---|
| `subject` | yes | `{id, code, name:{en,ms}}` |
| `id`, `title` | yes | chapter id, `{en,ms}` |
| `num` | no | ordering; chapters without it sort last |
| `no` | no | the number shown when it is not `num`, e.g. `"2B"` with `"num": 2.5` |
| `standard` | no | label shown on Home (e.g. `MFRS 140`) |
| `outcomes` | no | `{en:[..], ms:[..]}` |
| `sections` | yes | notes (see below) |
| `cards`, `quiz`, `essay` | no | each item has `t` = a section id |
| `glossary` | no | `[["English","Malay"], ...]` |
| `flows` | no | yes/no decision flowcharts |
| `tools` | no | default = every flow + glossary. FAR2-only extras: `calc`, `calc5`, `transfer` (need `tools-far2.js`) |

## Section blocks

`p`, `h` (small heading), `h2` (large heading), `tip`, `note`, `ex`, `calc` (bilingual string) · `ul`, `flow` (bilingual string arrays of equal length) · `info` (visual "at a glance" summary: `en`, `ms` title, `groups: [{en, ms, n?, items:{en[], ms[]}}]`; `n:1` numbers the chips; renders coloured chip cards) · `je` (`title`, `lines: [["Dr"|"Cr","Account","Amount"]]`) · `table` (`head`, `rows`; every row has as many cells as `head`, cells may be empty).

### Explanations: `x`

Slides are only summaries, so each point of the notes can carry its own explanation, shown as a tap-to-open "💡 Penerangan" (all at once with the button at the top of the full notes). In both languages: `en` / `ms` = what the point means or why, `eg` = a concrete situation or number (optional), with the same numbers in both. The English is worded so that it can be reused in an exam answer (the exam is in English); the Malay is simple, with technical terms in English. A Malay-only `x` with a plain string `eg` still works (older imports).

- `p`, `tip`, `note`, `h`, `ex`, `calc`: `"x": {"en": "...", "ms": "...", "eg": {"en": "...", "ms": "..."}}`
- `ul`, `flow`, `table`: `"x": [...]` with one object (or `null`) per item / row, in the same order.

`tip` and `note` normally need none (they already explain), nor do worked questions (they have `coach`).

### Worked questions: yellow clues and `coach`

In the question text (or a table cell) write a clue as `==1|first set of accounts to 30 June 2023==`: it shows in yellow with its number. After the question, before the answer, add a `coach` block that explains the clues in the same order:

`{"k":"coach","clues":[{"q":{"en":"the clue","ms":"..."},"en":"what it means","ms":"..."}],"steps":{"en":[],"ms":[]},"score":{"en":[],"ms":[]}}`

Put a `plan` block *before* the question, so that the requirement is read first (step 1): `{"k":"plan","en":"what the question wants","ms":"...","req":{"en":"the Required text","ms":"..."},"keys":[{"q":{},"en":"","ms":""}],"list":{"en":["short recall list"],"ms":[]}}`. Command words (define, explain, compute…) in `req` and in essay questions are found and explained by `ask.js`; `keys` adds other green phrases.

`steps` = how to answer, `score` = how to get full marks. `"gen":1` makes it the general guide at the top of a set.

### Slide numbers

Write them in the section's `ref` as `Slides 2–5` or `Slides 1, 3–9`; the app turns that into the 🎞️ badge and the *Find by slide number* grid. For an exact box, add an optional `"s": "24"` to a block (on a `ul`, `"s": ["2","3"]` gives one per item), or write `(slide 24)` in a heading.

## Quiz / cards / essay

- `quiz`: `{id,t,q,o:[2–6 strings],a:<index of correct option>,e:{explanation}}`. Options are English-only plain strings (the exam is in English).
- `cards`: `{id,t,q,a}`
- `essay`: `{id,t,marks,q,pts:{en:[..],ms:[..]}}`; each point ends with its mark like `(2)`.

## Flows

`{id, icon, title, sub, start, nodes:{n1:{q,y,n}}, results:{r1:{c:"good|warn|info", t, d}}}` where every `y`/`n` is a node or result id.

## Computation answers

- Give answers as a `table` (optional `title: {en, ms}`), not as a sentence. Put the calculation of every total in `( )` after a line break in the same cell: `"Total QBE\n(410,000 + 360,000)"` or `"8,000\n(40,000 × 20%)"`. It is shown small under the text.
- Before the first answer table of a question put `{"k":"fmt","tables":[...]}`: the same tables and journal entries, same columns, with every amount as `XX`.

## Vocabulary dictionary (`content/vocab.json`)

Used by `vocab.js` (tap a word → Malay meaning above it). Not a chapter. Words saved by the user live in the app state (`S.vocab`) and are part of the backup.

| Key | Content |
|---|---|
| `d` | base word → Malay meaning, e.g. `"allowance": "elaun"`. Forms ending in -s, -ed, -ing, -ly, -er are found from the base word; add a form of its own only when its meaning differs (`accounting`). |
| `irr` | irregular form → base word, e.g. `"paid": "pay"` |
| `stop` | words that are never looked up (the, of, is …) |
| `x` | optional extra page content per base word: `pos`, `forms`, `use`, `syn`, `ex` (list of `[English sentence, Malay sentence]`) |
