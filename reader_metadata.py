"""Reader Studio 1.5. Public feed metadata, narrow comparators, strict provenance.
No extra article requests, inference service or prose generation at reader runtime."""
from collections import defaultdict,Counter
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urlsplit
import json,re,math,unicodedata
from pathlib import Path
import topic_pages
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
def head_fields(markup,title):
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
    return fields(who,h.tags.get('og:description') or h.tags.get('description') or '',title,'Publisher HTML metadata')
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

def xml(i,title):
    who=i.findtext('creator') or i.findtext('author/name') or i.findtext('author') or ''
    desc=next((i.findtext(t) for t in ('description','summary','encoded','content') if i.findtext(t)),'')
    meta=fields(who,desc,title)
    return attach_text(meta,title,(ET.tostring(el,encoding='unicode',method='html') if len(el) else el.text
        for tag in ('encoded','content','description','summary') for el in i.findall(tag) if not el.get('src')))
def wp(i,title):
    emb=(i.get('_embedded') or {}).get('author',[])
    meta=fields(next((a['name'] for a in emb if isinstance(a,dict) and isinstance(a.get('name'),str)),''),(i.get('excerpt') or {}).get('rendered',''),title)
    content=i.get('content') or {}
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
    if bodies is not None:
        for url,m in metadata.items():
            paragraphs=m.pop('paragraphs',None)
            if paragraphs:bodies[url]=paragraphs
    bydesk,index,hist=make(package,pubs,metadata,prior)
    enc=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    out={'field/coverage.json':enc(index)}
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
