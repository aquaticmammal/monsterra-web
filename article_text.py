"""Bounded HTML reading for catalogued public articles. No script execution, embeds or subrequests."""
from collections import defaultdict,Counter
import re,time,concurrent.futures as futures,hashlib,json
from urllib.parse import urlsplit
from reader_policy import Fragment,nodes,words,WORDS,junk,license_url,TAIL,media_mode,EXCEPTION
from reader_metadata import FEED_RESTRICTED,MEDIA_RESTRICTED,REPRINT_BAN,RESTRICTED_BODY
from collect import sources,safe,https_host,robots_permission,metadata_prefix,ROBOTS_LIMIT
ROOT=re.compile(r'(?:article|entry|post|story|field|content|main|news)[-_ ]*(?:text|body|content|copy|detail|paragraphs)|rich-text|wysiwyg|^body$',re.I)
TRIM=re.compile(r'(?:^|[\s_-])(?:share|related|social|tags|menu|comments?|promos?|paywall|recommended|breadcrumb|sidebar|footer|byline|author-bio|signup|newsletter|ad-slot|donate|cookie|video-player|hidden|caption|read-more|outbrain|most-read|tipbox|widget|sr-only)(?:$|[\s_-])',re.I)
STOP=re.compile(r'\b(?:noarchive|nosnippet|none|noindex)\b|max-snippet\s*:\s*0\b',re.I)
def norm(t):return re.sub(r'[\W_]+',' ',t.casefold()).strip()
def match(a,b):
    a=norm(a);b=norm(b)
    if not a or not b:return False
    return a in b or b in a and len(b)>25 or len(set(a.split())&set(b.split()))>=.65*len(set(a.split()))
def extract(html,url,title):
    if re.search(r'(?i)["\']isAccessibleForFree["\']\s*:\s*["\']?false',html):return
    tree=Fragment();tree.feed(html);tree.close()
    heads=[];owner='';lic='';roots=[];canonical=''
    for n in nodes(tree.root):
        t,a,_=n;prop=str(a.get('name') or a.get('property') or '').lower();v=a.get('content') or ''
        if t=='meta':
            if prop in ('robots','monsterra','googlebot') and STOP.search(v):return
            if prop=='og:title':heads.append(v)
            if prop in ('author','dc.creator','parsely-author') and len(v)<140 and 'http' not in v:owner=WORDS(v)
            if prop in ('dc.rights','dc.license','dcterms.license'):lic=license_url(v)
        if t=='link' and a.get('rel')=='canonical':canonical=a.get('href') or ''
        if t=='link' and a.get('rel')=='license':lic=license_url(a.get('href'))
        if t in ('title','h1'):heads.append(WORDS(''.join(x for x in n[2] if isinstance(x,str))) if t=='title' else WORDS(words(n)))
        if t in ('div','section','main','article') and (t in ('main','article') or ROOT.search(' '.join(str(a.get(k) or '') for k in ('id','class','itemprop')))):roots.append(n)
    if not any(match(title,x) for x in heads):return
    if canonical and urlsplit(canonical).path.rstrip('/')!=urlsplit(url).path.rstrip('/'):return
    def paragraphs(n):
        if isinstance(n,str):return
        t,a,kids=n
        if junk(n) or t in ('header','figure','figcaption','dialog','iframe','template') or 'hidden' in a or a.get('aria-hidden')=='true' or TRIM.search(str(a.get('class',''))+' '+str(a.get('id',''))):return
        if t in ('p','h2','h3','li','blockquote') and not any(isinstance(c,list) and c[0]=='p' for c in kids):
            txt=WORDS(words(n))
            if len(txt)>1 and txt!=title and not re.match(r'^(?:advertisement$|read (?:also|more)|sign up for|also read|follow us|subscribe to|related articles|share this|support our)',txt,re.I):yield txt
        else:
            for kid in kids:yield from paragraphs(kid)
    best=[];score=0
    for n in roots[:60]:
        lines=list(dict.fromkeys(paragraphs(n)))
        size=sum(len(x) for x in lines if len(x)>55)
        if n[0]=='main':size*=.55
        if n[0]=='article':size*=.88
        if size>score:score=size;best=lines
    body=' '.join(best)
    if len(best)<3 or len(body)>100000 or len(body)<480 or len(best)>750 or TAIL.search(best[-1]) or RESTRICTED_BODY.search(body) or REPRINT_BAN.search(body) or 'all rights reserved' in body.lower():return
    if len(body)<950 and 'live-blog-update' not in url:return
    if EXCEPTION.search(body):lic=''
    return dict(lines=best,author=owner,license=lic,at=int(time.time()))
def eligible(sid,url,title):
    host=https_host(url)
    return bool(host and sid in sources and safe(url,sources[sid]) and host not in FEED_RESTRICTED|MEDIA_RESTRICTED and not urlsplit(url).fragment and (not media_mode(url,title,sources[sid]) or '/live-blog-update/' in url))
def gather(rows,limit=2000,seconds=240):
    groups=defaultdict(list);counts=Counter();out={}
    for sid,title,url in rows:
        if eligible(sid,url,title):groups[https_host(url)].append((sid,title,url))
    deadline=time.monotonic()+seconds
    def per_host(pair):
        host,batch=pair
        if time.monotonic()>deadline:return
        try:
            code,rules,done=metadata_prefix('https://'+host+'/robots.txt',ROBOTS_LIMIT,False)
            if code==404:rules=b'User-agent: *\nAllow: /'
            elif code!=200 or not done:return
            for sid,title,url in batch[:min(24,limit)]:
                if time.monotonic()>deadline:break
                ok,wait=robots_permission(rules,url)
                if not ok:continue
                time.sleep(max(1,wait))
                code,data,done=metadata_prefix(url,1500000,False,article=True)
                counts[code]+=1
                if code in (403,429,503):break
                if code!=200 or not done:continue
                try:
                    doc=extract(data.decode('utf8'),url,title)
                    if doc:out[url]=doc
                except (RecursionError,ValueError,AssertionError):continue
        except Exception as e:counts[type(e).__name__]+=1
    with futures.ThreadPoolExecutor(10) as ex:list(ex.map(per_host,groups.items()))
    print('Body checks',dict(counts),'readable',len(out),'license signals',sum(bool(x['license']) for x in out.values()),flush=True)
    return out

def supplement(package,metadata):
    """Public build only fetches items carrying a qualifying syndication license."""
    rows={}
    for d in package['editions'].values():
        for sid,title,url,_,_ in d['stories'].values():
            m=metadata.get(url,{})
            feed=m.get('feed') or {}
            if license_url(m.get('articleLicense')) and m.get('by') and not feed.get('local') and not feed.get('restricted') and m.get('reader',{}).get('mode')=='source':
                rows[url]=(sid,title,url)
    if not rows:return
    for url,doc in gather(list(rows.values())[:80],seconds=40).items():
        m=metadata[url]
        if doc['license'] and doc['license']!=license_url(m['articleLicense']):continue
        m['pageText']=doc['lines']

def present(proof,m,url,sid,title):
    from html import escape
    license=license_url(m.get('articleLicense'))
    lines=m.get('pageText')
    if not license or not m.get('by') or not eligible(sid,url,title) or not isinstance(lines,list) or not 3<=len(lines)<=750:return proof
    if not all(isinstance(t,str) and t.strip() for t in lines):return proof
    text=' '.join(lines)
    if len(text)>100000 or EXCEPTION.search(text) or RESTRICTED_BODY.search(text) or REPRINT_BAN.search(text) or TAIL.search(lines[-1]):return proof
    return dict(mode='feed',why='licensed-page',feedStatus='licensed-page',license=license,
        html=''.join('<p dir="auto">'+escape(t)+'</p>' for t in lines),hosts=[],photos=0)
