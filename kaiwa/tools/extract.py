"""把《日本人日常口语表达大全·听说实战增订版》PDF 解析成 App 数据。
用法：python3 kaiwa/tools/extract.py <PDF 路径>      需要 pip install pymupdf
按坐标、字体和字号识别版式（日文、中文、粗体各用一种字体）；遇到没见过的版式会直接报错，不会悄悄漏内容。
输出 kaiwa/data/{scenes,dict}.json，并核对 PDF 每页正文的每一段文字都进了数据。
"""
import json, re, sys, collections
from pathlib import Path
import pymupdf

OUT = Path(__file__).resolve().parent.parent / 'data'
doc = pymupdf.open(sys.argv[1])
Sp = collections.namedtuple('Sp', 'x y f z c t')
pages = {}
for n, p in enumerate(doc, 1):
    L = []
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                if s['text'].strip() and 50 < s['origin'][1] < 805:
                    L.append(Sp(round(s['bbox'][0]), round(s['origin'][1]), s['font'].replace('Practical', '')[0], round(s['size'], 1), '%06x' % s['color'], s['text'].strip()))
    pages[n] = L
used = collections.defaultdict(list)     # 每页实际收进数据的文字
BAND = 11.3                              # 绿色小标题字号
sq = lambda t: re.sub(r'\s+', ' ', t).strip()
RED, GREEN = 'a75020', '006b65'

def join(lines):
    """折行拼回一段；两侧都是拉丁字母或数字时补空格。"""
    o = ''
    for t in lines:
        o += (' ' if o and re.match(r'[A-Za-z0-9]', t) and re.search(r'[A-Za-z0-9,.]$', o) else '') + t
    return o

class Page:
    def __init__(s, n):
        s.n, s.L, s.i = n, pages[n], 0
        s.h = s.next(z=11.0, f='B').t; s.t = s.next(y=103, f='B').t
    def peek(s): return s.L[s.i] if s.i < len(s.L) else None
    def next(s, **k):
        q = s.peek()
        if q is None or any(getattr(q, a) != v for a, v in k.items()):
            raise SystemExit(f'第 {s.n} 页版式不符：需要 {k}，遇到 {q}')
        s.i += 1; used[s.n].append(q.t); return q
    def para(s, **k):
        a = [s.next(**k)]
        while (q := s.peek()) and all(getattr(q, x) == getattr(a[0], x) for x in 'xfzc') and 0 < q.y - a[-1].y < 22: a.append(s.next())
        return join([x.t for x in a])
    def band(s): return sq(s.next(z=BAND, f='B').t)
    def done(s):
        if s.peek(): raise SystemExit(f'第 {s.n} 页有未识别内容：{s.L[s.i:]}')
    def ref(s):
        a = s.next(c=RED, f='B').t; t = s.next(f='B', z=12.0).t; p = s.next(f='B', c=GREEN).t
        return a, t, int(p)

chapters, scenes, drills10 = [], [], {}
entries, order, cats = {}, [], {}
drills, compare, index, focus_toc, toc, refs = [], [], [], [], [], []
front = {}
split = lambda t: [x.strip() for x in re.split(r'\s{2,}', t, maxsplit=1)]

def chapter(p):
    c = dict(n=int(re.search(r'第 (\d+) 篇', p.h)[1]), t=p.t, p=p.n, intro=p.para(f='C'), scenes=[])
    for _ in range(10):
        a = p.next(f='B').t; b = sq(p.next(f='B').t); pg = int(p.next(f='B').t); c['scenes'].append([a, b, pg])
    assert p.band() == '本篇练习'; c['ex'] = p.para(f='C')
    p.next(); p.next(); p.next(); chapters.append(c)

def scene(p):
    m = re.match(r'场景\s+(\d+)\s+/\s+第 (\d+) 篇\s+・\s+(\S+)', p.h)
    s = dict(id=m[1], ch=int(m[2]), tag=m[3], t=p.t, sub=sq(p.next(z=BAND, f='B').t), p=p.n, lines=[])
    while p.peek().z == 11.0 and p.peek().x == 47:
        s['lines'].append([p.next(f='B').t, p.para(f='J')])
    s['cmpT'] = p.band(); s['cmp'] = []
    while p.peek().f == 'J':
        s['cmp'].append([p.para(f='J'), p.para(f='C')])
    s['swT'] = p.band(); s['sw'] = p.para(f='B', z=14.0); s['swHint'] = p.para(f='C')
    p.next(f='B', c=GREEN); scenes.append(s)

def answer(p):
    s = scenes[-1]; assert s['id'] in p.h and p.t == s['sub'], (p.n, p.t, s['sub'])
    for l in s['lines']:
        assert p.next(f='B', z=10.0).t == l[0], p.n
        l.append(p.para(f='C', z=12.0))
    b = p.band(); s['fn'] = int(re.search(r'第 (\d+) 句', b)[1])
    s['cut'] = p.para(f='J'); s['full'] = p.para(f='J', c=GREEN); s['note'] = p.para(f='C')
    assert p.band().startswith('另一种表达'); s['alt'] = [p.para(f='J'), p.para(f='C')]
    assert p.band().startswith('临场改说'); s['re'] = []
    while p.peek().x == 40 and p.peek().z == 10.0 and '关联' not in p.peek().t:
        r = [p.next().t, p.para(f='J'), '']
        if p.peek().f == 'C': r[2] = p.para(f='C')
        s['re'].append(r)
    p.next(f='B', c=GREEN); s['rel'] = []
    while p.peek(): r = p.ref(); s['rel'].append(r[0]); refs.append((p.n, *r))

def ten(p, kind):
    n = int(re.search(r'第 (\d+) 篇', p.h)[1]); D = drills10.setdefault(n, {})
    while p.peek().x == 44:
        i = p.next().t; a = p.para(); b = p.para(); D.setdefault(i, {})[kind] = [a, b]
    D['hint'] = p.para(f='C')

def entry(p):
    i, c = [x.strip() for x in p.h.split('/', 1)]; c = sq(c)
    e = dict(id=i, t=split(p.t), p=p.n, secs=[]); cats[i[:2]] = c
    if p.peek().c == RED and '专项' in p.peek().t: p.next()
    assert p.next(f='B').t == '接续'; e['conn'] = p.para(f='C', z=12.0)
    e['d'] = p.para(f='C', z=12.0)
    while p.peek().z == BAND:
        h = p.next(); m = re.match(r'(\d+)\s+(.*)', h.t); s = dict(h=split(m[2]), ex=[])
        while p.peek().z == 9.0: s['ex'].append([p.next(f='B').t, p.para(f='J'), p.para(f='C')])
        e['secs'].append(s)
    assert p.next(f='B', c=RED).t == '辨析与限制'; e['lim'] = p.para(f='C')
    entries[i] = e; order.append(i)

def variant(p):
    i = p.h.split('/')[0].strip(); v = dict(k='v', t=p.t, p=p.n, it=[])
    while p.peek():
        b = p.next(z=BAND); h = [sq(x) for x in re.split(r'\s+/\s+', b.t)]
        v['it'].append([h, p.para(f='J'), p.para(f='C', c='43586d'), p.para(f='C', c='142e45')])
    entries[i].setdefault('sub', []).append(v)

def deep(p):
    i = p.h.split('/')[0].strip(); v = dict(k='d', t=p.t, p=p.n, lead=p.para(f='C'), it=[])
    while p.peek().z == 12.0 and p.peek().f == 'B':
        v['it'].append([[p.next().t], p.para(f='J'), p.para(f='C', z=11.7), p.para(f='C', z=11.5)])
    assert p.band() == '判读线索'; v['clue'] = p.para(f='C'); entries[i].setdefault('sub', []).append(v)

def dialogue(p):
    i = p.h.split('/')[0].strip(); v = dict(k='c', p=p.n, t=p.t, dl=[])
    while re.match(r'对话', p.peek().t):
        p.next(); d = []
        while p.peek().c == RED and p.peek().z == 10.0: d.append([p.next().t, p.para(f='J'), p.para(f='C')])
        v['dl'].append(d)
    v['note'] = p.para(f='C')
    g = p.band(); assert g.startswith('关联'); v['g'] = g.split('/', 1)[1].strip(); v['gd'] = p.para(f='C'); v['rel'] = []
    while p.peek().x == 42:
        a, t, pg = p.ref(); refs.append((p.n, a, t, pg)); v['rel'].append([a, p.para(f='C', c=GREEN), p.para(f='J'), p.para(f='C')])
    p.next(f='B', c=RED); entries[i].setdefault('sub', []).append(v)

def drill(p):
    while p.peek():
        a, t, pg = p.ref(); refs.append((p.n, a, t, pg))
        drills.append(dict(id=a, zh=p.para(f='C', z=12.0), ja=p.para(f='J'), cue=p.para(f='B', c=GREEN), conn=p.para(f='C', z=10.6), p=p.n))

def cmpgroup(p):
    while p.peek():
        g = dict(t=p.band(), d=p.para(f='C'), ids=[], p=p.n)
        while p.peek() and p.peek().x == 42: r = p.ref(); g['ids'].append(r[0]); refs.append((p.n, *r))
        compare.append(g)

def idx(p):
    while p.peek():
        k = p.next(f='J').t; a = p.next(f='B').t; pg = int(p.next(f='B').t); index.append([k, a]); refs.append((p.n, a, None, pg))

def tocpage(p, kind):
    while p.peek():
        a = p.next(f='B').t; t = p.next(f='B').t; pg = int(p.next(f='B').t)
        (focus_toc if kind == 'f' else toc).append([a, t, pg])

def generic(p, key):
    secs = []
    while p.peek():
        s = dict(h=p.next(z=BAND).t, b=[])
        while p.peek() and p.peek().z != BAND:
            f, c = p.peek().f, p.peek().c
            s['b'].append([f + ('g' if c == GREEN else ''), p.para()])
        secs.append(s)
    front[key] = dict(h=sq(p.h), t=p.t, p=p.n, secs=secs)

for n in range(3, len(doc) + 1):
    p = Page(n); h = sq(p.h)
    if n == 3: generic(p, 'use')
    elif n == 4: generic(p, 'demo')
    elif n == 5: generic(p, 'table')
    elif re.match(r'第 \d+ 篇 / 10 个', h): chapter(p)
    elif re.match(r'场景 \d+ / 第', h): scene(p)
    elif h.startswith('场景'): answer(p)
    elif '先把中文说成' in h: ten(p, 'q')
    elif '返回原场景' in h: ten(p, 'a')
    elif h.startswith('附编'): tocpage(p, 'f')
    elif h.startswith('分篇目录'): tocpage(p, 't')
    elif '同形与变体' in h: variant(p)
    elif '专项精读' in h: deep(p)
    elif '对话与听辨' in h: dialogue(p)
    elif h.startswith('对照练习'): drill(p)
    elif h.startswith('选择表达'): cmpgroup(p)
    elif h.startswith('读音'): idx(p)
    elif h.startswith('附记'): generic(p, 'about')
    elif re.match(r'\d\d-\d\d / ', h): entry(p)
    else: raise SystemExit(f'第 {n} 页版式未知：{h}')
    p.done()

# ---------- 核对 ----------
for n in range(3, len(doc) + 1):
    assert used[n] == [q.t for q in pages[n]], f'第 {n} 页有文字没进数据'
for pn, a, t, pg in refs:
    assert a in entries and entries[a]['p'] == pg, ('关联页码不符', pn, a, pg)
    if t is not None: assert sq(t) == sq('  '.join(entries[a]['t'])), (pn, a, t, entries[a]['t'])
assert [x[0] for x in toc] == order and all(entries[a]['p'] == pg for a, _, pg in toc)
for a, t, pg in focus_toc: assert any(v['p'] == pg and v['t'] == t for v in entries[a]['sub']), (a, t, pg)
by = {s['id']: s for s in scenes}
for c in chapters:
    for a, b, pg in c['scenes']: assert by[a]['p'] == pg and b == f"{by[a]['t']} / {by[a]['sub']}", (a, b)
    c['scenes'] = [x[0] for x in c['scenes']]; D = drills10[c['n']]; c['hint'] = D['hint']
    for a in c['scenes']: assert D[a]['a'] == by[a]['alt'] and D[a]['q'] == [by[a]['alt'][1], by[a]['t']], (a, D[a])
assert len({s['cmpT'] for s in scenes}) == 1 and len({s['swT'] for s in scenes}) == 1
for s in scenes: del s['cmpT'], s['swT']
D = {d['id']: d for d in drills}; assert len(D) == len(drills)
diff = 0
for d in drills:
    e = entries[d['id']]; e['dr'] = [d['zh'], d['ja'], d['cue']] + ([d['conn']] if d['conn'] != e['conn'] else [])
for e in entries.values():
    for v in e.get('sub', []):
        if v['k'] == 'c':
            for r in v['rel']:
                o = entries[r[0]]; assert r[1] == o['conn'], (r, o['conn'])
                ks = ['q'] if o.get('dr', [0, 0])[1] == r[2] else next(([f'v{i}-{a}-{b}' for b in range(len(d))] for i, w in enumerate(o['sub']) if w['k'] == 'c' for a, d in enumerate(w['dl']) if '／'.join(l[1] for l in d) == r[2]), None)
                assert ks, ('关联例句不在原条目', r); r[1:] = [ks]        # 只存指向，App 里显示原条目的接续和例句
OUT.mkdir(exist_ok=True)
dump = lambda n, o: (OUT / n).write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
dump('scenes.json', dict(chapters=chapters, scenes=scenes, front=front))
dump('dict.json', dict(cats=cats, entries=[entries[i] for i in order], focus=focus_toc, compare=compare, index=index))
print(f'{len(doc)} 页：{len(chapters)} 篇 {len(scenes)} 场景，{len(entries)} 条目，{len(compare)} 组对照，{len(index)} 条索引')
