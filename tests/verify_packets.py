"""Cross-check the static directory, Light and offline files without network."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit, quote
from collections import Counter

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.headlines=[]
        self.links=[]
        self.media=[]
        self.counts=Counter()
        self.article_modes=[];self.originals=[];self.text_only=0;self.prose=0

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        self.counts[tag]+=1
        if 'href' in a:self.links.append(a['href'])
        if 'src' in a:self.links.append(a['src'])
        if 'data-plate' in a:self.links.append(a['data-plate'])
        if 'data-photo' in a:self.media.append(a['data-photo'])
        if tag=='a' and a.get('class')=='headline':self.headlines.append(a['href'])
        if tag=='main' and 'data-read-mode' in a:self.article_modes.append(a['data-read-mode'])
        if tag=='a' and a.get('id')=='original':self.originals.append(a.get('href'))
        if tag=='details' and a.get('class')=='text-only':self.text_only+=1
        if tag=='div' and a.get('class')=='prose':self.prose+=1

def check(base,reader_root=None):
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
    articles={}
    full=set();feed=set();local=set();text_only=set();preview=set()
    if reader_root:
        proof=json.loads((reader_root/'field/readable.json').read_bytes())
        assert proof['checked']==publication['checked']
        full=set(proof['full']);feed=set(proof['feed']);local=set(proof['local']);text_only=set(proof['textOnly']);preview=set(proof['preview'])
        assert not full & feed and local==full|feed and text_only<=feed and not preview & local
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
                assert hashlib.sha256(row[2].encode()).hexdigest()[:24]==key
                articles[key]=row[2]
                route='/read/'+key+'/#'+quote(row[2],safe='') if reader_root and key in local else row[2]
                coverage[route]+=1
                if len(row)>4 and row[4]:photos[row[4]]+=1
    bodies=0
    if root==reader_root:
        assert (local|preview)<=articles.keys()
        # Every exact article URL remains a useful local preview after the
        # primary headline moves to its publisher. Do not confuse a valid
        # direct link with an absent local preview or missing edition entry.
        for key,original in articles.items():
            article=(root/'read'/key/'index.html').read_text('utf8')
            parsed=Links();parsed.feed(article)
            assert not parsed.counts['iframe'] and parsed.counts['article']==1
            assert len(parsed.article_modes)==1
            mode=parsed.article_modes[0]
            assert (mode=='full')==(key in full)
            assert (mode=='feed')==(key in feed)
            assert parsed.prose==int(key in local or key in preview)
            assert parsed.originals==[original]
            bodies+=int('class="prose"' in article)
        print(f'{len(local)}/{len(articles)} local body readers, including {len(full)} verified full and {len(text_only)} verified text-only; {len(preview)} source-first pages retain a visible feed preview.')
    found=Counter()
    pages=0
    for mode in ('light','text','offline','topics'):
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
                target=(reader_root if reader_root and link.startswith('/read/') else root)/url.path[1:]
                if target.is_dir():target=target/'index.html'
                assert target.is_file(),(file,link)
    assert found==coverage
    if (root/'offline/paper/index.html').exists():
        texts=set()
        for desk in (root/'offline/paper').glob('*.json'):
            data=json.loads(desk.read_bytes())
            if not isinstance(data,dict):continue
            for k,_,_,_,_,_,_,_,size,group,_,_ in data['rows']:
                if not size or k in texts:continue
                texts.add(k)
                article=(root/'text/a'/k/'index.html').read_bytes()
                assert len(article)==size and ('<!--paper:'+k+'-->').encode() in article
                checked,chunk=json.loads((root/f'offline/paper/b{group}.json').read_bytes())
                assert checked==data['checked'] and chunk[k]
        if reader_root and (reader_root/'field/readable.json').exists():
            assert texts <= set(json.loads((reader_root/'field/readable.json').read_bytes())['local'])
        print(len(texts),'paper articles verified against offline batches')
    dump=(root/'text/latest.txt').read_text('utf8')
    assert entries.issubset(set(dump.splitlines())), 'plain text missing article'
    print(f'{pages} documents, {sum(found.values())} lane entries, {len(entries)} distinct originals, {len(meta)} desks, 14 verified thumbnails. All internal links resolve.')
if __name__=='__main__':
    root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
    check(root,root)
    classic=root/'classic';frozen=root/'classic-archive'
    if classic.is_dir() or frozen.is_dir():
        assert classic.is_dir() and frozen.is_dir()
        check(classic,root);check(frozen)
        original=json.loads((Path(__file__).resolve().parents[1]/'classic-baseline-sha256.json').read_bytes())
        actual={p.relative_to(frozen).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in frozen.rglob('*') if p.is_file()}
        assert actual==original
        assert (classic/'editions/index.json').read_bytes()==(root/'editions/index.json').read_bytes()
        release=json.loads((classic/'release.json').read_bytes())
        assert release['softwareVersion']=='1.4' and release['edition']==json.loads((root/'release.json').read_bytes())['edition']
        for name in ('app.js','styles.css','web.css','canopy.js','canopy.css','readership.js'):
            assert (classic/name).read_bytes()==(frozen/name).read_bytes()
        assert (classic/'edition.js').read_bytes().split(b'\n',1)[1]==(frozen/'edition.js').read_bytes().split(b'\n',1)[1]
        assert b'name="monsterra-readership" content="disabled"' in (classic/'index.html').read_bytes()
        print('Original 1.4 archive: all',len(actual),'hashes identical; Classic shares current checked manifest; original visual code unchanged.')
