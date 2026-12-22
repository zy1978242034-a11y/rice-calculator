"""书上假名的更正：【】里的字改成后面的读音（按上下文匹配）"""
import re
FIX = [(a, 'はい') for a in ('二人なら【入】れる', '中には【入】れなかった', '午後に【入】れる', 'なければ【入】れる', '【入】れるとは限ら', '【入】れない可能', 'なしでも【入】れる', '今からでも【入】れる', '二人、【入】れたり', 'いただければ【入】れます', 'なければ、【入】れません', '先は【入】れません', '遅れても【入】れますか', 'までなら【入】れますよ', 'お風呂に【入】れません', '健も【入】れる', '過ぎても、【入】れない')]
FIX += [('何時に【来】れる', 'こ'), ('早く【来】させられた', 'こ'), ('五日分【出】します', 'だ'), ('お【入】り用', 'い'), ('最後の【一行】', 'いちぎょう'), ('宇宙【人】', 'じん'), ('風邪【気味】', 'ぎみ'), ('何曜【日】', 'び'), ('管理【会社】', 'がいしゃ'), ('パーセント【引】き', 'び'), ('川【沿】い', 'ぞ'), ('逆転【勝】ち', 'が'), ('者【勝】ち', 'が'), ('一人【暮】らし', 'ぐ'), ('雨が【降】りよる', 'ふ'), ('まだ【降】りよる', 'ふ'), ('半サイズ【上】', 'うえ'), ('時間は【十分】。', 'じゅっぷん'), ('【一】皿', 'ひと'), ('【十】キロ', 'じゅっ'), ('お名前は【何】かな', 'なに'), ('その【後】の分', 'あと'), ('ます、【真】です', 'まこと')]
TOK = re.compile(r'\[([^|\]]+)\|([^\]]+)\]|([{}])|(.)', re.S)
def fix(r, used=None):
    if '[' not in r: return r
    for pat, y in FIX:
        k = re.search('【(.+)】', pat)[1]; pl = pat.replace('【', '').replace('】', ''); at = pat.index('【')
        t = [(m.start(), m.end(), m[1] or m[4] or '', m[1], m[2]) for m in TOK.finditer(r)]; s = ''.join(x[2] for x in t); p = s.find(pl)
        while p >= 0:
            c = 0
            for a, b, w, kj, old in t:
                if c == p + at and w and kj:
                    if kj != k: break
                    if old != y:
                        r = r[:a] + f'[{k}|{y}]' + r[b:]
                        if used is not None: used.append((pat, old, y, s))
                    break
                c += len(w)
            t = [(m.start(), m.end(), m[1] or m[4] or '', m[1], m[2]) for m in TOK.finditer(r)]; p = s.find(pl, p + 1)
    return r
def walk(x, used, path=''):
    if isinstance(x, str): return fix(x, used)
    if isinstance(x, dict): return {k: walk(v, used) for k, v in x.items()}
    if isinstance(x, (list, tuple)): return [walk(v, used) for v in x]
    return x
