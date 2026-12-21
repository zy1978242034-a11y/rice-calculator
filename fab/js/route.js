// 学习路线：7 个单元，按顺序把理论、小实验、设备、练习、案例排好
import { store } from './store.js'
import { LABS } from './lab.js'
const th = id => LABS[id] ? [['th', id], ['lab', id]] : [['th', id]], to = id => [['tool', id]], ca = (...a) => a.map(x => ['case', x]), dr = id => [['drill', id]]
export const UNITS = [
  { n: ['工場と製品を知る', '认识工厂和产品', 'Know the fab and the product'], d: ['何を作り、どの順に進むかをつかむ', '先弄清楚做什么、按什么顺序做', 'What is made, and in what order'], i: [...th('flow'), ...th('wafer'), ...th('clean'), ...to('wet'), ...th('insp'), ...to('metro')] },
  { n: ['膜を作る', '长膜', 'Building films'], d: ['酸化、CVD、ALD の違いと、膜厚が決まるしくみ', '氧化、CVD、ALD 的区别，膜厚由什么决定', 'Oxidation, CVD and ALD, and what sets thickness'], i: [...th('ox'), ...to('ox'), ...th('cvd'), ...to('cvd'), ...th('ald'), ...ca('c1', 'c9', 'c10')] },
  { n: ['回路の形を作る', '做出电路的形状', 'Shaping the circuit'], d: ['写す、削る、仕切る', '印图案、刻掉、隔开', 'Print, etch and isolate'], i: [...th('litho'), ...to('litho'), ...th('etch'), ...to('etch'), ...th('sti'), ...ca('c2', 'c12')] },
  { n: ['電気の性質と平らさ', '电学特性与平坦化', 'Doping and flatness'], d: ['不純物を入れて働かせ、表面を平らに戻す', '注入并激活杂质，再把表面磨平', 'Add and activate dopants, then flatten'], i: [...th('imp'), ...to('implant'), ...th('rta'), ...to('rtp'), ...th('ild'), ...th('cmp'), ...to('cmp'), ...ca('c5', 'c13')] },
  { n: ['配線とメモリー', '布线与存储器', 'Wiring and memory'], d: ['DRAM の中身から、試験と積層まで', '从 DRAM 内部结构到测试和堆叠', 'From inside a DRAM cell to test and stacking'], i: [...th('metal'), ...to('pvd'), ...th('dram'), ...th('cap'), ...th('test'), ...th('pack')] },
  { n: ['品質を守る考え方', '守住品质的思路', 'Thinking in quality'], d: ['図を読み、異常と偶然を見分ける', '会读图，能分清异常和偶然', 'Read charts and tell faults from chance'], i: [...th('spc'), ...dr('spc'), ...th('cpk'), ...th('yield'), ...th('pm'), ...th('fdc'), ...dr('map'), ...dr('resp'), ...th('rca'), ...th('doe'), ...ca('c15', 'c3', 'c4')] },
  { n: ['一人で当直する', '独立值班', 'Standing the shift alone'], d: ['原因が重なる案件まで、自分で切り分ける', '多个原因叠加也能自己排查', 'Isolate even overlapping causes yourself'], i: [...ca('c6', 'c11', 'c14'), ...dr('calc'), ...dr('term'), ...ca('c7', 'c8', 'c16', 'c17', 'c18'), ['rand', '3'], ...dr('mix')] }
]
export const done = ([k, id]) => { const m = store.get(); return k === 'th' ? m.know[id] === 1 : k === 'lab' ? !!m.labs[id] : k === 'tool' ? !!m.tools[id] : k === 'case' ? (m.best[id] || {}).total >= 50 : k === 'drill' ? (m.drill[id] || {}).best >= 80 : m.hist.filter(h => h.id === 'random' && h.total >= 70).length >= +id }
export const ITEMS = UNITS.flatMap(u => u.i)
export const nextItem = () => ITEMS.find(x => !done(x))
