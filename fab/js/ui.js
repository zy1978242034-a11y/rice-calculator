// 各页面共用的小函数
import { L, t, lang } from './i18n.js'
import { clip } from './audio.js'
export const $ = s => document.querySelector(s)
export const b = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), plain = s => s.replace(/\*\*/g, ''), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
export const spk = (ja, always) => { const c = (always || lang() === 'ja') && clip(ja); return c ? `<button class="spk" data-a="say" data-v="${c}" aria-label="${t('hear')}">${SPK}</button>` : '' }
export const P = a => `<p>${b(L(a))}</p>`, Pa = a => `<p>${b(L(a))}${spk(Array.isArray(a) ? a[0] : null)}</p>`, Pt = (k, v) => `<p>${b(t(k, v))}</p>`
export const H2 = (k, sub, id) => `<h2${id ? ` id="${id}"` : ''}>${t(k)}${sub ? `<small>${sub}</small>` : ''}</h2>`
export const sgn = (x, d) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d)
