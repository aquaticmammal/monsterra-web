"""Build a static, allowlisted reader and checked edition manifest."""
import hashlib
import json
import re
import sys
import time
from pathlib import Path
from release_meta import metadata as release_metadata, source_identity, check_deploy, release_head, about
from collect import ROOT,sources,desks,publisher_hosts,photo_hosts,validate_catalog,validate_package,json_bytes,require

FIXTURE='--fixture' in sys.argv
ART=[
'botanical-canopy-01.svg','botanical-canopy-02.svg','botanical-fern-07.svg','botanical-fern-08.svg',
'botanical-frond-03.svg','botanical-frond-04.svg','botanical-garden-12.svg','botanical-lily-09.svg',
'botanical-lily-10.svg','botanical-monstera-05.svg','botanical-monstera-06.svg','botanical-moss-11.svg','botanical-stems-13.svg',
'landscape-coast-05.svg','landscape-dune-03.svg','landscape-fog-06.svg','landscape-lake-04.svg',
'landscape-marsh-01.svg','landscape-ridge-02.svg','landscape-twilight-08.svg','landscape-valley-07.svg',
'texture-bark-03.svg','texture-clay-06.svg','texture-moss-05.svg','texture-sand-04.svg','texture-stone-01.svg','texture-water-02.svg',
]
MODULES=[
'hosted-modules/hosted-modules.js','hosted-modules/hosted-modules.css',
'hosted-modules/epiphyte-arcade.js','hosted-modules/epiphytes.css',
'hosted-modules/lucky-lane.js','hosted-modules/lucky-lane.css',
'hosted-modules/little-greenhouse/index.html','hosted-modules/little-greenhouse/greenhouse.css',
'hosted-modules/little-greenhouse/greenhouse.js',
]
STATIC=['index.html','app.js','web.css','styles.css','edition.js','assets/favicon.svg','_headers','404.html']+['assets/backdrops/'+name for name in ART]+MODULES

def secure_path(path):
    require(path.resolve()==path.absolute() and not path.is_symlink(),'unsafe path: '+str(path))
    return path

def registry():
    return {sid:dict(name=v['name'],site=v['site'],hosts=publisher_hosts(v),images=photo_hosts(v),
        language=v.get('language','en'),family=v.get('family',''),enabled=v['enabled'],imagePaths=v.get('photoPaths',{})) for sid,v in sources.items()}

def header_and_meta(s):
    # Pages restricts every header line to 2,000 characters. The header allows
    # HTTPS image loading as an upper bound; an early meta CSP imposes the
    # EXACT approved host list. Browsers enforce both policies together.
    require("img-src 'self' data:;" in s,'missing baseline image policy')
    require("connect-src 'self'" in s and "script-src 'self'" in s and "object-src 'none'" in s,'required CSP')
    header=s.replace("img-src 'self' data:;","img-src 'self' data: https:;")
    require(all(len(line)<=2000 for line in header.splitlines()),'oversize header')
    hosts=sorted({h for v in sources.values() for h in photo_hosts(v)})
    meta = "<meta http-equiv=\"Content-Security-Policy\" content=\"img-src 'self' data: " + " ".join("https://"+h for h in hosts) + ";\">"
    return header,meta

def main():
    validate_catalog()
    package_path=secure_path(ROOT/('fixture-data.json' if FIXTURE else 'editions-data.json'))
    package=json.loads(package_path.read_bytes())
    validate_package(package,int(time.time()),fixture=FIXTURE)
    release=release_metadata(json.loads(secure_path(ROOT/'releases.json').read_bytes()),package['manifest'],source_identity(ROOT))
    check_deploy(release)
    publication_info={'release.json':json_bytes(release).decode('utf8'),'about.html':about(release)}
    dest=secure_path(ROOT/('preview' if FIXTURE else 'dist'))
    reader=secure_path(ROOT/'reader')
    files={name:secure_path(reader/name) for name in STATIC}
    require(all(p.is_file() for p in files.values()),'missing allowlisted reader file: '+str([n for n,p in files.items() if not p.is_file()]))
    extra=['editions/index.json']+['editions/'+sid+'.json' for sid in package['editions']]
    known_editions={'editions/'+sid+'.json' for sid,s in desks.items() if s['kind']!='module'}
    for path in [dest,*dest.rglob('*')]:
        secure_path(path)
        if path.is_file():
            rel=path.relative_to(dest).as_posix()
            require(rel in STATIC or rel in known_editions or rel=='editions/index.json' or rel in publication_info,'unexpected output file: '+rel)

    header,meta=header_and_meta(files['_headers'].read_text('utf8'))
    texts={}
    for name,path in files.items():
        text=path.read_text('utf8')
        # Runtime modules are local only. Don't publish old proxy code, paths,
        # keys, or a local-server URL in the static reader.
        require(not any(x in text.lower() for x in ('allorigins.win','api.codetabs.com','api.rss2json.com','file://','c:\\users','127.0.0.1','localhost','api_token','private key')),'private/unsupported reader content: '+name)
        if name=='_headers':text=header
        if name=='edition.js':text='const PUBLISHERS='+json.dumps(registry(),ensure_ascii=True,separators=(',',':'))+';\n'+text
        if name=='index.html':
            require('<head>' in text,'missing head')
            text=text.replace('<head>','<head>\n  '+meta+'\n  '+release_head(release),1)
            if FIXTURE:
                text=text.replace('>Monsterra</p>','>Monsterra · Dated archive</p>')
                text=text.replace('<title>Monsterra</title>','<title>Monsterra · Dated archive</title>')
        texts[name]=text

    texts.update(publication_info)
    dest.mkdir(exist_ok=True)
    for name,text in texts.items():
        out=secure_path(dest/name)
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_text(text,'utf8')
    for sid,d in package['editions'].items():
        out=secure_path(dest/'editions'/f'{sid}.json')
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_bytes(json_bytes(d))
    # Only remove previously generated catalogued edition files that aren't
    # in the checked manifest. No other files can be touched.
    for name in sorted(known_editions-set(extra)):
        path=secure_path(dest/name)
        if path.is_file():path.unlink()
    meta_path=secure_path(dest/'editions/index.json')
    meta_path.parent.mkdir(exist_ok=True,parents=True)
    meta_path.write_bytes(json_bytes(package['manifest']))
    print(dest,len(texts)+len(extra),'allowlisted files',len(package['editions']),'checked editions')

if __name__=='__main__':main()
