"""Bounded HTML reading for catalogued public articles. No script execution, embeds or subrequests."""
from collections import defaultdict,Counter
import re,time,concurrent.futures as futures,hashlib,json
from urllib.parse import urlsplit
from reader_policy import Fragment,nodes,words,WORDS,junk,license_url,TAIL,media_mode,EXCEPTION
from reader_metadata import FEED_RESTRICTED,MEDIA_RESTRICTED,REPRINT_BAN,RESTRICTED_BODY
from collect import sources,safe,https_host,robots_permission,metadata_prefix,ROBOTS_LIMIT
ROOT=re.compile(r'(?:article|entry|post|story|field|content|main|news)[-_ ]*(?:text|body|content|copy|detail|paragraphs)|rich-text|wysiwyg|^body$',re.I)
TRIM=re.compile(r'(?:^|[\s_-])(?:share|related|social|tags|menu|comments?|promos?|paywall|recommended|breadcrumb|sidebar|footer|byline|author-bio|author-card|signup|newsletter|ad-slot|donate|cookie|video-player|hidden|caption|read-more|outbrain|most-read|tipbox|widget|sr-only)(?:$|[\s_-])',re.I)
STOP=re.compile(r'\b(?:noarchive|nosnippet|none|noindex)\b|max-snippet\s*:\s*0\b',re.I)
def norm(t):return re.sub(r'[\W_]+',' ',t.casefold()).strip()
def match(a,b):
    a=norm(a);b=norm(b)
    if not a or not b:return False
    return a in b or b in a and len(b)>25 or len(set(a.split())&set(b.split()))>=.65*len(set(a.split()))
CODE=re.compile(r'<(?:script|iframe|style|div |body)|window[.]location|document[.]getElementById',re.I)
BARRIER=re.compile(r'already a subscriber|unlock (?:this|the) (article|full)|subscribe (?:now )?to (read|continue)|continue reading with a subscription|sign in to (continue|read)|this (post|article) is for paid|enable cookies to continue|please enable javascript to continue',re.I)
FURNITURE=re.compile(r'^(?:Related(?: articles| posts)?|Share|Listen to this essay|Sponsored Content by Taboola|More stories|Read next|Recommended for you|Continue reading|See also|Also by .{1,60}|Watch the Full Episode|Trending now|You may also like|Most popular|Related coverage|Back to top|Advertisement|To view this video please enable JavaScript.*|Your browser does not support (?:the )?(?:audio|video).*|Please enable JavaScript to (?:play|view|watch) this video.*)$',re.I)
def extract(html,url,title):
    if re.search(r'(?i)["\']isAccessibleForFree["\']\s*:\s*["\']?false',html):return
    tree=Fragment();tree.feed(html);tree.close()
    heads=[];owner='';lic='';roots=[];canonical=''
    for n in nodes(tree.root):
        t,a,_=n;prop=str(a.get('name') or a.get('property') or '').lower();v=a.get('content') or ''
        ident=' '+str(a.get('class',''))+' '+str(a.get('id',''))
        if re.search(r'(?i)(?:^|\s)(?:paywall|locked-content|subscriber-only|metered-content|subscription-required)(?:\s|$)',ident):return
        if t=='meta':
            if prop in ('robots','monsterra','googlebot') and STOP.search(v):return
            if prop=='og:title':heads.append(v)
            if prop in ('author','dc.creator','parsely-author') and len(v)<140 and 'http' not in v:owner=WORDS(v)
            if prop in ('dc.rights','dc.license','dcterms.license'):lic=license_url(v)
        if t=='link' and a.get('rel')=='canonical':canonical=a.get('href') or ''
        if t=='link' and a.get('rel')=='license':lic=license_url(a.get('href'))
        if t in ('title','h1'):heads.append(WORDS(''.join(x for x in n[2] if isinstance(x,str))) if t=='title' else WORDS(words(n)))
        wordpress=t=='div' and re.search(r'(?:^|\s)post-\d+\s+post(?:\s|$)',ident)
        if wordpress or t in ('div','section','main','article') and (t in ('main','article') or ROOT.search(' '.join(str(a.get(k) or '') for k in ('id','class','itemprop')))):roots.append(n)
    if not any(match(title,x) for x in heads):return
    if canonical and urlsplit(canonical).path.rstrip('/')!=urlsplit(url).path.rstrip('/'):return
    if canonical and urlsplit(canonical).hostname and urlsplit(canonical).hostname.removeprefix('www.')!=urlsplit(url).hostname.removeprefix('www.'):return
    headings=set()
    def paragraphs(n):
        if isinstance(n,str):return
        t,a,kids=n
        if junk(n) or t in ('header','figure','figcaption','dialog','iframe','template') or 'hidden' in a or a.get('aria-hidden')=='true' or not (t in ('article','div') and 'type-post' in str(a.get('class')).split()) and TRIM.search(str(a.get('class',''))+' '+str(a.get('id',''))):return
        if t in ('p','h2','h3','li','blockquote') and not any(isinstance(c,list) and c[0]=='p' for c in kids):
            txt=WORDS(words(n))
            if t in ('h2','h3'):headings.add(txt)
            if t=='li' and any(c[0]=='a' and len(words(c))>=.7*len(txt) for c in nodes(n)):return
            if t in ('p','h2','h3') and any(c[0]=='a' and len(words(c))>=.95*len(txt) and len(txt)<190 for c in nodes(n)):return
            if len(txt)>1 and txt!=title and not re.match(r'^(?:advertisement$|read (?:also|more)|sign up for|also read|follow us|subscribe to|related articles|share this|support our)',txt,re.I):yield txt
        else:
            for kid in kids:yield from paragraphs(kid)
    best=[];score=0
    for n in roots[:60]:
        lines=list(dict.fromkeys(paragraphs(n)))
        size=sum(len(x) for x in lines if len(x)>55)
        if n[0]=='main':size*=.55
        if 'type-post' in str(n[1].get('class','')).split():size*=1.3
        if n[0]=='article':size*=.88
        if size>score:score=size;best=lines
    # A sidebar can outscore a short story but never substitutes for its body.
    if urlsplit(url).hostname in ('news.mongabay.com','es.mongabay.com') and not any('type-post' in str(n[1].get('class','')).split() and best==list(dict.fromkeys(paragraphs(n))) for n in roots[:60]):return
    if any(BARRIER.search(x) for x in best):return
    best=[x for x in best if not FURNITURE.match(x)]
    body=' '.join(best)
    if CODE.search(body):return
    if len(best)<3 or len(body)>100000 or len(body)<480 or len(best)>750 or TAIL.search(best[-1]) or RESTRICTED_BODY.search(body) or REPRINT_BAN.search(body) or 'all rights reserved' in body.lower():return
    if len(body)<950 and 'live-blog-update' not in url:return
    if EXCEPTION.search(body):lic=''
    return dict(parser=2,lines=best,author=owner,license=lic,at=int(time.time()),heads=[x for x in best if x in headings])
def eligible(sid,url,title):
    host=https_host(url)
    return bool(host and sid in sources and safe(url,sources[sid]) and host not in FEED_RESTRICTED|MEDIA_RESTRICTED and not urlsplit(url).fragment and (not media_mode(url,title,sources[sid]) or '/live-blog-update/' in url))

def identity(sid,title,url):
    return hashlib.sha256((sid+'\n'+title+'\n'+url).encode()).hexdigest()

def safe_text(doc):
    if not isinstance(doc,dict):return False
    if 'license' in doc and not isinstance(doc.get('license'),str):return False
    if doc.get('snapshot') and (type(doc.get('captured')) is not int or not isinstance(doc.get('snapshot'),str) or not 0<doc['captured']<=int(time.time())):return False
    lines=doc.get('lines')
    if not isinstance(lines,list) or not 3<=len(lines)<=750 or not all(isinstance(t,str) and t.strip() for t in lines):return False
    text=' '.join(lines)
    return (470<=len(text)<=100000 and not any(p.search(text) for p in
            (CODE,RESTRICTED_BODY,REPRINT_BAN,BARRIER)) and not TAIL.search(lines[-1])
            and 'all rights reserved' not in text.lower() and type(doc.get('at')) is int
            and isinstance(doc.get('author'),str) and len(doc['author'])<=140
            and isinstance(doc.get('heads'),list) and all(isinstance(h,str) and h in lines for h in doc['heads']))

def prior_cache():
    from collect import BASE_ALLOWED,fetch
    def shard(n):
        try:
            raw=fetch(BASE_ALLOWED+'/field/paper-'+format(n,'x')+'.json',timeout=5)
            part=json.loads(raw)
            if isinstance(part,dict) and len(part)<=1500:return part
        except Exception:pass
        return {}
    result={}
    with futures.ThreadPoolExecutor(4) as ex:
        for part in ex.map(shard,range(16)):result.update(part)
    return result

def gather(rows,limit=2000,seconds=240,cache=None):
    outages=[];groups=defaultdict(list);counts=Counter();out={};cache=cache or {};now=int(time.time())
    for sid,title,url in rows:
        if eligible(sid,url,title):groups[https_host(url)].append((sid,title,url))
    deadline=time.monotonic()+seconds
    def per_host(pair):
        host,batch=pair
        if time.monotonic()>deadline:return
        try:
            code,rules,done=metadata_prefix('https://'+host+'/robots.txt',ROBOTS_LIMIT,False)
            if code==404:rules=b'User-agent: *\nAllow: /'
            elif code!=200 or not done:
                counts['policy-unavailable']+=len(batch);return
            queue=[]
            for sid,title,url in batch:
                ok,wait=robots_permission(rules,url)
                if not ok:
                    counts['excluded']+=1;continue
                last=cache.get(identity(sid,title,url))
                if safe_text(last) and last.get('parser')==2 and 0<=now-last['at']<24*3600:
                    counts['cached']+=1;out[url]=last
                else:queue.append((sid,title,url,wait))
            for sid,title,url,wait in queue[:min(36,limit)]:
                if time.monotonic()>deadline:break
                time.sleep(max(1,wait))
                try:code,data,done=metadata_prefix(url,1500000,False,article=True)
                except (OSError,ValueError,TimeoutError):
                    counts['transport']+=1;outages.append((url,title));continue
                counts[code]+=1
                if code in (500,502,504):outages.append((url,title))
                if code in (401,403,429,503):break
                if code!=200 or not done:continue
                try:
                    doc=extract(data.decode('utf8'),url,title)
                    if doc and safe_text(doc):out[url]=doc
                except (RecursionError,ValueError,AssertionError):continue
        except Exception as e:counts[type(e).__name__]+=1
    with futures.ThreadPoolExecutor(12) as ex:list(ex.map(per_host,groups.items()))
    from wayback import recover
    recover(outages,out)
    common=Counter((https_host(u),t) for u,d in out.items() for t in set(d['lines']))
    for u,d in list(out.items()):
        # Repeated peripheral material is normally a widget. Preserve repeated
        # reporting in the middle, and filter structurally ambiguous captures.
        # Apply copy cleanup to reused snapshots too.
        lines=d['lines']=[t for t in d['lines'] if not FURNITURE.match(t)]
        repeated=lambda t:common[https_host(u),t]>=3 and not t.startswith(('(with newswires)','Reporting credit:','The views expressed'))
        while lines and repeated(lines[0]):lines.pop(0)
        while lines and repeated(lines[-1]):lines.pop()
        d['heads']=[h for h in d['heads'] if h in lines]
        if not safe_text(d) or sum(repeated(t) for t in lines)>.35*len(lines):del out[u]
    print('Article requests',dict(counts),'readable',len(out),'from',len(rows),'candidates',flush=True)
    return out

def supplement(package,metadata):
    rows={}
    for d in package['editions'].values():
        for sid,title,url,stamp,_ in d['stories'].values():
            m=metadata.get(url,{})
            feed=m.get('feed') or {};reader=m.get('reader') or {}
            if (feed.get('local') or feed.get('restricted') or reader.get('variant') or reader.get('why')=='excerpt-or-restricted'
                    or reader.get('mode','source')!='source' or not eligible(sid,url,title)):continue
            rows[url]=(sid,title,url,stamp)
    if not rows:return
    # Every edition gives fresh opportunities to missing text. Successful copies
    # stay bounded to the same title and URL, and are rechecked each day.
    queue=[x[:3] for x in sorted(rows.values(),key=lambda x:-x[3])]
    for url,doc in gather(queue,seconds=260,cache=prior_cache()).items():
        m=metadata.setdefault(url,{})
        if doc.get('license') and m.get('articleLicense') and doc['license']!=license_url(m['articleLicense']):continue
        if len(' '.join(doc['lines']))<=len(' '.join((m.get('feed') or {}).get('paragraphs',[])))*1.08:continue
        m['pageText']=doc
        if not m.get('by') and doc['author']:m['by']=doc['author']

def present(proof,m,url,sid,title):
    from html import escape
    doc=m.get('pageText')
    if not eligible(sid,url,title) or not safe_text(doc):return proof
    heads=set(doc['heads'])
    markup=[]
    for t in doc['lines']:
        tag='h2' if t in heads else 'p'
        markup.append(f'<{tag} dir="auto">{escape(t)}</{tag}>')
    # Keep any opted-in publisher photo references from the validated renderer.
    preview=proof.get('previewHtml','')
    if '<section class="feed-pictures"' in preview:
        markup.append(preview[preview.index('<section class="feed-pictures"'):])
    snapshot=''
    if doc.get('snapshot'):
        from wayback import capture
        parsed=capture({'archived_snapshots':{'closest':{'available':True,'url':doc['snapshot'],'status':'200','timestamp':time.strftime('%Y%m%d%H%M%S',time.gmtime(doc['captured']))}}},url,doc['at'])
        if not parsed:return proof
        snapshot=parsed[1]
    return dict(mode='feed',snapshot=snapshot,why='article-page',feedStatus='article-page',license=license_url(m.get('articleLicense') or doc.get('license')),
        html=''.join(markup),hosts=proof.get('hosts',[]),photos=proof.get('photos',0),pageAt=doc['at'])
