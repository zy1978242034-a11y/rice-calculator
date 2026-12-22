"""列出每个录音单元里要录的句子。单元名和键名与 app.js 一致。
s001 课的对话与解析 / t001 课的例句、对比、正确说法 / l01-1 长对话 / p30 语音篇 / prv 反查表 / o01 总论 / w 词表 / e01-01 辞典（沿用旧录音）"""
import json, re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent; DATA = HERE.parent / 'data'
M, F, K = 13, 14, 11          # 青山龍星、冥鳴ひまり、玄野武宏
plain = lambda r: re.sub(r'\[([^|\]]+)\|[^\]]+\]', r'\1', r).replace('{', '').replace('}', '')
FEMALE = {'結', '妻', '佐々木', '真', '女性', '受付', '看護師', '薬剤師', '店', '店員', '先輩', '品質', '駅員2', '係'}
JP = r'[ぁ-んァ-ヶ一-鿿々]'
def cut(r, v, keep=False):
    """去掉括号说明；「A」「B」和 A／B 换人读；・ → 是同一个人的并列。返回 [(可含注音的原文, 声音)]"""
    r = r.replace('{', '').replace('}', '')
    if keep: r = re.sub(r'^（((?:(?!）).)*[。？…](?:(?!）).)*)）', r'\1', r)
    r = re.sub(r'（[^）]*）', '', r); r = re.sub(r'\[(?![^|\]]*\|)[^\]]*\]', '', r)            # 音标
    r = re.sub(r'[A-Za-zāīūēōɕɸɯŋɡ\']{2,}(?:[ ・][a-zōūēāī\']+)*', '', r) if re.search(r'[a-zāīūēō]', r) else r
    r = re.sub(r'[↗]', '？', r).replace('？ ？', '？').replace('？？', '？').replace('。？', '？'); r = re.sub(r'[↘＋〜～]', '', r)
    r = r.split('＝')[0].strip()
    o = []; r = re.sub(r'([一二三四五六七八九〇](?:\|[^\]]+\])?)・(?=\[?[一二三四五六七八九](?:\||[^件本分枚一-鿿]))', r'\1．', r)      # 小数点
    for i, a in enumerate(x for x in re.split(r'(?<=」)→?(?=「)', r) if x.strip()):
        w = a.strip()
        if re.fullmatch(r'「[^「」]*」', w): w = w[1:-1]
        for b in re.split(r'\s*→\s*|・|／|　', w):
            b = b.strip().strip('・')
            if re.search(r'[ぁ-んァ-ヶ]|\[', b) or re.fullmatch(r'[一-鿿々]+[。？]?', b) and b != '不用': o.append((b, v if i % 2 == 0 else (F if v == M else M)))
    return o
def _load(n): return json.loads((DATA / f'{n}.json').read_text(encoding='utf-8'))
OV = {'01': {0: [0]}, '02': {0: [0, 1]}, '06': {0: [1, 2, 3], 1: [2]}, '07': {0: [1, 2]}, '08': {0: [2]}, '10': {0: [2]}, '11': {0: [1, 2, 3]}, '12': {0: [0, 1, 2]}, '14': {0: [0, 1]}, '16': {0: [0, 1]}, '17': {0: [1, 2, 3, 4]}}
def prow(r):
    """语音篇一行里读哪一栏"""
    lab, ex, _ = r
    if '检查' in ex or not re.search(JP, ex):
        lab = re.sub(r'^提问 ', '', lab); a = lab.split(' ')
        return f'[{a[0]}|{a[1]}]' if len(a) == 2 and re.fullmatch(r'[ぁ-ん]+', a[1]) and re.search('[一-鿿]', a[0]) else lab
    m = re.match(r'([一-鿿々]+)[ 　]+([ぁ-ん]+)$', ex)
    return f'[{m[1]}|{m[2]}]' if m else re.sub(r' 行$', '', ex).replace('えきのまえでまってます', '駅の前で待ってます')
def units():
    S, G = _load('scenes'), _load('guide')
    for s in S['scenes']:
        o = F if int(s['id']) % 2 else K
        u = [(f'd{i}', cut(l[1], M if l[0] == 'A' else o)) for i, l in enumerate(s['lines'])]
        u += [(f'c{i}', cut(c[0], M)) for i, c in enumerate(s['cmp'])]
        u += [('f', cut(s['full'], M if s['lines'][s['fn'] - 1][0] == 'A' else o)), ('a', cut(s['alt'][0], M))]
        u += [(f'r{i}', cut(r[1], M if r[0] == '你' else o)) for i, r in enumerate(s['re'])]
        yield 's' + s['id'], u
        u = [(f'x{i}', cut(x[0], M)) for i, x in enumerate(s['ex'])]
        for i, p in enumerate(s.get('deep', {}).get('pairs', [])): u += [(f'm{i}-0', cut(p[0], M)), (f'm{i}-1', cut(p[2], M))]
        for i, e in enumerate(s['err']): u += [(f'o{i}-{j}', cut(r, M)) for j, r in enumerate(e[1])]
        yield 't' + s['id'], [x for x in u if x[1]]
    for l in S['long']:
        who = list(dict.fromkeys(x[0] for x in l['lines'])); v = {}; free = [M, K]
        if '李' in who: v['李'] = K; free = [M, F, M, F]
        for w in who:
            if w in FEMALE and F not in v.values():
                v[w] = F
                if F in free: free.remove(F)
        for w in who:
            if w not in v: v[w] = free.pop(0) if free else F
        yield 'l' + l['id'], [(f'd{i}', cut(x[1], v[x[0]], True)) for i, x in enumerate(l['lines'])]
    for e in G['ph']:
        u = [('h', cut(e['h'][1], M))] if 'h' in e else []
        yield f"p{e['p']}", u + [x for x in ((f'r{i}', cut(prow(r), M)) for i, r in enumerate(e['r'])) if x[1]]
    yield 'prv', [(f'r{i}', cut(r[2], M)) for i, r in enumerate(G['rv'])]
    for o in G['ov']:
        u = []; ti = -1
        for b, x in enumerate(o['b']):
            if x[0] != 't': continue
            ti += 1
            if o['id'] == '03' and ti == 1:
                for r, row in enumerate(x[1][1:], 1):
                    for c in (0, 1): u.append((f'c{b}-{r}-{c}', [('@' + pitch(re.search(r'[ァ-ヶー＼]+$', row[c])[0]), M)]))
            elif o['id'] == '03':
                for r, row in enumerate(x[1][1:], 1): u.append((f'c{b}-{r}-2', [('@' + pitch(k), M) for k in re.findall(r'（([^）]*)）', row[2])]))
            elif o['id'] == '04':
                for r, row in enumerate(x[1][1:], 1): u += [(f'c{b}-{r}-1', [(row[0] + '？', M)]), (f'c{b}-{r}-2', [(row[0] + '。', M)])]
            else:
                for c in OV.get(o['id'], {}).get(ti, []):
                    for r, row in enumerate(x[1][1:], 1):
                        if '＋' in row[c] or '去ます' in row[c] or '一般动词' in row[0]: continue
                        p = cut(row[c], M)
                        if p: u.append((f'c{b}-{r}-{c}', p))
        if u: yield 'o' + o['id'], sorted(u, key=lambda x: [int(n) for n in re.findall(r'\d+', x[0])])
    W = S['chapters'][20]['words']; n = 0; u = []
    for g in W:
        if isinstance(g, list):
            for w in g[1]:
                a, k = w[0].split('・'), (w[1] or w[0]).split('・'); u.append((f'w{n}', [(f'[{x}|{y}]' if x != y else x, M) for x, y in zip(a, k, strict=True)])); n += 1
    yield 'w', u
def dict_units():
    """辞典 e01-01：沿用旧版的切分和读音更正（readings_fix.json）"""
    v = (M, F); parts = lambda t: [(p, v[i % 2]) for i, p in enumerate(x for x in re.split(r'[／\s]+', t) if x)]
    for e in _load('dict')['entries']:
        u = [(f'x{i}-{j}', parts(x[1])) for i, q in enumerate(e['secs']) for j, x in enumerate(q['ex'])]
        if 'dr' in e: u.append(('q', parts(e['dr'][1])))
        for i, w in enumerate(e.get('sub', [])):
            if w['k'] == 'c': u += [(f'v{i}-{a}-{b}', [(l[1], M if l[0] == 'A' else F)]) for a, d in enumerate(w['dl']) for b, l in enumerate(d)]
            else: u += [(f'v{i}-{j}', parts(x[1])) for j, x in enumerate(w['it'])]
        yield 'e' + e['id'], u
SPEAK = json.loads((HERE / 'speak.json').read_text(encoding='utf-8')) if (HERE / 'speak.json').exists() else {}
FIX = json.loads((HERE / 'readings_fix.json').read_text(encoding='utf-8'))
def say(u, p):
    """交给引擎的写法。@ 开头是直接标好高低音的读音"""
    if p[0] == '@': return p
    if u[0] != 'e': return SPEAK[p]
    for a, b in FIX['word']: p = re.sub(a, b, p)
    return FIX['line'].get(p, p).replace('→', '、').replace('｜', '、').replace('「', '').replace('」', '').replace('…', '')
def pitch(k):
    """ハ＼シ -> ハ'シ；没有下降就标在最后一拍"""
    k = k.strip(); return k.replace('＼', "'") if '＼' in k else k + "'"
if __name__ == '__main__':
    import collections
    U = list(units()); print(len(U), sum(len(u) for _, u in U), '句', len({p for _, u in U for _, ps in u for p in ps}))
    c = collections.Counter(u[0] for u, x in U for _ in x); print(c)
    for u, x in U:
        if u[0] in 'pow' : print(u, ' '.join(k + ':' + '|'.join(p for p, _ in ps) for k, ps in x))
        if u[0] in 'stl':
            for k, ps in x:
                if len(ps) != 1 or re.search(r'[（）「」〜A-Za-z]', ps[0][0]): print(u, k, '|'.join(f'{p}@{v}' for p, v in ps), end=' ‖ ')
