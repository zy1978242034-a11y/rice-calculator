"""解析《日语高频词组搭配与口语听说训练大全》PDF，生成 data/book.json（未含读音、录音）。
用法：python3 japanese-study/tools/extract.py <素材书.pdf> <输出 raw.json>        需要 pymupdf
正文记号：*粗体*、[汉字|注音]。每一行文字都要归入某个字段，漏掉的会报错退出。
"""
import json, re, sys, collections
import pymupdf

KJ = r'[一-鿿々〆ヶ]'
doc = pymupdf.open(sys.argv[1])

def segs(n):
    """一页的文字段：(基线, x0, 样式, 颜色, 文字, [(字, x0, x1)])；注音已并入正文。"""
    out, rub = [], []
    for b in doc[n - 1].get_text('rawdict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                cs = [(c['c'], c['bbox'][0], c['bbox'][2]) for c in s['chars']]
                t = ''.join(c[0] for c in cs)
                if not t.strip() or not 45 < s['bbox'][1] < 800: continue
                k = ('J' if 'JP' in s['font'] else 'S') + ('B' if 'Bold' in s['font'] else 'R') + f"{s['size']:.1f}"
                y = s['origin'][1]
                (rub if s['size'] < 6.6 else out).append([y, cs[0][1], k, '%06x' % s['color'], t, cs])
    for y, x, _, _, t, cs in rub:
        a, z = cs[0][1], cs[-1][2]; best = None
        for o in out:
            if not 5 < o[0] - y < 16: continue
            idx = [i for i, c in enumerate(o[5]) if re.match(KJ, c[0]) and min(c[2], z) - max(c[1], a) > (min(c[2] - c[1], z - a)) * .45]
            if idx and (best is None or o[0] < best[0][0]): best = (o, idx)
        if not best: raise SystemExit(f'p{n} 注音 {t} 找不到对应汉字')
        o, idx = best; o.append((idx[0], idx[-1], t.strip()))
    for o in out:
        rs = sorted(o[6:]); 
        if rs:
            r, p = '', 0
            for i, j, t in rs: r += o[4][p:i] + f'[{o[4][i:j+1]}|{t}]'; p = j + 1
            o[4] = r + o[4][p:]
        del o[6:]
    return sorted(out, key=lambda o: (o[0], o[1]))

def lines(L):
    R = []
    for o in L:
        if R and o[0] - R[-1][0][0] < 4.6: R[-1].append(o)
        else: R.append([o])
    for r in R: r.sort(key=lambda o: o[1])
    return R

def jp(ss):
    return re.sub(r'\*\*', '', ''.join(f'*{s[4]}*' if s[2][1] == 'B' else s[4] for s in ss))
txt = lambda ss: ''.join(s[4] for s in ss)
POS = None
units, order = {}, []
groups = []          # 名词组
cur = None; ent = None; tag = None; mode = None; box = None; g = None
bad = []

def new_entry(no, r, n):
    global ent
    e = {'n': int(no), 'p': n, 'e': []}
    e['t'] = ''.join(s[4] for s in r if s[2] == 'JB13.5').strip()
    left = [s for s in r if s[2] not in ('SB10.0', 'JB13.5')]
    acc = [s for s in left if s[2] == 'SB12.0']
    if acc:                                              # 副词课：词 读音 音调 词性 释义 … 常用搭配
        kana = [s[4].strip() for s in left if s[2] == 'JR9.0']
        z = [s for s in left if s[2] == 'SR10.0']; cs = [c for s in z for c in s[5]]
        while cs[0][0] == ' ': cs = cs[1:]
        k = next((i for i in range(1, len(cs)) if cs[i][1] - cs[i-1][2] > 2.5), None)
        assert k, (n, e['t'], txt(z))
        e['w'] = [e['t'], kana[0] if kana else '', acc[0][4].strip(), ''.join(c[0] for c in cs[:k]).strip()]
        e['z'] = ''.join(c[0] for c in cs[k:]).strip(); e['pat'] = txt([s for s in left if s[2] == 'JB10.5']).strip()
        used = {'SB12.0', 'JR9.0', 'SR10.0', 'JB10.5'}
    else:
        e['z'] = txt([s for s in left if s[2] == 'SR10.0']).strip()
        ai = next((i for i, s in enumerate(left) if s[2] == 'JB9.0'), None)
        if ai is not None:
            w = left[ai-1]; assert w[2] == 'JR9.0', (n, txt(r))
            p = w[4].split(); e['w'] = [p[0], p[1] if len(p) > 1 else '', txt([s for s in left if s[2] == 'JB9.0']).strip(), ''.join(s[4] for s in left[ai+1:] if s[2] == 'JR9.0').strip()]
            rest = [s for i, s in enumerate(left) if s[2] == 'JR9.0' and i < ai - 1]
        else: rest = [s for s in left if s[2] == 'JR9.0']
        if ai is None and rest and rest[-1][1] > 400:    # 「随句读」一类没有音调的词
            p = rest.pop()[4].split(); e['w'] = [p[0], p[1] if len(p) > 2 else '', '', p[-1]]
        if rest: e['k'] = ''.join(s[4] for s in rest).strip()
        see = [s[4] for s in left if s[2] == 'SR8.1']
        if see: e['see'] = [int(re.match(r'第 (\d+) 课', x)[1]) for x in see]
        used = {'SR10.0', 'JB9.0', 'JR9.0', 'SR8.1', 'SR9.0'}
    for s in left:
        if s[2] not in used: bad.append((n, s[2], s[4]))
    cur['es'].append(e); ent = e

def exrow(r, col, n):
    """练习题一行：[号, 口/敬, 题目]"""
    num = [s for s in r if s[2] == 'SB9.5']; tg = [s for s in r if s[2] == 'SB8.0']; q = [s for s in r if s[2] in ('SR10.6', 'SR10.8', 'JR10.6')]
    if num: g['q'].append([int(num[0][4]), tg[0][4] if tg else '', txt(q), g['sec']])
    else: g['q'][-1][2] += txt(q)

for n in range(11, 1073):
    L = segs(n); R = lines(L)
    if any(s[2] == 'SB25.0' for s in L): continue        # 各篇扉页（目录另取）
    if 490 < n < 492 or n in (716,): continue
    head = next((s for s in L if s[2] == 'SB9.5' and s[3] == '006e70' and s[0] < 61 and s[1] < 45), None)
    i = 0
    if head:
        h = head[4]; title = txt([s for s in L if s[2] == 'SB18.0']); R = R[2:]
        ent = tag = box = None
        if m := re.fullmatch(r'名词组 (\d+)', h): groups.append({'t': title, 'n': [], 'q': [], 'a': {}, 'p': n}); mode = 'nouns'
        elif m := re.fullmatch(r'名词组 (\d+) / (情境练习|参考答案)', h):
            g = groups[-1]; mode = 'nq' if m[2] == '情境练习' else 'na'; g['q' + 'pa'[m[2] == '参考答案'] ] = n; g['sec'] = ''
        elif m := re.fullmatch(r'第 (\d+) 课\u3000(.+)', h):
            cur = {'t': title, 'sec': m[2], 'p': n, 'es': []}; units[f'L{int(m[1]):03}'] = cur; mode = 'lesson'
        elif m := re.fullmatch(r'第 (\d+) 课 / (练习|参考答案)', h):
            if m[2] == '练习': g = cur; g['q'] = []; g['a'] = {}; g['qp'] = n; mode = 'lq'
            else: g['qa'] = n; mode = 'la'
            g['sec2'] = ''
        elif m := re.fullmatch(r'第 (\d+) 课 / 会话与答案\u3000(.+)', h):
            cur['talk'] = {'t': title, 's': m[2], 'p': n, 'd': [], 'note': []}; mode = 'talk'
        elif m := re.fullmatch(r'混合练习 (\d+) / (.+)', h):
            u = f'X{int(m[1]):02}'
            if m[2] == '参考答案': units[u]['qa'] = n; units[u]['at'] = title; mode = 'xa'
            else: units[u] = {'t': title, 'sec': m[2], 'p': n, 'q': [], 'a': {}}; mode = 'xq'
            cur = units[u]
        else: raise SystemExit((n, h))
    for r in R:
        k = {s[2] for s in r}; s0 = r[0]; T = txt(r)
        if mode in ('nouns', 'lesson'):
            if 'JB18.0' in k:
                gt = lambda k, a=0, b=600: ''.join(s[4] for s in r if s[2] == k and a <= s[1] < b).strip()
                cur = {'t': gt('JB18.0'), 'k': gt('JR10.5'), 'a': gt('JB12.0'), 'pos': gt('SR9.5', 0, 480), 'cnt': int(gt('SR9.5', 480).split()[0]), 'p': n, 'es': [], 'note': ''}
                u = f"N{sum(len(x['n']) for x in groups)+1:03}"; units[u] = cur; groups[-1]['n'].append(u); ent = None; box = None
            elif 'JB13.5' in k: new_entry(s0[4], r, n); tag = None; box = None
            elif 'SB8.0' in k or ('JR11.6' in k or 'JB11.6' in k):
                t = [s for s in r if s[2] == 'SB8.0']; b = [s for s in r if s[2] in ('JR11.6', 'JB11.6')]
                if t: ent['e'].append([t[0][4], '', '']); last = 1
                if b: ent['e'][-1][1] += jp(b)
                if len(t) + len(b) != len(r): bad.append((n, k, T))
            elif k == {'SR9.6'} and mode == 'nouns' or k == {'SR9.6'} and ent and not box: ent['e'][-1][2] += T
            elif ent and not ent['e'] and not box and k <= {'SR8.1', 'JR9.0', 'SR10.0'}:      # 词头一行放不下，折到下一行
                for s in r:
                    if s[2] == 'SR8.1': ent['see'] = [int(re.match(r'第 (\d+) 课', s[4])[1])]
                    elif s[2] == 'JR9.0': ent['k'] += s[4].strip()
                    else: ent['z'] += s[4].strip()
            elif k <= {'SR10.0', 'SR9.0'} and 'SR10.0' in k and s0[1] > 50:                     # 名词提示、副词课提示
                cur['note'] = cur.get('note', '') + T
            elif 'SR10.5' in k and s0[0] > 90:
                if '本组' in T: pass
                elif T.startswith('先复习'): cur['rev'] = [int(x) for x in re.findall(r'第 (\d+) 课', T)]
                else: cur['intro'] = cur.get('intro', '') + T
            elif k <= {'SR9.5'} and mode == 'nouns' and ent is None: pass  # 本组名词列表续行
            elif k == {'SB12.5'}:
                ent = None
                if m := re.fullmatch(r'(\d+)\u3000(.+)', T): cur.setdefault('sub', []).append([int(m[1]), m[2], len(cur['es'])]); box = None
                elif T == '重点单词': box = 'words'; cur['words'] = []
                elif T == '已并入名词页的搭配': box = 'merged'; cur['merged'] = []
                elif T == '两句会话': box = 'duo'; cur['duo'] = {'d': [], 'z': ''}
                elif m := re.fullmatch(r'朗读 A\u3000(.+)', T): box = 'ra'; cur['ra'] = {'t': m[1], 'j': '', 'z': ''}
                elif m := re.fullmatch(r'朗读 B\u3000(.+)', T): box = 'rb'; cur['rb'] = {'t': m[1], 'd': [], 'z': ''}
                elif T == '听辨': box = 'listen'; cur['listen'] = []
                else: bad.append((n, k, T))
            elif box == 'words' and 'JB12.5' in k or box == 'words' and k <= {'JR8.5', 'SR9.8', 'JR9.5', 'SR9.0', 'SB11.0', 'JB12.5'} and 'SB9.5' not in k:
                if 'JB12.5' in k and k != {'JB12.5'} : cur['words'].append(['', '', '', '', ''])
                w = cur['words'][-1]
                for s in r:
                    j = {'JB12.5': 0, 'JR9.5': 1, 'SB11.0': 2, 'SR9.0': 3, 'SR9.8': 4}.get(s[2])
                    if j is not None: w[j] += s[4].strip() if j < 4 else s[4]
            elif 'SB9.5' in k and T.startswith('本课搭配'): pass
            elif k == {'SR9.5'} and (T.startswith('下列各条') or box == 'words'): 
                if box == 'words': pass
            elif box == 'merged':
                p = [s[4].strip() for s in r]
                if len(p) % 3: bad.append((n, k, T)); continue
                for a in range(0, len(p), 3): cur['merged'].append([int(p[a]), p[a+1], int(p[a+2][2:])])
            elif k == {'JB11.0'} or k == {'SB11.0'} or (k <= {'JB11.0','SB11.0'}):
                tgt = cur.setdefault('listen' if box in ('listen',) else 'diff', [])
                if tgt and not tgt[-1][1] and box2: tgt[-1][0] += T
                else: tgt.append([T, ''])
                box2 = True; ent = None
                if box != 'listen': box = 'diff'
            elif 'SR10.3' in k or 'JR10.3' in k: cur['listen' if box == 'listen' else 'diff'][-1][1] += T
            elif 'JB11.8' in k or 'JR11.8' in k or 'JR12.3' in k or 'JR12.1' in k:
                if box == 'ra': cur['ra']['j'] += jp(r)
                else:
                    d = cur[box]['d']
                    if 'JB11.8' in k: d.append([s0[4].strip(), jp(r[1:])])
                    else: d[-1][1] += jp(r)
            elif k in ({'SR9.8'}, {'SR9.6'}) and box in ('duo', 'ra', 'rb'): cur[box]['z'] += T
            elif T.startswith('接着学'): cur['next'] = [int(x) for x in re.findall(r'第 (\d+) 课', T)]
            elif T.startswith('本组混合口答'): cur['mix'] = int(re.search(r'p\.(\d+)', T)[1])
            elif k == {'JB13.0'} and T == '先遮住例句，开口答': box = 'drill'; cur['drill'] = []; ent = None
            elif box == 'drill' and 'SR10.8' in k:
                if 'SB9.5' in k: cur['drill'].append([T[1:], '', '', ''])
                else: cur['drill'][-1][0] += T
            elif T.startswith('答案'): pass
            else: bad.append((n, box, sorted(k), T))
        elif mode == 'talk':
            c = cur['talk']
            if 'JB12.5' in k: c['d'].append([s0[4].strip(), jp(r[1:]), ''])
            elif k == {'JR12.5'}: c['d'][-1][1] += jp(r)
            elif k == {'SR9.6'}: c['d'][-1][2] += T
            elif k == {'SB11.0'}: c['note'].append([T, ''])
            elif k == {'SR10.5'}: c['note'][-1][1] += T
            elif k == {'JB11.0'}: dn = int(T[0]) - 1; dj = 1
            elif k == {'SR11.8'}: cur['drill'][dn][dj] += T
            elif k == {'SB9.0'}: dj = 2
            elif k == {'SR9.8'}: cur['drill'][dn][3] += T
            else: bad.append((n, 'talk', sorted(k), T))
        elif mode in ('nq', 'lq'):
            if k == {'JB13.0'} or k == {'SB11.0'}: g['sec' if mode == 'nq' else 'sec2'] = T; continue
            if k <= {'SR10.5', 'SR9.5'}: continue
            key = 'sec' if mode == 'nq' else 'sec2'
            parts = [r]
            if mode == 'lq' and g[key].startswith('A'): parts = [[s for s in r if s[1] < 300], [s for s in r if s[1] >= 300]]
            for c, q in enumerate(parts):
                if not q: continue
                num = [s for s in q if s[2] == 'SB9.5']; tg = [s for s in q if s[2] == 'SB8.0']; b = [s for s in q if s[2] == 'SR10.8' or s[2] == 'SR10.6']
                if len(num) + len(tg) + len(b) != len(q): bad.append((n, mode, T))
                if num: it = [int(num[0][4]), tg[0][4] if tg else '', txt(b), g[key]]; g['q'].append(it)
                else: it = g.setdefault('_c', {})[c]; it[2] += txt(b)
                g.setdefault('_c', {})[c] = it
        elif mode in ('na', 'la'):
            if k == {'JB13.0'}: continue
            if k == {'SB11.0'}: g['sec2'] = T; continue
            if k <= {'SR10.5', 'SR9.5'}: continue
            two = mode == 'la' and g['sec2'] == 'A'
            for c, q in enumerate([[s for s in r if s[1] < 300], [s for s in r if s[1] >= 300]] if two else [r]):
                if not q: continue
                num = [s for s in q if s[2] == 'SB9.5']; q = [s for s in q if s[2] != 'SB9.5']
                if num: g['a'][int(num[0][4])] = a = {'j': '', 'r': None}; g.setdefault('_c', {})[c] = a
                a = g['_c'][c]
                for s in q:
                    if s[2] in ('JR10.3', 'JR9.3', 'JR8.4') and re.fullmatch(r'\s*p\.\d+\s*', s[4]): a['r'] = [a.pop('_t'), int(s[4].strip()[2:])]
                    elif s[2] == 'JR9.3' or two and s[2] == 'JB11.4': a['_t'] = (a.get('_t', '') + s[4]).strip()
                    elif s[2] in ('JR10.3', 'JR11.4', 'JB11.4'): a['j'] += jp([s])
                    else: bad.append((n, mode, s[2], s[4]))
        elif mode == 'xq':
            if k <= {'SR10.5', 'SR9.5'} and s0[0] < 125 and s0[1] < 45: cur['intro'] = T.split('答案')[0].strip(); continue
            for s in r:
                if s[2] == 'SB10.0': cur['q'].append([int(s[4]), '', ''])
                elif s[2] in ('JB13.0', 'SB13.0'): cur['q'][-1][1 if s[2][0] == 'J' else 2] += s[4]
                elif s[2] == 'SR10.5': cur['q'][-1][2] += s[4]
                elif s[4] != '我的回答': bad.append((n, 'xq', s[2], s[4]))
        elif mode == 'xa':
            if k <= {'SR10.5', 'SR9.5'} and s0[0] < 125 and s0[1] < 45: continue
            for s in r:
                if s[2] == 'SB10.0': num = int(s[4]); cur['a'][num] = ['', '', []]
                elif s[2] in ('JR11.6', 'JB11.6'): cur['a'][num][0] += s[4]
                elif s[2] == 'SR10.5': cur['a'][num][1] += s[4]
                elif s[2] == 'SR9.0': cur['a'][num][2] += [int(x) for x in re.findall(r'第 (\d+) 课', s[4])]
                else: bad.append((n, 'xa', s[2], s[4]))
for b in bad[:60]: print('未归类', b)
print(len(bad), '处未归类')

# 五十音索引与中文情境索引
kana, zh = [], []
for n in range(1074, 1188):
    L = segs(n)
    cols = sorted({round(s[1] / 20) for s in L})
    (kana if n < 1120 else zh).append([n, [[round(s[0], 1), round(s[1], 1), s[2], s[4]] for s in L]])
for u in list(units.values()) + groups:
    if 'qa' in u and isinstance(u['q'][0][-1], str) and len(u['q'][0]) == 4: u['q'].sort(key=lambda q: q[0])
    for x in ('_c', 'sec2'): u.pop(x, None)
json.dump({'units': units, 'groups': groups, 'kana': kana, 'zh': zh}, open(sys.argv[2], 'w'), ensure_ascii=False)
N = [u for k, u in units.items() if k[0] == 'N']; Ls = [u for k, u in units.items() if k[0] == 'L']
print(len(N), '名词', sum(len(u['es']) for u in N), '条;', len(Ls), '课', sum(len(u['es']) for u in Ls), '条')
