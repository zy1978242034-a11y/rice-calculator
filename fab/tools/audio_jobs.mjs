// 列出需要配音的日语句子：node fab/tools/audio_jobs.mjs > jobs.json
globalThis.location = { search: '' }; globalThis.localStorage = { getItem: () => null, setItem() { } }
const { hash, plainJa } = await import('../js/audio.js'), { ALL } = await import('../js/theory.js'), { TERMS, FTX } = await import('../js/text.js'), { CASES, randomCase } = await import('../js/cases.js')
const out = new Map(), add = (s, r) => { const t = plainJa(s), id = hash(t); if (!out.has(id)) out.set(id, r ? { id, t, r } : { id, t }) }
for (const x of [...TERMS.tq, ...TERMS.tp]) { add(x[0], x[1]); add(x[4][0]) }
for (const c of [...CASES, randomCase(1)]) for (const b of c.brief) add(b.t3[0])
for (const x of ALL) for (const a of [x.n, x.one, x.what, x.why, ...x.how, x.pe, x.q, x.a]) add(a[0])
for (const f of Object.values(FTX)) for (const a of [f.why, f.fix, f.prev]) add(a[0])
console.log(JSON.stringify([...out.values()], null, 0))
