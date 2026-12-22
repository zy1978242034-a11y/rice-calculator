"""列出全书要录的句子。App 用同一套键名：正文原句（去掉粗体和注音记号）；对话里由第二个人说的句子在后面加「@B」；单词用「词|读音」。"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
M, F, K = 13, 14, 11          # 青山龍星、冥鳴ひまり、玄野武宏
FIX = json.loads(Path(__file__).with_name('readings_fix.json').read_text(encoding='utf-8'))
RB = re.compile(r'\[([^|\]]*)\|([^\]]*)\]')
plain = lambda t: RB.sub(r'\1', t).replace('*', '').strip()
sents = lambda t: re.findall(r'[^。？！]+[。？！]*[」』]*', t)

def spoken(t):
    """交给语音引擎的写法。t 为带注音记号的原文。"""
    raw = plain(t); t = t.replace('*', '').strip()
    if raw in FIX['line']: return FIX['line'][raw]
    t = RB.sub(lambda m: m[1] if m[1] in FIX['keep'] else m[2], t)
    for a, b in FIX['word']: t = re.sub(a, b, t)
    t = re.sub(r'^[～〜]|[～〜]$', '', t)
    return re.sub(r'[～〜→／]', '、', t).replace('「', '').replace('」', '').replace('…', '').replace('＋', '、')

def clips(B):
    """依次给出 (单元文件, 键, 原文, 声音, 单词读音, 音调)；同一个键只出第一次。"""
    seen = set()
    def one(u, t, v=M, b='', kana=None, acc=None):
        if not t: return
        key = plain(t) + b if kana is None else plain(t) + '|' + kana
        if key in seen: return
        seen.add(key); yield u, key, t, v, kana, acc
    for t, k, a in (('端がある', 'はしがある', '④'), ('箸がある', 'はしがある', '①'), ('橋がある', 'はしがある', '②'), ('お菓子がある', 'おかしがある', '②')): yield from one('guide', t, kana=k, acc=a)      # 音调说明
    for n, (u, x) in enumerate(B['units'].items()):
        o = F if n % 2 else K
        if u[0] == 'N': yield from one(u, x['t'], kana=x['k'], acc=x['a'])
        for w in x.get('words', []): yield from one(u, w[0], kana=w[1], acc=w[2])
        for e in x.get('es', []):
            if 'pat' in e: yield from one(u, e['t'], kana=e['w'][1], acc=e['w'][2]); yield from one(u, e['pat'])
            else: yield from one(u, e['t'])
            for s in e['e']: yield from one(u, s[1])
        for k in ('duo', 'rb', 'talk'):
            for d in x.get(k, {}).get('d', []): yield from one(u, d[1], *((M, '') if d[0] == 'A' else (o, '@B')))
        if 'ra' in x:
            for s in sents(x['ra']['j']): yield from one(u, s)
        for d in x.get('drill', []): yield from one(u, d[1]); yield from one(u, d[2])
        for q in x.get('q', []):
            if u[0] == 'X': yield from one('X', q[1], o, '@B'); yield from one('X', q[3])
            else: yield from one(u, q[4])
