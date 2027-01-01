"""Dedicated, static regional topic pages from the validated coverage index.

No fetching, invented titles, tracking, images, external CSS or browser runtime.
Keep the same exact original URL and headline and disclose the matching scope.
"""
from datetime import datetime, timezone
from html import escape
from math import ceil
from posixpath import relpath
from collect import DATA_DESKS, limit_for, require, safe

TOPICS = ('Palestine', 'Sudan', 'Cuba')
PAGE_SIZE = 32
DESCRIPTIONS = {
    'Palestine': 'Palestine, Gaza, West Bank, Ramallah, Khan Younis and East Jerusalem',
    'Sudan': 'Sudan, Sudanese, Darfur, Khartoum and El Fasher / Al Fashir',
    'Cuba': 'Cuba, Cuban, Havana / Habana and Díaz-Canel',
}
STYLE = """
:root{color-scheme:light;--paper:#f9f7ea;--ink:#172f26;--sub:#536059;--line:#d2d1bf;--red:#9f2534;--faint:#f0ecdc}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
header{background:#173e30;color:#fff5dd;padding:9px clamp(12px,4vw,40px);border-bottom:3px solid #a92b36}
header nav{max-width:1160px;margin:auto;display:flex;align-items:center;flex-wrap:wrap;gap:7px 14px}
header a{color:#fff5dd;text-decoration:none;font:700 14px/1.2 system-ui}
header .brand{font:800 21px/1 Georgia,serif;letter-spacing:-.035em;margin-right:auto}
header .topic{display:inline-block;color:#fff5eb;background:#a42c39;border:1px solid #ff9b93;padding:6px 10px;border-radius:3px}
header [aria-current=page]{background:#ffbcb0;color:#5b1321}
main{max-width:940px;margin:auto;padding:clamp(12px,3vw,30px)}
h1{font:800 clamp(36px,7vw,61px)/.98 Georgia,serif;letter-spacing:-.04em;margin:6px 0 9px;color:var(--red)}
.kicker{font:800 12px/1.2 system-ui;letter-spacing:.11em;text-transform:uppercase;color:var(--red)}
p{margin:6px 0;color:var(--sub)}a{color:var(--ink);text-underline-offset:3px}a:hover,a:focus-visible{color:var(--red)}header a:focus-visible{outline:2px solid #ffe9cf;outline-offset:2px}
.scope{border-left:3px solid var(--red);padding:5px 10px;margin:10px 0 14px;background:var(--faint);font-size:13px}
.scope strong{color:var(--ink)}
.turns{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin:10px 0;font-size:13px;color:var(--sub)}
.turns a{color:var(--red);font-weight:800}
ol{padding:0;margin:0;list-style-position:inside}
li{padding:9px 2px;border-top:1px solid var(--line);list-style:none}
li a.headline{display:block;font:750 clamp(18px,2.2vw,23px)/1.18 Georgia,serif;text-decoration:none;overflow-wrap:anywhere}
li a.headline:hover{text-decoration:underline}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:3px 10px;font-size:12px;color:var(--sub);margin:4px 0}
.meta strong{font-weight:800;color:#234a38}.by{font-weight:700;color:var(--red);font-size:12px}
.lead{font-size:14px;line-height:1.35;margin:3px 0}
footer{border-top:2px solid var(--line);padding-top:9px;font-size:13px}
@media(max-width:480px){header nav{gap:6px 8px}header .brand{flex-basis:100%}header .topic{padding:5px 8px}main{padding:11px}li{padding:7px 1px}}
"""

def path(name, page=1):
    return f'topics/{name.lower()}/' + (f'page-{page}/' if page>1 else '') + 'index.html'

def known_topic_paths():
    max_pages=ceil(sum(limit_for(spec) for spec in DATA_DESKS)/PAGE_SIZE)
    return {path(name,n) for name in TOPICS for n in range(1,max_pages+1)}

def local(current, target):
    origin = current.removesuffix('index.html').rstrip('/') or '.'
    goal = target.removesuffix('index.html').rstrip('/') or '.'
    return relpath(goal, origin)+'/'

def time(t):
    dt=datetime.fromtimestamp(t,timezone.utc)
    return f'<time datetime="{dt.isoformat(timespec="seconds")}">{dt:%b %d, %Y · %H:%M UTC}</time>'

def a(url,label,props=''):
    return f'<a href="{escape(url,quote=True)}"{props}>{escape(label)}</a>'

def generate(index, pubs, metadata, manifest):
    pages={}
    for name in TOPICS:
        # Coverage index has unique source-URL pairs. Collapse any duplicate URL
        # alias here so an original report appears only once in each topic.
        rows=[];seen=set()
        for i in index['topics'].get(name,[]):
            report=index['rows'][i];url=report['u'];publisher=pubs[report['s']]
            require(safe(url,publisher),'unsafe topic URL in validated coverage')
            if url in seen:continue
            seen.add(url);rows.append(report)
        count=max(1,ceil(len(rows)/PAGE_SIZE));source_count=len({r['s'] for r in rows})
        for n in range(1,count+1):
            current=path(name,n)
            desk=a(local(current,'index.html'),'Full reader', ' class="brand"')
            topic_links=''.join(a(local(current,path(t)),t,' class="topic"'+(' aria-current="page"' if t==name and n==1 else '')) for t in TOPICS)
            light=a(local(current,'light/index.html'),'Light')
            text=a(local(current,'text/index.html'),'Text')
            body=[]
            for row in rows[(n-1)*PAGE_SIZE:n*PAGE_SIZE]:
                pub=pubs[row['s']]
                m=metadata.get(row['u'],{}) or {}
                credit=m.get('by','')
                lead=m.get('first','')
                by=f'<span class="by">By {escape(credit)}</span>' if isinstance(credit,str) and credit else ''
                desc=f'<p class="lead">{escape(lead)}</p>' if isinstance(lead,str) and lead else ''
                from hashlib import sha256
                from reading import ref
                headline=a(ref(sha256(row['u'].encode()).hexdigest()[:24],row['u']) if m.get('readMode') in ('full','feed') else row['u'],row['t'],' rel="noreferrer" referrerpolicy="no-referrer" class="headline" dir="auto"')
                body.append(f'<li>{headline}<div class="meta"><strong>{escape(pub["name"])}</strong>{by}{time(row["n"])}</div>{desc}</li>')
            turns=[]
            if n>1:turns.append(a(local(current,path(name,n-1)),'← Previous',' rel="prev"'))
            turns.append(f'<strong>Page {n} of {count}</strong>')
            if n<count:turns.append(a(local(current,path(name,n+1)),'Next headlines →',' rel="next"'))
            if n>1:turns.append(a(local(current,path(name)),'First page'))
            pagination='<nav class="turns" aria-label="Topic pages">'+' '.join(turns)+'</nav>'
            special=''
            if name=='Palestine':
                special='<p>'+a(local(current,'index.html')+'#palestine-only','Open the dedicated Palestine desk in the full reader')+' · '+a(local(current,'text/palestine-only/index.html'),'Text version')+'</p>'
            status='Dated archive (not live)' if manifest.get('archive') else 'Published edition'
            start=(n-1)*PAGE_SIZE+1
            scope=(f'{len(rows)} unique original article links from {source_count} listed publications. '
                   f'Newest publication first. Headline terms include: {DESCRIPTIONS[name]}. '
                   'This is a headline-matched view across the collected desks, not a complete archive or an independent verification of the reports.')
            pages[current]=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<link rel="icon" href="data:,"><title>{name} · Monsterra topic pages</title>
<style>{STYLE}</style></head><body><header><nav aria-label="Monsterra topic navigation">{desk}{topic_links}{light}{text}</nav></header>
<main><div class="kicker">Monsterra / special coverage</div><h1>{name}</h1><p>{status} · edition checked {time(index['checked'])}</p>
<p class="scope"><strong>Headline index.</strong> {escape(scope)}</p>{special}{pagination}
<ol start="{start}">{''.join(body)}</ol>{'<p>No matching headlines in this edition.</p>' if not body else ''}{pagination}
<footer><p>Original headlines and links belong to their publishers. No scripts, automatic images or readership counting. Reload when a new edition is available.</p></footer>
</main></body></html>'''
    require(pages.keys()<=known_topic_paths(),'unknown topic page generated')
    return pages
