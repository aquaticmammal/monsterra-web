"""Direct feeds only. Never fetch a link found inside a story."""
import concurrent.futures as futures
import socket,ipaddress,json,re,html,hashlib,subprocess,sys
import xml.etree.ElementTree as ET
from datetime import datetime,timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit,urljoin
config=json.loads(Path('sources.json').read_text('utf8'))
sources=config['sources']
DAY=86400
def stamp(t):
    return datetime.fromtimestamp(t,timezone.utc).isoformat(timespec='seconds')
def date(s):
    try:
        try: d=datetime.fromisoformat(s.replace('Z','+00:00'))
        except ValueError: d=parsedate_to_datetime(s)
        return int(d.timestamp()) if d.tzinfo else 0
    except (ValueError,TypeError,OverflowError,AttributeError):return 0

def fetch(url):
    host=urlsplit(url).hostname
    assert url.startswith('https://') and re.fullmatch('[a-z0-9.-]+',host)
    ip=socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM)[0][4][0]
    if not ipaddress.ip_address(ip).is_global: raise ValueError('nonpublic')
    args=['curl','-q','--noproxy','*','--resolve',f'{host}:443:{ip}','--proto','=https','--fail','-sS','--max-time','16','--max-filesize','5000000','-A','Monsterra/1.0 (RSS reader)','-w','\n%{http_code}',url]
    raw=subprocess.run(args,capture_output=True,check=True,timeout=19).stdout
    data,code=raw.rsplit(b'\n',1)
    if code!=b'200' or len(data)>5000000: raise ValueError(code.decode()[:3])
    return data

def safe(link,v):
    try:
        u=urlsplit(link)
        return (u.scheme=='https' and u.netloc in (urlsplit(v['site']).hostname,urlsplit(v['url']).hostname)
            and len(link)<=1800 and not re.search(r'[\x00-\x20\\]',link))
    except ValueError:return False
EXTRA_PHOTOS={
    'Tehran Times':['media.tehrantimes.com','media.mehrnews.com'],
    'The Cradle':['thecradle-main.oss-eu-central-1.aliyuncs.com']
}
def photo_hosts(v):
    return sorted({urlsplit(v['site']).hostname,urlsplit(v['url']).hostname,*EXTRA_PHOTOS.get(v['name'],[])})
def picture_ok(link,v):
    try:
        u=urlsplit(link)
        return (u.scheme=='https' and u.netloc in photo_hosts(v) and len(link)<1500
          and not re.search(r'[\x00-\x20\\]|/pixel|gravatar|\.svg|\.mp[34]|\.pdf|tracking',link,re.I))
    except ValueError: return False
def picture(i,v):
    urls=[]
    for x in i:
        if x.tag in ('thumbnail','content','enclosure') and x.get('url') and x.get('type','image/').startswith('image/'):
            urls.append(x.get('url'))
        if x.tag=='image' and x.text:urls.append(x.text)
    for tag in ('description','encoded','content'):
        urls.extend(re.findall(r'<img[^>]*?\s(?:data-)?src=["\x27]([^"\x27]+)',i.findtext(tag) or '',re.I))
    for raw in urls:
        link=urljoin(v['site'],html.unescape(raw.strip()))
        if picture_ok(link,v):return link
    return ''
def extract(raw,v):
    if b'<!ENTITY' in raw.upper() or b'<!DOCTYPE' in raw.upper() or b'\0' in raw:raise ValueError('unsupported XML')
    # Some publishers append a metrics tag after the closing RSS element.
    if b'</rss>' in raw: raw=raw.split(b'</rss>',1)[0]+b'</rss>'
    root=ET.fromstring(raw)
    for e in root.iter():
        e.tag=e.tag.split('}')[-1]
    if root.tag.lower() not in ('rss','feed','rdf'):raise ValueError('not a feed')
    for i in list(root.iter('item'))+list(root.iter('entry')):
        link=next((x.get('href') or x.text for x in i.findall('link') if x.get('rel','alternate')=='alternate'),None)
        if not link:continue
        url=urljoin(v['site'],link.strip()).split('#')[0]
        when=date(next((i.findtext(k) for k in ['pubDate','published','date','updated'] if i.findtext(k)),''))
        title=' '.join(re.sub('<[^>]+>','',html.unescape(i.findtext('title') or '')).split())[:280]
        if safe(url,v) and title and when:yield [title,url,when,picture(i,v)]

def obtain(sid):
    try:
        items=list(extract(fetch(sources[sid]['url']),sources[sid]))
        if not items: raise ValueError('no usable links')
        print(sid,len(items),stamp(max(i[2] for i in items))[:10],flush=True)
        return sid,items
    except Exception as ex:
        print(sid,type(ex).__name__,getattr(ex,'returncode',''),flush=True)
        return sid,None

def make(result,now,prior=None):
    data=dict(version=1,desk='iran-palestine',checked=now,sources={},stories={},lanes=[])
    for sid,items in result.items():
        checked=now
        if not items and prior and sid in prior['sources']:
            checked=prior['sources'][sid]
            if not 0<=now-checked<=DAY: continue
            items=[s[1:] for s in prior['stories'].values() if s[0]==sid]
        if not items:continue
        for title,url,t,*photo in sorted(items,key=lambda i:-i[2])[:24]:
            if not -600<=now-t<=7*DAY or not safe(url,sources[sid]):continue
            key=hashlib.sha256(url.encode()).hexdigest()[:24]
            image=photo[0] if photo and picture_ok(photo[0],sources[sid]) else ''
            data['stories'].setdefault(key,[sid,title,url,t,image])
            data['sources'][sid]=checked
    for l in config['lanes']:
        keys=[k for k,s in data['stories'].items() if s[0] in l['sources']]
        keys.sort(key=lambda k:-data['stories'][k][3])
        lane=[]
        while keys:
            # One headline per publisher per round, in descending news order.
            seen=set()
            for k in keys[:]:
                publisher=data['stories'][k][0]
                if publisher not in seen:
                    lane.append(k);seen.add(publisher);keys.remove(k)
        data['lanes'].append(lane)
    return data

def validate(d,now):
    def require(x,msg='invalid edition'):
        if not x:raise ValueError(msg)
    require(set(d)=={'version','desk','checked','sources','stories','lanes'} and d['version']==1 and d['desk']=='iran-palestine')
    t=d['checked']
    require(type(t)==int and -60<=now-t<=3600 and len(d['lanes'])==3 and len(d['stories'])<=456)
    for sid,ts in d['sources'].items():require(sid in sources and type(ts)==int and 0<=t-ts<=DAY)
    for k,(sid,title,url,pub,*photo) in d['stories'].items():
        require(len(photo)<=1 and (not photo or not photo[0] or picture_ok(photo[0],sources[sid])))
        require(sid in d['sources'] and type(title)==str and 0<len(title)<=280 and safe(url,sources[sid]))
        require(hashlib.sha256(url.encode()).hexdigest()[:24]==k and type(pub)==int and -600<=t-pub<=7*DAY)
    for i,lane in enumerate(d['lanes']):
        ids={d['stories'][k][0] for k in lane}
        require(ids.issubset(config['lanes'][i]['sources']) and len(lane)==len(set(lane))>=6 and len(ids)>=2 and any(d['sources'][s]==t for s in ids),f'lane {i+1} needs 6 stories and two publishers')
    require(any(t-v[3]<DAY for v in d['stories'].values()),'nothing recent')

if __name__=='__main__':
    now=int(datetime.now(timezone.utc).timestamp())
    if '--fixture' in sys.argv:
        prev=json.loads(Path(sys.argv[-1]).read_text('utf8'))
        now=date(prev['generatedAt'])
        result={k:[[s['title'][:280],s['originalUrl'],date(s['date'])] for s in v['stories']] for k,v in prev['sources'].items() if not v.get('carriedForward') and v.get('transport')=='direct'}
        edition=make(result,now)
    else:
        prior=None
        if '--previous' in sys.argv:
            base=sys.argv[-1]
            if not re.fullmatch(r'https://[a-z0-9-]+\.pages\.dev',base):raise ValueError('invalid production URL')
            prior=json.loads(fetch(base+'/editions/iran-palestine.json'))
            validate(prior,prior['checked'])
            if prior['checked']>now:raise ValueError('older build')
        with futures.ThreadPoolExecutor(5) as pool:
            result=dict(pool.map(obtain,[k for k,v in sources.items() if v['enabled']]))
        edition=make(result,now,prior)
    print('Edition',stamp(now),len(edition['stories']),list(map(len,edition['lanes'])))
    validate(edition,now)
    Path('fixture.json' if '--fixture' in sys.argv else 'edition.json').write_text(json.dumps(edition,ensure_ascii=False,separators=(',',':')),'utf8')
