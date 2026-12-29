"""Cross-check the static directory, Light and offline files without network."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit
from collections import Counter

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.headlines=[]
        self.links=[]
        self.media=[]
        self.counts=Counter()

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        self.counts[tag]+=1
        if 'href' in a:self.links.append(a['href'])
        if 'src' in a:self.links.append(a['src'])
        if 'data-plate' in a:self.links.append(a['data-plate'])
        if 'data-photo' in a:self.media.append(a['data-photo'])
        if tag=='a' and a.get('class')=='headline':self.headlines.append(a['href'])

def check(base):
    root=Path(base)
    def read(meta):
        p=(root/'offline'/meta['path']).resolve()
        assert root.resolve() in p.parents
        raw=p.read_bytes()
        assert len(raw)==meta['bytes'] and hashlib.sha256(raw).hexdigest()==meta['sha256'],p
        return json.loads(raw) if p.suffix=='.json' else raw
    def packet(s):return json.loads((root/s).read_bytes())
    catalog=packet('offline/catalog.json')
    publication=packet('editions/index.json')
    assert catalog['checked']==publication['checked']==packet('release.json')['edition']['checked']
    meta={x['id']:x for x in publication['desks'] if x['state']!='module'}
    assert list(meta)==[s['id'] for s in catalog['desks']]
    assert len(meta)==25
    assert len(catalog['plates'])==14
    for art in catalog['plates']:
        assert read(art)[8:12]==b'WEBP'
    pocket=dict(read(catalog['pocket']))
    entries=set()
    coverage=Counter()
    photos=Counter()
    for item in catalog['desks']:
        sid=item['id']
        assert '<time' not in item['status']
        if not meta[sid]['sha256']:
            assert not item.get('file') and sid not in pocket
            continue
        raw=(root/'editions'/(sid+'.json')).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==meta[sid]['sha256']
        original=json.loads(raw)
        export=read(item['file'])
        assert original['checked']==item['checked']
        assert [v[1] for v in export['lanes']]==original['lanes']
        assert [v[1] for v in pocket[sid]['lanes']]==[v[:1] for v in original['lanes']]
        for key,row in export['rows'].items():
            assert row[1:]==original['stories'][key][1:4]
            entries.add(row[2])
        for k,row in pocket[sid]['rows'].items():assert export['rows'][k]==row
        for lane in original['lanes']:
            for key in lane:
                row=original['stories'][key]
                coverage[row[2]]+=1
                if len(row)>4 and row[4]:photos[row[4]]+=1
    found=Counter()
    pages=0
    for mode in ('light','text','offline'):
        for file in (root/mode).rglob('*.html'):
            p=Links();p.feed(file.read_text('utf8'));p.close();pages+=1
            assert not (p.counts['img'] or p.counts['iframe'] or p.counts['object']),file
            if mode=='text':assert not p.counts['script']
            if mode=='light':
                found.update(p.headlines)
                for photo in p.media:assert photo in photos
            for link in p.links:
                url=urlsplit(urljoin('https://test.invalid/'+file.relative_to(root).as_posix(),link))
                if url.scheme=='data':continue
                assert url.scheme=='https',link
                if url.hostname!='test.invalid':continue
                target=root/url.path[1:]
                if target.is_dir():target=target/'index.html'
                assert target.is_file(),(file,link)
    assert found==coverage
    dump=(root/'text/latest.txt').read_text('utf8')
    assert entries.issubset(set(dump.splitlines())), 'plain text missing article'
    print(f'{pages} documents, {sum(found.values())} lane entries, {len(entries)} distinct originals, {len(meta)} desks, 14 verified thumbnails. All internal links resolve.')
if __name__=='__main__':
    check(sys.argv[1] if len(sys.argv)>1 else 'dist')

