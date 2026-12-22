"""给日文句子标注汉字读音，结果形如 [週末|しゅうまつ]、[空|あ]いてる？ 。读音与录音用同一部词典、同一份更正表。"""
import difflib, re
import pyopenjtalk
KJ = r'[一-鿿々〆]'
hira = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s.replace('’', ''))

def spans(t):
    """t（已更正）里每个汉字词的 (起, 止, 读音)。"""
    out, pos = [], 0
    for f in pyopenjtalk.run_frontend(t):
        w = f['string']; i = t.find(w, pos)
        if i < 0: continue
        pos = i + len(w)
        if not re.search(KJ, w): continue
        num = re.fullmatch(r'[一二三四五六七八九十百千万]+|[分本杯回階匹軒]', w)
        r = hira(f['pron'] if num else f['read'])
        if num: r = re.sub('ー', 'う', r)
        # 词内的假名作锚点，把读音切给各段汉字
        segs = re.findall(f'{KJ}+|[^一-鿿々〆]+', w)
        pat = ''.join('(.+?)' if re.match(KJ, s) else '(' + re.escape(hira(s)).replace('は', '[はわ]').replace('へ', '[へえ]') + ')' for s in segs)
        m = re.fullmatch(pat, r); p = i
        if not m: out.append((i, pos, r)); continue
        for s, g in zip(segs, m.groups()):
            if re.match(KJ, s): out.append((p, p + len(s), g))
            p += len(s)
    return out

def ruby(orig, fixed):
    sp = spans(fixed); res = []
    for tag, a, b, c, d in difflib.SequenceMatcher(None, orig, fixed, autojunk=False).get_opcodes():
        if tag == 'equal': res += [(s - c + a, e - c + a, r) for s, e, r in sp if s >= c and e <= d]
        elif tag == 'replace' and re.search(KJ, orig[a:b]):
            r = re.sub(r'[^ぁ-んー]', '', hira(fixed[c:d]))
            if r: res.append((a, b, r))
    o, p = '', 0
    for s, e, r in sorted(res):
        if s < p: continue
        o += orig[p:s] + f'[{orig[s:e]}|{r}]'; p = e
    return o + orig[p:]
