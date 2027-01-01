"""Generate dry HTML from the same validated edition packet as the main reader.

No data fetching or browser runtime. Pages repeat the editorial lane ordering, not
a second ranking. Each lane is paginated; all published rows remain reachable.
"""
from datetime import datetime, timezone
from html import escape
from posixpath import relpath
from urllib.parse import urlencode

from collect import DATA_DESKS, limit_for, require, safe, sources

from html.parser import HTMLParser
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parent
STYLE = (ROOT/'reader/paper.css').read_text('utf8')
MAST = '<header><strong>Monsterra</strong> &nbsp; <span class="kicker">Text edition</span></header>'
PACK = 'offline/paper/index.html'


class Prose(HTMLParser):
    """Flatten validated reader markup. Only prose, never media or instructions."""
    blocks = set('p div blockquote br li dt dd tr pre h1 h2 h3 h4 h5 h6'.split())

    def __init__(self):
        super().__init__()
        self.parts, self.lines, self.skip = [], [], 0

    def flush(self):
        value = ' '.join(''.join(self.parts).split())
        if value:
            self.lines.append(value)
        self.parts.clear()

    def handle_starttag(self, tag, attrs):
        if tag in ('figure','script','style','button'):
            self.skip += 1
        if tag in self.blocks:
            self.flush()
        if tag in ('td','th'):
            self.parts.append(' ')

    def handle_endtag(self, tag):
        if tag in ('figure','script','style','button'):
            self.skip = max(0,self.skip-1)
        if tag in self.blocks:
            self.flush()

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def article_data(proof):
    if proof.get('mode') not in ('full','feed'):
        return [], ''
    parser=Prose()
    parser.feed(proof['html'])
    parser.close()
    parser.flush()
    note = 'Publisher text' if proof['mode']=='full' else {
        'article-page':'Saved article · may be incomplete',
        'licensed-page':'Publisher page · may be incomplete',
        'verified-text':'Publisher text'
    }.get(proof.get('feedStatus'),'Feed text · may be incomplete')
    return parser.lines, note


def enc(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':'))


def bytecount(s):
    return len(s.encode('utf8'))


def build_paper(package,bodies,info):
    manifest=package['manifest']
    pages={}
    rows={}
    groups=[]
    menus=[]
    checked=manifest['checked']
    for desk in manifest['desks']:
        d=desk['id']
        data=package['editions'].get(d)
        if not data:
            continue
        authors=json.loads(info['field/'+d+'.json'])['stories']
        for k,r in data['stories'].items():
            require(re.fullmatch('[a-f0-9]{24}',k),'invalid story id')
            if k in rows:
                continue
            sid,title,url,t,_=r
            proof=bodies.get(url,{})
            lines,note=article_data(proof)
            pub=sources[sid]['name']
            by=authors.get(k,{}).get('by','')
            credit=pub+(' · '+by if by else '')
            links=[u for u in (proof.get('license'),proof.get('snapshot')) if u and u.startswith('https://')]
            row=[k,title,url,t,pub,by,note if lines else '',links,0,-1,0,0]
            rows[k]=row
            if not lines:
                continue
            if not groups or len(groups[-1])>=24:
                groups.append({})
            row[9]=len(groups)-1
            groups[-1][k]=lines
            main=''.join('<p dir="auto">'+escape(s)+'</p>' for s in lines)
            path=f'text/a/{k}/index.html'
            pages[path]=document(title,[MAST,'<article>',
                '<nav>'+anchor('../../','All desks')+' · '+anchor('../../'+d+'/',desk['label'])+'</nav>',
                '<p class="kicker">'+escape(credit)+'</p><h1 dir="auto">'+escape(title)+'</h1>',
                '<small>'+timestamp(t)+' · '+note+'</small>',
                '<!--paper:'+k+'-->'+main+'<!--end-paper--><!--edition:'+str(checked)+'-->',
                '<hr>'+anchor(url,'Read original at '+pub+' ↗',True),
                *[anchor(u,'Wayback snapshot' if u==proof.get('snapshot') else 'License',True) for u in links],
                '<nav>'+anchor('../../','All desks')+' · '+anchor('../../../offline/paper/#'+d,'Save a newspaper')+'</nav></article>'])
            row[8]=bytecount(pages[path])
            row[10]=bytecount(main.replace('&#x27;',"'"))
            row[11]=bytecount('\r\n\r\n'.join(lines))
        catalog=enc(dict(checked=checked,names=[i['lane'] for i in desk['lanes']],lanes=data['lanes'],rows=[rows[k] for k in data['stories']]))
        pages['offline/paper/'+d+'.json']=catalog
        menus.append((d,desk,bytecount(catalog)))
    sizes=[]
    for i,group in enumerate(groups):
        part=enc([checked,group])
        pages[f'offline/paper/b{i}.json']=part
        sizes.append(bytecount(part))
    body=[MAST,'<nav>'+anchor('../../text/','← Text edition')+'</nav>',
          '<h1>Make your newspaper</h1>',
          '<p>Pick a desk to load its index. Narrow it down by column or publisher. Articles load only when you save.</p>',
          '<noscript>Custom selection needs JavaScript. '+anchor('../../text/latest.txt','All headlines in plain text')+'</noscript>',
          f'<div id="picker" hidden data-time="{checked}" data-sizes="{enc(sizes)}">',
          '<button id="all">All desks</button> <button id="none">Clear</button>',
          '<div class="grid">']
    for d,desk,size in menus:
        body.append(f'<div><label><input class="desk" type="checkbox" value="{d}"> <b>'+escape(desk['label'])+
                    f'</b> · {(size+999)//1000} KB index</label><div id="opt-{d}"></div></div>')
    body.extend(['</div><fieldset><legend>Edition</legend>',
        '<label>From <input id="from" type="date"></label> <label>Through <input id="to" type="date"></label> <small>UTC · current edition only</small><br>',
        '<label><input id="body" type="checkbox" checked> Include available article text</label><br>',
        '<label><input id="only" type="checkbox"> Omit links without text</label><br>',
        '<label>Format <select id="format"><option value="html">HTML · one file</option><option value="txt">Plain text</option><option value="zip">ZIP · HTML + text</option></select></label></fieldset>',
        '<small>Index and fetch sizes before compression. Some texts may be incomplete. External links need internet. No pictures or trackers in the file.</small></div>',
        '<div id="dock"><div role="status" aria-live="polite" class="meta" id="status">Custom downloads require JavaScript.</div><button id="save" disabled>Save newspaper</button><a id="again" hidden>Download again</a></div>',
        '<script src="paper.js"></script>'])
    pages[PACK]=document('Make your newspaper · Monsterra',body,True)
    pages['offline/paper/paper.js']=(ROOT/'reader/paper.js').read_text('utf8')
    return pages,rows

PAGE_SIZE = 30


def desk_file(sid, page=1):
    return f'text/{sid}/' + (f'page-{page}/' if page != 1 else '') + 'index.html'


def known_text_paths():
    """Only catalogued desks can produce files; bound page names by packet caps."""
    paths = {'text/index.html', 'text/latest.txt'}
    for spec in DATA_DESKS:
        pages = (limit_for(spec) + PAGE_SIZE - 1) // PAGE_SIZE
        paths.update(desk_file(spec['id'], page) for page in range(1, pages + 1))
    return paths


def directory(path):
    """Directory style links work on Pages and ordinary static HTTP servers."""
    return path.removesuffix('index.html').rstrip('/') or '.'


def local_link(current, target):
    origin = directory(current)
    return relpath(directory(target), origin) + '/'


def anchor(url, label, external=False):
    props = ' rel="noreferrer" referrerpolicy="no-referrer"' if external else ''
    return f'<a href="{escape(url, quote=True)}"{props}>{escape(label)}</a>'


def timestamp(t):
    dt = datetime.fromtimestamp(t, timezone.utc)
    return f'<time datetime="{dt.isoformat(timespec="seconds")}">{dt:%Y-%m-%d %H:%M} UTC</time>'


def document(title, body, builder=False):
    runtime = "script-src 'self'; connect-src 'self'; " if builder else ''
    # This early CSP also constrains the general site's broader header policy.
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<meta name="referrer" content="no-referrer">\n'
            '<meta http-equiv="x-dns-prefetch-control" content="off">\n'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; '+runtime+'base-uri \'none\'; form-action \'none\'">\n'
            f'<style>{STYLE}</style><title>{escape(title)}</title></head>\n<body>\n<main>\n'
            + '\n'.join(body) + '\n</main>\n</body></html>\n')


def status(info, manifest, detailed=False):
    doc_checked = info['checked']
    if not doc_checked:
        return 'Unavailable: no verified edition for this desk.'
    freshness = info.get('freshness')
    if freshness == 'retained' or doc_checked < manifest['checked']:
        label = 'Retained from an earlier check'
    elif freshness == 'mixed':
        label = 'Mixed coverage'
    elif info['state'] == 'delayed':
        label = 'Delayed / partial coverage'
    else:
        label = 'Verified edition'
    if info['state'] == 'delayed' and label != 'Delayed / partial coverage':
        label += ' (delayed)'
    result = f'{label}; desk checked {timestamp(doc_checked)}.'
    if detailed and 'freshSourceCount' in info:
        result += (f' Sources represented: {info["freshSourceCount"]} fresh, '
                   f'{info["carriedSourceCount"]} carried from earlier checks.')
        missing = info.get('missingSources', [])
        if missing:
            # Keep large failed-source names from drowning the headline list.
            result += f' {len(missing)} configured sources failed and are unrepresented.'
    return result


def scope(manifest):
    kind = 'Dated archive (not live)' if manifest.get('archive') else 'Published edition'
    return f'{kind}; directory checked {timestamp(manifest["checked"])}.'


def navigation(current, info=None, page=1, pages=1):
    links = [anchor(local_link(current, 'text/index.html'), 'All text desks'),
             anchor(local_link(current, 'index.html'), 'Full visual reader'),
             *[anchor(local_link(current, f'topics/{name.lower()}/index.html'), name) for name in ('Palestine','Sudan','Cuba')]]
    if info and page > 1:
        links.append(anchor(local_link(current, desk_file(info['id'], page-1)), 'Previous headlines'))
    if info and page < pages:
        links.append(anchor(local_link(current, desk_file(info['id'], page+1)), 'Next headlines'))
    if info:
        links.append(f'Page {page} of {pages}')
    return '<nav aria-label="Reading navigation">' + ' | '.join(links) + '</nav>'


def story(row, current, key, record):
    sid, title, original, published, *_ = row
    publisher = sources[sid]
    require(safe(original, publisher), 'unexpected unsafe original in validated text edition')
    name, site = publisher['name'], publisher['site']
    attribution = anchor(site, name, external=True) if safe(site, publisher) else escape(name)
    actions = [anchor('https://web.archive.org/web/*/' + original, 'Archive', external=True)]
    language = publisher.get('language', 'en')
    if language.lower().split('-')[0] != 'en':
        translate = 'https://translate.google.com/translate?' + urlencode({
            'sl': language, 'tl': 'en', 'u': original,
        })
        actions.append(anchor(translate, 'Translate', external=True))
    local = record and record[8]
    target = local_link(current, 'text/a/'+key+'/index.html') if local else original
    if local:
        actions.insert(0,anchor(original,'Original ↗',True))
    return (f'<li>{anchor(target, title if local else title+" ↗", external=not local)}<br>\n'
            f'<small>{attribution} · {timestamp(published)} · {" · ".join(actions)}</small></li>')


def text_dump(manifest, editions):
    # One plain-text download with unique canonical URLs; desk order follows
    # the catalog and the first appearance supplies the title/date.
    rows = {}
    labels = {}
    for info in manifest['desks']:
        data = editions.get(info['id'])
        if not data:
            continue
        labels[info['id']] = info['label']
        for lane in data['lanes']:
            for key in lane:
                row = data['stories'][key]
                item = rows.setdefault(row[2], (row, {}))
                item[1][info['id']] = None
    def clean(value):
        return ' '.join(value.split())
    def plain_time(value):
        return datetime.fromtimestamp(value, timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    kind = 'Dated archive (not live)' if manifest.get('archive') else 'Published edition'
    lines = ['Monsterra - All text desks', f'{kind}; directory checked {plain_time(manifest["checked"])}.',
             f'{len(rows)} unique original URLs. First published lane appearance supplies each headline.',
             'Desk membership may overlap. Reload to see the currently published edition.', '']
    for row, membership in rows.values():
        sid, headline, url, published, *_ = row
        lines.extend([clean(headline), clean(sources[sid]['name']) + ' | ' + plain_time(published),
                      'Desks: ' + '; '.join(clean(labels[d]) for d in membership), url, ''])
    return '\n'.join(lines)


def text_pages(package,bodies=None,info=None):
    """Pure generation step. Call only after validate_package succeeds."""
    manifest = package['manifest']
    editions = package['editions']
    entries = [i for i in manifest['desks'] if i['state'] != 'module']
    extra,rows = build_paper(package,bodies,info) if info is not None else ({},{})
    pages = {}
    index = 'text/index.html'
    body = [
        MAST.replace('<strong>','<h1 class="brand">').replace('</strong>','</h1>'),
        '<p><a class="save" href="../offline/paper/">Save a newspaper ↓</a></p>',
        '<p class="meta">'+scope(manifest)+'</p>',
        '<p>Choose a desk. Headlines marked ↗ open at the publisher. All others open here, text only.</p>',
        '<nav>'+anchor('latest.txt','All headlines · TXT')+' · '+anchor('../','Visual edition')+'</nav>',
    ]
    for group, label in [('news', 'News desks'), ('curiosity', 'Curiosity desks')]:
        body.extend([f'<h2>{label}</h2>', '<ul class="grid">'])
        for info in entries:
            if info['group'] != group:
                continue
            data = editions.get(info['id'])
            count = ''
            if data:
                keys = {k for lane in data['lanes'] for k in lane}
                count = f'{len(keys)} headlines'
                if any(k in rows and rows[k][8] for k in keys):
                    count += f' · {sum(bool(rows[k][8]) for k in keys)} with text'
                count += ' · ' if info.get('freshness') in ('retained','mixed') or info['state']=='delayed' else ''
            body.append('<li>' + anchor(local_link(index, desk_file(info['id'])), info['label'])
                        + '<small>' + count + (status(info, manifest) if info.get('freshness') in ('retained','mixed') or info['state']=='delayed' else '') + '</small></li>')
        body.append('</ul>')
    body.append('<p>Interactive tools and games are available only in the full visual reader.</p>')
    pages[index] = document('Monsterra - Text edition', body)
    pages['text/latest.txt'] = text_dump(manifest, editions)

    for info in entries:
        sid = info['id']
        data = editions.get(sid)
        num = max(1, (max(map(len, data['lanes']), default=0) + PAGE_SIZE - 1) // PAGE_SIZE) if data else 1
        for page in range(1, num + 1):
            current = desk_file(sid, page)
            label = info['label']
            nav = navigation(current, info, page, num)
            body = [
                MAST,'<h1>' + escape(label) + '</h1>',
                '<a class="save" href="'+local_link(current,PACK)+'#'+sid+'">Save this desk ↓</a>',
                nav,
                f'<p class="meta">{scope(manifest)}<br>\n{status(info, manifest, detailed=True)}</p>',
            ]
            if not data:
                body.append('<p>No headlines available. Return to the desk index for another edition.</p>')
            else:
                body.append('<nav>Jump to · '+' · '.join(anchor('#c'+str(i),lane['lane']) for i,lane in enumerate(info['lanes']))+'</nav>')
                start = (page-1)*PAGE_SIZE
                for i,(lane, keys) in enumerate(zip(info['lanes'], data['lanes'])):
                    stop = min(start+PAGE_SIZE, len(keys))
                    body.append(f'<section id="c{i}"><h2>' + escape(lane['lane']) + '</h2>')
                    if start >= len(keys):
                        msg = 'No verified headlines in this lane.' if not keys else 'No further headlines in this lane.'
                        body.append(f'<p>{msg}</p>')
                    else:
                        body.append(f'<p>Headlines {start+1}-{stop} of {len(keys)}.</p>\n<ol start="{start+1}">')
                        body.extend(story(data['stories'][key],current,key,rows.get(key)) for key in keys[start:stop])
                        body.append('</ol>')
                    body.append('</section>')
            body.append(nav)
            title = f'Monsterra - {label}' + (f' - Page {page}' if page > 1 else '')
            pages[current] = document(title, body)
    require(pages.keys() <= known_text_paths(), 'generated text page outside catalog bounds')
    pages.update(extra)
    return pages
