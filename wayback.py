"""Small exact-URL fallback for temporary upstream outages only."""
from urllib.parse import urlsplit,urlencode
from datetime import datetime,timezone
import re,time,json
from collect import fetch,metadata_prefix,robots_permission,ROBOTS_LIMIT
def capture(data,url,now):
    snap=data.get('archived_snapshots',{}).get('closest') or {}
    if snap.get('available') is not True or str(snap.get('status'))!='200':return
    stamp=snap.get('timestamp','')
    if not re.fullmatch('[0-9]{14}',stamp):return
    raw=snap.get('url','')
    if raw not in [proto+'://web.archive.org/web/'+stamp+'/'+url for proto in ('http','https')]:return
    when=int(datetime.strptime(stamp,'%Y%m%d%H%M%S').replace(tzinfo=timezone.utc).timestamp())
    if 0<=now-when<=14*86400:return when,'https://web.archive.org/web/'+stamp+'/'+url

def recover(outages,out):
    if not outages:return
    end=time.monotonic()+24;hits=0
    try:
        status,robots,done=metadata_prefix('https://web.archive.org/robots.txt',ROBOTS_LIMIT,False)
        if status==404:robots=b'User-agent: *\nAllow: /'
        elif status!=200 or not done:return
        from article_text import extract,safe_text
        for url,title in sorted(outages)[:6]:
            if time.monotonic()>end:break
            time.sleep(1)
            data=json.loads(fetch('https://archive.org/wayback/available?'+urlencode({'url':url}),timeout=4))
            info=capture(data,url,int(time.time()))
            if not info:continue
            when,link=info
            ok,delay=robots_permission(robots,link)
            if not ok:continue
            time.sleep(max(1,delay))
            status,raw,done=metadata_prefix(link,1500000,False,article=True)
            if status in (401,403,429):break
            if status!=200 or not done:continue
            # The capture path, publisher metadata and headline must all agree.
            page=raw.decode('utf8')
            page=re.sub(r'(?:(?:https?:)?//web\.archive\.org)?/web/\d{14}(?:[a-z]+_)?/'+re.escape(url),lambda match:url,page)
            doc=extract(page,url,title)
            if safe_text(doc):
                doc.update(snapshot=link,captured=when)
                out[url]=doc;hits+=1
    except Exception as e:print('Capture lookup stopped',type(e).__name__)
    print('Wayback fallback',hits,'matches for',len(outages),'temporary errors')
