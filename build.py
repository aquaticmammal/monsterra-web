import time,sys,shutil,json,hashlib
from pathlib import Path
from urllib.parse import urlsplit
from collect import validate,sources,photo_hosts

fixture='--fixture' in sys.argv
d=json.loads(Path('fixture.json' if fixture else 'edition.json').read_text('utf8'))
validate(d,d['checked'] if fixture else int(time.time()))
dest=Path('preview' if fixture else 'dist')
allow=['index.html','app.js','web.css','styles.css','edition.js','assets/favicon.svg','_headers','404.html']
allow.extend(str(f.relative_to('reader').as_posix()) for f in Path('reader/assets/backdrops').glob('*.svg'))
if len(allow)!=35: raise ValueError('check artwork inventory')
registry={k:dict(images=photo_hosts(v),name=v['name'],site=v['site'],hosts=sorted({urlsplit(v['url']).hostname,urlsplit(v['site']).hostname})) for k,v in sources.items()}
extra=['editions/index.json','editions/iran-palestine.json']
for path in [dest,*dest.rglob('*')]:
    if path.is_symlink() or (path.is_file() and path.relative_to(dest).as_posix() not in allow+extra):raise ValueError(path)
for file in allow:
    src=Path('reader')/file
    if src.resolve().parent!=src.absolute().parent or src.is_symlink(): raise ValueError(src)
    s=src.read_text('utf8')
    if any(x in s.lower() for x in ('allorigins','codetabs','rss2json','file://','c:\\users','127.0.0.1','localhost','api_token','private key')):raise ValueError(file)
    if file=='_headers':s=s.replace('img-src', 'img-src '+' '.join('https://'+h for h in sorted({host for v in sources.values() for host in photo_hosts(v)})))
    if file=='edition.js':s='const PUBLISHERS='+json.dumps(registry)+';\n'+s
    if file=='index.html' and fixture:s=s.replace('>Monsterra</p>','>Monsterra · Archive</p>')
    out=dest/file
    out.parent.mkdir(exist_ok=True,parents=True)
    out.write_text(s,'utf8')
body=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode()
(dest/'editions').mkdir(exist_ok=True)
(dest/extra[1]).write_bytes(body)
(dest/extra[0]).write_text(json.dumps(dict(checked=d['checked'],sha256=hashlib.sha256(body).hexdigest())),'utf8')
print(dest,len(allow)+2,'files',len(body),'edition bytes')
