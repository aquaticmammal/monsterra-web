"""Build a static, allowlisted reader and checked edition manifest."""
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path
from release_meta import metadata as release_metadata, source_identity, check_deploy, release_head, about
import portable
import reader_metadata
import reading
import classic_refresh
from topic_pages import known_topic_paths
from text_edition import known_text_paths, text_pages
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
STATIC=['links.js','folio.js','folio.css','field.js','field.css','sources.js','offline/index.html','offline/pack.css','offline/book.js','offline/pack.js','light/ink.css','light/ink.js','canopy.js','canopy.css','index.html','app.js','web.css','styles.css','edition.js','readership.js','readership.css','assets/favicon.svg','_headers','404.html']+['assets/backdrops/'+name for name in ART]+MODULES
RIVER_ARCHIVE=['warty-octopus.webp', 'aurora-lake-michigan.webp', 'iss-green-chile.webp', 'kelantan-river.webp', 'deep-coral.webp', 'apollo8-lunar-surface.webp', 'glass-sponge.webp', 'mono-lake.webp', 'apollo17-lunar-rock.webp', 'artemis-earthrise.webp', 'coral-and-jelly.webp', 'amazon-rio-negro.webp', 'iss-radishes.webp', 'tambora-caldera.webp']
BINARY_STATIC=['assets/river-archive/'+name for name in RIVER_ARCHIVE]
STATIC+=BINARY_STATIC+['assets/shop-aisle.jpg']
FONT_STATIC='assets/chamber-light.otf'
STATIC.append(FONT_STATIC)
GAME_MANIFEST=ROOT/'reader'/'arcade'/'published-manifest.json'
GAME_FILES=json.loads(GAME_MANIFEST.read_bytes())
GAME_PATH=re.compile(r'arcade/play/(?:plant-shop|zaytouna|bahr-ghazza|rats-out-of-jaffa|dezionizer-five)/(?:index\.html|s[1-9][0-9]*\.js|habitat\.js|font-[0-9a-f]{14}\.woff2?|Amiri-OFL\.txt|Fraunces-OFL\.txt|Bahr-Ghazza-Credits\.md)')
require(isinstance(GAME_FILES,dict) and len(GAME_FILES)==63 and all(GAME_PATH.fullmatch(k) and isinstance(v,dict) and set(v)=={'sha256','bytes'} and re.fullmatch(r'[a-f0-9]{64}',v['sha256']) and 0<v['bytes']<24*1024*1024 for k,v in GAME_FILES.items()),'invalid hosted game allowlist')
require(sum(v['bytes'] for v in GAME_FILES.values())==12170340,'unexpected hosted game bytes')
STATIC+=list(GAME_FILES)

def secure_path(path):
    require(path.resolve()==path.absolute() and not path.is_symlink(),'unsafe path: '+str(path))
    return path

def registry():
    return {sid:dict(name=v['name'],site=v['site'],hosts=publisher_hosts(v),images=photo_hosts(v),
        genre=v.get('genre',''),language=v.get('language','en'),family=v.get('family',''),enabled=v['enabled'],imagePaths=v.get('photoPaths',{})) for sid,v in sources.items()}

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
    known_text=known_text_paths() | portable.allowed() | known_topic_paths()
    bodies={}
    publication_info.update(reader_metadata.build_files(package,sources,ROOT,bodies=bodies))
    publication_info.update(reading.make(package,sources,publication_info,bodies))
    publication_info.update(portable.light(package,bodies))
    publication_info.update(text_pages(package,bodies,publication_info))
    plates={name:secure_path(ROOT/'reader'/'assets'/'river-archive'/name).read_bytes() for name in RIVER_ARCHIVE}
    module=secure_path(ROOT/'reader'/'hosted-modules'/'hosted-modules.js').read_text('utf8')
    publication_info.update(portable.offline(package,module,plates))
    known_text.update('offline/'+sid+'.json' for sid,s in desks.items() if s['kind']!='module')
    dest=secure_path(ROOT/('preview' if FIXTURE else 'dist'))
    reader=secure_path(ROOT/'reader')
    files={name:secure_path(reader/name) for name in STATIC}
    secure_path(GAME_MANIFEST)
    require({p.relative_to(reader).as_posix() for p in (reader/'arcade'/'play').rglob('*') if p.is_file()}==set(GAME_FILES),'unapproved hosted game source file')
    require(all(p.is_file() for p in files.values()),'missing allowlisted reader file: '+str([n for n,p in files.items() if not p.is_file()]))
    extra=['editions/index.json']+['editions/'+sid+'.json' for sid in package['editions']]
    known_editions={'editions/'+sid+'.json' for sid,s in desks.items() if s['kind']!='module'}
    known_text.update('offline/paper/'+d+'.json' for d in desks)
    original=classic_refresh.archive_integrity(ROOT)
    generated=known_text | known_editions | set(publication_info) | {'editions/index.json'}
    for path in [dest,*dest.rglob('*')]:
        secure_path(path)
        if path.is_file():
            rel=path.relative_to(dest).as_posix()
            if re.fullmatch(r'(?:classic/)?(?:text/a/[a-f0-9]{24}/index[.]html|offline/paper/b[0-9]+[.]json)',rel):
                if not rel.startswith('classic/'):
                    known_text.add(rel)
                else:
                    generated.add(rel[8:])
            if rel not in publication_info and re.fullmatch(r'(?:read/[a-f0-9]{24}|desk/[a-z0-9-]+)/index[.]html',rel) and b'/folio.js' in path.read_bytes()[:8192]:
                known_text.add(rel)
            require(rel in STATIC or rel in known_editions or rel=='editions/index.json' or rel in publication_info or rel in known_text or classic_refresh.generated_path_allowed(rel,original,generated),'unexpected output file: '+rel)

    header,meta=header_and_meta(files['_headers'].read_text('utf8'))
    texts={}
    binary={}
    for name,path in files.items():
        if name in GAME_FILES:
            content=path.read_bytes();approved=GAME_FILES[name]
            require(len(content)==approved['bytes'] and hashlib.sha256(content).hexdigest()==approved['sha256'],'hosted game digest mismatch: '+name)
            binary[name]=content
            continue
        if name=='assets/shop-aisle.jpg':
            content=path.read_bytes()
            require(hashlib.sha256(content).hexdigest()=='3ab632de30d1042aa0a478770e027d60ac78939ea88d0e7c28dcc3de1ebc0f2e','unexpected arcade screenshot')
            binary[name]=content
            continue
        if name==FONT_STATIC:
            content=path.read_bytes()
            require(len(content)==7904 and content[:4]==b'OTTO' and hashlib.sha256(content).hexdigest()=='b661722b3778190dc08a90e4456f240fc26de9fb458e376effdaea877368cd0a','unexpected Chamber brand font')
            binary[name]=content
            continue
        if name in BINARY_STATIC:
            content=path.read_bytes()
            require(12<=len(content)<=150000 and content[:4]==b'RIFF' and content[8:12]==b'WEBP' and int.from_bytes(content[4:8],'little')+8==len(content),'invalid archive WebP: '+name)
            binary[name]=content
            continue
        text=path.read_text('utf8')
        # Runtime modules are local only. Don't publish old proxy code, paths,
        # keys, or a local-server URL in the static reader.
        require(not any(x in text.lower() for x in ('allorigins.win','api.codetabs.com','api.rss2json.com','file://','c:\\users','127.0.0.1','localhost','api_token','private key')),'private/unsupported reader content: '+name)
        if name=='_headers':text=header
        if name=='edition.js':text='const PUBLISHERS='+json.dumps(registry(),ensure_ascii=True,separators=(',',':'))+';\n'+text
        if name=='index.html':
            require('<head>' in text,'missing head')
            readership_enabled=not FIXTURE and os.environ.get('MONSTERRA_READERSHIP_ENABLE_BUILD')=='1'
            readership_flag='enabled' if readership_enabled else 'disabled'
            text=text.replace('<head>','<head>\n  '+meta+'\n  '+release_head(release)+'\n  <meta name="monsterra-readership" content="'+readership_flag+'">',1)
            if FIXTURE:
                text=text.replace('>Monsterra</p>','>Monsterra · Dated archive</p>')
                text=text.replace('<title>Monsterra</title>','<title>Monsterra · Dated archive</title>')
        texts[name]=text

    require(sum(len(binary[k]) for k in BINARY_STATIC)<=1000000,'archive thumbnail budget exceeded')
    texts.update(publication_info)
    dest.mkdir(exist_ok=True)
    for name,text in texts.items():
        out=secure_path(dest/name)
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_bytes(text.encode('utf8'))
    for name,content in binary.items():
        out=secure_path(dest/name)
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_bytes(content)
    for sid,d in package['editions'].items():
        out=secure_path(dest/'editions'/f'{sid}.json')
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_bytes(json_bytes(d))
    # Only remove previously generated catalogued edition files that aren't
    # in the checked manifest. No other files can be touched.
    for name in sorted(known_editions-set(extra)):
        path=secure_path(dest/name)
        if path.is_file():path.unlink()
    # A shorter edition may have fewer paginated text pages. Remove only
    # catalogued, generated paths that are no longer part of this edition.
    for name in sorted(known_text-publication_info.keys()):
        path=secure_path(dest/name)
        if path.is_file():path.unlink()
    meta_path=secure_path(dest/'editions/index.json')
    meta_path.parent.mkdir(exist_ok=True,parents=True)
    meta_path.write_bytes(json_bytes(package['manifest']))
    classic_refresh.publish_routes(ROOT,dest)
    print(dest,len(texts)+len(binary)+len(extra),'allowlisted main files',len(package['editions']),'checked editions')

if __name__=='__main__':main()
