"""Reader Studio 1.5. Public feed metadata, narrow comparators, strict provenance.
No extra article requests, inference service or prose generation at reader runtime."""
from collections import defaultdict,Counter
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urlsplit
import json,re,math,unicodedata
from pathlib import Path
import topic_pages
from reader_policy import observe, resolve, feed_author
import xml.etree.ElementTree as ET

class Plain(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True);self.parts=[];self.skip=0
    def handle_starttag(self,t,a):
        if t in ('script','style','nav','form'):self.skip+=1
        elif t in ('p','li','br','blockquote','div','figcaption'):self.parts.append(' ')
    def handle_endtag(self,t):
        if t in ('script','style','nav','form') and self.skip:self.skip-=1
        self.parts.append(' ')
    def handle_data(self,d):
        if not self.skip:self.parts.append(d)
def plain(v):
    if not isinstance(v,str):return ''
    p=Plain()
    try:p.feed(v[:24000]);p.close()
    except ValueError:return ''
    return ' '.join(re.sub(r'[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b]','',''.join(p.parts)).split())
def author(value):
    s=re.sub(r'^[Bb]y\s+','',plain(value)).strip()
    if '(' in s and '@' in s:
        m=re.fullmatch(r'[^()]+\s+\(([^@()]+)\)',s)
        s=m[1] if m else ''
    if not s or re.search(r'[@<>]|://|www\.|^https|^[0-9]+$|^admin$|^anonymous$|copyright',s,re.I) or len(s)>125:return ''
    return s
def publisher_author(who,pub):
    s=author(who)
    # This feed's dc:creator currently identifies its CMS account, not its
    # guest-author editorial line. Its public meta author repeats the same
    # account. Prefer no byline to attributing coauthored articles incorrectly.
    # Re-evaluate once the source provides verified author fields.
    if pub and urlsplit(pub.get('site','')).hostname in ('venezuelanalysis.com','www.venezuelanalysis.com') and s.casefold()=='ricardo':
        return ''
    return s

def excerpt(value,title):
    v=plain(value)
    t=plain(title).strip(' .…:–—|-')
    if t and v.casefold().startswith(t.casefold()):v=v[len(t):].lstrip(' .…:–—|-')
    if not v or re.match(r'^(read (on|more)|continue reading|subscribe|sign up|get the newsletter|the post |click here|comments |donate|listen to|watch live|image:|photo:)',v,re.I):return ''
    v=re.split(r'\b(?:The post |Continue reading|Read more|Sign up for|Subscribe to |This article was originally published)',v,flags=re.I)[0].strip()
    words=v.split()
    if len(words)<5:return ''
    if len(words)>22 or len(v)>180:
        v=' '.join(words[:22])
        if len(v)>177:v=v[:177].rsplit(' ',1)[0]
        v=v.rstrip(' ,;:–—-.…')+'…'
    return v
def fields(who,desc,title,method='Publisher feed'):
    who=author(who);desc=excerpt(desc,title)
    return {**({'by':who} if who else {}),**({'first':desc} if desc else {}),'method':method} if who or desc else {}
def head_fields(markup,title,pub=None):
    class Head(HTMLParser):
        def __init__(self):super().__init__(convert_charrefs=True);self.tags={};self.done=False
        def handle_endtag(self,t):
            if t=='head':self.done=True
        def handle_starttag(self,t,attrs):
            if self.done or t!='meta':return
            a=dict(attrs);k=(a.get('name') or a.get('property') or '').lower()
            if k in ('author','article:author','dc.creator','description','og:description') and a.get('content'):self.tags.setdefault(k,a['content'])
    h=Head()
    try:h.feed(markup[:131072].decode('utf-8','replace'))
    except ValueError:return {}
    who=next((author(h.tags.get(k,'')) for k in ('author','dc.creator','article:author') if author(h.tags.get(k,''))),'')
    return fields(publisher_author(who,pub),h.tags.get('og:description') or h.tags.get('description') or '',title,'Publisher HTML metadata')
def put(target,url,meta):
    if target is not None and meta:target[url]=meta
class FeedText(HTMLParser):
    """Only text leaves this parser. Do not carry markup or resource URLs."""
    blocks=set('p li br div blockquote section article h1 h2 h3 h4 h5 h6 tr figcaption pre hr ul ol'.split())
    ignore=set('script style form button nav svg iframe template noscript audio video select'.split())
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[];self.skip=[]
    def handle_starttag(self,t,a):
        if t in self.ignore:self.skip.append(t)
        elif not self.skip:
            if t in self.blocks:self.parts.append('\n')
            if t in ('td','th'):self.parts.append(' ')
    def handle_endtag(self,t):
        if self.skip and t==self.skip[-1]:self.skip.pop()
        elif not self.skip and t in self.blocks:self.parts.append('\n')
    def handle_data(self,d):
        if not self.skip:self.parts.append(d.replace('\n',' '))

def attach_text(meta,title,candidates):
    best=[]
    for raw in candidates:
        if not isinstance(raw,str) or not raw or len(raw)>512000:continue
        doc=FeedText()
        try:
            doc.feed(re.sub(r'\r?\n\s*\r?\n','<br>',raw) if '<' not in raw else raw)
            doc.close()
        except (ValueError,AssertionError):continue
        lines=[' '.join(line.split()) for line in re.sub(r'[\x00-\x08\x0b-\x1f\x7f\u200b]','',''.join(doc.parts)).split('\n')]
        lines=[line for line in lines if line and line!=title]
        if sum(map(len,lines))>sum(map(len,best)):best=lines
    if best and len(best)<=3000 and sum(map(len,best))<=180000:
        meta['paragraphs']=best
    return meta

# The RSS reader must preserve what the publisher actually put in the feed.
# Keep the verified-full claim separate from the practical reading affordance.
# A full-body field is not proof that the source webpage is identical.
# Explicit publisher reprint/tracking restrictions take priority over mirroring.
FEED_RESTRICTED={'propublica.org','www.propublica.org','wagingnonviolence.org','www.wagingnonviolence.org',
                 'truthout.org','www.truthout.org','basta.media','www.basta.media','theconversation.com','www.theconversation.com','grist.org','www.grist.org'}
MEDIA_RESTRICTED={'breakthroughnews.org','www.breakthroughnews.org','peoplesdispatch.org','www.peoplesdispatch.org'}
# A standard syndication footer ("first appeared on") or image-credit
# "courtesy of" is not an article prohibition. Do not mistake prose about
# copyright for a publisher instruction. Explicit reuse bans still win.
REPRINT_BAN=re.compile(r'(?i)(?:may not be (?:reproduced|republished|redistributed)|(?:republication|reprinting|reproduction) (?:is )?(?:prohibited|not permitted)|do not (?:republish|redistribute|reproduce) (?:this|the) (?:article|story|text)|republished (?:with|by) permission (?:of|from))')
RESTRICTED_BODY=re.compile(r'(?:this (?:content|post|article) is (?:only )?for (?:members|subscribers)|members[- ]only|log in to (?:continue|read)|register to read|subscribers? only|r[eé]serv[eé] aux abonn[eé]s|exclusivo para (?:assinantes|suscriptores))',re.I)
def feed_payload(title,url,pub,observation,proof):
    from reader_policy import parse,nodes,junk,words,WORDS,TAIL,MORE_LINK,serialize,checked_doc,href,TRACK,EXCEPTION,media_mode
    source_host=urlsplit(url).hostname
    fields,lic,signals=observation[:3]
    attach=observation[3] if len(observation)>3 else []
    summaries={'rss:description','atom:summary','wp:excerpt'}
    candidates=[]
    for kind,raw in fields:
        lines=attach_text({},title,[raw]).get('paragraphs',[])
        if lines:candidates.append((kind,raw,lines))
    if not candidates:return {}
    # Never publish a separate full reprint where verified source terms
    # require trackers, individual reprint permission, or forbid reuse.
    # Keep the publisher's ordinary RSS summary as the visible preview.
    restricted=source_host in FEED_RESTRICTED
    if not restricted:
        strongest=max(candidates,key=lambda x:sum(map(len,x[2])))
        notice=' '.join(strongest[2][:2]+strongest[2][-3:])
        restricted=bool(RESTRICTED_BODY.search(notice) or REPRINT_BAN.search(notice) or proof.get('why')=='excerpt-or-restricted')
    if restricted:
        candidates=[x for x in candidates if x[0] in summaries]
        if not candidates:return {}
    kind,raw,lines=max(candidates,key=lambda x:sum(map(len,x[2])))
    # A source may put an enormous full text in description despite no
    # separate summary. In the restricted case retain only a brief excerpt.
    if restricted and (sum(len(x.split()) for x in lines)>180 or len(lines)>4):
        # Keep the entire normal publisher-provided excerpt. Only when a
        # restricted publisher has placed a full body in its summary field
        # reduce it to a short clearly-marked preview rather than reprinting.
        budget=80;short=[]
        for line in lines:
            chunk=line.split()
            if budget<=0:break
            short.append(' '.join(chunk[:budget]));budget-=len(chunk)
        lines=short
    wordcount=sum(len(x.split()) for x in lines)
    tree=parse(raw)
    active=[n for n in nodes(tree) if not junk(n)] if tree else []
    genuine=[WORDS(words(n)) for n in active if n[0] in ('p','li','blockquote') and WORDS(words(n))]
    marked=any('articleBody' in str(n[1].get('itemprop','')).split() for n in active)
    # A source article can link to another article with "Read more" --
    # newsletters and reading lists especially. Treat same-article continuation
    # or an explicit terminal cutoff as evidence; do not discard a supplied
    # full-looking body because it links to a different useful publication.
    def article_path(u):
        v=urlsplit(u)
        return (v.hostname or '').removeprefix('www.'),v.path.rstrip('/')
    original_path=article_path(url)
    continuation=[];external_cta=[]
    for n in active:
        if n[0]!='a':continue
        text=WORDS(words(n))
        if not (MORE_LINK.fullmatch(text) or 'more-link' in str(n[1].get('class','')).split()):continue
        target=href(n[1].get('href',''),url)
        if not target or article_path(target)==original_path:continuation.append(text)
        else:external_cta.append(text)
    tail_cut=bool(TAIL.search(lines[-1]))
    if MORE_LINK.fullmatch(lines[-1]) and lines[-1] in external_cta and not continuation:tail_cut=False
    cut=proof.get('why')=='excerpt-or-restricted' or tail_cut or bool(continuation)

    # Long, meaningful publisher bodies may be in RSS descriptions too.
    # A single big link/summary (Mongabay) is not a full-like body.
    strongfield=kind in ('rss:encoded','atom:content','wp:content')
    summary_same=any(' '.join(s).strip()==' '.join(lines).strip() for k,_,s in candidates if k in summaries and k!=kind)
    bodylike=not restricted and not cut and kind!='atom:summary' and (marked or
               (strongfield and ((len(lines)>=3 and wordcount>=120 and not summary_same) or (len(lines)>=2 and wordcount>=40 and len(genuine)>=2 and not (summary_same and wordcount<100)) or (len(genuine)>=1 and wordcount>=70 and not summary_same) or (wordcount>=180 and len(genuine)>=1) or (not tree and len(lines)>=6 and wordcount>=300))) or
               (kind=='rss:description' and wordcount>=120 and len(lines)>=3 and len(genuine)>=3))
    # Syndication plugins often emit one teaser followed by a paragraph
    # containing only a credit, a shortcode, or the word "Source".
    prose_lines=[x for x in lines if len(x)>38 and not re.match(
        r'(?i)^(?:the post .+ appeared (?:first|on)|(?:\(?image|photo) credit:|\[book-strip\b|source$)',x)]
    if not marked and len(prose_lines)<3 and wordcount<190 and not proof.get('license'):
        bodylike=False
    if source_host=='www.middleeasteye.net'  and re.fullmatch('/live-blog/live-blog-update/[^/]+/?',urlsplit(url).path):
        bodylike=bodylike or (kind=='rss:description' and not restricted and not cut and len(genuine)>=2 and wordcount>=45)
    attachment_only=(proof.get('mode') in ('video','audio') and not media_mode(url,title,pub)
                     and bool({'audio','video'}&set(signals)) and 'declared-player' not in signals
                     and not any(n[0] in ('video','audio','iframe','embed') for n in active[:12]))
    route='feed' if bodylike and (proof.get('mode') not in ('video','audio','gallery','live') or attachment_only) else 'source'
    out={'v':1,'field':kind,'paragraphs':lines,'local':route=='feed','status':'publisher-feed' if bodylike else ('preview-unverified' if wordcount>=120 and not restricted and not cut else 'excerpt'),
         'why':'feed-body-unverified' if bodylike else 'publisher-feed-excerpt','restricted':restricted,'attachmentOnly':attachment_only}
    # Preserve actual ordered structure if its safe rendering keeps all
    # supplied words. Otherwise the old exact paragraph projection wins.
    if tree and not restricted:
        structured=serialize(tree,url,pub)
        if structured and not structured['missing'] and not structured['unavailablePhotos']:
            try:
                html,_,count=checked_doc(structured['doc'],url,pub)
                again=attach_text({},title,[html]).get('paragraphs',[])
                if ' '.join(again).split()==' '.join(lines).split():
                    out['doc']=structured['doc'];out['photos']=count
            except (ValueError,TypeError,RecursionError):pass
    # Publisher-supplied image references, not copies. Use the same
    # first-party/CDN path restrictions as the existing card image; never
    # fetch a single image during collection or before consent. Separate
    # media reuse conditions and restricted sources remain source-only.
    if tree and not restricted and source_host not in MEDIA_RESTRICTED:
        from collect import usable_photo_reference
        gallery=[];seen=set()
        def add(u,alt='',cap='',credit='',imlic=''):
            u=href(u,url)
            if not u or u in seen or TRACK.search(u) or not usable_photo_reference(u,pub):return
            seen.add(u)
            if len(gallery)<24:gallery.append([u,WORDS(alt)[:600],WORDS(cap)[:1000],WORDS(credit)[:500],imlic])
        def visit(n,fig=None):
            if isinstance(n,str) or junk(n):return
            if n[0]=='figure':fig=n
            if n[0]=='img':
                a=n[1];rawurl=a.get('data-src') or a.get('data-lazy-src') or a.get('src') or ''
                if any(re.fullmatch(r'(?:0|1)(?:px)?',str(a.get(d,'')).strip(),re.I) for d in ('width','height')):return
                caption=next((WORDS(words(x)) for x in nodes(fig) if x[0]=='figcaption'), '') if fig else ''
                add(rawurl,a.get('alt',''),caption,a.get('data-credit',''),a.get('data-license',''))
            for child in n[2]:visit(child,fig)
        visit(tree)
        for u,alt,cap,credit,imlic in attach:add(u,alt,cap,credit,imlic)
        if gallery:out['feedPhotos']=gallery
    return out

def xml(i,title,url=None,pub=None,observation=None,qualified_author=None):
    who=qualified_author if qualified_author is not None else (i.findtext('creator') or i.findtext('author/name') or i.findtext('author') or '')
    who=publisher_author(who,pub)
    if observation is not None:
        qualified=dict(observation[0])
        desc=next((qualified[k] for k in ('rss:description','atom:summary','rss:encoded','atom:content') if qualified.get(k)),'')
    else:
        desc=next((i.findtext(t) for t in ('description','summary','encoded','content') if i.findtext(t)),'')
    meta=fields(who,desc,title)
    if url is not None:
        obs=observation or ([], '', set())
        proof=resolve(url,title,pub,meta.get('by'),obs)
        if obs[1]:meta['articleLicense']=obs[1]
        preserved=feed_payload(title,url,pub,obs,proof) if proof.get('mode')!='full' and not proof.get('variant') else {}
        return {**meta,'reader':proof,**({'feed':preserved} if preserved else {})}
    return attach_text(meta,title,(ET.tostring(el,encoding='unicode',method='html') if len(el) else el.text
        for tag in ('encoded','content','description','summary') for el in i.findall(tag) if not el.get('src')))
def wp(i,title,url=None,pub=None):
    emb=(i.get('_embedded') or {}).get('author',[])
    meta=fields(next((a['name'] for a in emb if isinstance(a,dict) and isinstance(a.get('name'),str)),''),(i.get('excerpt') or {}).get('rendered',''),title)
    content=i.get('content') or {}
    if url is not None:
        body=[('wp:content',content['rendered'])] if isinstance(content,dict) and not content.get('protected') and isinstance(content.get('rendered'),str) else []
        excerpt=(i.get('excerpt') or {}).get('rendered','')
        obs=(body+([('wp:excerpt',excerpt)] if isinstance(excerpt,str) and excerpt else []),'',set(),[])
        proof=resolve(url,title,pub,meta.get('by'),obs)
        preserved=feed_payload(title,url,pub,obs,proof) if proof.get('mode')!='full' and not proof.get('variant') else {}
        return {**meta,'reader':proof,**({'feed':preserved} if preserved else {})}
    return attach_text(meta,title,[content.get('rendered')]) if isinstance(content,dict) and not content.get('protected') else meta
STOP=set('a about after against amid an and are around as at be before between breaking but by could day did does during explains for from has have how in into is it its latest live may more new news now of on or our over people press report reports says said set since sources speaks than that the their them then there this through time to under up us usa was were what when where why will with world would year years budget plan government president government war country state international official officials minister agency told top action forces police country today daily liveblog updates latest conflict statement peace foreign europe global national amid back africa asia america american states us uk russia russian israel israeli gaza palestine palestinian cuba cuban iran iranian sudan sudanese ukraine ukrainian lebanon lebanese china chinese united'.split())
TOPICS={'Cuba':r'\b(cuba(?:n|ns)?|havana|habana|d[ií]az.canel)\b','Palestine':r'\b(palestin\w*|gaz[ae]\w*|west bank|ramallah|khan youn\w*|east jerusalem)\b','Sudan':r'\b(sudan(?:ese)?|darfur|khartoum|el fasher|al.fashir)\b'}
WIRE=re.compile(r'\b(reuters|associated press|agence france.presse|afp|press association|ap news|xinhua|efe|tass)\b',re.I)
def norm(t):
    return re.findall(r"[a-z0-9À-ž]{3,}",unicodedata.normalize('NFKC',t).lower())
def make(package,pubs,metadata,prior=None):
    work={};lanes={}
    for desk,d in package['editions'].items():
        for k,row in d['stories'].items():
            sid,title,url,ts,_=row
            if sid not in pubs:continue
            gid=(sid,url)
            if gid not in work:work[gid]=dict(s=sid,t=title,u=url,n=ts)
        lanes[desk]={k:work[(r[0],r[2])] for k,r in d['stories'].items()}
    allrows=list(work.values())
    # One item may occur on many desks. Dedup exact report URLs and mirror stories.
    corpus=[set(norm(r['t']))-STOP for r in allrows]
    freq=Counter(w for terms in corpus for w in terms);inv=defaultdict(list)
    latest=package['manifest']['checked'];linkmap={r['u']:i for i,r in enumerate(allrows)}
    latest_rows={};bydesk={}
    def detail(r):
        u=r['u'];old=(prior or {}).get(u);m=metadata.get(u,{})
        out={k:m[k] for k in ('by','first','method','translation','translationMethod') if isinstance(m.get(k),str)}
        if m.get('readMode') in ('full','feed','source','audio','video','gallery','live'):out['readMode']=m['readMode']
        if m.get('readVariant') in ('text-only','page'):out['readVariant']=m['readVariant']
        if m.get('hasPreview') is True:out['hasPreview']=True
        if old and old.get('time',latest)>=0 and old.get('time',latest)<latest and old.get('s')==r['s'] and old.get('t') and r['t']!=old['t']:
            out.update(oldTitle=old['t'],observedAt=old['time'])
        return out
    for desk,items in lanes.items():
        values={k:detail(r) for k,r in items.items()};bydesk[desk]={k:m for k,m in values.items() if m}
    def source_key(r):
        a=WIRE.search((metadata.get(r['u']) or {}).get('by',''))
        if a:return 'wire:'+a[1].casefold()
        h=urlsplit(r['u']).hostname.removeprefix('www.')
        if h.endswith('.co.uk'):return '.'.join(h.split('.')[-3:])
        if h.endswith('.substack.com'):return h
        return '.'.join(h.split('.')[-2:])
    matches=defaultdict(list);used=set()
    for i,r in enumerate(allrows):
        terms=corpus[i];candidate=Counter()
        for w in terms:
            if freq[w]<=max(20,len(allrows)//30):candidate.update(inv[w]);inv[w].append(i)
        for j,n in candidate.most_common(20):
            s=allrows[j];joint=terms&corpus[j];base=min(len(terms),len(corpus[j]));sim=len(joint)/max(1,base)
            if abs(r['n']-s['n'])>30*3600 or source_key(r)==source_key(s) or len(joint)<3 or sim<.51:continue
            if norm(r['t'])==norm(s['t']):continue
            if len(terms|corpus[j]) and len(joint)/len(terms|corpus[j])>.82:continue # likely copied headlines
            matches[i].append((sim,j));matches[j].append((sim,i))
    topics={name:[i for i,r in enumerate(allrows) if re.search(pattern,r['t'],re.I)] for name,pattern in TOPICS.items()}
    for ids in topics.values():ids.sort(key=lambda i:-allrows[i]['n'])
    clusters={};alerts=[]
    for i,others in matches.items():
        distinct={source_key(allrows[i])}
        accepted=[i]
        for _,j in sorted(others,key=lambda x:(-x[0],-allrows[x[1]]['n'])):
            domain=source_key(allrows[j])
            if domain in distinct:continue
            distinct.add(domain);accepted.append(j)
            if len(accepted)==5:break
        if len(accepted)>1:clusters[i]=accepted
        if len(accepted)>=3 and all(latest-18*3600<=allrows[j]['n']<=latest+300 for j in accepted) and not used.intersection(accepted):
            alerts.append(accepted);used.update(accepted)
    alerts.sort(key=lambda a:(-len(a),-max(allrows[i]['n'] for i in a)))
    return bydesk,{'checked':latest,'rows':allrows,'topics':topics,'groups':clusters,'signals':alerts[:3]}, {r['u']:{'s':r['s'],'t':r['t'],'time':latest} for r in allrows}
def build_files(package,pubs,root,*,bodies=None):
    def read(name):
        p=root/name
        if p.is_symlink():raise ValueError('unsafe metadata path')
        if not p.is_file():return {}
        if p.stat().st_size>96*1024*1024:raise ValueError('oversize reader input')
        return json.loads(p.read_bytes())
    metadata=read('reader-metadata-input.json');prior=read('reader-prior-input.json')
    cache=[{} for _ in range(16)]
    if bodies is not None:
        from reader_policy import validated,display_feed
        for ed in package['editions'].values():
            for sid,title,url,_ts,_pic in ed['stories'].values():
                if url in bodies or sid not in pubs:continue
                m=metadata.setdefault(url,{})
                # Legacy paragraphs have unknown provenance; keep the old URL, never claim full text.
                if m.get('by') and not publisher_author(m['by'],pubs[sid]):m.pop('by',None)
                proof=validated(m.pop('reader',None),url,title,pubs[sid],m.get('by'),_pic)
                prior_lines=m.pop('paragraphs',None)
                feed=m.pop('feed',None)
                proof=display_feed(proof,feed,url,pubs[sid],_pic,prior_lines,m.get('first',''))
                if m.get('pageText') and proof['mode']=='source' and not (feed or {}).get('restricted') and proof.get('why')!='excerpt-or-restricted':
                    from article_text import present
                    proof=present(proof,m,url,sid,title)
                    if proof.get('pageAt'):
                        from article_text import identity
                        ck=identity(sid,title,url)
                        cache[int(ck[0],16)][ck]=m.pop('pageText')
                        m['readVariant']='page'
                m['readMode']=proof['mode'];bodies[url]=proof
                if proof.get('textHtml'):m['readVariant']='text-only'
                if proof.get('previewHtml'):m['hasPreview']=True
    bydesk,index,hist=make(package,pubs,metadata,prior)
    enc=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    from hashlib import sha256
    for row in index['rows']:
        if (bodies or {}).get(row['u'],{}).get('mode') in ('feed','full'):
            row.update(key=sha256(row['u'].encode()).hexdigest()[:24],local=True)
    out={'field/coverage.json':enc(index)}
    if bodies is not None:
        for i,chunk in enumerate(cache):
            out['field/paper-'+format(i,'x')+'.json']=enc(chunk)
        full=sorted({k for ed in package['editions'].values() for k,r in ed['stories'].items() if bodies.get(r[2],{}).get('mode')=='full'})
        text_only=sorted({k for ed in package['editions'].values() for k,r in ed['stories'].items() if bodies.get(r[2],{}).get('textHtml')})
        feed=sorted({k for ed in package['editions'].values() for k,r in ed['stories'].items() if bodies.get(r[2],{}).get('mode')=='feed'})
        preview=sorted({k for ed in package['editions'].values() for k,r in ed['stories'].items() if bodies.get(r[2],{}).get('previewHtml')})
        out['field/readable.json']=enc({'checked':index['checked'],'full':full,'feed':feed,'local':sorted(set(full)|set(feed)),'textOnly':text_only,'preview':preview})
        counts=Counter(v['mode'] for v in bodies.values());reasons=Counter(v.get('why','unknown') for v in bodies.values())
        out['field/reader-coverage.json']=enc({'checked':index['checked'],'unique':len(bodies),'routes':dict(counts),'textOnlyAlternative':sum(bool(v.get('textHtml')) for v in bodies.values()),'previewText':sum(bool(v.get('previewHtml')) for v in bodies.values()),'reasons':dict(reasons)})
    # Send only the matched publisher IDs with the existing desk sidecar.
    # Keep the full cross-desk comparison file lazy.
    related={(index['rows'][i]['s'],index['rows'][i]['u']):[index['rows'][j]['s'] for j in group if j!=i]
             for i,group in index['groups'].items()}
    for desk,values in bydesk.items():
        packet=package['editions'][desk]
        matches={key:related[(r[0],r[2])] for key,r in packet['stories'].items() if (r[0],r[2]) in related}
        out['field/'+desk+'.json']=enc({'checked':packet['checked'],'stories':values,'related':matches})
    # lightweight signal only; the comparison corpus is fetched exclusively upon request.
    signal=index['signals'][0] if index['signals'] else []
    out['field/signals.json']=enc({'checked':index['checked'],'reports':[index['rows'][i] for i in signal]})
    out.update(topic_pages.generate(index,pubs,metadata,package['manifest']))
    return out
