"""列出每个音频单元要录的句子：eNN-NN 条目、rNN-N 短文、pNN-N 练习、sN 语体改写。App 用同一套键名。"""
import json, re
from pathlib import Path
DATA = Path(__file__).resolve().parent.parent / 'data'
M, F, K = 13, 14, 11          # 青山龍星、冥鳴ひまり、玄野武宏
FULL = {}                     # (单元, 键) -> 书上的原句
FIX = json.loads(Path(__file__).with_name('readings_fix.json').read_text(encoding='utf-8'))

def spoken(t):
    for a, b in FIX.get('word', []): t = re.sub(a, b, t)
    return FIX.get('line', {}).get(t, t).replace('→', '、').replace('「', '').replace('」', '').replace('…', '')

def parts(t, v=(M, F)):
    """「／」和空格分开的是两个人或两个对照句，换声音读。"""
    return [(p, v[i % 2]) for i, p in enumerate(x for x in re.split(r'[／\s]+', t) if x)]

def fill(c): return re.sub(r'（[^）]*）', c[1][c[2]], c[0], count=1)
def bare(t): return re.sub(r'（[^）]*）', '', t)

def units():
    B = json.loads((DATA / 'book.json').read_text(encoding='utf-8'))
    def out(u, c):
        for k, t, p in c: FULL[u, k] = t
        return u, [(k, p) for k, t, p in c]
    for e in B['entries']:
        c = [(f'x{i}-{j}', x[1], parts(x[1])) for i, s in enumerate(e['secs']) for j, x in enumerate(s['ex'])]
        c.append(('n', e['new'][0], parts(e['new'][0])))
        c += [(f'v{i}-{j}', x[1], parts(x[1])) for i, v in enumerate(e.get('sub', [])) for j, x in enumerate(v['it'])]
        yield out('e' + e['id'], c)
    for n, r in enumerate(B['read']): yield out('r' + r['id'], [(f's{i}', s, [(s, (M, F, K)[n % 3])]) for i, s in enumerate(r['ja'])])
    for x in B['ex']:
        c = [(f'f{i}', bare(f[1]), parts(bare(f[1]), (F, F))) for i, f in enumerate(x['f'])]
        yield out('p' + x['id'], c + [(f'c{i}', fill(q), parts(fill(q), (F, F))) for i, q in enumerate(x['c'])])
    for i, s in enumerate(B['styles']): yield out(f's{i}', [(f'w{j}', r[1], parts(r[1])) for j, r in enumerate(s['r'])])
