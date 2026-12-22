"""把 extract.py 的结果整理成 App 用的 data/book.json 和 data/ruby.json。
用法：python3 japanese-study/tools/build.py <raw.json>        需要 pyopenjtalk-plus
条目编号：名词 N001-01、课 L001-01（书上的序号）。同一条搭配在名词页和课里都写了的，课里的那条记 c=名词页编号，共用学习进度。
"""
import gzip, json, re, sys, collections
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import clips, ruby
ROOT = clips.ROOT
R = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')); U = R['units']
OLD = json.loads(gzip.decompress((ROOT / 'charon/book.gz').read_bytes()))['book']['s']
plain = clips.plain

# ---- 篇、主题、单元顺序 ----
PARTS = [(2, '名词搭配', '核心名词搭配', '同一个名词能接的说法放在一起。先看名词提示，再看搭配，最后做情境练习。', 9), (3, '动词・気・身体', '核心动词、身体与「気」', '', 379), (4, '副词・拟态词', '副词、形容词、拟态词', '先选意思，再看后面接什么。拟态词的音调随用法变化，规则见使用说明。', 490),
         (5, '生活・感情', '生活场景与感情', '', 590), (6, '想法・语气', '想法、请求、回应与语气', '', 715), (7, '职场・工厂', '职场与工厂现场', '', 907), (8, '混合练习', '混合练习', '不按课练，把前面的说法混在一起用。先出声，再对答案。', 1048)]
parts = [{'n': n, 's': s, 't': t, 'z': z, 'p': p, 'secs': []} for n, s, t, z, p in PARTS]
def sec(part, t):
    for s in part['secs']:
        if s['t'] == t: return s
    part['secs'].append({'t': t, 'u': []}); return part['secs'][-1]
for g in R['groups']: sec(parts[0], g['t'])['u'] += g['n']
for u, x in U.items():
    if u[0] == 'L':
        part = [p for p in parts if p['p'] <= x['p']][-1]; sec(part, x['sec'])['u'].append(u)
    elif u[0] == 'X': sec(parts[-1], '对话接话' if int(u[1:]) <= 4 else '副词与拟态词')['u'].append(u)
for p in parts[1:]:
    if not p['z']: p.pop('z')

# ---- 条目编号、重复条目、情境练习归到名词 ----
at = {}
for u, x in U.items():
    for e in x.get('es', []): e['id'] = f"{u}-{e['n']:02}"; at.setdefault((e['t'], e['p']), e['id'])
E = {e['id']: e for x in U.values() for e in x.get('es', [])}
dup = 0
for u, x in U.items():
    if u[0] != 'N': continue
    for e in x['es']:
        for l in e.get('see', []):
            for f in U[f'L{l:03}']['es']:
                if f['t'] == e['t'] and 'c' not in f: f['c'] = e['id']; dup += 1
def ref(r):
    i = at[tuple(r)]; return E[i].get('c', i)
for g in R['groups']:
    un = {U[u]['t']: u for u in g['n']}
    for n, tg, q, s in g['q']:
        a = g['a'][str(n)]; x = U[un[s]]; x.setdefault('q', []).append([n, tg, q, '', a['j'], ref(a['r']) if a['r'] else '']); x['qp'], x['qa'] = g['qp'] if 'qp' in g else 0, g['qa']
for u, x in U.items():
    if u[0] == 'L' and 'a' in x:
        a = x.pop('a')
        x['q'] = [[n, tg, q, s[0], a[str(n)]['j'], ref(a[str(n)]['r']) if a[str(n)]['r'] else ''] for n, tg, q, s in x['q']]
    if u[0] == 'X':
        a = x.pop('a'); x['q'] = [[n, j, z, a[str(n)][0], a[str(n)][1], a[str(n)][2]] for n, j, z in x['q']]
    if 'merged' in x: x['merged'] = [[n, at[t, p]] for n, t, p in x['merged']]
    for k in ('a',) if u[0] == 'X' else (): x.pop(k, None)

# ---- 注音：所有日文句子的汉字读音 [起, 止, 假名]，下标按去掉记号后的原句 ----
RB = clips.RB
def marks(s):
    """书上的注音"""
    s = s.replace('*', ''); out, o, p = [], 0, 0
    for m in RB.finditer(s):
        o += m.start() - p; out.append((o, o + len(m[1]), m[2])); o += len(m[1]); p = m.end()
    return out
sents = {}
def add(s):
    if s: sents.setdefault(plain(s), s)
for x in U.values():
    for e in x.get('es', []):
        add(e['t']); [add(y[1]) for y in e['e']]; add(e.get('pat'))
    for k in ('duo', 'rb', 'talk'): [add(d[1]) for d in x.get(k, {}).get('d', [])]
    if 'ra' in x: [add(s) for s in clips.sents(x['ra']['j'])]
    for d in x.get('drill', []): add(d[1]); add(d[2])
    for q in x.get('q', []): add(q[4] if len(q) == 6 and isinstance(q[5], str) else q[3]); (len(q) == 6 and isinstance(q[5], list)) and add(q[1])
rb = {}
for t, s in sents.items():
    if not re.search(ruby.KJ, t): continue
    fixed = t
    for a, b in clips.FIX['word']: fixed = re.sub(a, b, fixed)
    fixed = clips.FIX['line'].get(t, fixed)
    auto = marks(ruby.ruby(t, fixed)); book = marks(s)
    m = [a for a in auto if not any(a[0] < b[1] and b[0] < a[1] for b in book)]
    for a in auto:                                     # 书上只注了词里的一部分：补上剩下的汉字
        for b in book:
            if a[0] <= b[0] and b[1] <= a[1] and (a[0], a[1]) != (b[0], b[1]) and a[2].endswith(b[2]) and b[1] == a[1]: m.append((a[0], b[0], a[2][:-len(b[2])]))
            elif a[0] == b[0] and b[1] < a[1] and a[2].startswith(b[2]): m.append((b[1], a[1], a[2][len(b[2]):]))
    rb[t] = ';'.join(f'{i},{j},{k}' for i, j, k in sorted(m + book))
hira = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s)
def read(t):
    o, p = '', 0
    for r in filter(None, rb.get(t, '').split(';')):
        i, j, k = r.split(','); o += t[p:int(i)] + k; p = int(j)
    return hira(o + t[p:])
for e in E.values():
    k = hira(e.pop('k', '')) or (e['w'][1] if 'pat' in e and e['w'][1] else read(e['t']))
    if k != e['t']: e['k'] = k

# ---- 索引 ----
def cols(pages):
    for n, L in pages:
        L = [s for s in L if s[0] > (128 if any('索引' in s[3] and s[2] == 'SB18.0' for s in L) else 0) and s[2] != 'SB12.0']
        for c in (0, 1):
            for s in sorted((s for s in L if (s[1] >= 300) == bool(c)), key=lambda s: (s[0], s[1])): yield n, s
letter, zh, buf = '', [], None
def zput(b):
    if b and b[2]: zh.append([b[0], b[1].strip(), at[b[3].strip(), int(b[2])]])
marks_ = []
for n in range(len(R['zh'])):
    L = R['zh'][n][1]; heads = sorted((s[0], s[3].strip()) for s in L if s[2] == 'SB13.0'); marks_.append(heads)
# 一页里字母标题横跨两栏，标题下两栏先左后右
def blocks(pages):
    cur = ''
    for n, L in pages:
        first = any(s[2] == 'SB18.0' for s in L)
        L = [s for s in L if s[2] not in ('SB18.0', 'SB12.0', 'SB9.5')]
        hs = sorted((s[0], s[3].strip()) for s in L if s[2] == 'SB13.0'); edges = [(-1, cur)] + hs + [(1e9, '')]
        for (y0, h), (y1, _) in zip(edges, edges[1:]):
            cur = h or cur
            for c in (0, 1):
                yield h, [s for s in sorted((s for s in L if s[2] != 'SB13.0' and y0 < s[0] < y1 and (s[1] >= 300) == bool(c)), key=lambda s: (round(s[0]), s[1]))]
        cur = edges[-2][1]
for h, ss in blocks(R['zh']):
    for s in ss:
        if s[2] == 'SR9.0':
            if not (buf and not buf[2]): zput(buf); buf = [h, '', '', '']
            buf[1] += s[3]
        elif s[2] == 'SB9.0': buf[2] = s[3]
        elif s[2] == 'JR9.0': buf[3] += s[3]
zput(buf)
page_unit = {}
for u, x in U.items():
    for p in {x['p']} | {e['p'] for e in x.get('es', [])}: page_unit.setdefault(p, []).append(u)
kana, buf = [], None
def kput(b):
    if not b: return
    ps = [int(p) for p in b[3].split('・')]; ids = []
    for p in ps:
        i = at.get((b[1].strip(), p)) if not b[4] else None
        if i: ids.append(i)
        else:
            us = [u for u in page_unit.get(p, []) if U[u]['t'] == b[1].strip() or any(w[0] == b[1].strip() for w in U[u].get('words', []))] or [i for i in [at.get((b[1].strip(), p))] if i]
            assert us, b; ids.append(us[0])
    kana.append([b[0], b[1].strip(), b[2].strip(), list(dict.fromkeys(ids))])
for h, ss in blocks(R['kana']):
    for s in ss:
        if s[2] == 'JB9.0' and re.fullmatch(r'[\d・\s]+', s[3]): buf[3] += s[3].strip(); kput(buf); buf = None
        elif s[2] == 'JB9.0' and re.match(r'[⓪①-⑳]', s[3]): buf[2] += s[3]
        else:
            if not buf: buf = [h, '', '', '', s[2] == 'JB9.0']
            buf[1] += s[3]

# ---- 旧进度：按搭配原文对应 ----
new_by_t = {}
for i, e in E.items(): new_by_t.setdefault(e['t'], e.get('c', i))
old = {s['id']: new_by_t[s['t']] for s in OLD if s['t'] in new_by_t}
for e in E.values(): e.pop('n', None)
for x in U.values(): x.pop('cnt', None)
B = {'v': 1, 'parts': parts, 'units': U, 'groups': [], 'zh': zh, 'kana': kana, 'old': old}
(ROOT / 'data/book.json').write_text(json.dumps(B, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(ROOT / 'data/ruby.json').write_text(json.dumps(rb, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('条目', len(E), '重复', dup, '；中文索引', len(zh), '；五十音索引', len(kana), '；旧进度可对应', len(old), '/', len(OLD), '；注音', len(rb))
for p in parts: print(p['t'], [(s['t'], len(s['u'])) for s in p['secs']])
print([s['t'] for s in OLD if s['id'] not in old][:20])
