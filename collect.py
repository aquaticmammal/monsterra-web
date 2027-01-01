"""One bounded collection per public, catalogued HTTPS feed; all desks reuse its output.

Only catalogued feed URLs and the explicitly opted-in, bounded article-head
metadata assistance are fetched. No general article crawling.
Photo URLs are validated link metadata (not downloaded or republished).
A prior good edition remains available when its replacement is incomplete.
"""
import argparse
import concurrent.futures as futures
import hashlib
import html
import ipaddress
import http.client
import ssl
from urllib.robotparser import RobotFileParser
import math
from html.parser import HTMLParser
import json
import re
import socket
import subprocess
import threading
import time
import xml.etree.ElementTree as ET
from collections import defaultdict, deque
from datetime import datetime,timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit,urljoin,unquote,parse_qs

ROOT=Path(__file__).resolve().parent
config=json.loads((ROOT/'sources.json').read_text('utf8'))
sources=config['sources']
screens=config['screens']
desks={s['id']:s for s in screens}
DATA_DESKS=[s for s in screens if s['kind']!='module']
MAIN='iran-palestine'
WORLD='world'
DAY=86400
MAX_RAW=5_000_000
MAX_PACKAGE=50_000_000
AGGREGATE_CAP={'all':720,'all-news-2':540,'all-all':960}
MAIN_LIMIT=456
OTHER_LIMIT=2000
MAX_WORKERS=12
MAX_COLLECTION_SECONDS=720
MAX_PREVIOUS_SECONDS=120
ID_RE=re.compile(r'[a-z0-9][a-z0-9-]{0,127}')
HOST_RE=re.compile(r'[a-z0-9][a-z0-9.-]*\.[a-z]{2,63}')
EXTRA_PHOTOS={
    'Tehran Times':['media.tehrantimes.com','media.mehrnews.com'],
    'The Cradle':['thecradle-main.oss-eu-central-1.aliyuncs.com'],
}
SUPPORTED_FORMATS={'','reddit-rss','wordpress-json'}
BASE_ALLOWED='https://monsterra-news.pages.dev'

def require(ok,msg='invalid edition'):
    if not ok:raise ValueError(msg)

def stamp(t):return datetime.fromtimestamp(t,timezone.utc).isoformat(timespec='seconds')
MONTHS_ES=dict(zip('ene feb mar abr may jun jul ago sep oct nov dic'.split(),
                   'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()))

def source_date(value,v):
    if v.get('dateLocale')=='es':
        value=re.sub(r'(?<=\d )([A-Za-z]{3})(?= \d{4} )',
                     lambda m:MONTHS_ES.get(m[1].lower(),m[1]),value)
    # Match older local Python to the Actions runner for +0000 ISO offsets.
    if re.match(r'^\d{4}-\d\d-\d\dT',value):value=re.sub(r'([+-]\d\d)(\d\d)$',r'\1:\2',value)
    return date(value)

def date(s):
    try:
        try:d=datetime.fromisoformat(s.replace('Z','+00:00'))
        except ValueError:d=parsedate_to_datetime(s)
        return int(d.timestamp()) if d.tzinfo else 0
    except (ValueError,TypeError,OverflowError,AttributeError):return 0

def public_host(host):
    if not isinstance(host,str) or len(host)>253 or not HOST_RE.fullmatch(host):return False
    if host.endswith(('.local','.localhost','.internal','.lan','.home','.test','.invalid')):return False
    return not any(not p or p.startswith('-') or p.endswith('-') or len(p)>63 for p in host.split('.'))

def https_host(url,limit=1800):
    if not isinstance(url,str) or not 0<len(url)<=limit or re.search(r'[\x00-\x20\\]',url):return None
    try:
        u=urlsplit(url)
        # No IP literals, credentials, ports, fragments on endpoints, or encoded host.
        return u.hostname if u.scheme=='https' and u.netloc==u.hostname and public_host(u.hostname) else None
    except ValueError:return None

def publisher_hosts(v):
    return sorted({h for h in (https_host(v['site']),https_host(v['url'])) if h} | set(v.get('articleHosts',[])))

def safe(link,v):
    return https_host(link) in publisher_hosts(v)


def legacy_photo_hosts(v):
    return sorted(set(publisher_hosts(v))|{h for h in EXTRA_PHOTOS.get(v['name'],[]) if public_host(h)})

def photo_hosts(v):
    return sorted(set(legacy_photo_hosts(v))|{h for h in v.get('photoHosts',[]) if public_host(h)})

def picture_ok(link,v):
    host=https_host(link,1500)
    if host not in photo_hosts(v) or not isinstance(link,str) or re.search(r'/pixel|gravatar|\.svg|\.mp[34]|\.m3u8|\.mpd|\.pdf|tracking',link,re.I):return False
    parsed=urlsplit(link)
    path=unquote(parsed.path)
    prefixes=v.get('photoPaths',{}).get(host)
    if prefixes and not any(path.startswith(p) for p in prefixes):return False
    if '..' in path.split('/') or '\\' in path:return False
    # These shared image-transformation services must not point to arbitrary
    # external fetches. Their verified source-specific paths remain constrained.
    if host=='substackcdn.com':
        if '/https://' not in path:return False
        target='https://'+path.split('/https://',1)[1]
        origin=https_host(target)
        if origin not in ('substack-post-media.s3.amazonaws.com','substack-video.s3.amazonaws.com'):return False
        if not any(urlsplit(target).path.startswith(p) for p in ('/public/images/','/video_upload/post/')):return False
    if host=='npr.brightspotcdn.com':
        query=parse_qs(parsed.query)
        if 'url' in query:
            if len(query['url'])!=1:return False
            target=query['url'][0]
            if https_host(target)!='npr-production-npr.s3.us-east-1.amazonaws.com' or not urlsplit(target).path.startswith('/brightspot/'):return False
    return True

def usable_photo_reference(link,v):
    """Photo quality gate, separate from old packet integrity and URL security.
    A publisher homepage and the observed Revelator footer badge are not
    article photos. Do not reject unrelated or legitimately repeated wire images.
    """
    if not picture_ok(link,v):return False
    u=urlsplit(link);page=urlsplit(v['site'])
    if u.netloc==page.netloc and not u.query and u.path.rstrip('/')==page.path.rstrip('/'):
        return False
    if v.get('name')=='The Revelator' and u.path.lower().endswith('/cc4-by-nc-nd-300x105-1.png'):
        return False
    return True

def desk_sources(s):
    if s['kind']=='aggregate':
        return list(dict.fromkeys(sid for ss in screens if ss['kind']=='regular' and
            (s['id']=='all-all' or ss['group']==s['group']) for lane in ss['lanes'] for sid in lane['sources']))
    return list(dict.fromkeys(sid for lane in s['lanes'] for sid in lane['sources']))

def eligible_age(s):
    # The hard-news edition retains its existing 7-day window. Slow publishing
    # arts/curiosity desks may show clearly dated essays for up to 90 days.
    return (90 if s['group']=='curiosity' or s['id']=='all-all' else 7)*DAY

def limit_for(s):
    return MAIN_LIMIT if s['id']==MAIN else AGGREGATE_CAP.get(s['id'],OTHER_LIMIT)

def validate_catalog():
    require(len(desks)==len(screens) and len(screens)==33,'catalog desk count')
    require(sum(s['kind']=='regular' for s in screens)==22,'regular count')
    require(sum(s['kind']=='aggregate' for s in screens)==3,'aggregate count')
    require(len(sources)==395,'catalog source count')
    for sid,v in sources.items():
        require(ID_RE.fullmatch(sid) and isinstance(v['name'],str) and 1<=len(v['name'])<=120,'bad source')
        require(isinstance(v['enabled'],bool),'source enabled')
        require(re.fullmatch(r'[a-z]{2}(?:-[a-zA-Z]{2})?',v.get('language','en')),'source language')

        extra=v.get('articleHosts',[])
        require(isinstance(extra,list) and len(extra)<=2 and all(public_host(h) for h in extra),'invalid publisher hosts')
        require(type(v.get('atomPermalink',False)) is bool and type(v.get('upgradeArticleHttps',False)) is bool and v.get('dateLocale','') in ('','es'),'invalid adapter')
        ph=v.get('photoHosts',[])
        pp=v.get('photoPaths',{})
        require(isinstance(ph,list) and len(ph)<=24 and len(ph)==len(set(ph)) and all(public_host(h) for h in ph),'invalid source photo hosts')
        require(isinstance(pp,dict) and all(h in ph and isinstance(prefixes,list) and bool(prefixes) and all(isinstance(p,str) and p.startswith('/') and not p.startswith('//') and len(p)<=200 and not re.search(r'[\x00-\x20\\]',p) for p in prefixes) for h,prefixes in pp.items()),'invalid photo path policy')
        require(v.get('articleImageFallback',False) is (sid in ARTICLE_METADATA_SOURCES),'unexpected article metadata source')
        if v['enabled']:
            require(https_host(v['site']) and https_host(v['url']) and not urlsplit(v['url']).fragment,'unsafe configured source')
            require(v.get('feedFormat','') in SUPPORTED_FORMATS,'unknown enabled feed format')
    for s in screens:
        require(ID_RE.fullmatch(s['id']) and s['kind'] in ('regular','aggregate','module') and s['group'] in ('news','curiosity'),'bad screen')
        require(isinstance(s['label'],str) and 1<=len(s['label'])<=100 and 1<=len(s['lanes'])<=3,'bad lanes')
        for l in s['lanes']:
            require(re.fullmatch(r'#[a-fA-F0-9]{6}',l['accent']) and 1<=len(l['lane'])<=100,'bad lane')
            require(len(l['sources'])==len(set(l['sources'])) and all(k in sources for k in l['sources']),'unknown/duplicate source')
        if s['kind']=='module':require(ID_RE.fullmatch(s['moduleId']),'bad module')
        else:require(s['id'] in AGGREGATE_CAP or all(l['sources'] for l in s['lanes']),'empty lane definitions')

# Serialize requests per hostname and leave a small quiet interval. Workers
# process groups, not individual tasks that contend for the same host.
def fetch(url,timeout=16,allowed_endpoints=None):
    host=https_host(url)
    require(host and not urlsplit(url).fragment,'invalid HTTPS endpoint')
    if allowed_endpoints is not None:require(url in allowed_endpoints,'endpoint not in catalog')
    addrs=socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM)
    ips=sorted({a[4][0] for a in addrs})
    require(ips and all(ipaddress.ip_address(ip).is_global for ip in ips),'nonpublic DNS response')
    # Resolve/pin IP, verify certificate, prohibit proxy, redirects and protocols
    # other than HTTPS. Never read a user curlrc or disable certificate checks.
    args=['curl','-q','--noproxy','*','--resolve',f'{host}:443:{ips[0]}','--proto','=https',
          '--fail','-sS','--connect-timeout','7','--max-time',str(timeout),'--max-filesize',str(MAX_RAW),
          '-A','Monsterra/1.0 (RSS reader)','-w','\n%{http_code}',url]
    raw=subprocess.run(args,capture_output=True,check=True,timeout=timeout+3).stdout
    data,code=raw.rsplit(b'\n',1)
    if code!=b'200' and re.fullmatch(rb'[1-5][0-9]{2}',code):
        raise ValueError('HTTP '+code.decode('ascii'))
    require(code==b'200' and 0<len(data)<=MAX_RAW,'not a bounded 200 response')
    return decode_response(data)


def decode_response(data):
    # Some publishers return gzip even without Accept-Encoding. Cap both
    # sides of decompression, then apply the usual feed validation.
    if not data.startswith(b'\x1f\x8b'):return data
    import zlib
    stream=zlib.decompressobj(16+zlib.MAX_WBITS)
    raw=stream.decompress(data,MAX_RAW+1)
    require(stream.eof and not stream.unused_data and 0<len(raw)<=MAX_RAW,'invalid or oversize gzip response')
    return raw


def media_candidates(item,atom_images=()):
    """Read image references from nested Media RSS, enclosure and encoded HTML.
    No link or media requests, no arbitrary attribute harvesting, and no video.
    Dimensions, where supplied, prefer a usable card-sized photo over a tiny
    thumbnail or multi-megabyte original.
    """
    found=[]
    def dimension(v):
        try:return int(str(v or '').rstrip('px'))
        except (TypeError,ValueError):return 0
    def add(url,width=0,height=0,priority=2):
        if not isinstance(url,str) or not url.strip() or len(url)>1800:return
        w,h=dimension(width),dimension(height)
        if (w and w<80) or (h and h<60):return
        found.append((url,w,h,priority))
    # Atom attachment declarations come only from the direct, namespaced
    # links on this entry (not its source/feed metadata or a foreign extension).
    for x in atom_images:
        add(x.get('href'),x.get('width'),x.get('height'),1)
    class HTMLImages(HTMLParser):
        def handle_starttag(self,tag,attrs):
            if tag.lower()!='img':return
            a=dict(attrs)
            for k in ('data-src','data-original','src'):
                if a.get(k):add(a[k],a.get('width'),a.get('height'),3)
            # Only conventional width descriptors. If an URL has commas,
            # retain the literal URL when followed by a width descriptor.
            for match in re.finditer(r'(https://[^\s]+)\s+(\d+)w(?:\s*,|\s*$)',a.get('srcset','') or ''):
                add(match[1].rstrip(','),int(match[2]),0,3)
    for x in item.iter():
        tag=x.tag.split('}')[-1].lower() if isinstance(x.tag,str) else ''
        if tag in ('content','thumbnail','enclosure','image','img'):
            mime=(x.get('type') or '').lower()
            medium=(x.get('medium') or '').lower()
            url=x.get('url') or x.get('src') or x.get('data-src')
            if tag=='image' and not url:url=x.findtext('url') or x.text
            if tag=='img':
                add(url,x.get('width'),x.get('height'),3)
            elif medium not in ('','image') or mime and not (mime=='image' or mime.startswith('image/')):
                pass
            elif tag in ('thumbnail','image') or medium=='image' or mime=='image' or mime.startswith('image/') or (
                url and re.search(r'\.(?:jpe?g|png|webp|avif|gif)(?:$|[?#])',url,re.I)):
                add(url,x.get('width'),x.get('height'),0 if tag=='content' else 1)
        if tag in ('description','encoded','content','summary') and x.text and '<img' in x.text.lower():
            try:HTMLImages().feed(x.text[:300000])
            except (ValueError,TypeError):pass
    return found[:256]

def legacy_picture_urls(i):
    urls=[]
    for x in i:
        if x.tag in ('thumbnail','content','enclosure') and x.get('url') and x.get('type','image/').startswith('image/') and x.get('medium','image').lower()=='image':urls.append(x.get('url'))
        if x.tag=='image' and x.text:urls.append(x.text)
    for tag in ('description','encoded','content'):
        urls.extend(re.findall(r'<img[^>]*?\s(?:data-)?src=["\x27]([^"\x27]+)',i.findtext(tag) or '',re.I))
    return urls

def picture(i,v,atom_images=()):
    # Keep previously accepted pictures byte-for-byte. New metadata/CDNs fill
    # holes rather than changing familiar images on the original desk.
    legacy=first_photo(legacy_picture_urls(i),v,legacy=True)
    if legacy:return legacy
    ranked=[]
    seen=set()
    for num,(raw,w,h,priority) in enumerate(media_candidates(i,atom_images)):
        link=urljoin(v['site'],html.unescape(raw.strip()))
        if link in seen or not usable_photo_reference(link,v):continue
        seen.add(link)
        # Target ~720 px for a scrolling newspaper card. Prefer actual photo
        # metadata to encoded thumbnails of unknown dimensions.
        score=abs(math.log(w/720)) if w else .85
        if w and w<320:score+=2
        if '/thumbnail/' in link or 'width=140' in link:score+=1
        ranked.append((score+.06*priority,num,link))
    if ranked:return min(ranked)[2]
    return ''

def first_photo(urls,v,legacy=False):
    for raw in urls:
        if not isinstance(raw,str):continue
        link=urljoin(v['site'],html.unescape(raw.strip()))
        if usable_photo_reference(link,v) and (not legacy or https_host(link) in legacy_photo_hosts(v)):return link
    return ''

def title_text(raw):
    return ' '.join(re.sub('<[^>]+>','',html.unescape(raw or '')).split())[:280]

class FeedTree(ET.TreeBuilder):
    def doctype(self,name,pubid,system):
        raise ValueError('unsupported XML')

def extract(raw,v,metadata=None):
    import reader_metadata as field
    if v.get('feedFormat')=='wordpress-json':
        # Existing catalog uses this adapter for Civil Eats, specifically the
        # WordPress posts endpoint; use only public canonical link and image metadata.
        rows=json.loads(raw)
        require(isinstance(rows,list),'not WP posts')
        for i in rows[:100]:
            if not isinstance(i,dict):continue
            title=title_text((i.get('title') or {}).get('rendered',''))
            rawlink=i.get('link')
            if not isinstance(rawlink,str):continue
            url=urljoin(v['site'],rawlink).split('#')[0]
            rawdate=i.get('date_gmt') or ''
            when=date(rawdate+'Z' if rawdate and not rawdate.endswith('Z') else rawdate)
            imgs=[]
            for m in (i.get('_embedded') or {}).get('wp:featuredmedia',[]):
                if isinstance(m,dict):imgs.append(m.get('source_url'))
            if safe(url,v) and title and when:
                field.put(metadata,url,field.wp(i,title,url,v));yield [title,url,when,first_photo(imgs,v)]
        return
    require(v.get('feedFormat','') in ('','reddit-rss'),'unsupported feed format')
    require(len(raw)<=MAX_RAW and b'\0' not in raw and b'<!ENTITY' not in raw.upper(),'unsupported XML')
    # Some publishers append metrics after the RSS closing tag.
    if b'</rss>' in raw:raw=raw.split(b'</rss>',1)[0]+b'</rss>'
    # Reject real DTDs in the parser, before any internal subset can be
    # processed. An HTML doctype inside a CDATA description is inert text.
    root=ET.fromstring(raw,parser=ET.XMLParser(target=FeedTree()))
    # Preserve namespace information for the new Atom attachment path before
    # the established RSS/Atom normalization below. Channel artwork and
    # arbitrary foreign link tags are not an entry's photo.
    atom='{http://www.w3.org/2005/Atom}'
    raster_types={'image/jpeg','image/jpg','image/png','image/webp','image/avif','image/gif'}
    attachment_refs={entry:[link for link in entry.findall(atom+'link')
        if (link.get('rel') or '').lower()=='enclosure'
        and (link.get('type') or '').split(';',1)[0].strip().lower() in raster_types]
        for entry in root.findall(atom+'entry')} if root.tag==atom+'feed' else {}
    observations={entry:field.observe(entry) for entry in root.iter() if entry.tag in ('item','{http://purl.org/rss/1.0/}item',atom+'entry')} if metadata is not None else {}
    author_refs={entry:field.feed_author(entry) for entry in observations}
    for e in root.iter():e.tag=e.tag.split('}')[-1]
    require(root.tag.lower() in ('rss','feed','rdf'),'not RSS or Atom')
    for i in (list(root.iter('item'))+list(root.iter('entry')))[:300]:
        link=next((x.get('href') or x.text for x in i.findall('link') if x.get('rel','alternate')=='alternate'),None)
        if not link and v.get('atomPermalink') and root.tag=='feed':
            candidate=(i.findtext('id') or '').strip()
            if safe(candidate,v):link=candidate
        if not link:continue
        url=urljoin(v['site'],link.strip()).split('#')[0]
        # Only these catalogued publishers still emit http article links.
        # No cleartext request is made. safe() checks the resulting exact host.
        if v.get('upgradeArticleHttps') and url.startswith('http://'):url='https://'+url[7:]
        when=source_date(next((i.findtext(k) for k in ['pubDate','published','date','updated'] if i.findtext(k)),''),v)
        title=title_text(i.findtext('title') or '')
        if safe(url,v) and title and when:
            field.put(metadata,url,field.xml(i,title,url,v,observations.get(i,([], '', set())),author_refs.get(i,'')));yield [title,url,when,picture(i,v,attachment_refs.get(i,()))]

def failure_label(error):
    # Never publish arbitrary exception text, response fragments or URLs.
    if isinstance(error,subprocess.CalledProcessError):
        tail=(error.stdout or b'')[-4:]
        if re.fullmatch(rb'\n[1-5][0-9]{2}',tail):return 'HTTP '+tail[1:].decode('ascii')
        return 'curl '+str(error.returncode)
    if isinstance(error,ValueError):
        msg=str(error)
        if re.fullmatch(r'HTTP [1-5][0-9]{2}',msg) or msg in (
                'no usable links','not RSS or Atom','unsupported XML','nonpublic DNS response',
                'not a bounded 200 response'):return msg
    return type(error).__name__

def collect_feeds(metadata=None):
    started=time.monotonic()
    grouped=defaultdict(list)
    for sid,v in sources.items():
        if v['enabled']:grouped[v['url']].append(sid)
    hosts=defaultdict(list)
    priority=set(desk_sources(desks[MAIN]))
    for url,sids in sorted(grouped.items(),key=lambda e:(not bool(priority.intersection(e[1])),e[0])):
        hosts[https_host(url)].append((url,sids))
    deadline=time.monotonic()+MAX_COLLECTION_SECONDS
    allow=frozenset(grouped)
    def collect_host(items):
        result={}
        metrics=dict(received_body_bytes=0,http_success=0,http_failure=0,deadline_skips=0,parsed_endpoints=0)
        for url,sids in items:
            if time.monotonic()>=deadline:
                result.update(dict.fromkeys(sids,None));metrics['deadline_skips']+=1;continue
            try:raw=fetch(url,allowed_endpoints=allow)
            except Exception as e:
                metrics['http_failure']+=1
                for sid in sids:print(sid,'failed:',failure_label(e),flush=True)
                result.update(dict.fromkeys(sids,None))
            else:
                metrics['http_success']+=1
                metrics['received_body_bytes']+=len(raw)
                # Normally one byte packet is shared by all aliases. teleSUR
                # intermittently returns an invalid XML response and a valid
                # one immediately after. Permit exactly one fresh same-URL
                # retry; never repair unsafe XML or bypass the parser guard.
                retried=False
                for sid in sids:
                    try:
                        rows=list(extract(raw,sources[sid],metadata))
                        require(rows,'no usable links')
                        result[sid]=rows
                        print(sid,len(rows),stamp(max(i[2] for i in rows))[:10],flush=True)
                    except Exception as e:
                        if (sid=='telesur-english-ce590f08' and not retried and time.monotonic()+18<deadline
                            and failure_label(e) in ('ParseError','unsupported XML')):
                            retried=True
                            try:
                                time.sleep(.5);raw=fetch(url,allowed_endpoints=allow)
                                metrics['received_body_bytes']+=len(raw)
                                rows=list(extract(raw,sources[sid],metadata));require(rows,'no usable links')
                                result[sid]=rows
                                print(sid,len(rows),'verified retry',stamp(max(i[2] for i in rows))[:10],flush=True)
                                continue
                            except Exception as second:e=second
                        print(sid,'failed:',failure_label(e),flush=True)
                        result[sid]=None
                if any(result.get(sid) for sid in sids):metrics['parsed_endpoints']+=1
            time.sleep(.5)
        return result,metrics
    result={}
    totals=dict(received_body_bytes=0,http_success=0,http_failure=0,deadline_skips=0,parsed_endpoints=0)
    # One concurrent request per host; limit distinct hosts to twelve.
    order=sorted(hosts.items(),key=lambda e:(not any(priority.intersection(sids) for _,sids in e[1]),e[0]))
    with futures.ThreadPoolExecutor(MAX_WORKERS) as pool:
        for pending in futures.as_completed([pool.submit(collect_host,items) for _,items in order]):
            rows,metrics=pending.result()
            result.update(rows)
            for key,value in metrics.items():totals[key]+=value
    print('Feed collection summary',json.dumps(dict(unique_endpoints=len(grouped),**totals,elapsed_seconds=round(time.monotonic()-started,2))),flush=True)
    return result


# Optional, narrowly scoped metadata assistance for three publishers whose
# actual RSS samples contained no image references. No arbitrary article or
# image requests are accepted. Only canonical story links from those fetched
# feeds are eligible and each source gets at most two head requests per run.
ARTICLE_METADATA_SOURCES=frozenset(('al-jazeera-fcfd0998','dw-6ba6f022','inside-climate-news-24314789'))
ARTICLE_HEAD_LIMIT=131072
ROBOTS_LIMIT=65536
ARTICLE_LIMIT_PER_SOURCE=2
METADATA_AGENT='Monsterra'

class PinnedHTTPS(http.client.HTTPSConnection):
    def __init__(self,host,ip):
        super().__init__(host,443,timeout=5,context=ssl.create_default_context())
        self.ip=ip
    def connect(self):
        sock=socket.create_connection((self.ip,443),timeout=self.timeout)
        try:self.sock=self._context.wrap_socket(sock,server_hostname=self.host)
        except BaseException:
            sock.close()
            raise

def metadata_prefix(url,cap,head_only,*,article=False):
    """Memory-only bounded HTTPS read. Never follow redirects or proxy."""
    host=https_host(url)
    require(host and not urlsplit(url).fragment,'unsafe metadata URL')
    require((article and not head_only and cap==1500000) or (not article and cap in (ROBOTS_LIMIT,ARTICLE_HEAD_LIMIT)),'bad metadata byte budget')
    u=urlsplit(url)
    ips=sorted({a[4][0] for a in socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM)})
    require(ips and all(ipaddress.ip_address(i).is_global for i in ips),'nonpublic DNS response')
    con=PinnedHTTPS(host,ips[0]);body=bytearray();done=False
    deadline=time.monotonic()+8
    try:
        path=u.path or '/'
        if u.query:path+='?'+u.query
        headers={'User-Agent':'Monsterra/2.0 (text reader)' if article else 'Monsterra/1.0 (public RSS image metadata reader)',
            'Accept':'text/html,application/xhtml+xml' if head_only or article else 'text/plain',
            'Accept-Encoding':'identity','Connection':'close'}
        if head_only:headers['Range']=f'bytes=0-{cap-1}'
        con.request('GET',path,headers=headers)
        r=con.getresponse();status=r.status;typ=(r.getheader('Content-Type','') or '').lower()
        if status not in ((200,206) if head_only else (200,)):return status,b'',False
        if head_only and not any(t in typ for t in ('text/html','application/xhtml+xml')):return status,b'',False
        if article:
            from article_text import STOP
            if 'text/html' not in typ or STOP.search(','.join(r.headers.get_all('X-Robots-Tag',[]))) or 'no-store' in r.getheader('Cache-Control','').lower():return status,b'',False
        elif not head_only and 'text/plain' not in typ:return status,b'',False
        if r.getheader('Content-Encoding','identity').lower() not in ('','identity'):return status,b'',False
        while len(body)<cap and time.monotonic()<deadline:
            if con.sock:con.sock.settimeout(max(.1,min(5,deadline-time.monotonic())))
            chunk=r.read(min(8192,cap-len(body)))
            if not chunk:done=True;break
            body.extend(chunk)
            if head_only and (b'</head>' in body.lower() or b'<body' in body.lower()):done=True;break
            if r.isclosed() or r.length==0:done=True;break
        return status,bytes(body),done
    finally:con.close()

def robots_permission(body,url):
    """Conservative publisher policy: parser plus wildcard disallow guard.
    Unknown/partial policy is rejected before this function is called.
    A matching disallow is treated as a stop even when an allow might override.
    """
    text=body.decode('utf8','replace')
    if not re.search(r'^\s*user-agent\s*:',text,re.I|re.M):return False,0
    parser=RobotFileParser();parser.parse(text.splitlines())
    if not parser.can_fetch(METADATA_AGENT,url):return False,0
    ua=[];rules=False
    target=urlsplit(url).path or '/'
    if urlsplit(url).query:target+='?'+urlsplit(url).query
    for raw in text.splitlines():
        fields=raw.split('#',1)[0].split(':',1)
        if len(fields)!=2:continue
        key,value=(x.strip() for x in fields)
        key=key.lower()
        if key=='user-agent':
            if rules:ua=[];rules=False
            ua.append(value.lower())
        elif key in ('allow','disallow'):
            rules=True
            if key=='disallow' and value and any(u=='*' or METADATA_AGENT.lower().startswith(u) for u in ua if u):
                pattern=re.escape(value.rstrip('$')).replace(r'\*','.*')+('$' if value.endswith('$') else '')
                if re.match(pattern,target) or re.match(pattern,unquote(target)):return False,0
    delay=parser.crawl_delay(METADATA_AGENT) or parser.crawl_delay('*') or 0
    rate=parser.request_rate(METADATA_AGENT) or parser.request_rate('*')
    if rate and rate.requests>0:delay=max(delay,rate.seconds/rate.requests)
    if delay>1:return False,delay
    return True,max(.5,delay)

def head_image(body,url,v):
    """Read only declared OpenGraph/Twitter image metadata, never body content."""
    class Meta(HTMLParser):
        def __init__(self):super().__init__(convert_charrefs=True);self.refs=[];self.finished=False
        def handle_endtag(self,tag):
            if tag=='head':self.finished=True
        def handle_starttag(self,tag,attrs):
            if tag=='body':self.finished=True
            if self.finished or tag!='meta':return
            a=dict(attrs);key=(a.get('property') or a.get('name') or '').lower()
            if key in ('og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'):
                if a.get('content'):self.refs.append((0 if key.startswith('og:') else 1,a['content']))
    parser=Meta()
    try:parser.feed(body.decode('utf8','replace'))
    except (ValueError,TypeError):return ''
    for _,value in sorted(parser.refs,key=lambda x:x[0]):
        link=urljoin(url,html.unescape(value.strip()))
        if usable_photo_reference(link,v) and not re.search(r'/(?:logo|favicon|avatar|placeholder|default-social|og-default)(?:[/_.-]|$)',urlsplit(link).path,re.I):return link
    return ''

def retain_matching_photos(result,prior):
    saved={}
    for d in prior.values():
        for r in d['stories'].values():
            if len(r)>4 and r[0] in sources and sources[r[0]]['enabled'] and usable_photo_reference(r[4],sources[r[0]]):
                saved.setdefault((r[0],r[2]),r[4])
    reused=0
    for sid,rows in result.items():
        for r in rows or []:
            url=r[1]
            if not r[3] and (sid,url) in saved:
                r[3]=saved[sid,url];reused+=1
    return reused

def assist_article_photos(result,prior,now,metadata=None):
    """Only source-approved, metadata-absent RSS; max 2 canonical heads/source.
    Check robots once per host, avoid redirects, paywall/403 workarounds,
    arbitrary URLs, body storage or image downloads. Retain previously accepted
    metadata for identical stories so later passes need fewer requests.
    """
    started=time.monotonic()
    reused=retain_matching_photos(result,prior)
    # The previous all-or-nothing publisher rule protected the small head
    # request budget. Keep that budget, but spend it only on missing eligible
    # rows, even when another item from the same feed already has a picture.
    eligible={sid:eligible_source_rows(result.get(sid),sources[sid],now,7*DAY)
        for sid in sorted(ARTICLE_METADATA_SOURCES)
        if sources[sid].get('articleImageFallback') is True and result.get(sid)}
    absent=[sid for sid,rows in eligible.items() if any(not r[3] for r in rows)]
    def source_assist(sid):
        stats=dict(robots_checks=0,article_requests=0,received_bytes=0,accepted=0,blocked=0)
        v=sources[sid]
        candidates=[r for r in eligible[sid] if not r[3]]
        if not candidates:return stats
        host=https_host(candidates[0][1])
        candidates=[r for r in candidates if https_host(r[1])==host][:ARTICLE_LIMIT_PER_SOURCE]
        try:
            stats['robots_checks']+=1
            status,body,done=metadata_prefix('https://'+host+'/robots.txt',ROBOTS_LIMIT,False)
            stats['received_bytes']+=len(body)
            if status!=200 or not body or not done:
                stats['blocked']+=len(candidates);return stats
        except Exception:
            stats['blocked']+=len(candidates);return stats
        picked=[]
        for row in candidates:
            url=row[1]
            try:
                permitted,delay=robots_permission(body,url)
                if not permitted:stats['blocked']+=1;continue
                time.sleep(delay)
                stats['article_requests']+=1
                status,prefix,_=metadata_prefix(url,ARTICLE_HEAD_LIMIT,True)
                stats['received_bytes']+=len(prefix)
                if status not in (200,206) or not prefix:stats['blocked']+=1;continue
                if metadata is not None:
                    import reader_metadata as field
                    extra=field.head_fields(prefix,row[0],v)
                    if extra:
                        existing=metadata.get(url,{})
                        merged={**extra,**existing}
                        if existing and any(k not in existing for k in ('by','first') if k in extra):merged['method']='Publisher feed and HTML metadata'
                        metadata[url]=merged
                photo=head_image(prefix,url,v)
                if photo:picked.append((row,photo))
                else:stats['blocked']+=1
            except Exception:stats['blocked']+=1
        # An identical social image on two different articles may be a generic
        # site preview. Do not use it as an article photo in this bounded pass.
        repeats=defaultdict(set)
        for row in result[sid]:
            if row[3]:repeats[row[3]].add(row[1])
        for row,photo in picked:repeats[photo].add(row[1])
        for row,photo in picked:
            if repeats[photo]=={row[1]}:row[3]=photo;stats['accepted']+=1
            else:stats['blocked']+=1
        return stats
    totals=dict(robots_checks=0,article_requests=0,received_bytes=0,accepted=0,blocked=0)
    with futures.ThreadPoolExecutor(3) as pool:
        for sid,stats in zip(absent,pool.map(source_assist,absent)):
            for key,val in stats.items():totals[key]+=val
            print('Article metadata source',sid,json.dumps(stats),flush=True)
    print('Article metadata summary',json.dumps(dict(**totals,retained_matching_photos=reused,elapsed_seconds=round(time.monotonic()-started,2))),flush=True)
    return totals

def interleave(keys,stories):
    queues={}
    for key in sorted(keys,key=lambda k:(-stories[k][3],k)):
        queues.setdefault(stories[key][0],deque()).append(key)
    ordered=[]
    while queues:
        for sid,q in list(queues.items()):
            ordered.append(q.popleft())
            if not q:del queues[sid]
    return ordered

def eligible_source_rows(rows,v,now,age):
    # An input feed may repeat a link or contain a timestamp ahead of its
    # publisher clock. Neither can consume the 24-story editorial budget.
    selected=[];seen=set()
    for row in sorted(rows or [],key=lambda r:-r[2]):
        title,url,t,*photo=row
        if not -600<=now-t<=age or not safe(url,v) or url in seen:continue
        selected.append(row);seen.add(url)
        if len(selected)==24:break
    return selected

def shared_source_prior(prior,now):
    """Only reuse already-published metadata with a still-valid source check.
    Pick a source's latest original check, never combine older observations
    with it or advance it. The same story may appear on several desks.
    """
    latest={}
    for d in prior.values():
        for sid,checked in d['sources'].items():
            if sid in sources and sources[sid]['enabled'] and 0<=now-checked<=DAY:
                latest[sid]=max(checked,latest.get(sid,0))
    rows=defaultdict(dict)
    for d in prior.values():
        for key,row in d['stories'].items():
            sid=row[0]
            if sid in latest and d['sources'].get(sid)==latest[sid]:
                rows[sid].setdefault(key,row[1:])
    return {sid:(latest[sid],list(stories.values())) for sid,stories in rows.items()}

ACCOUNTABILITY=re.compile(r'\b(?:solidarity|accountability|genocide|protests?|activists?|boycotts?|divestment|sanctions|lawsuits?|war crimes?|international court|ICC|ICJ|complicity|arms sales|backing Israel|U\.S\. media)\b',re.I)

def make(result,now,prior=None,desk_id=MAIN,shared_prior=None):
    s=desks[desk_id]
    data=dict(version=1,desk=desk_id,checked=now,sources={},stories={},lanes=[])
    observed={}
    for sid in desk_sources(s):
        v=sources[sid]
        if not v['enabled']:continue
        items=result.get(sid)
        checked=now
        if not items:
            local_ts=prior['sources'].get(sid) if prior else None
            shared=(shared_prior or {}).get(sid)
            if shared and (local_ts is None or shared[0]>local_ts):
                checked,items=shared
            elif local_ts is not None and 0<=now-local_ts<=DAY:
                checked=local_ts
                items=[r[1:] for r in prior['stories'].values() if r[0]==sid]
        if not items or not 0<=now-checked<=DAY:continue
        observed[sid]=checked
        for title,url,t,*photo in eligible_source_rows(items,v,now,eligible_age(s)):
            key=hashlib.sha256(url.encode()).hexdigest()[:24]
            image=photo[0] if photo and usable_photo_reference(photo[0],v) else ''
            data['stories'].setdefault(key,[sid,title,url,t,image])
    if s['kind']=='aggregate':
        ordered=interleave(list(data['stories']),data['stories'])[:limit_for(s)]
        data['lanes']=[ordered[i::len(s['lanes'])] for i in range(len(s['lanes']))]
    else:
        for lane in s['lanes']:
            keys=[k for k,r in data['stories'].items() if r[0] in lane['sources']]
            data['lanes'].append(interleave(keys,data['stories'])[:limit_for(s)])
    if desk_id=='palestine-only':
        # Mondoweiss covers both Gaza and accountability abroad. Reserve
        # relevant reports for an otherwise empty third lane, never clone
        # the front lane or empty it to make this one look healthy.
        ground,_,solidarity=data['lanes']
        backup='mondoweiss-6d976870'
        primary=[k for k in solidarity if data['stories'][k][0]!=backup]
        if not primary:
            for k in solidarity:
                if k in ground and len(ground)>1 and ACCOUNTABILITY.search(data['stories'][k][1]):
                    primary.append(k)
                    ground.remove(k)
        data['lanes'][2]=primary
    used=set(k for lane in data['lanes'] for k in lane)
    # A cap protects the main desk's previous validated maximum and all outputs.
    if len(used)>limit_for(s):
        ordered=interleave(list(used),data['stories'])[:limit_for(s)]
        used=set(ordered)
        data['lanes']=[[k for k in lane if k in used] for lane in data['lanes']]
    data['stories']={k:r for k,r in data['stories'].items() if k in used}
    for sid in {r[0] for r in data['stories'].values()}:
        data['sources'][sid]=observed[sid]
    return data

def validate(d,now,partial=False):
    require(isinstance(d,dict) and set(d)=={'version','desk','checked','sources','stories','lanes'} and d['version']==1,'edition schema')
    desk_id=d['desk']
    require(desk_id in desks and desks[desk_id]['kind']!='module','invalid desk')
    s=desks[desk_id]
    t=d['checked']
    require(type(t)==int and -60<=now-t<=3600 and isinstance(d['lanes'],list) and len(d['lanes'])==len(s['lanes']),'invalid time/lane count')
    require(isinstance(d['sources'],dict) and isinstance(d['stories'],dict) and len(d['stories'])<=limit_for(s),'invalid story count')
    members=set(desk_sources(s))
    for sid,ts in d['sources'].items():
        require(sid in members and type(ts)==int and 0<=t-ts<=DAY,'invalid source or check time')
    for k,r in d['stories'].items():
        require(isinstance(r,list) and len(r) in (4,5),'story schema')
        sid,title,url,pub,*photo=r
        require(sid in d['sources'] and type(title)==str and 0<len(title)<=280 and safe(url,sources[sid]),'invalid canonical story')
        require(not photo or isinstance(photo[0],str) and (not photo[0] or picture_ok(photo[0],sources[sid])),'unsafe photo')
        require(hashlib.sha256(url.encode()).hexdigest()[:24]==k and type(pub)==int and -600<=t-pub<=eligible_age(s),'invalid story identity/date')
    used=set()
    for i,lane in enumerate(d['lanes']):
        require(isinstance(lane,list) and all(isinstance(k,str) and k in d['stories'] for k in lane),'missing lane story')
        ids={d['stories'][k][0] for k in lane}
        require(ids.issubset(members if s['kind']=='aggregate' else set(s['lanes'][i]['sources'])) and len(lane)==len(set(lane)),'invalid lane membership')
        used.update(lane)
        if desk_id==MAIN:
            require(len(lane)>=6 and len(ids)>=2 and any(d['sources'][sid]==t for sid in ids),f'main lane {i+1} needs 6 stories, 2 publishers and a fresh fetch')
        elif not partial:require(len(lane)>0,f'{desk_id} lane {i+1} empty')
    require(used==set(d['stories']) and bool(used),'unreferenced/no stories')
    require(set(d['sources'])=={r[0] for r in d['stories'].values()},'unreferenced sources')
    if desk_id==MAIN:require(any(t-r[3]<DAY for r in d['stories'].values()),'main edition has nothing recent')
    else:require(any(ts==t for ts in d['sources'].values()),'nothing directly refreshed')

def json_bytes(d):
    return json.dumps(d,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode('utf8')

def desk_info(s,state,edition=None,reason=''):
    info=dict(id=s['id'],label=s['label'],name=s['label'],group=s['group'],lanes=s['lanes'],state=state,
        checked=edition['checked'] if edition else None,sha256=hashlib.sha256(json_bytes(edition)).hexdigest() if edition else None)
    if s['kind']=='module':info['moduleId']=s['moduleId']
    if reason:info['reason']=reason[:200]
    return info

class PriorEditions(dict):
    """Dictionary of verified documents plus their own matching directory entries."""
    def __init__(self):
        super().__init__();self.entries={}

# v1 desk metadata is append-only for older readers; old entries without these
# fields remain valid. Counts refer to represented source IDs, not article ages.
DETAIL_KEYS={'freshness','freshSourceCount','carriedSourceCount','missingSources',
             'contentChanged','contentChangeObservedAt','contentId'}

def desk_detail(s,state,d,checked,missing,changed,observed):
    require(type(checked)==int and checked>0,'invalid directory time')
    require(d is None or d['checked']<=checked,'desk check cannot follow directory check')
    enabled={sid for sid in desk_sources(s) if sources[sid]['enabled']}
    require(type(missing)==list and all(type(sid)==str and sid in enabled for sid in missing)
            and missing==sorted(set(missing)),'invalid missing sources')
    current=d['sources'] if d else {}
    require(not set(missing).intersection(current),'represented source marked missing')
    fresh=sum(ts==checked for ts in current.values())
    carried=len(current)-fresh
    freshness=('unavailable' if not d else 'retained' if d['checked']<checked else
               'mixed' if carried or missing or state=='delayed' else 'fresh')
    require(changed is None or type(changed)==bool,'invalid content change flag')
    require(observed is None or type(observed)==int and 0<observed<=checked,'invalid observed change time')
    require(changed is not True or observed==checked,'change observation mismatch')
    require(changed is not None or observed is None,'unknown content history')
    require(d is not None or (changed is None and observed is None),'unavailable change history')
    require(freshness!='retained' or changed is False,'retained content cannot have changed')
    return dict(freshness=freshness,freshSourceCount=fresh,carriedSourceCount=carried,
                missingSources=missing,contentChanged=changed,contentChangeObservedAt=observed,
                contentId=hashlib.sha256(json_bytes({k:d[k] for k in ('stories','lanes')})).hexdigest() if d else None)

def checked_detail(info,s,d,checked):
    if not DETAIL_KEYS.intersection(info):return {}
    require(DETAIL_KEYS.issubset(info),'incomplete desk freshness metadata')
    detail=desk_detail(s,info['state'],d,checked,info['missingSources'],info['contentChanged'],info['contentChangeObservedAt'])
    require(all(info[k]==v and type(info[k])==type(v) for k,v in detail.items()),'incorrect desk freshness metadata')
    return detail

def previous_editions(base):
    require(base==BASE_ALLOWED,'unexpected production base URL')
    # Keep the first web export migration path, but it too has a real check
    # time and SHA-256. A failed directory fetch is not approval to use an
    # unrelated or unverified document.
    deadline=time.monotonic()+MAX_PREVIOUS_SECONDS
    best=PriorEditions()
    def get(path):
        remaining=deadline-time.monotonic()
        require(remaining>=4,'previous edition time budget')
        return fetch(base+path,timeout=min(6,int(remaining)-1))
    for attempt in range(2):
        prior=PriorEditions()
        try:
            raw=get('/editions/index.json');m=json.loads(raw)
            require(type(m.get('checked'))==int and 0<m['checked']<=int(time.time())+60,'invalid prior directory time')
            if isinstance(m.get('desks'),list):
                require(len(m['desks'])<=128,'oversize prior directory')
                entries=[entry for entry in m['desks'] if isinstance(entry,dict) and entry.get('id') in desks
                         and entry.get('state') in ('ready','delayed')]
                require(len({i['id'] for i in entries})==len(entries),'duplicate prior desk')
            else:
                # Exact old one-desk format from 408f888.
                require(set(m)=={'checked','sha256'},'unknown prior directory')
                entries=[dict(id=MAIN,state='ready',checked=m['checked'],sha256=m['sha256'])]
        except Exception as e:
            print('Previous directory unavailable:',type(e).__name__,flush=True)
            if time.monotonic()+4>=deadline:break
            continue
        for info in entries:
            sid=info['id']
            try:
                require(type(info.get('checked'))==int and info['checked']<=m['checked']+60
                        and isinstance(info.get('sha256'),str) and re.fullmatch('[a-f0-9]{64}',info['sha256']),'prior directory entry')
                body=get('/editions/'+sid+'.json')
                require(hashlib.sha256(body).hexdigest()==info['sha256'],'previous directory and desk from different builds')
                d=json.loads(body);validate(d,d['checked'],partial=True)
                require(d['desk']==sid and d['checked']==info['checked'] and d['checked']<=int(time.time())+60,'future/mismatched edition')
                # Old packets lack freshness detail; retain data but do not
                # invent a timestamp for their last observed content change.
                try:detail=checked_detail(info,desks[sid],d,m['checked'])
                except (ValueError,TypeError,KeyError):pass
                else:prior.entries[sid]={**info,**({'contentChangeObservedAt':None} if not detail else {})}
                prior[sid]=d
            except Exception as e:print('Previous',sid,'not usable:',type(e).__name__,flush=True)
        if len(prior)>=len(best):best=prior
        try:stable=get('/editions/index.json')==raw
        except Exception:stable=False
        if stable and len(prior)==len(entries):return prior
        if time.monotonic()+4>=deadline:break
    # Each returned file was individually verified against ONE directory
    # body. Never combine packets from two observed directories on a race.
    return best

def still_lost(previous,candidate,results,now):
    # A failed endpoint would remove still-in-window stories readers had.
    # Formerly this froze the entire desk, even after its 24h source carry
    # expired; it now marks a valid mixed edition. Unusable candidates still
    # retain their complete older desk and checked timestamp.
    return bool(previous and any(r[0] not in candidate['sources'] and not results.get(r[0]) and
        sources[r[0]]['enabled'] and 0<=now-r[3]<=eligible_age(desks[previous['desk']])
        for r in previous['stories'].values()))

def assemble(result,now,prior=None,archive=False,fixture_desks=None):
    prior=prior or {}
    # A repeated same-second assembly must not mistake a persisted source
    # timestamp for a genuinely new direct fetch. Fail closed on time reversal
    # instead of artificially incrementing the clock.
    require(all(d['checked']<now for d in prior.values()),'previous desk check must precede this assembly')
    shared=shared_source_prior(prior,now)
    editions={}
    infos=[]
    for s in screens:
        sid=s['id']
        if s['kind']=='module':
            infos.append(desk_info(s,'module'));continue
        old=prior.get(sid)
        fresh=None
        if fixture_desks is not None and sid not in fixture_desks:
            info=desk_info(s,'unavailable',reason='No dated fixture for this desk')
            info.update(desk_detail(s,'unavailable',None,now,[],None,None))
            infos.append(info);continue
        try:
            fresh=make(result,now,old,desk_id=sid,shared_prior=shared)
            validate(fresh,now)
            chosen,state=fresh,'ready';reason=''
            if still_lost(old,fresh,result,now):
                reason='A previously represented source could not be refreshed; showing eligible sources'
        except (ValueError,KeyError,TypeError) as e:
            # A single quiet lane must not freeze days of new reporting.
            # Keep full editions through short outages, and never thin out
            # the World or main desk. Continue partial coverage once begun.
            if old:chosen,state,reason=old,'delayed',str(e)
            else:chosen,state,reason=None,'unavailable','No validated landing or main edition'
            if sid not in (MAIN,WORLD) and fresh and not all(fresh['lanes']):
                try:
                    validate(fresh,now,partial=True)
                    active=sum(bool(lane) for lane in fresh['lanes'])
                    if not old or (active>=2 and (not all(old['lanes']) or now-old['checked']>=6*3600)):
                        chosen,state,reason=fresh,'delayed','Partial edition; one or more lanes unavailable'
                except (ValueError,KeyError,TypeError):
                    if not old:reason='No usable directly refreshed edition'
        if chosen:editions[sid]=chosen
        missing=sorted(id for id in desk_sources(s) if sources[id]['enabled'] and not result.get(id)
                       and (not chosen or id not in chosen['sources']))
        changed=None if not chosen or not old else any(chosen[k]!=old[k] for k in ('stories','lanes'))
        observed=now if changed else None
        if changed is False:
            old_observed=getattr(prior,'entries',{}).get(sid,{}).get('contentChangeObservedAt')
            if type(old_observed)==int and 0<old_observed<=now:observed=old_observed
        info=desk_info(s,state,chosen,reason)
        info.update(desk_detail(s,state,chosen,now,missing,changed,observed))
        infos.append(info)
        print('Desk',sid,state,'stories',len(chosen['stories']) if chosen else 0,'photos',sum(bool(r[4]) for r in chosen['stories'].values() if len(r)>4) if chosen else 0,flush=True)
    manifest=dict(version=1,checked=now,desks=infos)
    if archive:manifest['archive']=True
    return dict(manifest=manifest,editions=editions)

def validate_package(package,now,fixture=False):
    require(isinstance(package,dict) and set(package)=={'manifest','editions'},'package schema')
    m=package['manifest'];editions=package['editions']
    require(m.get('version')==1 and type(m.get('checked'))==int and isinstance(m.get('desks'),list),'bad manifest')
    require(bool(m.get('archive'))==fixture,'fixture cannot be deployed as live edition')
    require(fixture or -60<=now-m['checked']<=3600,'stale package')
    require([i['id'] for i in m['desks']]==[s['id'] for s in screens],'unexpected/missing manifest desks')
    found=set()
    for info,s in zip(m['desks'],screens):
        sid=s['id'];state=info.get('state');d=editions.get(sid)
        require(state in ('ready','delayed','unavailable','module'),'invalid status')
        require((s['kind']=='module')==(state=='module'),'module state mismatch')
        if state=='module':
            require(not DETAIL_KEYS.intersection(info),'module has news freshness metadata')
            detail={}
        else:detail=checked_detail(info,s,d,m['checked'])
        require(info==dict(desk_info(s,state,d,info.get('reason','')),**detail),'manifest metadata/hash mismatch')
        if state in ('ready','delayed'):
            require(d and d['desk']==sid and d['checked']<=m['checked']+60,'edition identity or date')
            validate(d,d['checked'] if state=='delayed' or fixture else m['checked'],partial=state=='delayed')
            found.add(sid)
        else:require(not d,'unexpected edition for module/unavailable')
    require(found==set(editions),'unreferenced edition files')
    if not fixture:
        require(MAIN in found,'preserve a good production main edition; publication blocked')
        require(WORLD in found,'preserve a usable World landing edition; publication blocked')
        # "Delayed" on the landing desk may mean a wholly retained edition,
        # but not a first partial packet with a completely empty news lane.
        validate(editions[WORLD],editions[WORLD]['checked'])
    require(len(json_bytes(package))<=MAX_PACKAGE,'package too large')

def read_fixture(path):
    raw=json.loads(path.read_text('utf8'))
    now=date(raw['generatedAt'])
    require(now>0,'fixture lacks an actual historical timestamp')
    sid=(raw.get('screen') or {}).get('id') or MAIN
    require(sid in desks and desks[sid]['kind']!='module','fixture screen ID')
    result={k:[[s['title'][:280],s['originalUrl'],date(s['date']),''] for s in v['stories'] if s.get('date')] for k,v in raw['sources'].items()
        if k in sources and not v.get('carriedForward') and v.get('transport')=='direct'}
    return sid,now,result

def fixture_package(path):
    available={}
    files=sorted(path.glob('*.json')) if path.is_dir() else [path]
    for file in files:
        sid,now,result=read_fixture(file)
        pak=assemble(result,now,archive=True,fixture_desks={sid})
        if sid in pak['editions']:available[sid]=pak['editions'][sid]
    require(available,'no usable dated fixture')
    m=dict(version=1,checked=max(d['checked'] for d in available.values()),archive=True,
        desks=[desk_info(s,'module' if s['kind']=='module' else 'delayed' if s['id'] in available else 'unavailable',available.get(s['id']),'Dated archive fixture' if s['id'] in available else 'No dated fixture for this desk' if s['kind']!='module' else '') for s in screens])
    return dict(manifest=m,editions=available)

def main():
    started=time.monotonic()
    validate_catalog()
    parser=argparse.ArgumentParser()
    parser.add_argument('--previous',choices=[BASE_ALLOWED])
    parser.add_argument('--fixture',type=Path)
    args=parser.parse_args()
    if args.fixture:package=fixture_package(args.fixture)
    else:
        prior=previous_editions(args.previous) if args.previous else {}
        metadata={}
        result=collect_feeds(metadata)
        assist_article_photos(result,prior,int(time.time()),metadata)
        package=assemble(result,int(time.time()),prior)
        validate_package(package,int(time.time()))
        if args.previous:
            from carry_text import recover
            recover(package,metadata,prior)
            from article_text import supplement
            supplement(package,metadata)
        sidecar=ROOT/"reader-metadata-input.json"
        require(sidecar.resolve()==sidecar and not sidecar.is_symlink(),"unsafe metadata output")
        sidecar.write_bytes(json_bytes(metadata))
        history_path=ROOT/"reader-prior-input.json"
        require(history_path.resolve()==history_path and not history_path.is_symlink(),"unsafe history output")
        history={row[2]:{"s":row[0],"t":row[1],"time":prev["checked"]} for prev in sorted(prior.values(),key=lambda item:item["checked"]) if isinstance(prev,dict) for row in prev.get("stories",{}).values()}
        history_path.write_bytes(json_bytes(history))
    validate_package(package,int(time.time()),fixture=bool(args.fixture))
    path=ROOT/('fixture-data.json' if args.fixture else 'editions-data.json')
    require(path.resolve()==path and not path.is_symlink(),'unsafe package output')
    path.write_bytes(json_bytes(package))
    print('Verified package:',path.name,len(package['editions']),'editions',path.stat().st_size,'bytes;',round(time.monotonic()-started,2),'seconds total elapsed')

if __name__=='__main__':main()
