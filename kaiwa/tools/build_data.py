"""从口语书 PDF 生成网站数据：python3 kaiwa/tools/build_data.py <PDF 路径>      需要 pip install pymupdf pillow
输出 kaiwa/data/{scenes,guide}.json 和 kaiwa/img，并更新 dict.json 的页码（辞典正文沿用，换版时先核对正文有没有改）。
书上读错的假名在 rubyfix.py 里更正。之后运行 readings.py 和 make_audio.py 补录音。"""
import pdf_lessons, pdf_guide
from pdf_lessons import *
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
pdf_lessons.main(); pdf_guide.guide_main()
import pymupdf
CH,SC,_=pickle.load(open('L.pkl','rb')); OV,PH,RV,rvnote=pickle.load(open('G.pkl','rb'))
O=json.load(open(ROOT/'data/dict.json',encoding='utf-8')); OFF=1206-O['entries'][0]['p']; D=pymupdf.open(PDF)
jnorm=lambda r: re.sub(r'\s','',strip(r))
S={}
for s in SC:
    ex=[x for g in s['ex'] for x in g[1]]; g=[]; i=0
    for (h,xs),u in zip(s['ex'],s['use']):
        assert h==u[0],(s['id'],h,u[0]); g.append(len(xs))
    assert len(s['ex'])==len(s['use']),s['id']
    e={k:s[k] for k in ('id','ch','lv','tag','t','sub','core','conn','use')}; e['p']=[s['p'][0],s['p'][-1]]; e['ex']=ex; e['g']=g
    e['err']=[[[a for a in x[0]],[re.sub(r'＝[^；]*',lambda m:strip(m[0]),a) for a in x[1]],x[2]] for x in s['err']]
    if 'say' in s: e['say']=s['say']
    if 'deep' in s: e['deep']={k:s['deep'][k] for k in('secs','pairs','q')}
    for k in ('lines','cmp','sw','fn','cut','full','note','alt','re','rel'): e[k]=s[k]
    S[s['id']]=e
def find(i,ja):
    s=S[i]; n=jnorm(ja)
    for k,x in enumerate(s['ex']):
        if jnorm(x[0])==n: return f't{i}|x{k}'
    if jnorm(s['alt'][0])==n: return f's{i}|a'
chs=[]; miss=[0,0]
for c in CH:
    x=dict(n=c['n'],t=c['t'],p=c['p'],intro=c['intro'],scenes=c['scenes'],ex=c['ex'],long=[l['id'] for l in c['long']])
    f=[]
    for ja,zh,i in c['fill']:
        k=find(i,ja); f.append([ja,zh,i]+([k] if k else [])); miss[0]+=not k
    x['fill']=f; b=[]
    for i,zh,ja in c['back']:
        k=find(i,ja); assert k,(i,ja); b.append([k,zh] if zh!= (S[i]['alt'][1] if k[0]=='s' else S[i]['ex'][int(k.split('x')[1])][1]) else [k])
    x['back']=b; x['fp'],x['bp']=c['fp'],c['bp']
    if 'words' in c: x['words'],x['wp']=c['words'],c['wp']
    chs.append(x)
print('填空需单独录',miss[0],'回译译文与例句不同',sum(len(b)>1 for c in chs for b in c['back']))
for c in CH:       # 篇目录核对
    for i,star,sub,t,pg in c['toc']:
        if i.isdigit(): assert S[i]['sub']==sub and S[i]['t']==t and S[i]['p'][0]==pg and star==(S[i]['lv']==2),(i,sub)
longs=[dict(id=l['id'],t=l['t'],p=l['p'],intro=l['intro'],lines=l['lines'],tip=l['tip'],q=l['q']) for c in CH for l in c['long']]
# 学习路线、按用途找课
ids=lambda n: [q.t.strip() for q in P[n] if re.fullmatch(r'\s*\d{3}\s*',q.t)]
route=ids(5); assert route==[s['id'] for s in SC if s['lv']==2] and len(route)==64
use=[]
for n in (6,7):
    for l in lines(n)[2 if n==6 else 0:]:
        a=[q.t.strip() for q in l.s if re.fullmatch(r'\s*\d{3}\s*',q.t)]
        if a: use[-1][1]+=a
        else: use.append([l.t(),[]])
        for x,y in zip(l.s,l.s[1:]):
            if re.fullmatch(r'\s*\d{3}\s*',x.t): assert y.t.strip()[:3]==S[x.t.strip()]['sub'][:3],(x,y)
assert all(b for a,b in use)
def bandpage(n):
    p=Pg(n); o=[]
    while p.peek(): 
        b,h=p.band(); ls=p.take(notband); o.append([b,join([l.t() for l in ls])])
    return dict(t=p.head.t(),p=n,b=o)
front=dict(use=bandpage(3),about=bandpage(4))
front['about']['b']=[[a,b.replace('conversation/cejc. html ','conversation/cejc.html').replace('cejc.html','cejc.html ').replace('  ',' ')] for a,b in front['about']['b']]
# 语音篇：章
chap=[('01','元音弱化与无声化',30,40),('02','连读与语流分组',41,51),('03','缩约',52,59),('04','元音融合',60,64),('05','拨音化',65,69),('06','促音与促音化',70,79),('07','脱落与缩短',80,84),('08','省略',85,86),('09','语调与停顿',87,91),('+','综合听辨',92,99)]
sub={'01':'「好き」里的 う 为什么听不清','02':'一整句连起来，怎样找词界','03':'てる、とく、ちゃう、りゃ、んとこ','04':'たけえ、わりい、知らねえ','05':'何してんの、分かんない、触んな','06':'分清「着いたら」和「行ったら」','07':'すいません、やっぱ、ほんと、行こ','08':'句子停在 けど、て、ちょっと','09':'じゃない、はい、うん 的升降','+':'八个情境，从还原到接话'}
t8=' '.join(l.t() for l in lines(8)); 
for k,v in sub.items(): assert v.replace(' ','') in t8.replace(' ',''),v
sym=[['h','三种写法，三个用途'],['t',[]],['h','常用符号'],['t',[]],['h','一次只解决一个问题'],['p','']]
seg=lines(28); cur=None; A=[]; B_=[]; C=[]; I=[]
for l in seg[2:]:
    t=l.t()
    if '三种写法' in t: cur=A; continue
    if '常用符号' in t: cur=B_; continue
    if '一次只解决' in t: cur=C; continue
    if l.y>750: continue
    if cur is None: I.append(t)
    elif cur is C: C.append(t)
    else:
        xs=(45,134,250) if cur is A else (47,175); cur.append([clean(''.join(q.t for q in l.s if a-3<=q.x<b)).replace('   ','　') for a,b in zip(xs,xs[1:]+(999,))])
symbols=dict(id='sym',t='先认声音，再看记号',p=28,b=[['p',join(I)],['h','三种写法，三个用途'],['t',[['写法','例','用途']]+A],['h','常用符号（国际音标为教学用的简化标音）'],['t',[['符号','说明']]+B_],['h','一次只解决一个问题'],['p',join(C)]])
links=[(l['from'],l['uri']) for l in D[99].get_links() if l.get('uri')]
res=[]; L100=lines(100); i=2; intro=[]
uri=lambda y: next((u for r,u in links if r.y0-14<=y<=r.y1+6),None)
b=[]; 
for l in L100[2:]:
    y=l.y; t=l.t().replace('↗','').replace('打开','').strip()
    if not t: continue
    if l.s[0].z==11.6 and l.f=='B' and 48<l.x<50 and y!=207: b.append(['h',t.replace('发音机制与辨听',''),uri(y) if y>470 else None]); continue
    if re.match(r'\d\.\d+\.\d',t): b.append(['a',t,uri(y)]); continue
    if t.startswith('P.') : b[-1].append(t); continue
    if 664<y<690: b.append(['a',t,uri(y+0)]); continue
    if b and b[-1][0]=='p': b[-1][1]=join([b[-1][1],t])
    else: b.append(['p',t])
for x in b:
    if x[0]=='h' and '核对依据' in x[1]: x[2]=None
    if x[0]=='a': x[1]=re.sub(r'^(\d\.\d+\.\d)',r'\1 ',x[1])
books=dict(t='去听真实的声音',p=100,b=b)
# 图：五页示意图裁成图片
os.makedirs(ROOT/'img',exist_ok=True)
from PIL import Image
for e in PH:
    if 'img' in e:
        y0,y1=e.pop('img'); r=pymupdf.Rect(36,y0,559,y1); px=D[e['p']-1].get_pixmap(clip=r,dpi=170); im=Image.frombytes('RGB',(px.width,px.height),px.samples); im.save(ROOT/f"img/p{e['p']}.webp",quality=88); e['im']=[px.width,px.height]
for o in OV:
    if o['id']=='15':
        for x in o['b']:
            if x[0]=='p': x[1]=x[1].replace('本书暂时没有录音，假名注音只管读音，不管音调；','录音是合成语音，音调只供参考；')
assert '录音是合成语音' in json.dumps(OV,ensure_ascii=False)
guide=dict(ov=OV,ph=PH,chap=[[a,b,sub[a],c,d] for a,b,c,d in chap],sym=symbols,res=books,rv=RV,rvn=rvnote,use=use)
# 书页 -> 页面
pg=[[o['p'],'/o/'+o['id']] for o in OV]+[[28,'/p/sym']]+[[e['p'],f"/p/{e['p']}"] for e in PH]+[[100,'/p/res'],[101,'/p/rv']]+[[s['p'][0],'/s/'+i] for i,s in S.items()]+[[c['p'],f"/c/{c['n']}"] for c in chs]+[[l['p'],'/t/'+l['id']] for l in longs]+[[c['fp'],f"/f/{c['n']}"] for c in chs]+[[c['bp'],f"/x/{c['n']}"] for c in chs]+[[chs[20]['wp'],'/w']]
guide['pg']=sorted(pg)
for e in O['entries']:
    e['p']+=OFF
    for v in e.get('sub',[]): v['p']+=OFF
for f in O['focus']: f[2]+=OFF
for g in O['compare']: g['p']+=OFF
import rubyfix
LOG=[]
def fixu(o,name):
    u=[]; o=rubyfix.walk(o,u); LOG.extend((name,*x) for x in u); return o
S={i:fixu(s,f'课{i} p{s["p"][0]}–{s["p"][1]}') for i,s in S.items()}; longs=[fixu(l,f'长{l["id"]} p{l["p"]}') for l in longs]; chs=[fixu(c,f'篇{c["n"]} 练习 p{c["fp"]}') for c in chs]
print('更正假名',len(LOG),'处')
dump=lambda n,o: (ROOT/f'data/{n}.json').write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
old=json.loads((ROOT/'data/scenes.json').read_text(encoding='utf-8'))
dump('scenes',dict(**{k:old[k] for k in ('size','rev') if k in old},v=4.2,chapters=chs,scenes=list(S.values()),long=longs,front=front)); dump('guide',guide); dump('dict',O)
