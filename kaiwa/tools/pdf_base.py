"""新版口语书 PDF 的底层读取：把一页变成按行排列的文字段，注音贴回汉字，写成 [週末|しゅうまつ]。"""
import re, collections
import pymupdf
KJ = re.compile(r'[一-鿿々〆ヶ]')
Seg = collections.namedtuple('Seg', 'x x1 y f z c t')     # 左、右、基线、字体、字号、颜色、文字（可含注音）
class Doc:
    def __init__(s, path): s.d = pymupdf.open(path); s.bad = []
    def __len__(s): return len(s.d)
    def spans(s, n):
        out = []
        for b in s.d[n - 1].get_text('rawdict')['blocks']:
            for l in b.get('lines', []):
                for q in l['spans']:
                    ch = [(c['c'], c['bbox'][0], c['bbox'][2]) for c in q['chars']]
                    if not ''.join(c[0] for c in ch).strip(): continue
                    lead = q['font'].find('jp-') < 0 and ch[0][0] == ' '
                    while ch[0][0].isspace(): ch.pop(0)
                    while ch[-1][0].isspace() and len(ch) > 1 and ch[-2][0].isspace(): ch.pop()
                    f = q['font']; f = 'B' if 'sc-Bold' in f else 'C' if 'sc-Reg' in f else 'K' if 'jp-Bold' in f else 'J' if 'jp-Reg' in f else f
                    out.append([ch, ch[0][1], ch[-1][2], q['chars'][0]['origin'][1], f, round(q['size'], 1), '%06x' % q['color'], lead])
        return out
    def page(s, n, top=50, bot=805):
        """返回 [Seg]，按行、从左到右。注音已并入。"""
        sp = [q for q in s.spans(n) if top < q[3] < bot]
        rub = [q for q in sp if q[4] in ('J', 'C') and q[5] < 7.8 and all(re.match(r'[ぁ-んァ-ンー\s]', c[0]) for c in q[0])]
        base = [q for q in sp if q not in rub]
        ys = {}
        for b in base: ys.setdefault(next((y for y in ys if abs(y - b[3]) < 0.6), b[3]), []).append(b)
        att = collections.defaultdict(list)
        for r in rub:
            cx = (r[1] + r[2]) / 2
            c = next((c for F in ('JK', 'C') if (c := [y for y, bs in ys.items() if 5 < y - r[3] < 21 and any(b[4] in F and b[1] - 9 <= cx <= b[2] + 9 for b in bs)])), None)
            if not c: s.bad.append((n, 'ruby 无主', ''.join(x[0] for x in r[0]))); continue
            att[min(c)].append((cx, ''.join(x[0] for x in r[0]).strip()))
        res = []
        for y, bs in ys.items():
            bs.sort(key=lambda b: b[1])
            if att[y]: s.attach(n, bs, sorted(att[y]))
            for b in bs: res.append(Seg(round(b[1], 1), round(b[2], 1), round(b[3], 1), b[4], b[5], b[6], (' ' if b[7] else '') + ''.join(c[0] for c in b[0])))
        res.sort(key=lambda q: (q.y, q.x)); return res
    def attach(s, n, bs, rs):
        # 这一行里日文字体的汉字，按「连续且同一段」分组；段的开头就是一个注音块的开头
        cells = []       # [(段号, 字号, 左, 右)]
        for i, b in enumerate(bs):
            if b[4] in ('JKC' if not any(x[4] in 'JK' for x in bs) else 'JK'): cells += [(i, j, c[1], c[2]) for j, c in enumerate(b[0]) if KJ.match(c[0]) or c[0] == '〇' and re.search('[一二三四五六七八九百千〇]', (b[0][j - 1][0] if j else '') + (b[0][j + 1][0] if j + 1 < len(b[0]) and b[0][j - 1][0] != '番' else '')) or c[0] in 'かカ' and j + 1 < len(b[0]) and b[0][j + 1][0] in '所月']
        # 动态规划：依次给每个注音选一串连续汉字，使中心最接近
        import functools
        N, R = len(cells), len(rs)
        @functools.lru_cache(None)
        def go(i, r):
            if r == R: return 0, ()
            if i >= N: return 1e9, ()
            best = (go(i + 1, r)[0] + 30, go(i + 1, r)[1])
            for k in range(i + 1, min(N, i + 14) + 1):
                if k > i + 1 and not (cells[k - 1][0] == cells[k - 2][0] and cells[k - 1][1] == cells[k - 2][1] + 1): break
                d = abs((cells[i][2] + cells[k - 1][3]) / 2 - rs[r][0]); t = go(k, r + 1)
                if d < 9 and d + t[0] < best[0]: best = (d + t[0], ((i, k, r),) + t[1])
            return best
        c, m = go(0, 0)
        if len(m) != R: s.bad.append((n, '注音没贴全', [r[1] for r in rs], ''.join(x[0] for b in bs for x in b[0])))
        for i, k, r in m:
            if abs((cells[i][2] + cells[k - 1][3]) / 2 - rs[r][0]) > 1.5: s.bad.append((n, '偏移', rs[r][1], ''.join(bs[cells[a][0]][0][cells[a][1]][0] for a in range(i, k))))
        for i, k, r in reversed(m):
            b, a, z = cells[i][0], cells[i][1], cells[k - 1][1]; q = bs[b][0]
            q[a] = ('[' + q[a][0], *q[a][1:]); q[z] = (q[z][0] + '|' + rs[r][1] + ']', *q[z][1:])
def show(d, n):
    last = None
    for q in d.page(n):
        if last is None or abs(q.y - last) > .6: print(f'\n{q.y:6.1f}', end=' ')
        last = q.y; print(f'«{q.x:.0f} {q.f}{q.z} {q.c}» {q.t}', end=' ')
    print()
if __name__ == '__main__':
    import sys; d = Doc('/mnt/user-data/uploads/0034ba64-___________.pdf')
    for n in sys.argv[1:]: print('=====', n); show(d, int(n))
    print(d.bad)
