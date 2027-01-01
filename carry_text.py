"""Retain previous public feed prose for an identical carried story only."""
import hashlib,re,time,concurrent.futures as futures
from html import unescape
from reader_metadata import FEED_RESTRICTED,MEDIA_RESTRICTED,REPRINT_BAN,RESTRICTED_BODY,plain
from reader_policy import media_mode
from collect import BASE_ALLOWED,fetch,sources,https_host
def restore(page,k,row,then,now):
    sid,title,url,ts,_=row
    if https_host(url) in FEED_RESTRICTED|MEDIA_RESTRICTED or media_mode(url,title,sources[sid]):return
    if k!=hashlib.sha256(url.encode()).hexdigest()[:24] or f'data-key="{k}"' not in page:return
    if 'data-read-mode="feed"' not in page or 'class="reader-status">Publisher feed text' not in page:return
    if 'Publisher license' in page or 'class="prose"' not in page:return
    match=re.search(r'<a id="original" [^>]*href="([^"]+)"',page)
    head=re.search(r'<h1 dir="auto">([^<]*)</h1>',page)
    if not match or unescape(match[1])!=url or not head or unescape(head[1])!=title:return
    saved=re.search(r'data-saved="(\d+)"',page)
    age=int(saved[1]) if saved else then
    if not 0<=now-age<=48*3600:return
    body=page.split('class="prose"',1)[1].split('<div class="actions utility"',1)[0]
    body=re.sub(r'(?is)<figure\b.*?</figure>|<section\b.*?</section>','',body)
    if '<table' in body or '<pre' in body:return
    matches=re.findall(r'(?is)<(p|h[2-6]|li)\b[^>]*>(.*?)</\1>',body)
    if any(len(x)>=24000 for _,x in matches):return
    lines=[plain(x) for _,x in matches]
    lines=[x for x in lines if x]
    text=' '.join(lines)
    if not lines or len(text)>180000 or RESTRICTED_BODY.search(text) or REPRINT_BAN.search(text):return
    author=re.search(r'</a></b> · ([^<]+)</div>',page)
    return {'by':unescape(author[1]) if author else '', 'first':lines[0][:180], 'method':'Earlier publisher feed',
        'feed':dict(v=1,local=True,restricted=False,paragraphs=lines,why='retained-feed',savedAt=age)}
def recover(package,metadata,prior):
    earlier={k:(r,d['checked']) for d in prior.values() for k,r in d['stories'].items()}
    missing={k:row for d in package['editions'].values() for k,row in d['stories'].items()
             if row[2] not in metadata and k in earlier and earlier[k][0][:4]==row[:4]}
    now=package['manifest']['checked'];end=time.monotonic()+65
    def read(k):
        if time.monotonic()>end:return
        try:
            page=fetch(BASE_ALLOWED+'/read/'+k+'/',timeout=5).decode('utf8')
            doc=restore(page,k,missing[k],earlier[k][1],now)
            if doc:metadata[missing[k][2]]=doc
        except Exception:return
    with futures.ThreadPoolExecutor(4) as pool:list(pool.map(read,sorted(missing,key=lambda k:-missing[k][3])[:240]))
    print('Previous feed texts retained',sum(r[2] in metadata for r in missing.values()),'of',len(missing),'missing records')
