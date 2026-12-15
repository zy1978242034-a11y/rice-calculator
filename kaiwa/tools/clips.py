"""列出每个音频单元（场景 sNNN、条目 eNN-NN、前言 front）里要录的句子。make_audio.py 和 App 用同一套键名。"""
import json, re
from pathlib import Path
DATA = Path(__file__).resolve().parent.parent / 'data'
M, F, K = 13, 14, 11          # 青山龍星、冥鳴ひまり、玄野武宏
FULL = {}                     # (单元, 键) -> 书上的原句
FIX = json.loads((Path(__file__).with_name('readings_fix.json')).read_text(encoding='utf-8')) if Path(__file__).with_name('readings_fix.json').exists() else {}

def spoken(t):
    """交给语音引擎的写法：整句更正优先，其次按词更正。"""
    for a, b in FIX.get('word', []): t = re.sub(a, b, t)
    return FIX.get('line', {}).get(t, t).replace('→', '、').replace('｜', '、').replace('「', '').replace('」', '').replace('…', '')

def parts(t, v=(M, F)):
    """「／」和空格分开的是两个人或两个对照句，换声音读。"""
    ps = [x for x in re.split(r'[／\s]+', t) if x]
    return [(p, v[i % 2]) for i, p in enumerate(ps)]

def units():
    for u, c, full in _units():
        for (k, _), t in zip(c, full, strict=True): FULL[u, k] = t
        yield u, c

def _units():
    S = json.loads((DATA / 'scenes.json').read_text(encoding='utf-8')); D = json.loads((DATA / 'dict.json').read_text(encoding='utf-8'))
    for s in S['scenes']:
        o = F if int(s['id']) % 2 else K
        u = [(f'd{i}', [(l[1], M if l[0] == 'A' else o)]) for i, l in enumerate(s['lines'])]
        u += [(f'c{i}', [(c[0], M)]) for i, c in enumerate(s['cmp'])]
        u += [('f', [(s['full'], M if s['lines'][s['fn'] - 1][0] == 'A' else o)]), ('a', [(s['alt'][0], M)])]
        u += [(f'r{i}', [(r[1], M if r[0] == '你' else o)]) for i, r in enumerate(s['re'])]
        yield 's' + s['id'], u, [l[1] for l in s['lines']] + [x[0] for x in s['cmp']] + [s['full'], s['alt'][0]] + [r[1] for r in s['re']]
    for e in D['entries']:
        u = [(f'x{i}-{j}', parts(x[1])) for i, q in enumerate(e['secs']) for j, x in enumerate(q['ex'])]
        if 'dr' in e: u.append(('q', parts(e['dr'][1])))
        for i, v in enumerate(e.get('sub', [])):
            if v['k'] == 'c': u += [(f'v{i}-{a}-{b}', [(l[1], M if l[0] == 'A' else F)]) for a, d in enumerate(v['dl']) for b, l in enumerate(d)]
            else: u += [(f'v{i}-{j}', parts(x[1])) for j, x in enumerate(v['it'])]
        o = [x[1] for q in e['secs'] for x in q['ex']] + ([e['dr'][1]] if 'dr' in e else [])
        for v in e.get('sub', []): o += [l[1] for d in v['dl'] for l in d] if v['k'] == 'c' else [x[1] for x in v['it']]
        yield 'e' + e['id'], u, o
    u = []
    for k in ('demo', 'table'):
        for i, q in enumerate(S['front'][k]['secs']):
            for j, b in enumerate(q['b']):
                if b[0][0] == 'J': u.append((f'{k}{i}-{j}', [(re.sub(r'\s+', '', b[1]), M)] if k == 'table' else parts(b[1])))
    yield 'front', u, [b[1] if k == 'demo' else '' for k in ('demo', 'table') for q in S['front'][k]['secs'] for b in q['b'] if b[0][0] == 'J']
