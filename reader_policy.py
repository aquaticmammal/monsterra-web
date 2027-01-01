"""Edition-time reader contract. No article scraping; deny unknown body provenance.
Item-scoped rights and known publisher full-body exports only. Never render feed HTML.
"""
from html import escape, unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
import re
import xml.etree.ElementTree as ET

ATOM='{http://www.w3.org/2005/Atom}'
ENC='{http://purl.org/rss/1.0/modules/content/}encoded'
ENC_HTTPS='{https://purl.org/rss/1.0/modules/content/}encoded'
MRSS='{http://search.yahoo.com/mrss/}'
CC='{http://backend.userland.com/creativeCommonsRssModule}license'
CC2='{http://creativecommons.org/ns#}license'
DC='{http://purl.org/dc/elements/1.1/}'
RSS1='{http://purl.org/rss/1.0/}'
XHTML='{http://www.w3.org/1999/xhtml}'
CC_BY='https://creativecommons.org/licenses/by/4.0/'
CC_BY_SA='https://creativecommons.org/licenses/by-sa/4.0/'
RIGHTS=re.compile(r'https?://creativecommons\.org/(?:licenses/(?:by|by-sa)/(?:3\.0|4\.0)|publicdomain/zero/1\.0)/?',re.I)
MORE=r"(?:read (?:on|more|(?:the )?(?:rest|full (?:story|article)))|(?:see|learn) more|continue reading(?: at .*)?|leer (?:m[aá]s|el art[ií]culo completo)|sigue leyendo|seguir leyendo|contin[uú]a leyendo|lire (?:la suite|le reste|l.article complet)|en savoir plus|continuer (?:la lecture|[àa] lire)|leia (?:mais|a [ií]ntegra)|continue lendo|ler mais)"
TAIL=re.compile(r"(?:\.{3}|\u2026|\[(?:\.{3}|\u2026)\]|(?:"+MORE+r")(?: here| aqui| aqu[ií]| ici)?)[ .\u00bb\u2192\u2026]*$",re.I)
MORE_LINK=re.compile(r"^"+MORE+r"[\s\u2026.>\u00bb!]*$",re.I)
EXCEPTION=re.compile(r'(?:all rights reserved|reprint(?:ed)? (?:with|by) permission|republished (?:with|from|by permission)|(?:originally|first) (?:published|appeared) (?:on|at|in)|syndicated (?:by|from)|used by permission|courtesy of)',re.I)
SKIP={'script','style','aside','footer','nav','form','button','select','noscript','template','svg','canvas','object','head'}
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
WRAP={'body','html','content','article','div','section','main','header','span','time','small','address','font','center','mark'}
ALLOWED={'p','h1','h2','h3','h4','h5','h6','blockquote','ul','ol','li','em','strong','b','i','a','code','pre','sup','sub','br','hr','dl','dt','dd','table','thead','tbody','tr','th','td','s','u'}
JUNK=re.compile(r'(?:^|[\s_-])(?:share-buttons?|social-share|related-posts?|newsletter-signup|advert(?:isement|ising)?|wp-block-jetpack-sharing-buttons|tracking-pixel|republish-tracker|screen-reader-text)(?:$|[\s_-])',re.I)
TRACK=re.compile(r'(?:[/_.-])(?:tracking|track|pixel|beacon|spacer|gravatar)(?:[/_.?-]|$)|(?:doubleclick|googletagmanager)\.',re.I)
WORDS=lambda t:' '.join(str(t or '').split())
def license_url(v):
    v=str(v or '').strip()
    return v.replace('http:','https:').rstrip('/')+'/' if RIGHTS.fullmatch(v) else ''
def href(v,base):
    from collect import https_host
    if not v or not isinstance(v,str) or re.search(r'[\x00-\x1f\\]',v):return ''
    if v.startswith('#'):return ''
    u=urljoin(base,v.strip())
    return u if https_host(u) else ''
def elem_text(el):
    if len(el):
        # Atom XHTML is explicitly XML markup. Strip the XHTML namespace only.
        chunks=[el.text or '']
        for child in el:
            data=ET.tostring(child,encoding='unicode',method='html')
            chunks.append(re.sub(r'(<\/?)(?:html|ns\d+):',r'\1',data))
        return ''.join(chunks)
    return el.text or ''
def observe(item):
    """Called BEFORE namespace removal; MRSS content is never a text field."""
    rss=item.tag in ('item','{http://purl.org/rss/1.0/}item')
    atom=item.tag==ATOM+'entry'
    body=[]; rights=''; evidence=set(); attachments=[]
    for el in list(item):
        tag=el.tag;typ=(el.get('type') or '').split(';')[0].lower()
        if rss and tag in (ENC,ENC_HTTPS) and not el.get('src'):body.append(('rss:encoded',elem_text(el)))
        elif atom and tag==ATOM+'content' and not el.get('src') and typ in ('','text','html','xhtml','text/html','application/xhtml+xml'):
            body.append(('atom:content',elem_text(el)))
        elif (rss and tag in ('description','{http://purl.org/rss/1.0/}description')) or (atom and tag==ATOM+'summary'):
            body.append(('rss:description' if rss else 'atom:summary',elem_text(el)))
        if tag in (CC,CC2) or (atom and tag==ATOM+'link' and el.get('rel')=='license'):
            rights=license_url(el.get('href') or el.get('{http://www.w3.org/1999/02/22-rdf-syntax-ns#}resource') or el.text) or rights
        if (rss and tag=='enclosure') or (atom and tag==ATOM+'link' and el.get('rel')=='enclosure'):
            if typ.startswith('video/'):evidence.add('video')
            if typ.startswith('audio/'):evidence.add('audio')
    for el in item.iter():
        tag=el.tag;mime=(el.get('type') or '').lower();medium=(el.get('medium') or '').lower()
        image=(tag==MRSS+'content' and (medium=='image' or mime.startswith('image/'))) or ((tag=='enclosure' or (tag==ATOM+'link' and el.get('rel')=='enclosure')) and mime.startswith('image/'))
        if not image:continue
        u=el.get('url') or el.get('href')
        if not u:continue
        l=el.find(MRSS+'license') if el.find(MRSS+'license') is not None else item.find(MRSS+'license')
        lic=license_url((l.get('href') or l.text) if l is not None else '')
        credit=WORDS(el.findtext(MRSS+'credit') or item.findtext(MRSS+'credit'))
        cap=WORDS(el.findtext(MRSS+'description') or el.findtext(MRSS+'title'))
        attachments.append((u,WORDS(unescape(el.get('alt') or '')),cap,credit,lic))
    # Player metadata is an independent signal, not by itself proof that every
    # linked video or trailer is the article's primary format.
    if any(el.get('url') for el in item.iter(MRSS+'player')):
        evidence.add('declared-player')
    return body,rights,evidence,attachments

def feed_author(item):
    """Direct, namespace-qualified publisher credit, never Media RSS credit."""
    if item.tag==ATOM+'entry':
        return ' / '.join(dict.fromkeys(WORDS(a.findtext(ATOM+'name')) for a in item.findall(ATOM+'author') if WORDS(a.findtext(ATOM+'name'))))
    if item.tag in ('item',RSS1+'item'):
        for tag in (DC+'creator','{https://purl.org/dc/elements/1.1/}creator','{http://purl.org/dc/terms/}creator','{https://purl.org/dc/terms/}creator','creator','author',RSS1+'author'):
            found=[WORDS(elem_text(a)) for a in item.findall(tag) if WORDS(elem_text(a))]
            if found:return ' / '.join(dict.fromkeys(found))
    return ''

class Fragment(HTMLParser):
    """Bounded tiny article tree; no supplied HTML is inserted in the output."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root=['root',{},[]];self.stack=[self.root];self.count=0
    def handle_starttag(self,t,attrs):
        self.count+=1
        if self.count>6500 or len(self.stack)>72:raise ValueError('feed body too complex')
        a=dict(attrs);n=[t,a,[]];self.stack[-1][2].append(n)
        if t not in VOID:self.stack.append(n)
    def handle_startendtag(self,t,attrs):
        self.handle_starttag(t,attrs)
        if t not in VOID:self.handle_endtag(t)
    def handle_endtag(self,t):
        for j in range(len(self.stack)-1,0,-1):
            if self.stack[j][0]==t:del self.stack[j:];return
    def handle_data(self,s):self.stack[-1][2].append(s)
def nodes(n):
    if isinstance(n,str):return
    yield n
    for child in n[2]:yield from nodes(child)
def junk(n):
    return n[0] in SKIP or bool(JUNK.search(str(n[1].get('class') or '')+' '+str(n[1].get('id') or '')))
def words(n):
    if isinstance(n,str):return n
    if junk(n):return ''
    sep=' ' if n[0] in ('root','div','article','section','ul','ol','li','p','blockquote','br','figure','figcaption') else ''
    return sep.join(words(x) for x in n[2])
def parse(raw):
    if not isinstance(raw,str) or not raw.strip() or len(raw)>220000:return None
    f=Fragment()
    try:
        if '<' not in raw:raw=''.join('<p>'+escape(s)+'</p>' for s in re.split(r'\r?\n\s*\n',raw))
        f.feed(raw);f.close()
    except (ValueError,AssertionError,RecursionError):return None
    return f.root
def media_mode(url,title,source,signals=()):
    u=urlsplit(url);p=u.path.lower()
    # A permanent single dispatch has its own headline, date and paragraphs.
    # The surrounding rolling blog still goes to the live publisher.
    if u.hostname=='www.middleeasteye.net' and re.fullmatch('/live-blog/live-blog-update/[^/]+/?',p):return ''
    if re.search(r'/(?:liveblog|live-blog|live-updates|live)(?:/|$)',p) or re.match(r'^(?:live (?:blog|updates?|coverage)|as it happened)\b',title,re.I):return 'live'
    if (u.hostname or '').removeprefix('www.')=='nasa.gov' and p.startswith('/image-detail/'):return 'gallery'
    if re.search(r'/(?:photo-galler(?:y|ies)|photo-essays?|slideshows?|galleries)(?:/|$)',p) or re.match(r'^(?:in pictures|photo essay|the week in pictures|photos?:)',title,re.I):return 'gallery'
    if re.search(r'/(?:podcasts?|audio)(?:/|$)',p) or 'audio' in signals:return 'audio'
    if re.search(r'/(?:videos?|watch)(?:/|$)',p) or 'video' in signals:return 'video'
    if (u.hostname or '').removeprefix('www.')=='democracynow.org' and re.match(r'^/\d{4}/\d{1,2}/\d{1,2}/',p):return 'video'
    if re.match(r"^(?:en direct|en vivo|ao vivo|en directo)\s*[:|–—]",title,re.I):return 'live'
    if re.match(r"^(?:en images|en (?:fotos|imágenes)|em (?:fotos|imagens)|fotorreportaje|reportage photo)\s*[:|–—]",title,re.I):return 'gallery'
    if re.match(r"^(?:watch|video|vídeo|vidéo|ver|regarder|asista|assista)\s*[:|–—]",title,re.I) or re.match(r"^\d{1,3}\s+(?:videos|vídeos|vidéos)\b",title,re.I):return 'video'
    if re.match(r"^(?:listen|écouter|escucha|escuchar|ouça|áudio|a[uú]dio|audio|podcast)\s*[:|–—]",title,re.I):return 'audio'
    return ''
def resolve(url,title,pub,by,observation):
    body,lic,signals=observation[:3]
    attachments=observation[3] if len(observation)>3 else []
    base={'v':1,'mode':media_mode(url,title,pub,signals) or 'source'}
    if base['mode']!='source':return {**base,'why':'media-first'}
    if not body:return {**base,'why':'unknown'}
    byfield=dict(body)
    typ=next((k for k in ('wp:content','rss:encoded','atom:content','rss:description','atom:summary') if byfield.get(k)),None)
    if not typ:return {**base,'why':'unknown'}
    raw=byfield[typ];origin=urlsplit(url)
    eff=(origin.hostname in ('eff.org','www.eff.org') and origin.path.startswith('/deeplinks/') and urlsplit(pub.get('site','')).hostname in ('www.eff.org','eff.org'))
    bt=(origin.hostname in ('www.breakthroughnews.org','breakthroughnews.org') and urlsplit(pub.get('url','')).hostname in ('www.breakthroughnews.org','breakthroughnews.org') and
        urlsplit(pub.get('url','')).path.rstrip('/')=='/feed' and re.match(r'^/\d{4}/\d{2}/\d{2}/',origin.path) and typ=='rss:encoded')
    verified_field=typ in ('rss:encoded','wp:content','atom:content')
    # EFF ships its full, closed Drupal body (not its teaser) inside a description field.
    eff_body=eff and typ=='rss:description' and re.match(r'^\s*<div\b[^>]*\bclass=["\x27][^"\x27]*\bfield--name-body\b',raw) and re.search(r'</div>\s*</div>\s*</div>\s*$',raw)
    tree=None
    if isinstance(raw,str) and re.search(r'<(?:video|audio|iframe|embed)\b',raw,re.I):
        tree=parse(raw)
        def visible(n):
            if isinstance(n,str) or junk(n) or re.search(r'(?:^|[ _-])(?:sticky|outbrain|recommended)(?:[ _-]|$)',str(n[1].get('class','')),re.I):return
            yield n
            for c in n[2]:yield from visible(c)
        items=list(visible(tree)) if tree else []
        players=[n for n in items if n[0] in ('video','audio','iframe','embed')]
        # The Real News and similar syndicated programs place an explicitly
        # declared player at the front, before the program's prose/transcript.
        # Require a real leading player and an independently declared player.
        # A long transcript is still a video-first story; a video midway
        # through an article remains supplementary, and header/footer embeds
        # alone do not qualify.
        if 'declared-player' in signals and players and tree:
            def first_blocks(group):
                for x in group[2]:
                    if isinstance(x,str) or junk(x):continue
                    if x[0] in ('article','main','section') or (x[0]=='div' and 'articleBody' in str(x[1].get('itemprop','')).split()):
                        yield from first_blocks(x)
                    else:yield x
            for n in first_blocks(tree):
                if n[0]=='p' and WORDS(words(n)):break
                if n[0] in ('video','audio','figure','div'):
                    c=n[1].get('class','')
                    tagged=bool(re.search(r'(?:^|\s)is-type-(?:video|audio)(?:\s|$)',c))
                    natural=n[0] in ('video','audio')
                    if (tagged or natural) and any(q[0] in ('video','audio','iframe','embed') for q in visible(n)):
                        kind='audio' if n[0]=='audio' or 'is-type-audio' in c else 'video'
                        return {**base,'mode':kind,'why':'media-first','field':typ}
                if n[0] not in ('figure','img','picture','div') and WORDS(words(n)):break
        ps=[WORDS(words(n)) for n in items if n[0]=='p' and WORDS(words(n))]
        intro=bool(re.search(r'\b(?:listen|watch|interview|episode|recording|podcast|film|clip|video)\b',' '.join(ps[:1]),re.I))
        if players and (not ps or (len(ps)==1 and intro and len(ps[0].split())<65)):
            kind='audio' if any(n[0]=='audio' for n in players) else 'video'
            return {**base,'mode':kind,'why':'media-first','field':typ}
    if not (verified_field or eff_body):return {**base,'why':'feed-excerpt','field':typ}
    # A CMS can place nothing except its thumbnail or a link ending in
    # "read more" in content:encoded. Retain excerpt status, not a mystery
    # rights error. Examine the raw qualified body even for unknown licenses.
    f=tree or parse(raw)
    if f:
        lead_text=WORDS(words(f))
        if not lead_text:
            return {**base,'why':'feed-excerpt','field':typ}
        if any(n[0]=='a' and MORE_LINK.fullmatch(WORDS(words(n))) for n in nodes(f) if not junk(n)):
            return {**base,'why':'truncated','field':typ}
    if not lic and not eff and not bt:return {**base,'why':'unverified-rights','field':typ}
    if not by:return {**base,'why':'missing-credit','field':typ}
    if not f:return {**base,'why':'unverified-body','field':typ}
    active=[n for n in nodes(f) if not junk(n)]
    marked=next((n for n in active if 'articleBody' in str(n[1].get('itemprop','')).split()),None)
    # Publisher-verified field: the complete Gutenberg paragraph export for date-
    # permalink reporting; the short description, members-only placeholder and
    # other publishers' WP summaries are NOT a completeness contract.
    bt_body=bt and any(n[0]=='p' and 'wp-block-paragraph' in (n[1].get('class') or '').split() for n in active)
    if not eff_body and not marked and not bt_body:
        return {**base,'why':'unverified-body','field':typ}
    if marked is not None:f=marked;active=[n for n in nodes(f) if not junk(n)]
    paragraphs=[WORDS(words(n)) for n in active if n[0] in ('p','li','blockquote') and WORDS(words(n))]
    alltext=WORDS(words(f))
    if not alltext or (not paragraphs and not verified_field):return {**base,'why':'unknown','field':typ}
    tail=paragraphs[-1] if paragraphs else alltext
    if TAIL.search(tail) or any('more-link' in str(n[1].get('class','')).split() or (n[0]=='a' and MORE_LINK.fullmatch(WORDS(words(n)))) for n in active):
        return {**base,'why':'truncated','field':typ}
    if re.search(r'(?:content|post|article) is (?:only )?for (?:members|subscribers)|members[- ]only|log in to (?:continue|read)|register to read',alltext,re.I):
        return {**base,'why':'excerpt-or-restricted','field':typ}
    if EXCEPTION.search(alltext):return {**base,'why':'rights-exception','field':typ}
    actual_license=lic or (CC_BY_SA if bt_body else CC_BY)
    rendered=serialize(f,url,pub)
    if not rendered or rendered['missing']:return {**base,'why':'source-format','field':typ}
    def text_only(why):
        return {**base,'why':why,'variant':'text-only','field':typ,'license':actual_license,
                'doc':text_doc(rendered['doc']),'photos':0}
    if rendered['unavailablePhotos'] or (bt_body and (rendered['count'] or attachments)):
        # BT's text is reusable under CC BY-SA, but it requests separate
        # permission for all photo/audio/video republication. Never load them.
        return text_only('unverified-image-rights')
    from collect import usable_photo_reference
    # Covers and Media RSS gallery pictures are distinct from inline HTML. Never
    # throw one away to pass a "full" test. Only a licensed, credited, approved
    # reference may become an inert, click-to-load local reader figure.
    extras=[];covered={n[1] for n in walk_doc(rendered['doc']) if n[0]=='photo'}
    for raw_url,alt,caption,credit,imlic in attachments:
        u=href(raw_url,url)
        if TRACK.search(raw_url) or u in covered:continue
        if not u or not usable_photo_reference(u,pub):return text_only('missing-edition-image')
        if eff and not credit and not imlic and eff_campaign_art(u,alt):
            credit='Electronic Frontier Foundation · Meeting the Moment campaign artwork';imlic=CC_BY
        if not imlic or not credit:return text_only('unverified-image-rights')
        extras.append(['photo',u,alt,caption,credit,imlic]);covered.add(u)
    if extras:
        rendered['doc']=extras+rendered['doc'];rendered['count']+=len(extras)
    return {'v':1,'mode':'full','why':'publisher-body','field':typ,'license':actual_license,
            'doc':rendered['doc'],'photos':rendered['count']}

def text_doc(items):
    result=[]
    for n in items:
        if isinstance(n,str):result.append(n)
        elif n[0]=='photo':continue
        elif n[0]=='source-media':result.append(n)
        elif n[0]=='a':result.append(['a',n[1],text_doc(n[2])])
        else:result.append([n[0],text_doc(n[1])])
    return result
def walk_doc(items):
    for n in items:
        if not isinstance(n,list):continue
        yield n
        if n[0]=='a':yield from walk_doc(n[2])
        elif n[0] not in ('photo','source-media'):yield from walk_doc(n[1])
def eff_campaign_art(url,alt):
    # Narrow editorial ledger, not a "same domain == our photo" rule. Only this
    # first-party branded graphic was reviewed; no portrait, stock photo or future
    # filename inherits the grant. EFF states its original material is CC BY 4.0.
    return (url=='https://www.eff.org/files/banner_library/2027-year-review-banners-meetingthemoment1_free_speech.jpg'
            and 'meeting the moment' in alt.lower() and 'megaphone' in alt.lower())

def serialize(root,base,pub):
    """Serialize into safe, closed data tuples. Store no trusted HTML."""
    from collect import usable_photo_reference
    missing=False;unavailable=False;count=0;seen=set()
    def image(i,fig=None):
        nonlocal missing,count,unavailable
        a=i[1];raw=a.get('data-src') or a.get('data-lazy-src') or a.get('src');u=href(raw,base)
        if any(re.fullmatch(r'(?:0|1)(?:px)?',str(a.get(dim,'')).strip(),re.I) for dim in ('width','height')) or (raw and TRACK.search(raw)):return []
        if u in seen:return []
        cap=next((x for x in nodes(fig) if x[0]=='figcaption'),None) if fig is not None else None
        caption=WORDS(words(cap)) if cap is not None else ''
        lic=license_url(a.get('data-license')) or (next((license_url(q[1].get('href')) for q in nodes(cap) if q[0]=='a' and license_url(q[1].get('href'))),'') if cap is not None else '')
        credit=WORDS(a.get('data-credit','')) or caption
        if not u or not usable_photo_reference(u,pub) or not lic or not credit:
            unavailable=True;return []
        seen.add(u);count+=1
        if count>36:missing=True;return []
        record=['photo',u,WORDS(a.get('alt',''))[:600],caption[:1000],credit[:1000],lic]
        if cap is not None:
            def capnodes(q):
                if isinstance(q,str):return [q]
                if junk(q):return []
                children=[b for c in q[2] for b in capnodes(c)]
                v=href(q[1].get('href'),base) if q[0]=='a' else ''
                return [['a',v,children]] if v else children
            record.append(capnodes(cap))
        return [record]
    def walk(n):
        nonlocal missing
        if isinstance(n,str):return [n]
        t,a,children=n
        if junk(n):return []
        if t=='figure':
            figs=[q for q in nodes(n) if q[0]=='img']
            if len(figs)==1 and not any(q[0] in ('iframe','video','audio','embed') for q in nodes(n)):
                return image(figs[0],n)
        if t=='img':return image(n)
        if t in ('video','audio','iframe','embed'):
            # Do not load third-party players. A supplementary player can stay
            # as an original link; a media-only document cannot be a full read.
            if not any(q[0]=='p' and words(q).strip() for q in nodes(root)):missing=True;return []
            return [['source-media',t if t in ('video','audio') else 'media']]
        if t in ('figcaption','picture','figure','root') or t in WRAP:return [b for c in children for b in walk(c)]
        if t in ('source','track','link','meta','input','wbr'):return []
        if t not in ALLOWED:
            # Do not silently lose charts, interactive graphics or unknown structures.
            missing=True;return []
        if t=='a':
            v=href(a.get('href'),base)
            parts=[b for c in children for b in walk(c)]
            return [['a',v,parts]] if v else parts
        return [[t,[b for c in children for b in walk(c)]]]
    doc=walk(root)
    return {'doc':doc,'count':count,'missing':missing,'unavailablePhotos':unavailable}


MODES={'full','source','gallery','video','audio','live'}
ACTIONS={'source':'Read original','video':'Watch at source','audio':'Listen at source','gallery':'View photos at source','live':'Follow live at source','full':'Read original','feed':'Read original'}
def checked_doc(doc,base,pub):
    """Validate the private sidecar on build too. No raw strings become elements."""
    from collect import usable_photo_reference
    if not isinstance(doc,list):raise ValueError()
    left=16000;hosts=set();ct=0
    def emit(items,depth=0):
        nonlocal left,ct
        if depth>80 or not isinstance(items,list):raise ValueError()
        pieces=[]
        for n in items:
            left-=1
            if left<0:raise ValueError()
            if isinstance(n,str):
                pieces.append(escape(n));continue
            if not isinstance(n,list) or len(n)<2 or not isinstance(n[0],str):raise ValueError()
            tag=n[0]
            if tag=='a' and len(n)==3:
                u=href(n[1],base)
                if not u:raise ValueError()
                pieces.append('<a rel="noopener noreferrer" href="'+escape(u,quote=True)+'">'+emit(n[2],depth+1)+'</a>')
            elif tag=='source-media' and len(n)==2:
                pieces.append('<a class="embedded-source" rel="noopener noreferrer" href="'+escape(base,quote=True)+'">Supplementary media at original</a>')
            elif tag=='photo' and len(n) in (6,7):
                _,u,alt,cap,credit,lic=n[:6]
                if not all(isinstance(x,str) for x in n[:6]) or not usable_photo_reference(u,pub) or not license_url(lic) or not credit:raise ValueError()
                hosts.add(urlsplit(u).hostname);ct+=1
                if ct>36:raise ValueError()
                if len(n)==7:
                    if not isinstance(n[6],list) or any(q[0]!='a' for q in walk_doc(n[6])):raise ValueError()
                    cap_html=emit(n[6],depth+1)
                else:cap_html=escape(cap)
                tagcredit=cap_html if credit==cap else ' · '.join(x for x in (cap_html,escape(credit)) if x)
                pieces.append('<figure class="reader-photo"><button type="button" hidden class="show-inline-photo" aria-expanded="false">Show photo '+str(ct)+'</button><img hidden data-photo="'+escape(u,quote=True)+'" alt="'+escape(alt,quote=True)+'" referrerpolicy="no-referrer" decoding="async"><figcaption>'+tagcredit+' · <a href="'+escape(lic,quote=True)+'" rel="noopener noreferrer">Image license</a></figcaption></figure>')
            elif tag in ALLOWED-{'a'} and len(n)==2:
                if tag in VOID:pieces.append('<'+tag+'>')
                else:
                    el='h2' if tag=='h1' else tag
                    pieces.append('<'+el+'>'+emit(n[1],depth+1)+'</'+el+'>')
            else:raise ValueError()
        return ''.join(pieces)
    return emit(doc),hosts,ct
def validated(proof,url,title,pub,by,cover=''):
    baseline={'mode':media_mode(url,title,pub) or 'source','why':'unknown'}
    if not isinstance(proof,dict) or proof.get('v')!=1 or proof.get('mode') not in MODES:return baseline
    mode=proof['mode']
    text_only=mode=='source' and proof.get('variant')=='text-only'
    if mode=='full' or text_only:
        if baseline['mode']!='source' or not by or not license_url(proof.get('license')):return baseline
        if proof.get('field') not in ('rss:encoded','wp:content','atom:content','rss:description'):return baseline
        try:
            markup,hosts,count=checked_doc(proof.get('doc'),url,pub)
            if not markup.strip() or count!=proof.get('photos'):return baseline
            # Includes a previously saved card/HTML-metadata hero not present in
            # the RSS body. It is not safe to claim the page is complete without it.
            different_cover=bool(cover and cover not in {n[1] for n in walk_doc(proof['doc']) if n[0]=='photo'})
            if text_only or different_cover:
                prose,_,_=checked_doc(text_doc(proof['doc']),url,pub)
                if not prose.strip():return baseline
                return {'mode':'source','why':proof.get('why') if text_only else 'unverified-entry-picture',
                        'textHtml':prose,'license':license_url(proof.get('license'))}
        except (ValueError,TypeError,IndexError,RecursionError):return baseline
        return {'mode':'full','why':'publisher-body','html':markup,'hosts':sorted(hosts),'photos':count,'license':license_url(proof.get('license'))}
    return {'mode':baseline['mode'] if mode=='source' else mode,'why':str(proof.get('why','unknown'))[:65]}


def display_feed(verified,feed,url,pub,cover='',legacy=None,excerpt=''):
    """Keep a feed reading surface even when complete-page proof is absent.

    A separate mode makes no claim of exact/full webpage equivalence. This
    preserves the previous RSS reader's usable feed text and does not scrape.
    The source route stays primary for genuine previews or media-first items.
    """
    from collect import usable_photo_reference
    if verified['mode']=='full':return verified
    if verified.get('textHtml'):
        return {**verified,'mode':'feed','feedStatus':'verified-text','html':verified['textHtml'],
                'hosts':[],'photos':0}
    if not isinstance(feed,dict) or feed.get('v')!=1:
        if isinstance(legacy,list) and legacy:
            feed={'v':1,'paragraphs':legacy,'local':len(legacy)>=3 and sum(len(str(x).split()) for x in legacy)>=120,
                  'status':'publisher-feed','why':'legacy-feed-body','restricted':False}
        elif excerpt:
            feed={'v':1,'paragraphs':[excerpt],'local':False,'status':'excerpt','why':'publisher-feed-excerpt','restricted':False}
        else:return verified
    lines=feed.get('paragraphs')
    if not isinstance(lines,list) or not lines or len(lines)>3000 or any(not isinstance(x,str) or not x.strip() for x in lines) or sum(map(len,lines))>180000:
        return verified
    local=bool(feed.get('local')) and not feed.get('restricted') and (verified['mode']=='source' or (verified['mode'] in ('video','audio') and feed.get('attachmentOnly') is True and not media_mode(url,'',pub)))
    html=''.join('<p dir="auto">'+escape(x)+'</p>' for x in lines);hosts=set();count=0;structured=set()
    if feed.get('doc') and not feed.get('restricted'):
        try:
            rich,hh,cc=checked_doc(feed['doc'],url,pub)
            if rich.strip() and cc==feed.get('photos'):
                html=rich;hosts.update(hh);count=cc;structured={n[1] for n in walk_doc(feed['doc']) if n[0]=='photo'}
        except (ValueError,TypeError,IndexError,RecursionError):pass
    # Existing card image is an opt-in publisher reference, not an image copy.
    # Preserve in the feed viewer along with additional safe feed figures.
    from reader_metadata import FEED_RESTRICTED,MEDIA_RESTRICTED
    if not feed.get('restricted') and urlsplit(url).hostname not in FEED_RESTRICTED|MEDIA_RESTRICTED:
        candidates=feed.get('feedPhotos',[])
        if not isinstance(candidates,list):candidates=[]
        pics=[]
        for item in candidates[:24]+([[cover,'','', '', '']] if cover else []):
            if not isinstance(item,list) or len(item)!=5 or not all(isinstance(x,str) for x in item):continue
            u,alt,cap,credit,lic=item
            if not u or u in structured or TRACK.search(u) or not usable_photo_reference(u,pub):continue
            structured.add(u);hosts.add(urlsplit(u).hostname);count+=1
            attrs=' data-photo="'+escape(u,quote=True)+'" alt="'+escape(alt,quote=True)+'"'
            description=' · '.join(dict.fromkeys(x for x in (cap,credit) if x))
            credit_html=escape(description) if description else 'Publisher-supplied image reference; credit at source.'
            if license_url(lic):credit_html+=' · <a href="'+escape(license_url(lic),quote=True)+'" rel="noopener noreferrer">Image license</a>'
            pics.append('<figure class="reader-photo"><button type="button" hidden class="show-inline-photo" aria-expanded="false">Show photo '+str(count)+'</button><img hidden'+attrs+' referrerpolicy="no-referrer" decoding="async"><figcaption>'+credit_html+'</figcaption></figure>')
        if pics:html+='<section class="feed-pictures" aria-label="Publisher feed pictures"><h2>Publisher feed pictures</h2>'+''.join(pics)+'</section>'
    result={**verified,'mode':'feed' if local else verified['mode'],'why':feed.get('why','publisher-feed-excerpt'),
            'feedStatus':'publisher-feed' if local else ('media-feed' if verified['mode'] in ('video','audio','live','gallery') else feed.get('status','excerpt')),
            'hosts':sorted(hosts),'photos':count}
    if feed.get('savedAt') and type(feed['savedAt']) is int:result['savedAt']=feed['savedAt']
    result['html' if local else 'previewHtml']=html
    return result
