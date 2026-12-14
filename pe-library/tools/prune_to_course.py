"""只保留学习路线用到的内容：书页数据、原页图片、晶圆研习小节；术语卡的出处页也只指向路线里的页。
在 build_data.py、build_course.py 之后运行。"""
import json
from pathlib import Path
APP = Path(__file__).resolve().parent.parent
D = APP / 'data'
course = json.load(open(D / 'course.json'))
items = [it for u in course['units'] for l in u['lessons'] for it in l['items']]
keep = {b: {it['n'] for it in items if it['s'] == b} for b in ('b1', 'b2', 'b3')}
removed_img = 0
for b, ns in keep.items():
    d = json.load(open(D / f'{b}.json'))
    d['pages'] = [p for p in d['pages'] if p['n'] in ns]
    json.dump(d, open(D / f'{b}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    for f in (APP / 'img' / b).glob('p*.webp'):
        if int(f.stem[1:]) not in ns:
            f.unlink(); removed_img += 1
pe_keep = {(it['c'], it['n']) for it in items if it['s'] == 'pe'}
pe = json.load(open(D / 'pe4.json'))
chaps = []
for g in pe.get('groups') or [dict(chaps=pe['chaps'])]:
    for c in g['chaps']:
        secs = [s for s in c['sections'] if (c['id'], s['page']) in pe_keep]
        if secs:
            chaps.append(dict(id=c['id'], name=c['name'], ja=c['ja'], sections=secs))
json.dump(dict(chaps=chaps), open(D / 'pe4.json', 'w'), ensure_ascii=False, separators=(',', ':'))
t = json.load(open(D / 'terms.json'))
for x in t['terms']:
    x['books'] = {b: (ns if b == 'pe' else [n for n in ns if n in keep[b]]) for b, ns in x['books'].items() if b == 'pe' or any(n in keep[b] for n in ns)}
    x['books'] = x['books'] or {'other': []}
json.dump(t, open(D / 'terms.json', 'w'), ensure_ascii=False, separators=(',', ':'))
(D / 'books.json').unlink(missing_ok=True)
print('书页', {b: len(v) for b, v in keep.items()}, '删除图片', removed_img, '晶圆研习章', len(chaps))
