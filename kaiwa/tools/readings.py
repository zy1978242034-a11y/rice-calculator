"""用书上的假名逐句核对 VOICEVOX 的读音，不一致的词改用假名送给引擎，结果存 speak.json（原文 → 送给引擎的写法）。
用法：python3 kaiwa/tools/readings.py <open_jtalk 词典目录>
没有注音的句子（语音篇、总论）会列出引擎读音，人工看一遍；读错的加进 FIX 或 WHOLE。"""
import re, json, glob, os, itertools, sys, collections
from voicevox_core.blocking import OpenJtalk
import clips
OJ = OpenJtalk(sys.argv[1])
kata = lambda s: ''.join(chr(ord(c) + 96) if 'ぁ' <= c <= 'ゖ' else c for c in s)
V = {}
for row, v in (('アカサタナハマヤラワガザダバパァャヮ', 'ア'), ('イキシチニヒミリギジヂビピィ', 'イ'), ('ウクスツヌフムユルグズヅブプゥュヴ', 'ウ'), ('エケセテネヘメレゲゼデベペェ', 'エ'), ('オコソトノホモヨロヲゴゾドボポォョ', 'オ')):
    for c in row: V[c] = v
def canon(k):
    k = kata(k).replace('ヲ', 'オ').replace('ヂ', 'ジ').replace('ヅ', 'ズ').replace('イウ', 'ユウ').replace('イッ', 'イッ'); o = ''
    for c in k:
        p = V.get(o[-1]) if o else None
        if c == 'ー' and p: c = p
        elif c == 'ウ' and p == 'オ': c = 'オ'
        elif c == 'イ' and p == 'エ': c = 'エ'
        elif c in 'ァィゥェォ' and p == V[c] and o[-1] not in 'フヴテデトド': c = V[c]
        o += c
    return o
def engine(t): return ''.join(m.text for a in OJ.analyze(t) for m in a.moras)
def norm_e(t):
    try: return canon(engine(t))
    except Exception as e: return 'ERR' + str(e)[:50]
PUN = r'[、。？！…「」\s｜，・ー]'
def expect(r):
    """正则：书上假名；平假名 は/へ 可读 わ/え"""
    out = ''; toks = re.findall(r'\[([^|\]]+)\|([^\]]+)\]|(.)', r)
    s = ''
    for k, y, c in toks:
        if y: s += kata(y)
        elif c == 'は': s += '\x01'
        elif c == 'へ': s += '\x02'
        elif c == '．': s += 'テン'
        elif c == '〇': s += 'レイ'
        elif re.match(r'[、。？！…「」\s｜，]', c): s += ''
        else: s += kata(c)
    k = canon(s); return re.compile(''.join({'\x01': '[ハワ]', '\x02': '[ヘエ]'}.get(c, re.escape(c)) if i == 0 or k[i - 1] != '\x02' or c != 'イ' else '[イエ]' for i, c in enumerate(k)) + r'\Z')
LAT = [('PDF', 'ピーディーエフ'), ('AED', 'エーイーディー'), ('Ｋ', 'ケー'), ('M ?サイズ', 'エムサイズ'), (r'\bA ', 'エー'), (r'\bB ', 'ビー'), ('A', 'エー'), ('B', 'ビー'), ('M', 'エム'), ('K', 'ケー')]
FIX = [('たうよ', 'タウよ'), ('がたう', 'がタウ'), ('ならたう', 'ならタウ'), ('[李|り]', 'リ'), ('李', 'リ'), ('〇〇', 'まるまる'), ('号機', 'ゴウキ'), ('どの辺', 'どのへん'), ('何だっけ', 'なんだっけ'), ('歩こっか', 'あるこっか'), ('単位は何です', '単位はなんです'), ('っつう人', 'っつうひと')]
WHOLE = {'十分': 'じゅっぷん', '静か': 'しずか', '静かそう': 'しずかそう'}
def pre(r):
    r = WHOLE.get(r, r)
    for a, b in FIX: r = r.replace(a, b)
    for a, b in LAT: r = re.sub(a, b, r)
    return r
def out(r): return re.sub(r'\[([^|\]]+)\|[^\]]+\]', r'\1', r)
def tidy(t): return t.replace('〇．', 'れいてん').replace('．', 'てん').replace('〇', 'れい').replace('｜', '、').replace('「', '').replace('」', '').replace('…', '、' ).lstrip('、').replace('、、', '、').replace('。、', '。').replace('？、', '？')
def solve(r):
    r0 = pre(r); ex = expect(r0); g = list(re.finditer(r'\[([^|\]]+)\|([^\]]+)\]', r0))
    def make(sel):
        o, p = '', 0
        for i, m in enumerate(g): o += r0[p:m.start()] + (sel[i](m[2]) if i in sel else m[1]); p = m.end()
        return tidy(o + r0[p:])
    t = make({})
    if ex.match(norm_e(t)): return t, 0
    H = lambda y: y; Kt = kata
    n = len(g)
    for f in (H, Kt):
        for i in range(n):
            t = make({i: f})
            if ex.match(norm_e(t)): return t, 1
    for i in range(n - 1):
        for f in (H, Kt):
            t = make({i: f, i + 1: f})
            if ex.match(norm_e(t)): return t, 1
    if n <= 14:
        for a, b in itertools.combinations(range(n), 2):
            for f in ((H, H), (Kt, Kt)):
                t = make({a: f[0], b: f[1]})
                if ex.match(norm_e(t)): return t, 1
        if n <= 9:
            for c in itertools.combinations(range(n), 3):
                t = make({i: H for i in c})
                if ex.match(norm_e(t)): return t, 1
    for f in (H, Kt):
        t = make({i: f for i in range(n)})
        if ex.match(norm_e(t)): return t, 2
    return make({}), 9
if __name__ == '__main__':
    parts = list(dict.fromkeys(p for u, x in clips.units() for _, ps in x for p, _ in ps if p[0] != '@'))
    res, bad, fx = {}, [], []
    for p in parts:
        t, s = solve(p)
        res[p] = t
        if s == 9: bad.append((p, t, engine(t), expect(pre(p)).pattern.replace('\\Z', '')))
        elif s: fx.append((p, t))
    json.dump(res, open(clips.HERE / 'speak.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    for r, t, e, x in bad: print('没对上' if '[' in r else '无注音', t, e, x if '[' in r else '')
    print(len(parts), '一致', len(parts) - len(bad) - len(fx), '改假名', len(fx), '待查', len(bad))
