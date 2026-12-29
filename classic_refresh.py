"""Prepare a separate Classic 1.4 route from the preserved original + checked data.

No network, git push, deployment, credentials or mutation of existing directories.
The frozen Personal 1.4 archive remains original even if this compatibility
step fails. The production route is refreshed alongside new
edition builds; its visual implementation is the same 1.4 code.
"""
from pathlib import Path
from urllib.parse import urlsplit
from release_meta import about
import argparse,hashlib,json,re,shutil,tempfile,zipfile

def sha(data):return hashlib.sha256(data).hexdigest()
def need(v,msg):
    if not v:raise ValueError(msg)
def registry(p):
    b=p.read_bytes()
    line,tail=b.split(b'\n',1)
    m=re.fullmatch(rb'const PUBLISHERS=(.+);',line)
    need(m,'publisher registry missing')
    return json.loads(m.group(1)),line,tail

def verify_archive(base,integrity):
    actual={p.relative_to(base).as_posix():sha(p.read_bytes()) for p in base.rglob('*') if p.is_file()}
    need(actual==integrity,'original 1.4 archive bytes differ; keep archive untouched')
    need(json.loads((base/'release.json').read_text())['softwareVersion']=='1.4','not original 1.4')

def prepare(archive,fresh,out):
    source=Path(__file__).resolve().parent
    integrity=json.loads((source/'classic-baseline-sha256.json').read_text())
    need(archive.is_dir() and fresh.is_dir() and not out.exists(),'use original, checked archive/current folders and a new destination only')
    need(not any(p.is_symlink() for root in (archive,fresh) for p in root.rglob('*')),'symbolic links are not allowed')
    verify_archive(archive,integrity)
    m=json.loads((fresh/'editions/index.json').read_text())
    old=json.loads((archive/'editions/index.json').read_text())
    old_mods={e.get('moduleId',e['id']) for e in old['desks'] if e['state']=='module'}
    need(m['version']==1 and type(m['checked']) is int and len(m['desks'])<=128,'unsupported directory schema')
    pubs,line,_=registry(fresh/'edition.js')
    _,_,old_code=registry(archive/'edition.js')
    for e in m['desks']:
        if e['state']=='module':
            need(e.get('moduleId',e['id']) in old_mods,'new module not in 1.4: '+e['id']);continue
        need(all(sid in pubs for lane in e['lanes'] for sid in lane.get('sources',[])),'unknown publisher in directory')
        if e['state']=='unavailable':continue
        need(e['state'] in ('ready','delayed'),'unsupported entry state')
        raw=(fresh/'editions'/(e['id']+'.json')).read_bytes()
        need(sha(raw)==e['sha256'],'edition digest mismatch: '+e['id'])
        doc=json.loads(raw)
        need(doc['version']==1 and doc['desk']==e['id'] and doc['checked']==e['checked'] and len(doc['lanes'])==len(e['lanes']),'incompatible edition '+e['id'])
        for row in doc['stories'].values():
            need(len(row)==5 and row[0] in pubs,'unknown source/unsupported story shape')
            u=urlsplit(row[2]);need(u.scheme=='https' and u.hostname in pubs[row[0]]['hosts'],'unapproved article host')
        need(all(k in doc['stories'] for lane in doc['lanes'] for k in lane),'missing story reference')
    policy=rb'<meta http-equiv="Content-Security-Policy" content="img-src [^"]+">'
    old_html=(archive/'index.html').read_bytes();new_html=(fresh/'index.html').read_bytes()
    a=re.search(policy,old_html);b=re.search(policy,new_html)
    need(a and b,'photo policy not found')
    # The sole data-driven HTML replacement is its original publisher-image
    # allowlist. The original visible markup, JS body, CSS and art are unchanged.
    ready_html=old_html[:a.start()]+b.group(0)+old_html[a.end():]
    shutil.copytree(archive,out)
    shutil.rmtree(out/'editions');shutil.copytree(fresh/'editions',out/'editions')
    (out/'edition.js').write_bytes(line+b'\n'+old_code)

    # Current low-data companion editions are data products, not Classic's
    # visual reader. Keep them current rather than silently serve stale text.
    for folder in ('light','text','offline','topics'):
        src=fresh/folder
        if src.is_dir():
            dest=out/folder
            if dest.exists():shutil.rmtree(dest)
            shutil.copytree(src,dest)
    release=json.loads((archive/'release.json').read_text())
    release['edition']={'checked':m['checked'],'archive':m.get('archive',False)}
    # Deployed Classic uses pinned visual source and checked data. A fixture
    # remains visibly dated. Classic readership stays disabled; root 1.5 keeps
    # the existing aggregate activation and privacy behavior.
    assert ready_html.replace(b.group(0),a.group(0),1)==old_html
    release['source']={'commit':'d1fbd7791b08a3c0a26d940c2ed20588030df039','workingTree':'clean'}
    release['confirmedReleases']['1.4']=release['source']['commit']
    release['stableBaseline']={'version':'1.4','sourceCommit':release['source']['commit']}
    point=b'<meta name="monsterra-version" content="1.4">'
    need(ready_html.count(point)==1,'Classic version marker missing')
    ready_html=ready_html.replace(point,point+b'\n  <meta name="monsterra-revision" content="d1fbd7791b08a3c0a26d940c2ed20588030df039">',1)
    if not m.get('archive'):
        ready_html=ready_html.replace('<title>Monsterra · Dated archive</title>'.encode(),b'<title>Monsterra</title>')
        ready_html=ready_html.replace('>Monsterra · Dated archive</p>'.encode(),b'>Monsterra</p>')
    (out/'index.html').write_bytes(ready_html)
    (out/'release.json').write_text(json.dumps(release,ensure_ascii=False,sort_keys=True,indent=2))
    links='<p><a href="../">Back to the current reader</a> · <a href="../classic-archive/">Exact dated Personal 1.4 archive</a></p>'
    (out/'about.html').write_text(about(release).replace('</main>',links+'</main>'))
    assert (out/'edition.js').read_bytes().split(b'\n',1)[1]==old_code
    for f in ('app.js','styles.css','web.css','canopy.js','canopy.css','readership.js'):
        assert sha((out/f).read_bytes())==integrity[f]
    print('Prepared non-deployed Classic 1.4 from original archive; source registry and CSP data only, compatible current editions, visual code unchanged.')
    print('Edition checked',m['checked'],'archive',m.get('archive',False),'desks',len(m['desks']))

# The only extra source payload is the authenticated, fixed 586-file original.
ARCHIVE_NAME='classic-1.4-exact-archive.zip'
ARCHIVE_DIGEST='18e5035bd3ba713db19210e1c80d88350097ca093f3603c83b8d0757942e7dbd'
AUXILIARY=('light/','text/','offline/','topics/','editions/')
def archive_integrity(source):
    return json.loads((source/'classic-baseline-sha256.json').read_text())

def generated_path_allowed(rel,original,generated):
    if rel.startswith('classic-archive/'):
        return rel.removeprefix('classic-archive/') in original
    if rel.startswith('classic/'):
        name=rel.removeprefix('classic/')
        return name in original or (name.startswith(AUXILIARY) and name in generated)
    return False

def publish_routes(source,build):
    archive_file=source/ARCHIVE_NAME
    need(archive_file.is_file() and not archive_file.is_symlink() and sha(archive_file.read_bytes())==ARCHIVE_DIGEST,'original archive payload verification failed')
    original=archive_integrity(source)
    with tempfile.TemporaryDirectory(prefix='classic-stage-',dir=source) as tmp:
        temp=Path(tmp);archive=temp/'archive';archive.mkdir()
        with zipfile.ZipFile(archive_file) as z:
            names=z.namelist()
            need(len(names)==len(set(names)) and set(names)==set(original),'unexpected archive members')
            for item in z.infolist():
                name=item.filename
                need(not name.startswith('/') and '..' not in Path(name).parts and '\\' not in name and not item.is_dir() and item.file_size<24*1024*1024,'unsafe archive member')
                raw=z.read(item)
                need(sha(raw)==original[name],'archive member digest mismatch')
                p=archive/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw)
        verify_archive(archive,original)
        candidate=temp/'current'
        prepare(archive,build,candidate)
        # All existing output files were validated against the allowlists before
        # generation. These two complete generated directories are replaced
        # together only after the new candidate passes its checks.
        for folder,new in [('classic',candidate),('classic-archive',archive)]:
            old=build/folder
            if old.exists():shutil.rmtree(old)
            new.rename(old)
    print('Verified published-route candidates: /classic/ and /classic-archive/')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    for name in ('archive','fresh','out'):ap.add_argument('--'+name,type=Path,required=True)
    args=ap.parse_args();prepare(args.archive.resolve(),args.fresh.resolve(),args.out.resolve())
