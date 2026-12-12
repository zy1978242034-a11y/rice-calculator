"""Daily public metadata collector. Never copies video, credentials, comments or learning data."""
import datetime as dt,json,os,re,urllib.request as http, urllib.parse as url,xml.etree.ElementTree as xml
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from itertools import combinations
p=Path('feed.json')
date=dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
feed=json.loads(p.read_text()) if p.exists() else {}
if feed.get("schema")!=2:feed={'schema':2,'days':{},'seen':[],'pool':[]}
seen=set(feed['seen'])
channels={'UCuTAXTexrhetbOe3zgskJBQ':'新闻','UCGCZAYq5Xxojl_tSXcVJhiQ':'新闻','UCaak9sggUeIBPOd8iK_BXcQ':'文化','UCpOjLndjOqMoffA-fr8cbKA':'综艺','UCZf__ehlCEBPop-_sldpBUQ':'日常','UC8pMBOI9vXf6fIM670vdIPw':'日常','UCFTVNLC7ysej-sD5lkLqNGA':'文化'}
def get(link):
    return http.urlopen(link,timeout=16).read(5000000)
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
            out.append(dict(id=v,t=title[:115],src=root.findtext('{*}title'),cat=cat,pub=item.findtext('{*}published','')[:10]))
        return out
    except Exception as e:
        print(ch,str(e)[:85]);return []
def check(v):
    try:
        page=get('https://www.youtube.com/watch?v='+v['id']).decode('utf8','replace')
        match=re.search(r'ytInitialPlayerResponse\s*=\s*',page)
        if not match:return None
        player=json.JSONDecoder().raw_decode(page[match.end():])[0]
        status=player['playabilityStatus']
        if status.get('status')!='OK':
            print('Unavailable metadata',status.get('status'));return None
        info=player.get('videoDetails',{})
        if status.get('status')!='OK' or status.get('playableInEmbed') is not True or info['videoId']!=v['id'] or info.get('isLive'):return None
        seconds=int(info['lengthSeconds'])
        if not 100<=seconds<=2100:return None
        tracks=player.get('captions',{}).get('playerCaptionsTracklistRenderer',{}).get('captionTracks',[])
        ja=[t for t in tracks if t.get('languageCode','').split('-')[0]=='ja' and t.get('baseUrl')]
        if not ja:return None
        return dict(v,len=seconds,lang='ja',auto=all(t.get('kind')=='asr' for t in ja),checked=date)
    except Exception as e:
        print(v['id'],type(e).__name__);return None
def choose(pool):
    opts=[c for n in range(1,6) for c in combinations(pool[:24],n) if sum(x['len'] for x in c)<=2100]
    def penalty(c):
        return abs(1800-sum(t['len'] for t in c))+90*(len(c)-len(set(t['src'] for t in c)))+20*sum(t['auto'] for t in c)
    return list(min(opts,key=penalty,default=()))
if __name__=='__main__':
    with ThreadPoolExecutor(4) as ex:
        groups=list(ex.map(youtube,channels))
        rows=[g[i] for i in range(15) for g in groups if len(g)>i]
        todo={x['id']:x for x in rows if x['id'] not in seen}
        old=feed['pool']
        for v in json.loads(Path('sources.json').read_text())['pool']:
            if v.get('lang')=='ja' and v.get('checked') and v['id'] not in seen:
                seen.add(v['id']);old.append(v);todo.pop(v['id'],None)
        tests=list(todo.values())[:21]+old[:6]
        good=[x for x in ex.map(check,tests) if x]
    pool=good+[x for x in old if x['id'] not in {y['id'] for y in good}]
    if not good:print('::warning::No new Japanese tracks verified. Using previously checked videos only.')
    seen.update(x['id'] for x in good)
    if not feed['days'].get(date):
        selected=choose(good) if sum(v['len'] for v in good)>=1700 else choose(pool)
        if selected:feed['days'][date]=selected
        for x in selected:pool.remove(x)
    feed.update(pool=pool[:100],archive=feed.get('archive',[])+pool[100:],seen=sorted(seen),updated=date,health=dict(rss=sum(bool(g) for g in groups),checked=len(tests),ja=len(good)))
    print(feed['health'],sum(v['len'] for v in feed['days'].get(date,[])))
    p.write_text(json.dumps(feed,ensure_ascii=False,separators=(',',':'))+'\n')
