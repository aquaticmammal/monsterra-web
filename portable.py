"""Small reading surfaces. Input is the already validated published packet."""
from datetime import datetime, timezone
from html import escape as h
import json, re
from urllib.parse import urlsplit,urlencode
from collect import DATA_DESKS, limit_for, require, safe, sources, usable_photo_reference, json_bytes
from text_edition import status, directory, local_link

CHUNK = 8  # per lane, 24 entries on a standard phone page


def page(sid, number=1):
    return 'light/' + ('' if sid == 'world' else sid + '/') + (f'p{number}/' if number > 1 else '') + 'index.html'


def allowed():
    out = set()
    for d in DATA_DESKS:
        out.update(page(d['id'], n) for n in range(1, 1+(limit_for(d)+CHUNK-1)//CHUNK))
    return out


def utc(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime('%d %b %Y · %H:%M UTC')


def headline(row, hosts, routes=None):
    sid, title, url, date, *extra = row
    pub = sources[sid]
    require(safe(url, pub), 'unsafe light link')
    image = extra[0] if extra else ''
    option = ''
    if image and usable_photo_reference(image, pub):
        host = urlsplit(image).hostname
        hosts.add(host)
        option = (f'<button hidden data-photo="{h(image)}" aria-expanded="false" '
                  f'title="External photo from {h(host)} · unknown size">Photo</button>')
    from hashlib import sha256
    from reading import ref
    path=h(ref(sha256(url.encode()).hexdigest()[:24],url))
    preview=path
    proof=(routes or {}).get(url,{})
    if proof.get('mode') not in ('full','feed'):
        path=h(url)
        label='Preview in Monsterra' if proof.get('previewHtml') else 'Preview'
        option+=' <a href="'+preview+'">'+label+'</a>'
    language = pub.get('language','en')
    if language.split('-')[0] != 'en':
        dest = urlencode(dict(sl=language,tl='en',u=url))
        option += f'<a href="https://translate.google.com/translate?{h(dest)}">Translate</a>'
    return (f'<li><a class="headline" lang="{h(language)}" dir="auto" href="{path}">{h(title)}</a>'
            f'<footer><b>{h(pub["name"])}</b> {utc(date)} <a href="{h(url)}">Original ↗</a> {option}</footer></li>')


def light(package,routes=None):
    manifest = package['manifest']
    entries = [e for e in manifest['desks'] if e['state'] != 'module']
    pages = {}
    for info in entries:
        sid, label = info['id'], h(info['label'])
        doc = package['editions'].get(sid)
        lanes = doc['lanes'] if doc else []
        count = max(1,(max(map(len,lanes),default=0)+CHUNK-1)//CHUNK)
        for n in range(1,count+1):
            path = page(sid,n)
            home = local_link(path,'index.html')
            root = local_link(path,page('world'))
            hosts = set()
            def jump(key,num=1):
                return local_link(path,page(key,num))
            back = f'<a rel="prev" href="{jump(sid,n-1)}">← Back</a>' if n>1 else ''
            nxt = f'<a rel="next" href="{jump(sid,n+1)}">Next →</a>' if n<count else ''
            turns = f'<nav class="turns" aria-label="Pages">{back} <span>{n} / {count}</span> {nxt}</nav>'
            desks = ''.join(f'<a href="{jump(e["id"])}">' + ('● ' if e['id']==sid else '') +
                            h(e['label']) + '</a>' for e in entries)
            stamp = ('Archive · ' if manifest.get('archive') else '')+status(info,manifest,True)
            body = []
            start=(n-1)*CHUNK
            for lane, keys in zip(info['lanes'],lanes):
                selected = keys[start:start+CHUNK]
                if not selected:continue
                rows = ''.join(headline(doc['stories'][k],hosts,routes) for k in selected)
                body.append(f'<section><h2>{h(lane["lane"])}</h2><ol start="{start+1}">{rows}</ol></section>')
            policy="img-src 'self' data: "+' '.join('https://'+host for host in sorted(hosts))
            pages[path] = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="{policy}">
<link rel="icon" href="data:,"><title>{label} · Monsterra Light</title>
<link rel="stylesheet" href="{root}ink.css"><script defer src="{root}ink.js"></script></head>
<body><header><a class="brand" href="{root}">Monsterra <i>Light</i></a><a href="{home}#{sid}">Full</a>
<a href="{home}text/{sid}/">Text</a><a href="{home}offline/#{sid}">Offline</a></header>
<main><details><summary>All desks and special coverage</summary><nav class="desks" aria-label="All desks"><a href="{home}topics/palestine/">Palestine</a><a href="{home}topics/sudan/">Sudan</a><a href="{home}topics/cuba/">Cuba</a>{desks}</nav></details>
<h1>{label}</h1><small>{stamp}</small>
{turns}<div class="lanes">{''.join(body) or '<p>No published headlines on this desk.</p>'}</div>
{turns if count>1 else ''}<p><a href="#top">Top ↑</a> · Times in UTC · No automatic photos or counting. Story and translation links leave Monsterra.</p>
<p><a href="{root}album/">Image River · choose a small archive photo by size</a></p>
</main></body></html>"""
    require(pages.keys()<=allowed(),'unknown light path')
    return pages

def offline(package, module, thumbnails):
    """One small directory, per-desk streams and one pocket extract.
    Byte counts describe UTF-8 payloads, before compression, never estimated bills.
    """
    import hashlib
    manifest=package['manifest']
    entries=[e for e in manifest['desks'] if e['state']!='module']
    catalog=dict(checked=manifest['checked'],archive=bool(manifest.get('archive')),desks=[],plates=[])
    files={}
    def record(path,b):
        return dict(path=path,bytes=len(b),sha256=hashlib.sha256(b).hexdigest())
    def store(name,value):
        b=json_bytes(value)
        files['offline/'+name]=b.decode('utf8')
        return record(name,b)

    pocket=[]
    for info in entries:
        sid=info['id']
        doc=package['editions'].get(sid)
        meta=dict(id=sid,label=info['label'],group=info['group'],checked=info['checked'],
                  status=re.sub(r'</?time[^>]*>', '', status(info,manifest,True)),count=0)
        if doc:
            rows={}
            for keys in doc['lanes']:
                for key in keys:
                    src,title,url,published,*_=doc['stories'][key]
                    require(safe(url,sources[src]),'unexpected article link')
                    rows[key]=[sources[src]['name'],title,url,published]
            lanes=[[lane['lane'],keys] for lane,keys in zip(info['lanes'],doc['lanes'])]
            meta.update(count=len(rows),file=store(sid+'.json',dict(lanes=lanes,rows=rows)))
            small=[[label,keys[:1]] for label,keys in lanes]
            pocket.append([sid,dict(lanes=small,rows={k:rows[k] for _,keys in small for k in keys})])
        catalog['desks'].append(meta)
    catalog['pocket']=store('_pocket.json',pocket)
    # Reuse Image River's exact titles and attributions, never publisher imagery.
    credits,_=json.JSONDecoder().raw_decode(module.split('const RIVER_ARCHIVE=Object.freeze(',1)[1])
    require(len(credits)==len(thumbnails) and {r['file'] for r in credits}==set(thumbnails),'credit mismatch')
    for photo in credits:
        name=photo['file']
        require(urlsplit(photo['url']).scheme=='https','agency record URL')
        catalog['plates'].append({**photo,**record('../assets/river-archive/'+name,thumbnails[name])})
    files['light/album/index.html']=album(catalog['plates'])
    store('catalog.json',catalog)
    return files


def album(plates):
    parts=["""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="img-src 'self' data:">
<title>Image River | Monsterra Light</title>
<link rel="icon" href="data:,"><link rel="stylesheet" href="../ink.css">
<script defer src="../ink.js"></script></head><body>
<header><a class="brand" href="../">Monsterra <i>Light</i></a>
<a href="../../#image-river">River</a><a href="../../offline/">Offline</a></header>
<main><h1>Image River</h1><p>Fourteen archive photographs from NASA and NOAA, separate from the news.
Tap a size to load just that local image. Sizes are exact file bytes before caching.
Credits link to the original records.</p><div class="lanes">"""]
    for channel in dict.fromkeys(p['channel'] for p in plates):
        parts.append('<section><h2>'+h(channel)+'</h2><ul>')
        for p in plates:
            if p['channel']!=channel:continue
            path='../'+p['path']
            parts.append(f"""<li><b>{h(p['title'])}</b> &middot; {h(p['date'])}
            <footer><a href="{h(p['url'])}">{h(p['credit'])}</a>
            <button hidden aria-expanded="false" data-plate="{h(path)}">Photo &middot; {p['bytes']:,} B</button>
            <noscript><a href="{h(path)}">Photo &middot; {p['bytes']:,} B</a></noscript></footer></li>""")
        parts.append('</ul></section>')
    parts.append("""</div><p>No endorsement is implied.
    <a href="https://www.nasa.gov/nasa-brand-center/images-and-media/">NASA usage</a> &middot;
    <a href="https://oceanexplorer.noaa.gov/faqs/">NOAA usage</a></p></main></body></html>""")
    return ''.join(parts)
