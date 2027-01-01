"""Edition-bound reading pages. Only use validated packets, never fetch article HTML."""
from datetime import datetime, timezone
from html import escape
from urllib.parse import urlsplit, quote
import json
import re
from reader_policy import ACTIONS, media_mode

ORIGIN='https://monsterra-news.pages.dev'
KEY=re.compile(r'[0-9a-f]{24}')
def h(s):
    return escape(str(s),quote=True)
def stamp(n):
    return datetime.fromtimestamp(n,timezone.utc).strftime('%d %b %Y Â· %H:%M UTC')
def ref(key,u):
    return '/read/'+key+'/#'+quote(u,safe='')
def markup(title,desc,path,picture,contents,frame=None,photo_hosts=()):
    social='summary_large_image' if picture else 'summary'
    photo=f'<meta property="og:image" content="{h(picture)}"><meta name="twitter:image" content="{h(picture)}">' if picture else ''
    permitted_hosts=set(photo_hosts)|({urlsplit(picture).hostname} if picture else set())
    csp="default-src 'self';script-src 'self';object-src 'none';connect-src 'self';base-uri 'none';form-action 'none';frame-src 'none';img-src 'self'"+''.join(' https://'+host for host in sorted(permitted_hosts))+';'
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{h(csp)}"><meta name="referrer" content="no-referrer">
<title>{h(title)} Â· Monsterra</title><link rel="icon" href="/assets/favicon.svg"><link rel="canonical" href="{ORIGIN}{path}">
<meta name="robots" content="noindex,follow"><meta name="description" content="{h(desc)}"><meta property="og:title" content="{h(title)}"><meta property="og:description" content="{h(desc)}"><meta property="og:site_name" content="Monsterra">
<meta property="og:type" content="{'article' if frame else 'website'}"><meta property="og:url" content="{ORIGIN}{path}"><meta name="twitter:card" content="{social}">{photo}
<link rel="stylesheet" href="/folio.css"><script defer src="/links.js"></script><script defer src="/folio.js"></script></head>
<body>{contents}<p role="status" id="notice"></p></body></html>'''
def mast(desk='',label='',extra=''):
    home=f'<a class="desk" href="/#{desk}">{h(label)}</a>' if desk else ''
    return f'''<header><nav><a class="brand" href="/">Monsterra</a>{home}<span class="spacer"></span>{extra}<a class="rooms" href="/room/">Reading room</a></nav></header>'''
def story_text(lines,copy):
    if lines:
        body=''.join('<p dir="auto">'+h(p)+'</p>' for p in lines)
        label='Publisher feed Â· may be excerpted'
        if lines[-1].lower().rstrip(' .').endswith(('â€¦','read more','continue reading')) or lines[-1].endswith('...'):
            label='Excerpt Â· continue at the original'
        return f'<div class="prose">{body}</div><small>{label}</small>'
    return ('<blockquote dir="auto">'+h(copy)+'</blockquote>' if copy else '')+'<small>Article text unavailable in this edition.</small>'

def make(package,pubs,info,bodies=None):
    out={}
    idx=json.loads(info['field/coverage.json'])
    rows=idx['rows']
    labels={d['id']:d['label'] for d in package['manifest']['desks']}
    byurl={}
    items={}
    for desk,d in package['editions'].items():
        assert re.fullmatch('[a-z0-9-]+',desk)
        side=json.loads(info['field/'+desk+'.json'])['stories']
        for k,r in d['stories'].items():
            assert KEY.fullmatch(k)
            items.setdefault(k,(r,desk,side.get(k,{})))
            byurl[r[2]]=k
    groups={byurl[rows[int(i)]['u']]:[byurl[rows[j]['u']] for j in ids if int(i)!=j] for i,ids in idx['groups'].items()}
    def proof(k):
        r=items[k][0];m=(bodies or {}).get(r[2])
        return m if isinstance(m,dict) and m.get('mode') in ACTIONS else {'mode':media_mode(r[2],r[1],pubs[r[0]]) or 'source','why':'unknown'}
    def primary(k):
        u=items[k][0][2]
        return ref(k,u) if proof(k)['mode'] in ('full','feed') else u
    def link(k):
        a=items[k][0]
        preview=(f'<a class="secondary-preview" href="{h(ref(k,a[2]))}">Preview in Monsterra</a>' if proof(k).get('previewHtml') else '')
        return f'<li><a href="{h(primary(k))}"><small>{h(pubs[a[0]]["name"])} · {stamp(a[3])}</small><span dir="auto">{h(a[1])}</span></a>{preview}</li>'
    def related(keys,heading):
        return f'<section id="more"><h2>{heading}</h2><ol>{"".join(link(k) for k in keys)}</ol></section>'
    fronts={}
    label='Dated archive' if package['manifest'].get('archive') else 'Live desk'
    for desk,d in package['editions'].items():
        lanes=d['lanes']
        order=list(dict.fromkeys(l[i] for i in range(max(map(len,lanes),default=0)) for l in lanes if i<len(l)))
        fronts[desk]=order
        if not order:continue
        title=labels[desk]
        lead=next((items[k][0][4] for k in order[:8] if items[k][0][4]),'')
        content=mast(desk,title)+f'''<main><small>{label} Â· Checked {stamp(d['checked'])}</small><h1>{h(title)}</h1>
<div class="actions"><a class="primary" href="/#{desk}">Open live wall â†’</a><button data-copy>Copy desk link</button><button id="poster">Save front page</button></div>
{related(order[:9],'From this edition')}</main>'''
        out['desk/'+desk+'/index.html']=markup(title,items[order[0]][0][1],'/desk/'+desk+'/',lead,content)
    for k,(r,desk,m) in items.items():
        sid,title,url,n,pic=r
        pub=pubs[sid]['name']
        by=' Â· '+h(m['by']) if m.get('by') else ''
        copy=m.get('first','')
        desc=pub+' Â· '+(copy or stamp(n))
        nearby=groups.get(k,[])[:5]
        choices=fronts[desk]
        pos=choices.index(k) if k in choices else -1
        more=(choices[pos+1:pos+5]+choices[:max(0,4-(len(choices)-pos-1))])
        more=[x for x in more if x!=k]
        nxt=f'<a class="next" href="{h(primary(more[0]))}">Next â†’</a>' if more else ''
        sub=related(nearby,'Compare coverage') if nearby else related(more[:3],'Also on this desk')
        dest=proof(k);mode=dest['mode'];full=mode=='full'
        original=f'<a id="original" class="primary" target="_blank" rel="noopener noreferrer" href="{h(url)}">{ACTIONS[mode]} &#8599;</a>'
        action=f'<div class="actions">{original}</div>'
        if full:
            license_link=f'<a href="{h(dest["license"])}" rel="noopener noreferrer">Publisher license</a>'
            note=f'<small class="reader-status">Full publisher text. Reader formatting. {license_link}.</small>'
            maincopy=note+action+'<div class="prose" dir="auto">'+dest['html']+'</div>'
        elif mode=='feed':
            if dest.get('feedStatus')=='article-page':
                lic=f' · <a href="{h(dest["license"])}">License</a>' if dest.get('license') else ''
                note=f'<small class="reader-status">Article text · saved {stamp(dest["pageAt"])} · some material may be missing{lic}</small>'
            elif dest.get('feedStatus')=='licensed-page':
                note='<small class="reader-status">Text extracted from the publisher page · formatting simplified, some material may be missing. <a href="'+h(dest['license'])+'" rel="noopener noreferrer">License</a></small>'
            elif dest.get('feedStatus')=='verified-text':
                note='<small class="reader-status">Full publisher text; illustrations and their credits are on the original. <a href="'+h(dest['license'])+'" rel="noopener noreferrer">Publisher license</a>.</small>'
            else:
                note='<small class="reader-status">Publisher feed text; completeness not verified against the original. Read the article as supplied in the feed.</small>'
            maincopy=note+action+'<div class="prose" dir="auto">'+dest['html']+'</div>'
        else:
            names={'video':'Video or broadcast','audio':'Audio program','gallery':'Photo story','live':'Live coverage','source':'Publisher feed excerpt'}
            if mode=='source' and dest.get('feedStatus') in ('preview-unverified','publisher-feed'):names['source']='Publisher feed preview; completeness not verified'
            note=f'<small class="reader-status">{names[mode]} · open the original for the complete publication.</small>'
            maincopy=note+action
            if dest.get('previewHtml'):
                maincopy+='<div class="prose" dir="auto">'+dest['previewHtml']+'</div>'
            elif copy:maincopy+='<blockquote dir="auto">'+h(copy)+'</blockquote>'
            else:maincopy+='<small>No article text was supplied in this edition.</small>'
        saved=dest.get('savedAt')
        if saved:maincopy=f'<small data-saved="{saved}">Earlier feed copy · {stamp(saved)}</small>'+maincopy
        content=mast(desk,labels[desk],nxt)+f'''<main data-key="{k}" data-pub="{h(pub)}" data-read-mode="{h(mode)}">
<article><div class="by"><b><a href="{h(url)}" target="_blank" rel="noopener noreferrer">{h(pub)} â†—</a></b>{by}</div><small>{stamp(n)}</small>
<h1 dir="auto">{h(title)}</h1>{maincopy}
<div class="actions utility"><button data-copy>Copy link</button><button data-share>Share</button><button id="add">ï¼‹ Reading room</button><button id="poster">Save card</button></div>
</article><aside>{sub}<a class="return" href="/#{desk}">Browse {h(labels[desk])} â†’</a></aside>
</main>'''
        out['read/'+k+'/index.html']=markup(title,desc,'/read/'+k+'/','',content,url,dest.get('hosts',()))
    out['room/index.html']=markup('Reading room','A handpicked collection of publisher links.','/room/','',mast()+'<main id="room"><h1>Reading room</h1><noscript>Enable JavaScript to open a personal collection.</noscript></main>')
    from collect import publisher_hosts
    hosts={host:source["name"] for source in pubs.values() for host in publisher_hosts(source)}
    out['publishers.json']=json.dumps(hosts,ensure_ascii=False)
    return out
