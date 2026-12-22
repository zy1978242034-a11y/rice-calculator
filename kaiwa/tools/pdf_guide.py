"""解析总论（第 9–25 页）、语音篇（第 29–99 页）和反查表。"""
from pdf_lessons import *
import pymupdf
D=pymupdf.open(PDF)
def T(segs): return clean(''.join(q.t for q in segs))
def cols(l,xs):
    o=[[] for _ in xs]
    for q in l.s: o[max(i for i,x in enumerate(xs) if q.x>=x-3)].append(q)
    return [T(c) for c in o]
def table(p,hd):
    xs=[q.x for q in hd.s]; rows=[[T([q]) for q in hd.s]]; last=hd.y
    if xs[0]>60: xs.insert(0,46); rows[0].insert(0,'')
    while p.peek() and not isband(p.peek()) and p.peek().x>44 and p.peek().z<11.2 and not(p.peek().f=='B' and all(q.f=='B' and q.z==10.2 for q in p.peek().s)):
        l=p.next(); c=cols(l,xs)
        if l.y-last<18.5: rows[-1]=[join([a,b]) if a and b else a or b for a,b in zip(rows[-1],c)]
        else: rows.append(c)
        last=l.y
    return ['t',rows]
def overview(n):
    p=Pg(n); m=re.match(r'总论 (\d+) / (.*)',p.k); o=dict(id=m[1],k=m[2],t=p.head.t(),p=n,b=[]); B=o['b']
    while p.peek():
        l=p.peek()
        if isband(l) or (l.f=='B' and l.s[0].z==12.2 and 47<=l.x<=49):
            p.next(); B.append(['h',T(l.s)]); continue
        if len(l.s)>1 and all(q.f=='B' and q.z==10.2 for q in l.s): p.next(); B.append(table(p,l)); continue
        if re.match(r'\d{3}$',l.s[0].t.strip()) and l.s[0].c==RED:
            ids=[]
            for x in p.take(lambda l:re.match(r'\d{3}$',l.s[0].t.strip())): ids+=[q.t.strip() for q in x.s if re.match(r'\d{3}$',q.t.strip())]
            B.append(['ls',ids]); continue
        if '↗' in l.s[-1].t and l.x>44: p.next(); B.append(['go',T(l.s[:-1]),int(re.search(r'\d+',l.s[-1].t)[0])]); continue
        if '↗' in l.s[0].t: p.next(); x=p.next(); B.append(['go',T(x.s),int(re.search(r'\d+',l.s[0].t)[0])]); continue
        if l.s[0].t.strip()=='·':
            B.append(['li',bullets([p.next()]+p.take(lambda l:l.s[0].t.strip()=='·' or 51<l.x<54))]); continue
        if n==23 and l.x>44:      # 语音篇十二周安排
            B.append(['h','　'.join(q.t.strip() for q in p.next().s)]); rows=[]
            for x in p.take(lambda l:l.x>44): rows.append([T([q for q in x.s if q.x<80]),T([q for q in x.s if 80<=q.x<450]),T([q for q in x.s if q.x>=450])])
            B.append(['t',[['周','内容','页']]+rows]); continue
        ls=p.take(lambda l:l.x<44 and not isband(l) and l.s[0].t.strip()!='·' and not l.s[0].t.strip().isdigit())
        if not ls: raise SystemExit(l)
        ps=[[ls[0]]]
        for a,b in zip(ls,ls[1:]):
            if b.y-a.y>20.5: ps.append([])
            ps[-1].append(b)
        B+= [['p',join([x.t() for x in q])] for q in ps]
    return o
def figure(n,y0,y1):
    """两行色块：返回 [[行名, [[文字, 宽度, 颜色]...]]...]"""
    rc=[(d['rect'],d.get('fill')) for d in D[n-1].get_drawings() if d.get('fill') and y0<d['rect'].y0<y1 and 12<d['rect'].height<60 and d['rect'].width<500]
    rows=[]
    for l in lines(n):
        if not y0<l.y<y1: continue
        lab=T([q for q in l.s if q.x<80 and q.z<11.5 or q.z<10.4]); cells=[]
        for q in l.s:
            if q.x<80 and q.z<11.5 or q.z<10.4: continue
            r=[a for a,f in rc if a.x0-1<=(q.x+q.x1)/2<=a.x1+1 and a.y0<l.y<a.y1+2]
            if not r: return None
            r=min(r,key=lambda a:a.width); c={'142e45':'','a75020':'o','ffffff':'d','006b65':'g'}[q.c]
            if cells and cells[-1][3]==r.x0: cells[-1][0]+=q.t
            else: cells.append([q.t,round(r.width),c,r.x0])
        rows.append([lab,[[clean(a),b,c] for a,b,c,_ in cells]])
    return rows
def phon(n):
    p=Pg(n); hd=clean(''.join(q.t for q in p.L[0].s if q.f!='B' or q.x<400)); g=re.search(r'相关页 P\.(\d+)',p.k)
    e=dict(p=n,k=hd,t=p.head.t()); 
    if g: e['go']=int(g[1])
    kana=lambda l:l.s[0].z==10.0 and 53<l.x<55
    sub=lambda l:l.s[0].z==11.6 and l.f=='B' and 48<l.x<50
    qb=lambda l:'遮住下方' in l.t()
    e['in']=p.para(lambda l:l.s[0].z>=12 and l.x<44 and not kana(l))
    if kana(p.peek()):
        e['h']=[p.next().t(),'']; e['h'][1]=''.join(l.t() for l in p.take(lambda l:l.s[0].z==17.0)); e['h'].append(p.para(lambda l:l.s[0].z==11.4))
        e['bd']=p.para(lambda l:12<l.s[0].z<12.5 and l.x<44)
    y0=p.L[p.i-1].y+12; k=p.i
    while not sub(p.peek()): p.next()
    y1=p.peek().y-14
    if p.i>k:
        f=figure(n,y0,y1+6)
        if f is None or n in(46,71,87,88,89): e['img']=[y0,y1+2]
        else: e['fig']=f
    b=p.next(); e['tt']=[clean(b.s[0].t),T(b.s[1:])]; rows=[]; body=p.take(lambda l:l.x>=44 and not qb(l) and l.z<11.6)
    x2=min(q.x for l in body for q in l.s if q.z==10.6 and q.x>200)
    segs=[q for l in body for q in l.s]; lab=[q for q in segs if q.x<49 and q.f in 'BK' and q.z>=10.7]
    # 折行的标签/例子按最近的行归属
    x1=min(q.x for q in segs if q.z==11.4); ys=[q.y for q in lab]; rows=[[[],[],[]] for _ in ys]
    for q in segs:
        i=min(range(len(ys)),key=lambda i:abs(ys[i]-q.y)); rows[i][0 if q.x<x1-3 else 1 if q.x<x2-3 else 2].append(q)
    e['r']=[[T(r[0]),''.join(q.t for q in r[1]).replace('  ',' ').strip(),join_lines(r[2])] for r in rows]
    e['ft']=p.para(lambda l:l.x<44 and l.s[0].z==12.0)
    l=p.next(); assert qb(l),l; e['q']=p.para(lambda l:l.s[0].z==11.7 or l.x>50 and l.s[0].z>11.6 )
    l=p.next(); assert l.s[0].t.strip()=='参考',l; e['a']=join([T(l.s[1:])]+[x.t() for x in p.take(lambda l:1)])
    return e
def join_lines(segs):
    o={}
    for q in segs: o.setdefault(next((y for y in o if abs(y-q.y)<3),q.y),[]).append(q)
    return join([T(o[y]) for y in sorted(o)])
def back3(ns):
    o=[]; note=''
    for n in ns:
        p=Pg(n); xs=[q.x for q in p.next().s]
        while p.peek():
            l=p.next()
            if l.x<44: note=join([note,l.t()])
            else: o.append(cols(l,xs))
    return o,note
def guide_main():
    OV=[overview(n) for n in range(9,26)]
    PH=[phon(n) for n in range(29,100)]
    RV,note=back3([101,102,103]); print(len(RV),note)
    pickle.dump((OV,PH,RV,note),open('G.pkl','wb'))
