"""解析课程页（第 104–1189 页）：理论、深入、例句、对话、解析、长对话、填空、回译、词表。遇到没见过的版式直接报错，不会悄悄漏内容。"""
import re, json, pickle, os, collections, sys, tempfile
from pdf_base import Doc
PDF=os.path.abspath(sys.argv[1]); os.chdir(tempfile.mkdtemp(prefix="kaiwa-"))
if True:
    d=Doc(PDF); P={n:d.page(n) for n in range(1,1190)}; print('注音问题',d.bad); pickle.dump(P,open('P.pkl','wb'))
P=pickle.load(open('P.pkl','rb'))
RED,GRN,WHT='a75020','006b65','ffffff'
used=collections.Counter()
class L:                         # 一行
    def __init__(s,n,segs): s.n,s.s,s.y=n,segs,segs[0].y
    x=property(lambda s:s.s[0].x); z=property(lambda s:s.s[-1].z); c=property(lambda s:s.s[0].c); f=property(lambda s:s.s[0].f)
    def t(s): return clean(''.join(q.t for q in s.s))
    def __repr__(s): return f'p{s.n} y{s.y} '+' '.join(f'«{q.x:.0f} {q.f}{q.z} {q.c}»{q.t}' for q in s.s)
def clean(t): return re.sub(r'[ \u3000]*\u3000[ \u3000]*','　',re.sub(r' +',' ',t)).strip(' ')
def lines(n):
    o=[]
    for q in P[n]:
        if o and q.y-o[-1][0].y<3.2: o[-1].append(q)
        else: o.append([q])
    return [L(n,sorted(a,key=lambda q:q.x)) for a in o]
def join(ts):
    o=''
    for t in ts: o+=(' ' if o and re.match(r'[A-Za-z0-9\[]',t) and re.search(r'[A-Za-z0-9,.\]]$',o) and not t.startswith('[') else '')+t
    return clean(o)
def rich(segs): return clean(''.join('{'+q.t+'}' if q.f=='K' and q.c==RED else q.t for q in segs)).replace('}{','')
strip=lambda r: re.sub(r'\[([^|\]]+)\|[^\]]+\]',r'\1',r).replace('{','').replace('}','')
class Pg:
    def __init__(s,n): s.n=n; s.L=lines(n); s.i=0; s.k=s.next().t(); s.head=s.next()
    def peek(s): return s.L[s.i] if s.i<len(s.L) else None
    def next(s):
        if s.i>=len(s.L): raise SystemExit(f'p{s.n} 提前结束')
        s.i+=1; return s.L[s.i-1]
    def need(s,ok,m=''):
        if not ok: raise SystemExit(f'p{s.n} 版式不符 {m}: {s.L[s.i-1]}  下一行 {s.peek()}')
    def take(s,f):
        o=[]
        while s.peek() and f(s.peek()): o.append(s.next())
        return o
    def para(s,f): return join([l.t() for l in s.take(f)])
    def band(s):
        l=s.next(); s.need(isband(l),'小标题'); return l.s[0].t.strip(), clean(''.join(q.t for q in l.s[1:]))
    def end(s): s.need(s.peek() is None,'有剩余')
isband=lambda l: l.f=='B' and l.s[0].z==12.2 and l.c==GRN and 47<=l.x<=49
notband=lambda l: not isband(l)
def bullets(ls):
    o=[]
    for l in ls:
        if l.s[0].t.strip()=='·': o.append(clean(''.join(q.t for q in l.s[1:])))
        else: o[-1]=join([o[-1],l.t()])
    return o
page2les={}
def theory(n):
    p=Pg(n); m=re.match(r'第 (\d+) 课 / 先学理论 · (★ 必学|选学|查阅) · (\S+)$',p.k); p.need(m,p.k)
    e=dict(id=m[1],lv={'★ 必学':2,'选学':1,'查阅':0}[m[2]],tag=m[3],p=[n]); e['sub'],e['t']=clean(''.join(q.t for q in p.head.s if q.z==20)),clean(''.join(q.t for q in p.head.s if q.z<20))
    e['core']=p.para(notband)
    while p.peek():
        b,h=p.band(); ls=p.take(notband)
        if b=='怎么接': e['conn']=bullets(ls)
        elif b=='怎么用':
            u=[]
            for l in ls:
                if l.c==WHT: u.append([clean(''.join(q.t for q in l.s[1:])),''])
                else: u[-1][1]=join([u[-1][1],l.t()])
            e['use']=u
        elif b=='容易出错':
            u=[]; w=9
            for l in ls:
                a=l.s[0].t.strip()
                if a=='✕': u.append([[clean(''.join(q.t for q in l.s[1:]))],[], '']); w=0
                elif a=='○':
                    if not u or w==2: u.append([[],[],'']); print('只有○',n,l.t())
                    u[-1][1].append(clean(''.join(q.t for q in l.s[1:]))); w=1
                elif l.z<12.2: u[-1][2]=join([u[-1][2],l.t()]); w=2
                else: p.need(w<2,'错例'); u[-1][w][-1]=join([u[-1][w][-1],l.t()])
            e['err']=u
        elif b=='说出口的时候': e['say']=join([l.t() for l in ls])
        else: p.need(0,b)
    return e
def deep(n):
    p=Pg(n); e=dict(p=n,secs=[],pairs=[],q=[]); ans=[]
    while p.peek() and p.peek().z!=10.6 or (p.peek() and isband(p.peek())):
        l=p.peek()
        if isband(l):
            b,h=p.band(); ls=p.take(lambda l:not isband(l) and not (l.s[0].z==10.6))
            if b=='最小对比':
                # 左右两栏；日文行后面跟中文行，两栏各自折行
                cols=[[],[]]
                for l in ls:
                    for q in l.s: cols[0 if q.x<290 else 1].append((l.y,q))
                rows=[[],[]]
                for c in (0,1):
                    for y,q in cols[c]:
                        jp=q.z>12
                        if jp and (not rows[c] or rows[c][-1][1]): rows[c].append([[],[]])
                        rows[c][-1][0 if jp else 1].append((y,q))
                g=lambda a: clean(''.join(q.t for _,q in sorted(a,key=lambda v:(v[0],v[1].x))))
                p.need(len(rows[0])==len(rows[1]),'对比栏')
                for a,b2 in zip(*rows): e['pairs'].append([g(a[0]),g(a[1]),g(b2[0]),g(b2[1])])
            elif b=='自测':
                for l in ls:
                    t=l.t()
                    if re.match(r'\d\.',t): e['q'].append(re.sub(r'^\d\. ?','',t))
                    else: e['q'][-1]=join([e['q'][-1],t])
            else: p.need(0,b)
        else:
            p.next(); p.need(l.f in 'BK' and l.z==13.2,'小节'); h=l.t()
            ps=[]; e['secs'].append([h,p.para(lambda l:12<=l.z<12.4 and not isband(l) and l.s[0].f in 'CJ')])
    for l in p.take(lambda l:1):
        t=l.t(); m=re.match(r'答 (\d) ?(.*)',t)
        if m: ans.append(m[2])
        else: ans[-1]=join([ans[-1],t])
    p.need(len(ans)==len(e['q'])>0,'自测答案'); e['q']=[list(x) for x in zip(e['q'],ans)]; return e
def example(n):
    p=Pg(n); g=[]
    while p.peek():
        l=p.next()
        if l.c==WHT: g.append([clean(''.join(q.t for q in l.s[1:])),[]]); continue
        p.need(l.s[0].z==8.8 and re.match(r'\d\d$',l.s[0].t.strip()),'例句号')
        j=[rich(l.s[1:])]+[rich(x.s) for x in p.take(lambda l:l.s[0].z==14.6)]
        z=p.para(lambda l:11.4<=l.s[0].z<=11.7 and l.x>50); g[-1][1].append([''.join(j).replace('}{',''),z]); assert int(l.s[0].t)==sum(len(x[1]) for x in g)
    assert sum(len(x[1]) for x in g)==12,n
    return g
def dialog(n,e):
    p=Pg(n); s=e['lines']=[]
    while not isband(p.peek()):
        l=p.next(); p.need(l.s[0].z==10.5 and l.s[0].t.strip() in 'ABC','说话人')
        s.append([l.s[0].t.strip(),clean(''.join(q.t for q in l.s[1:]))+''.join(x.t() for x in p.take(lambda l:l.s[0].z==16.0))])
    b,_=p.band(); assert b=='并排听'; e['cmp']=[]
    for l in p.take(notband):
        j=clean(''.join(q.t for q in l.s if q.z==13.8)); z=clean(''.join(q.t for q in l.s if q.z<13))
        assert len(j)+len(z)
        if j and z: e['cmp'].append([j,z])
        elif z: e['cmp'][-1][1]=join([e['cmp'][-1][1],z])
        elif len(j): e['cmp'][-1][0]+=j if e['cmp'] else 0
    b,_=p.band(); assert b=='临场改说'; e['sw']=join([l.t() for l in p.take(lambda l:1)])
def answer(n,e):
    p=Pg(n); i=0
    while not isband(p.peek()):
        l=p.next(); p.need(l.s[0].t.strip()==e['lines'][i][0],'译文人'); e['lines'][i].append(join([clean(''.join(q.t for q in l.s[1:]))]+[x.t() for x in p.take(lambda l:l.s[0].z==12.8)])); i+=1
    assert i==len(e['lines'])
    b,h=p.band(); assert b=='听辨'; e['fn']=int(re.match(r'第 (\d+) 句',h)[1])
    j=lambda z,c=None: ''.join(x.t() for x in p.take(lambda l:l.s[0].z==z and (c is None or l.c==c)))
    e['cut']=j(15.0); e['full']=j(13.8,GRN); e['note']=p.para(notband)
    b,_=p.band(); assert b=='另一种表达',b; e['alt']=[j(14.0),p.para(notband)]
    b,_=p.band(); assert b=='临场改说'; e['re']=[]
    while not isband(p.peek()):
        l=p.next(); p.need(l.s[0].z==10.0,'改说'); e['re'].append([l.s[0].t.strip(),clean(''.join(q.t for q in l.s[1:]))+j(13.8),p.para(lambda l:l.s[0].z==11.8)])
    b,_=p.band(); assert b=='继续查'; e['rel']=[]; e['relp']=[]
    for l in p.take(lambda l:1): e['rel'].append(l.s[0].t.strip()); e['relp'].append(int(l.s[-1].t))
def long1(n):
    p=Pg(n); m=re.match(r'第 (\d+) 篇 / 长对话(.) · (\d+) 句',p.k); e=dict(id=f"{m[1]}-{'一二'.index(m[2])+1}",t=p.head.t(),p=n,intro=p.para(lambda l:l.s[0].z==11.6),lines=[])
    while p.peek():
        l=p.next(); p.need(l.s[0].z==8.0,'句号'); assert int(l.s[0].t)==len(e['lines'])+1
        e['lines'].append([l.s[1].t.strip(),clean(''.join(q.t for q in l.s[2:]))+''.join(x.t() for x in p.take(lambda l:l.s[0].z>10 and l.x>100))])
    assert len(e['lines'])==int(m[3]),n
    p=Pg(n+1); assert p.head.t()==e['t']+' 译文' or strip(p.head.t()).startswith(strip(e['t'])),(p.head.t(),e['t'])
    num=lambda ls: numbered(ls)
    b,_=p.band(); assert b=='听懂了吗'; q=numbered(p.take(notband))
    b,_=p.band(); assert b=='译文'; i=0
    for l in p.take(notband):
        if l.s[0].z==8.0: assert int(l.s[0].t)==i+1 and l.s[1].t.strip()==e['lines'][i][0]; e['lines'][i].append(clean(''.join(q.t for q in l.s[2:]))); i+=1
        else: e['lines'][i-1][2]=join([e['lines'][i-1][2],l.t()])
    assert i==len(e['lines'])
    b,_=p.band(); assert b=='要点'; e['tip']=p.para(notband)
    b,_=p.band(); assert b=='答案'; a=numbered(p.take(lambda l:1)); assert len(a)==len(q); e['q']=[list(x) for x in zip(q,a)]; return e
def numbered(ls):
    o=[]
    for l in ls:
        t=l.t()
        if re.match(r'\d\.',t) and l.x<45: o.append(re.sub(r'^\d\. ?','',t))
        else: o[-1]=join([o[-1],t])
    return o
def fill(n):
    p=Pg(n); zh=[]; q=[]
    while p.peek():
        l=p.next()
        if l.s[0].z==9.0 and l.s[0].t.strip().isdigit(): assert int(l.s[0].t)==len(zh)+1; zh.append(''); q.append([]); 
        zh[-1]=join([zh[-1],clean(''.join(x.t for x in l.s if x.x>330 and x.z<12.5))]); q[-1]+=[strip(x.t) for x in l.s if x.z==13.0]
    p=Pg(n+1); o=[]
    while p.peek():
        l=p.next()
        if l.s[0].z==9.0 and l.s[0].t.strip().isdigit():
            assert int(l.s[0].t)==len(o)+1,(n,l)
            o.append(['',zh[len(o)],'']); 
        for x in l.s:
            if x.z==9.0 and re.match(r'\d{3}$',x.t.strip()): o[-1][2]=x.t.strip()
        o[-1][0]=(o[-1][0]+rich([x for x in l.s if x.z==12.6])).replace('}{','')
    assert len(o)==20==len(zh),(n,len(o),len(zh))
    for a,b in zip(o,q):
        a[0]=clean(a[0]); r=re.sub(r'\[([^|\]]+)\|[^\]]+\]',r'\1',a[0]); w=re.sub(r'\{[^}]*\}','',r).replace(' ','')
        if w!=''.join(b).replace(' ',''): print('填空题面与答案不同',n,r,'|',''.join(b))
        assert '{' in a[0] and a[2] and a[1],(n,a)
    return o
def back(n):
    def rd(n,ja):
        p=Pg(n); o={}; cur=None
        while p.peek():
            l=p.next(); seg=l.s; m=re.match(r'(\d{3})\b',seg[0].t)
            if m and seg[0].z in (9.6,9.0):
                cur=o.setdefault(m[1],[]); seg=seg if ja else []
            if ja: seg=[q for q in seg if q.x>=160]
            if not seg: continue
            if seg[0].t.strip() in ('①','②','③'): cur.append(''); seg=seg[1:]
            cur[-1]=join([cur[-1],clean(''.join(q.t for q in seg if not ja or q.x>=160))])
        return o
    a,b=rd(n,0),rd(n+1,1); assert a.keys()==b.keys(),(n,a.keys(),b.keys())
    for i in a:
        if len(a[i])!=len(b[i]): print(n,i,a[i],b[i]); [print(l) for l in lines(n+1) if 0]
    return [[i,z,j] for i in a for z,j in zip(a[i],b[i])]
def chapter(n):
    p=Pg(n); m=re.match(r'第 (\d+) 篇 / 10 课',p.k); c=dict(n=int(m[1]),t=p.head.t(),p=n,intro=p.para(lambda l:l.s[0].z==12.0 and l.x>50),toc=[])
    for l in p.take(notband):
        a=l.s[0].t.strip(); star=any('★' in q.t for q in l.s); c['toc'].append([a,star,clean(''.join(q.t for q in l.s if q.z==12.0)),clean(''.join(q.t for q in l.s if q.z==10.4)),int(l.s[-1].t)])
    b,_=p.band(); c['ex']=p.para(lambda l:l.s[0].z==11.6); c['more']=[l.t() for l in p.take(lambda l:1)]; return c
def words(n):
    out=[]; 
    for m in (n,n+1):
        ls=lines(m) if m!=n else lines(m)[2:]
        i=0
        while i<len(ls):
            l=ls[i]; i+=1
            if isband(l): out.append([l.t(),[]]); continue
            if l.s[0].f!='K' and not any(q.f=='K' for q in l.s): note=l.t(); assert m==n+1 and i==len(ls),l; out.append(note); continue
            for a,b in ((0,300),(300,900)):
                w=''.join(q.t for q in l.s if q.f=='K' and a<=q.x<b); z=''.join(q.t for q in l.s if q.f!='K' and a<=q.x<b)
                if w: 
                    k=''.join(q.t for q in ls[i].s if q.z==8.6 and a<=q.x<b) if i<len(ls) and ls[i].s[0].z==8.6 else ''
                    if not out: raise SystemExit(l)
                    out[-1][1].append([w.strip(),k.strip(),clean(z)])
            if i<len(ls) and ls[i].s[0].z==8.6: i+=1
    return out
def main():
    global CH,SC
    CH,SC=[],[]; extra=[]
    n=104
    while n<=1189:
        k=lines(n)[0].t()
        if re.match(r'第 \d+ 篇 / 10 课',k): c=chapter(n); c.update(scenes=[],long=[]); CH.append(c); n+=1
        elif '先学理论' in k: e=theory(n); e['ch']=c['n']; c['scenes'].append(e['id']); SC.append(e); n+=1
        elif '深入' in k and '课' in k and '难点' in k: e['deep']=deep(n); e['p'].append(n); n+=1
        elif '对应例句' in k: e['ex']=example(n); e['p'].append(n); n+=1
        elif '放进对话' in k: dialog(n,e); e['p'].append(n); n+=1
        elif '核对意思' in k: answer(n,e); e['p'].append(n); n+=1
        elif '长对话' in k: c['long'].append(long1(n)); n+=2
        elif '先判断该用哪个表达' in k: c['fill']=fill(n); c['fp']=n; n+=2
        elif '先把中文说成日语' in k: c['back']=back(n); c['bp']=n; n+=2
        elif '先认词' in k: c['words']=words(n); c['wp']=n; n+=2
        else: extra.append(n); print('其他版式',n,k); n+=1
    print(len(CH),len(SC),[len(c['scenes']) for c in CH],'长对话',sum(len(c['long']) for c in CH),'深入',sum('deep' in s for s in SC),'档',collections.Counter(s['lv'] for s in SC))
    pickle.dump((CH,SC,extra),open('L.pkl','wb'))

if __name__=="__main__": main()
