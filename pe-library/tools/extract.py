"""把三本 PDF 的每一页拆成块：标题、小标题、正文段落、提示框、图/表/公式（原页裁切）、图注。
输出 out/<book>.json，并渲染原页图片 out/<book>/p<页>.webp。"""
import json, re, sys, os, math
import pdfplumber, pypdfium2
from PIL import Image

BOOKS = {
    'b1': dict(file='b1.pdf', L=45, R=454, head=60, foot=660),
    'b2': dict(file='b2.pdf', L=41, R=441, head=62, foot=636),
    'b3': dict(file='b3.pdf', L=41, R=441, head=62, foot=636),
}
SCALE = 2.4
CJK = re.compile(r'[　-ヿ㐀-鿿＀-￯]')
MATHFONT = re.compile(r'LatinModernMath|font0000', re.I)


def is_cjk(ch):
    return bool(CJK.match(ch))


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def build_lines(chars, H):
    """按基线把字组成行；小字号字附到最近的主行上，记作上标或下标。"""
    for c in chars:
        c['bl'] = H - c['matrix'][5]
    sizes = sorted(c['size'] for c in chars if c['text'].strip())
    main, small = [], []
    for c in chars:
        if not c['text'].strip():
            continue
        (small if c['size'] < 9.95 and c.get('_body', 11) and False else main).append(c)
    # 先按基线聚主行（同一基线容差 1.2pt）
    rows = []
    for c in sorted(chars, key=lambda c: (round(c['bl'], 1), c['x0'])):
        if not c['text'].strip() and c['text'] != ' ':
            continue
        placed = False
        for r in rows:
            if abs(r['bl'] - c['bl']) < 1.3 and abs(r['size'] - c['size']) < 1.6:
                r['chars'].append(c); placed = True; break
        if not placed:
            rows.append(dict(bl=c['bl'], size=c['size'], chars=[c]))
    # 小字号行：若与一个更大字号行的基线相距 < 0.75*大字号，且水平上落在该行范围内，则并入为上下标
    rows.sort(key=lambda r: -r['size'])
    merged = []
    for r in rows:
        host = None
        if merged:
            best = None
            for m in merged:
                if m['size'] - r['size'] < 1.5:
                    continue
                d = r['bl'] - m['bl']
                if abs(d) < 0.75 * m['size']:
                    x0 = min(c['x0'] for c in r['chars']); x1 = max(c['x1'] for c in r['chars'])
                    mx0 = min(c['x0'] for c in m['chars']) - 20; mx1 = max(c['x1'] for c in m['chars']) + 20
                    if x1 > mx0 and x0 < mx1:
                        if best is None or abs(d) < best[0]:
                            best = (abs(d), m)
            host = best[1] if best else None
        if host is not None:
            for c in r['chars']:
                d = c['bl'] - host['bl']
                c['_script'] = 'sub' if d > 0.6 else ('sup' if d < -0.6 else None)
                host['chars'].append(c)
        else:
            merged.append(r)
    for r in merged:
        r['chars'].sort(key=lambda c: c['x0'])
        while r['chars'] and r['chars'][-1]['text'] == ' ': r['chars'].pop()
        while r['chars'] and r['chars'][0]['text'] == ' ': r['chars'].pop(0)
        if not r['chars']:
            r['chars'] = [dict(text='', x0=0, x1=0, top=0, bottom=0, fontname='', size=r['size'], bl=r['bl'])]
        r['x0'] = min(c['x0'] for c in r['chars']); r['x1'] = max(c['x1'] for c in r['chars'])
        base = [c for c in r['chars'] if not c.get('_script')] or r['chars']
        r['top'] = min(c['top'] for c in base)
        r['bottom'] = max(c['bottom'] for c in base)
        # 数学字体的 top 偏差大，改用基线估计行框
        r['top'] = min(r['top'], r['bl'] - r['size']); r['bottom'] = max(r['bl'] + 0.25 * r['size'], r['bl'] + 2)
        r['text'] = ''.join(c['text'] for c in r['chars'])
        r['bold'] = sum('Bold' in c['fontname'] for c in r['chars'] if not c.get('_script')) > 0.6 * max(1, sum(1 for c in r['chars'] if not c.get('_script')))
        r['math'] = any(MATHFONT.search(c['fontname']) for c in r['chars'])
        r['cjk'] = sum(is_cjk(c['text']) for c in r['chars'])
        col = [c.get('non_stroking_color') for c in r['chars'] if not c.get('_script')]
        r['color'] = tuple(round(v, 2) for v in col[0]) if col and isinstance(col[0], (tuple, list)) else col[0] if col else None
    merged.sort(key=lambda r: (r['bl'], r['x0']))
    return merged


def line_html(r, bold=True):
    out, prev, mode, inb = [], None, None, False
    for c in r['chars']:
        t = c['text']
        if t == ' ':
            if out and out[-1] != ' ':
                out.append(' ')
            prev = c; continue
        s = c.get('_script')
        if prev is not None and prev['text'] != ' ':
            gap = c['x0'] - prev['x1']
            if gap > 0.22 * r['size'] and not (is_cjk(t) and is_cjk(prev['text'])) and t not in '，。、）」：；,.)' and prev['text'] not in '（「(':
                if not s:
                    out.append(' ')
        b = bold and 'Bold' in c.get('fontname', '') and not s
        if b != inb and not s:
            if mode: out.append('</%s>' % mode); mode = None
            out.append('<b>' if b else '</b>'); inb = b
        if s != mode:
            if mode: out.append('</%s>' % mode)
            if s: out.append('<%s>' % s)
            mode = s
        out.append(esc(t))
        prev = c
    if mode: out.append('</%s>' % mode)
    if inb: out.append('</b>')
    h = ''.join(out).strip()
    h = h.replace('</b><b>', '').replace('<b></b>', '').replace('<b> </b>', ' ')
    h = h.replace(' </sub>', '</sub> ').replace(' </sup>', '</sup> ').replace(' </b>', '</b> ')
    return h


def graphics(page, cfg):
    W, H = page.width, page.height
    objs = []
    for kind in ('rects', 'lines', 'curves'):
        for o in getattr(page, kind):
            x0, t, x1, b = o['x0'], o['top'], o['x1'], o['bottom']
            if (x1 - x0) * (b - t) > 0.6 * W * H:  # 页面底色
                continue
            if b < cfg['head'] or t > cfg['foot'] - 10:  # 页眉页脚线
                continue
            objs.append(dict(kind=kind, x0=x0, top=t, x1=x1, bottom=b, w=x1 - x0, h=b - t,
                             fill=o.get('fill'), color=o.get('non_stroking_color')))
    return objs


def inside(r, box, pad=1.5):
    return r['x0'] >= box[0] - pad and r['x1'] <= box[2] + pad and r['top'] >= box[1] - pad - 3 and r['bottom'] <= box[3] + pad + 3


def union(a, b):
    return [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]


def overlap(a, b, pad=0):
    return a[0] - pad < b[2] and b[0] - pad < a[2] and a[1] - pad < b[3] and b[1] - pad < a[3]


def table_html(page, box, objs):
    H = page.height
    chars = [c for c in page.chars if c['x0'] >= box[0] - 1 and c['x1'] <= box[2] + 1 and box[1] - 2 <= c['top'] and c['bottom'] <= box[3] + 2]
    if len(chars) < 6:
        return None
    for c in chars:
        c['bl'] = H - c['matrix'][5]
    # 行边界：区域内的横线、色带上下沿
    ys = [box[1], box[3]]
    for o in objs:
        if o['w'] > 0.8 * (box[2] - box[0]) and o['top'] >= box[1] - 2 and o['bottom'] <= box[3] + 2:
            ys += [o['top'], o['bottom']]
    ys = sorted(ys)
    bounds = []
    for y in ys:
        if not bounds or y - bounds[-1] > 4:
            bounds.append(y)
    sz = sorted(c['size'] for c in chars)[len(chars) // 2]
    bls = []
    for c in sorted(chars, key=lambda c: c['bl']):
        if not c['text'].strip():
            continue
        if bls and c['bl'] - bls[-1][0] < 1.6:
            bls[-1][1].append(c)
        else:
            bls.append([c['bl'], [c]])
    # 上下标并入相邻主行
    main = [b for b in bls if max(x['size'] for x in b[1]) >= sz - 0.6]
    for b in bls:
        if b not in main and main:
            m = min(main, key=lambda m: abs(m[0] - b[0])); m[1].extend(b[1])
    rows, cur, prev_bl = [], [], None
    for bl, cs in main:
        by_lines = any(prev_bl < y < bl - 0.6 * sz for y in bounds) if prev_bl is not None else True
        brk = prev_bl is None or by_lines or (len(bounds) <= 4 and bl - prev_bl > 1.55 * sz)
        if brk and cur:
            rows.append(cur); cur = []
        cur += cs; prev_bl = bl
    if cur:
        rows.append(cur)
    rows = [r for r in rows if r]
    if len(rows) < 2:
        return None
    # 列起点：取每行里间隔 > 9pt 的词首，按 x 聚类，至少在一半的行出现
    starts = []
    for rc in rows:
        rc = sorted(rc, key=lambda c: (round(c['bl']), c['x0']))
        byline = {}
        for c in rc:
            byline.setdefault(round(c['bl'] / 3), []).append(c)
        for ln in byline.values():
            ln.sort(key=lambda c: c['x0'])
            prev = None
            for c in ln:
                if prev is None or c['x0'] - prev['x1'] > 9:
                    starts.append(c['x0'])
                prev = c
    starts.sort()
    cols = []
    for x in starts:
        if cols and x - cols[-1][-1] < 8:
            cols[-1].append(x)
        else:
            cols.append([x])
    need = max(2, len(rows) // 2)
    cols = [min(c) for c in cols if len(c) >= need]
    if len(cols) < 2 or len(cols) > 5:
        return None
    out = []
    for ri, rc in enumerate(rows):
        cells = [[] for _ in cols]
        for c in rc:
            i = max([k for k, x in enumerate(cols) if c['x0'] >= x - 3] or [0])
            cells[i].append(c)
        tds = []
        for cc in cells:
            if not cc:
                tds.append(''); continue
            ls = build_lines(cc, H)
            parts = [line_html(r) for r in ls]
            h = ''
            for t in parts:
                if h and not (is_cjk(h[-1:]) and is_cjk(t[:1])):
                    h += ' '
                h += t
            tds.append(h)
        tag = 'th' if ri == 0 else 'td'
        out.append('<tr>' + ''.join(f'<{tag}>{t}</{tag}>' for t in tds) + '</tr>')
    return '<table>' + ''.join(out) + '</table>'


def page_blocks(page, cfg, body):
    W, H = page.width, page.height
    lines = [r for r in build_lines(page.chars, H) if r['top'] > cfg['head'] - 6 and r['bottom'] < cfg['foot'] - 4]
    objs = graphics(page, cfg)
    L, R = cfg['L'], cfg['R']
    title = [r for r in lines if r['size'] >= 19]
    title_bottom = max([r['bottom'] for r in title], default=0)
    # 1) 大框：宽 > 300、高 > 18 的填充矩形或曲线
    panels = []
    for o in objs:
        if o['w'] > 300 and o['h'] > 18 and o['fill'] and o['top'] > title_bottom - 2:
            box = [o['x0'], o['top'], o['x1'], o['bottom']]
            if any(abs(p[0] - box[0]) < 3 and abs(p[1] - box[1]) < 3 and abs(p[3] - box[3]) < 3 for p in panels):
                continue
            panels.append(box)
    # 表格：多个横向条带（宽 > 300、高 < 30）上下相接 → 合并为一个区域
    regions = []  # (box, kind)
    bands = sorted([[o['x0'], o['top'], o['x1'], o['bottom']] for o in objs
                    if o['w'] > 300 and o['top'] > title_bottom - 2 and ((o['kind'] == 'rects' and o['h'] < 80) or o['h'] < 2.5)], key=lambda b: b[1])
    groups = []
    for b in bands:
        if groups and b[1] - groups[-1][3] < 60:
            n = groups[-1][4]; groups[-1] = union(groups[-1][:4], b) + [n + 1]
        else:
            groups.append(b + [1])
    tables = [g[:4] for g in groups if g[4] >= 3]
    # 大框分类
    rest_objs = [o for o in objs if not (o['w'] > 300 and o['h'] > 18 and o['fill']) and not (o['w'] > 300 and o['h'] < 2.5)
                 and not any(o['top'] >= t[1] - 2 and o['bottom'] <= t[3] + 2 and o['kind'] == 'rects' for t in tables)]
    for box in panels:
        if any(box[1] >= t[1] - 2 and box[3] <= t[3] + 2 for t in tables):
            continue
        inner_objs = [o for o in rest_objs if o['x0'] >= box[0] - 1 and o['x1'] <= box[2] + 1 and o['top'] >= box[1] - 1 and o['bottom'] <= box[3] + 1 and not (o['w'] < 4 and o['h'] > 10)]
        inner_lines = [r for r in lines if inside(r, box)]
        prose = [r for r in inner_lines if r['cjk'] >= 6 and not r['math']]
        txt = ''.join(r['text'] for r in inner_lines)
        is_callout = (len(inner_objs) == 0 and inner_lines and len(prose) >= max(1, 0.5 * len(inner_lines)) and not any(r['math'] for r in inner_lines)
                      and not re.match(r'^图\s*\d', inner_lines[0]['text'])
                      and len({round(r['x0']) for r in inner_lines if r['x0'] > box[0] + 4}) <= 3)
        # 两列以上同基线 → 表/图
        bls = {}
        for r in inner_lines:
            bls.setdefault(round(r['bl']), []).append(r)
        if any(len(v) >= 2 for v in bls.values()) and not all(r['cjk'] >= 6 for r in inner_lines):
            is_callout = False
        regions.append((box, 'call' if is_callout else 'fig'))
    for t in tables:
        if not any(overlap(t, b, -2) and k == 'fig' for b, k in regions):
            regions.append((t, 'table'))
    # 2) 自由图形：未落入任何区域的线和曲线，按距离聚类
    free = [o for o in rest_objs if not any(o['x0'] >= b[0] - 2 and o['x1'] <= b[2] + 2 and o['top'] >= b[1] - 2 and o['bottom'] <= b[3] + 2 for b, _ in regions)
            and o['top'] > title_bottom - 2]
    # 标题旁的竖条、小装饰去掉
    free = [o for o in free if not (o['w'] < 4 and o['h'] < 30 and o['x0'] < L + 3)]
    clusters = []
    for o in sorted(free, key=lambda o: o['top']):
        b = [o['x0'], o['top'], o['x1'], o['bottom']]
        hit = None
        for c in clusters:
            if overlap(c, b, 14):
                hit = c; break
        if hit:
            hit[:] = union(hit, b)
        else:
            clusters.append(b)
    changed = True
    while changed:
        changed = False
        for i in range(len(clusters)):
            for j in range(i + 1, len(clusters)):
                if overlap(clusters[i], clusters[j], 14):
                    clusters[i] = union(clusters[i], clusters[j]); clusters.pop(j); changed = True; break
            if changed: break
    for c in clusters:
        # 很短的横线（分数线）与数学行一起处理
        if c[2] - c[0] < 90 and c[3] - c[1] < 3:
            regions.append((c, 'mathbar'))
            continue
        if c[2] - c[0] < 8 and c[3] - c[1] < 8:
            continue
        regions.append((c, 'fig'))
    # 自由图形：把落在框内或贴边的非正文小字并进来
    final = []
    for box, kind in regions:
        if kind == 'fig':
            grow = True
            while grow:
                grow = False
                for r in lines:
                    if re.match(r'^(图|表)\s*\d', r['text']) and r['size'] < body - 0.5:
                        continue
                    near = overlap([r['x0'], r['top'], r['x1'], r['bottom']], box, 6)
                    if near and not inside(r, box) and (r['size'] < body - 0.6 or r['math'] or r['cjk'] < 6) and r['size'] < 19:
                        nb = union(box, [r['x0'], r['top'], r['x1'], r['bottom']])
                        if nb != box:
                            box = nb; grow = True
        final.append([box, kind])
    # 3) 数学行：不在区域内、没有或很少汉字、含数学字体或明显的式子 → 数学块
    def in_region(r):
        return any(inside(r, b, 2) for b, k in final if k in ('fig', 'table', 'call'))
    mathrows = []
    for r in lines:
        if in_region(r) or r['size'] >= 19:
            continue
        sym = re.search(r'[=⟶⇌→≈∑∫√]', r['text'])
        if (r['math'] and r['cjk'] <= 3 and (r['x0'] > L + 12 or sym)) or (r['math'] and r['cjk'] == 0) or (r['x0'] > L + 40 and sym and r['cjk'] <= 2):
            mathrows.append(r)
    mboxes = []
    for r in mathrows:
        b = [r['x0'], r['top'], r['x1'], r['bottom']]
        if mboxes and b[1] - mboxes[-1][3] < 9:
            mboxes[-1] = union(mboxes[-1], b)
        else:
            mboxes.append(b)
    for b in mboxes:
        for bx, k in final:
            if k == 'mathbar' and overlap(bx, b, 6):
                b[:] = union(b, bx)
        final.append([[b[0] - 4, b[1] - 1, b[2] + 4, b[3] + 1], 'math'])
    final = [x for x in final if x[1] != 'mathbar']
    # 4) 生成块：按纵向位置排序，区域内的行不再当正文
    blocks = []
    taken = set()
    for i, r in enumerate(lines):
        for b, k in final:
            if k in ('fig', 'table', 'math') and inside(r, b, 2):
                if not (re.match(r'^(图|表)\s*\d', r['text']) and k == 'fig' and r['top'] > b[3] - 16 and r['cjk'] > 4):
                    taken.add(i)
    items = []
    for b, k in final:
        if k in ('fig', 'table', 'math'):
            pad = 4
            blk = dict(t='img', k=k, box=[round(max(0, b[0] - pad), 1), round(max(0, b[1] - pad), 1), round(min(W, b[2] + pad), 1), round(min(H, b[3] + pad), 1)])
            if k == 'table' or (k == 'fig' and b[2] - b[0] > 300):
                th = table_html(page, b, objs)
                if th and (k == 'table' or not any(o['kind'] == 'curves' and o['w'] < 300 and o['x0'] >= b[0] and o['x1'] <= b[2] and o['top'] >= b[1] and o['bottom'] <= b[3] for o in objs)):
                    blk['table'] = th
            items.append((b[1], blk))
    callboxes = [b for b, k in final if k == 'call']
    for i, r in enumerate(lines):
        if i in taken:
            continue
        cb = next((b for b in callboxes if inside(r, b, 2)), None)
        items.append((r['top'], dict(t='line', r=r, call=cb)))
    items.sort(key=lambda x: x[0])
    # 合并行为段落
    out = []
    for _, it in items:
        if it['t'] == 'img':
            # 图里最后一行若是图注，单独放在图下
            out.append(it); continue
        r = it['r']; txt = r['text'].strip()
        h = line_html(r)
        if r['size'] >= 19 or (r['bold'] and len(txt) <= 34):
            h = re.sub(r'</?b>', '', h)
        if r['size'] >= 19:
            role = 'h1'
        elif it['call']:
            role = 'call'
        elif r['top'] < title_bottom and r['size'] < body - 1:
            role = 'kick'
        elif re.match(r'^(图|表)\s*\d', txt) and r['size'] < body - 0.5:
            role = 'cap'
        elif re.match(r'^(延伸阅读|相关页|目录\s*\[|目录\s*$)', txt) or (r['size'] < body - 1.2):
            role = 'meta'
        elif r['bold'] and len(txt) <= 34 and r['size'] >= body - 0.4:
            role = 'h2'
        else:
            role = 'p'
        prev = out[-1] if out else None
        joinable = (prev and prev.get('t') == role and role in ('p', 'call', 'cap', 'meta', 'h1')
                    and (role != 'call' or prev.get('box') == it['call'])
                    and r['top'] - prev['_bottom'] < 0.95 * r['size']
                    and not re.match(r'^(\d+[\.．](\s|[\u4e00-\u9fff])|[·・•]\S|\(\d\))', txt)
                    and not (prev['_lastch'] in '。！？：:' and prev['_last_x1'] < R - 1.2 * r['size'])
                    and prev['_last_x1'] > R - 7 * r['size'] if role != 'h1' else (prev and prev.get('t') == 'h1'))
        if joinable:
            a_, b_ = prev['_lastch'], txt[:1]
            sep = '' if (is_cjk(a_) and is_cjk(b_)) or b_ in '，。、）」：；,.)' or a_ in '（「(' else ' '
            prev['html'] += sep + h; prev['_bottom'] = r['bottom']; prev['_last_x1'] = r['x1']; prev['_lastch'] = txt[-1:]
        else:
            out.append(dict(t=role, html=h, box=it['call'], _bottom=r['bottom'], _last_x1=r['x1'], _lastch=txt[-1:]))
    for b in out:
        for k in ('_bottom', '_last_x1', '_lastch'):
            b.pop(k, None)
        if b.get('t') not in ('call', 'img'):
            b.pop('box', None)
    # 提示框：同一框内的行合成一个块，框内第一句的粗体前缀保留
    res = []
    for b in out:
        if b['t'] == 'call' and res and res[-1]['t'] == 'call' and res[-1].get('box') == b.get('box'):
            res[-1]['html'] += '<br>' + b['html']
        else:
            res.append(b)
    for b in res:
        if b['t'] != 'img':
            b.pop('box', None)
    return res


def body_size(pdf):
    from collections import Counter
    cnt = Counter()
    for p in pdf.pages[5:40]:
        for c in p.chars:
            cnt[round(c['size'], 1)] += 1
    return cnt.most_common(1)[0][0]


def run(key, pages=None, render=True):
    cfg = BOOKS[key]
    pdf = pdfplumber.open(cfg['file'])
    body = body_size(pdf)
    doc = pypdfium2.PdfDocument(cfg['file'])
    os.makedirs(f'out/{key}', exist_ok=True)
    result = []
    rng = pages or range(1, len(pdf.pages) + 1)
    for n in rng:
        page = pdf.pages[n - 1]
        try:
            blocks = page_blocks(page, cfg, body)
        except Exception as e:
            print('ERR', key, n, e); blocks = []
        result.append(dict(n=n, w=round(page.width, 1), h=round(page.height, 1), blocks=blocks))
        if render:
            img = doc[n - 1].render(scale=SCALE).to_pil().convert('RGB')
            img.save(f'out/{key}/p{n}.webp', 'WEBP', quality=72, method=4)
    if not pages:
        json.dump(dict(book=key, body=body, pages=result), open(f'out/{key}.json', 'w'), ensure_ascii=False)
    return result


if __name__ == '__main__':
    key = sys.argv[1]
    args = [a for a in sys.argv[2:] if not a.startswith('--')]
    pages = [int(x) for x in args[0].split(',')] if args else None
    res = run(key, pages, render='--norender' not in sys.argv)
    if pages:
        for p in res:
            print('=== page', p['n'])
            for b in p['blocks']:
                print(b['t'], b.get('k', ''), b.get('box', ''), (b.get('html') or '')[:160])
