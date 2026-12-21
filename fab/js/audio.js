// 日语语音：VOICEVOX 青山龍星，预先生成。文件名是文本的散列值，文本改了就不会错配。
export const plainJa = s => s.replace(/\*\*/g, '').replace(/<[^>]+>/g, '').trim()
export const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) }
let have = new Set(), el = null, list = [], cb = null, step = null
export async function loadAudio() { try { const r = await fetch('audio/index.json'); if (r.ok) have = new Set(await r.json()) } catch { } return have.size }
export const clip = s => { if (!s) return null; const id = hash(plainJa(s)); return have.has(id) ? id : null }
const next = () => { const id = list.shift(); if (!id) { const f = cb; cb = null; if (f) f(); return } if (step) step(id); el.src = `audio/${id}.m4a`; el.play().catch(stop) }
export const playing = () => !!cb
export function stop() { list = []; if (el) { el.pause() } const f = cb; cb = null; if (f) f() }
export function play(ids, onEnd, onStep) { stop(); step = onStep || null; if (!el) { el = new Audio(); el.preload = 'auto'; el.onended = () => setTimeout(next, 260); el.onerror = stop } list = ids.filter(Boolean); cb = onEnd || (() => { }); if (!list.length) return stop(); next() }
