"""Daily public metadata collector. Never copies video, credentials, comments or learning data."""
import datetime as dt,json,os,re,urllib.request as http, urllib.parse as url,xml.etree.ElementTree as xml
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from itertools import combinations
p=Path('feed.json')
feed=json.loads(p.read_text()) if p.exists() else {'days':{},'pool':[],'seen':[]}
today=(dt.datetime.now(dt.timezone(dt.timedelta(hours=9)))+dt.timedelta(minutes=23)).date()
date=today.isoformat()
base=json.loads(Path('sources.json').read_text())
seen=set(feed['seen'])|{x['id'] for day in base for x in day}
channels={'UCuTAXTexrhetbOe3zgskJBQ':'新闻','UCGCZAYq5Xxojl_tSXcVJhiQ':'新闻','UCaak9sggUeIBPOd8iK_BXcQ':'文化','UCpOjLndjOqMoffA-fr8cbKA':'综艺','UCZf__ehlCEBPop-_sldpBUQ':'日常','UC8pMBOI9vXf6fIM670vdIPw':'日常','UCFTVNLC7ysej-sD5lkLqNGA':'文化'}
def get(link):
    return http.urlopen(link,timeout=16).read(3000000)
def youtube(ch):
    try:
        root=xml.fromstring(get('https://www.youtube.com/feeds/videos.xml?channel_id='+ch))
        out=[]
        for item in root.findall('{*}entry'):
            title=item.findtext('{*}title','')
            v=item.findtext('{*}videoId','')
            if not re.fullmatch(r'[\w-]{11}',v) or '/shorts/' in item.find('{*}link').get('href','') or re.search('速報|ライブ|LIVE|ショート|shorts|同時配信|まとめニュース|生配信|地震情報|天気予報',title,re.I):continue
            if not re.search('[ぁ-んァ-ン一-龯]',title):continue
            cat=channels[ch]
            if re.search('工場|半導体|製造|企業|賃上げ|経営|職場|就職|技術',title):cat='职场'
            if re.search('街の声|街頭|街録|街ゆく|聞いてみた',title):cat='街访'
            out.append(dict(id=v,t=title[:115],src=root.findtext('{*}title'),cat=cat,sub=bool(re.search('中日双[语語]|日中字幕|中日字幕',title)),pub=item.findtext('{*}published','')[:10]))
        return out
    except Exception as e:
        print(ch,str(e)[:85]);return []
def bili():
    query=['日本 街头采访','日本 综艺','日本 职场','日本 访谈','日本 纪录片','日本新闻','日综'][today.toordinal()%7]
    try:
        res=json.loads(get('https://api.bilibili.com/x/web-interface/search/type?'+url.urlencode(dict(search_type='video',keyword='中日双语 '+query,order='pubdate'))))
        if res.get('code')!=0:print('B status',res.get('code'));return []
        out=[]
        for x in res['data']['result']:
            v=x.get('bvid','')
            title=unescape(re.sub('<[^>]+>','',x['title']))
            if not re.fullmatch(r'BV[a-zA-Z0-9]{10}',v) or not re.search('中日双语|中日字幕|日中字幕|中日双字',title):continue
            if re.search('教学|学习|日语课|语法|口语课|跟读|精听|JLPT|N[1-5]|网课|单词|字幕版歌曲|动漫|翻唱|配音|初级|生肉|听力|学日语',title,re.I):continue
            labels={'街访':'街头|街访','综艺':'月曜|综艺|日综|漫才','职场':'职人|职场|企业|工厂|半导体','纪实':'NHK|纪录片','访谈':'专访|对谈|访谈|记者会','新闻':'日媒|日本新闻|日テレ','文化':'美之壶|日本美食'}
            cat=next((k for k,r in labels.items() if re.search(r,title)),None)
            if not cat:continue
            seconds=sum(int(n)*60**i for i,n in enumerate(x['duration'].split(':')[::-1]))
            if 120<=seconds<=2100:out.append(dict(id=v,t=title[:100],cat=cat,src='B站',len=seconds,sub=True))
        return out
    except Exception as e:
        print('B status',str(e)[:85]);return []
with ThreadPoolExecutor(4) as ex:
    groups=list(ex.map(youtube,channels))
b=bili()
print('RSS sizes',list(map(len,groups)),'B matches',len(b))
pool=feed['pool']
for row in b+[g[i] for i in range(15) for g in groups if len(g)>i]:
    if row['id'] not in seen and not any(z['t']==row['t'] for z in pool):
        pool.append(row);seen.add(row['id'])
current=feed['days'].setdefault(date,[])
if not current:
    options=[x for x in pool if x.get('len')][:38]
    combos=(c for n in range(1,5) for c in combinations(options,n))
    best=min(combos,key=lambda c:abs(1800-sum(x['len'] for x in c)),default=())
    current.extend(best)
    for r in best:pool.remove(r)
    ordered=sorted(pool,key=lambda x:(not x['sub'], -int(x.get('pub','0').replace('-','') or '0')))
    for row in ordered:
        if len(current)>=10:break
        if sum(r['src']==row['src'] for r in current)>=2:continue
        current.append(row);pool.remove(row)
feed['pool']=pool[:350]
feed['seen']=sorted(seen)
feed['updated']=date
feed['health']={'rss':sum(bool(g) for g in groups),'bili':len(b)}
p.write_text(json.dumps(feed,ensure_ascii=False,separators=(',',':'))+'\n')
