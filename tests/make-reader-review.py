"""Re-create the private review from public, already-syndicated items only.
Leaves production untouched. Use python -X utf8 tests/make-reader-review.py then python build.py --fixture.
"""
import json,sys,urllib.request as req
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import collect
from html.parser import HTMLParser
from reader_policy import Fragment,words,nodes,WORDS
R='https://monsterra-news.pages.dev'
def load(url,limit=4000000):
    with req.urlopen(req.Request(url,headers={'User-Agent':'Monsterra/reader-acceptance'}),timeout=16) as r:
        b=r.read(limit+1)
    if len(b)>limit:raise ValueError('oversize')
    return b
def main():
    m=json.loads(load(R+'/editions/index.json'));ed={};md={}
    for desk in ('world','tech'):
        e=json.loads(load(R+'/editions/'+desk+'.json'))
        if e['checked']>m['checked']:raise RuntimeError('edition rolled, retry')
        ed[desk]=e
        side=json.loads(load(R+'/field/'+desk+'.json'))
        if side['checked']==e['checked']:
            for k,r in e['stories'].items():
                meta=side['stories'].get(k,{})
                md[r[2]]={a:meta[a] for a in ('first','by','method') if a in meta}
    m={'version':1,'archive':True,'checked':m['checked'],'desks':[collect.desk_info(d,'module' if d['kind']=='module' else 'delayed' if d['id'] in ed else 'unavailable',ed.get(d['id'])) for d in collect.screens]}
    package={'manifest':m,'editions':ed}
    actual={}
    for sid in ('rfi-068ae84c','democracy-now-98e943d2','eff-a7d19047','breakthrough-news-2094e34d'):
        try:
            v=collect.sources[sid];found={};rows=list(collect.extract(load(v['url']),v,found))
            md.update(found)
            print(sid,len(rows),'item records;',sum(1 for x in found.values() if x.get('reader',{}).get('mode')=='full'),'qualify for full')
            if sid=='breakthrough-news-2094e34d':
                known=ed['world']['stories'].get('ff1a45010d14b646a2f3b5ee')
                if known and known[2] in found:
                    u=known[2];proof=found[u]['reader'];from reader_policy import checked_doc,parse
                    tree=Fragment();tree.feed(load(u).decode('utf-8','replace'))
                    block=next(n for n in nodes(tree.root) if 'single-post__content' in (n[1].get('class') or '').split())
                    html,_,_=checked_doc(proof['doc'],u,v)
                    import re
                    def ps(x):return [re.findall(r"[\w]+|[^\w\s]",WORDS(words(n))) for n in nodes(x) if n[0]=='p' and WORDS(words(n))]
                    got,original=ps(parse(html)),ps(block)
                    actual['breakthrough']={'url':u,'paragraphs':len(got),'bodyParagraphsIdentical':got==original,'mode':proof['mode'],'variant':proof.get('variant'),'license':proof.get('license')}
                    print('BreakThrough paragraph equality:',got==original, len(got),len(original),proof.get('variant'))
            if sid=='eff-a7d19047':
                e_urls={r[2] for r in ed['tech']['stories'].values()}
                matches=[r for r in rows if found[r[1]].get('reader',{}).get('mode')=='full']
                if matches:
                    article=next((r for r in matches if r[1] in e_urls),matches[0]);u=article[1]
                    imported=found[u]['reader'];actual['eff']={'url':u,'title':article[0],'inCapturedTechEdition':u in e_urls}
                    # Compare the first body on the actual article, not the entire page incl. related cards.
                    tree=Fragment();tree.feed(load(u).decode('utf-8','replace'))
                    div=next(x for x in nodes(tree.root) if 'field--name-body' in (x[1].get('class') or '').split())
                    from reader_policy import checked_doc,parse
                    # Independently check enclosure vs visible publisher banner. Compare
                    # article text separately; Monsterra's opt-in control/credit is ours.
                    banner=next((n for n in nodes(tree.root) if 'field--name-field-banner-graphic' in (n[1].get('class') or '').split()),None)
                    hero=next((n for n in nodes(banner) if n[0]=='img'),None) if banner else None
                    member=imported['doc'][0] if imported['doc'] else None
                    import html,urllib.parse
                    same_hero=bool(member and isinstance(member,list) and member[0]=='photo' and hero and urllib.parse.urlsplit(member[1]).path.split('/')[-1] in str(hero[1]) and html.unescape(member[2])==html.unescape(hero[1].get('alt','')))
                    actual['eff']['originalCoverAndAltMatched']=same_hero
                    body_nodes=imported['doc'][1:] if same_hero else imported['doc']
                    out,_,_=checked_doc(body_nodes,u,v)
                    import re,html
                    def tokens(x):return re.findall(r"[\w]+|[^\w\s]",x)
                    def projection(n):
                        if isinstance(n,str):return n
                        return ''.join(projection(c) for c in n[2]) if n[0] not in ('style','script') else ''
                    got=tokens(projection(parse(out)));source=tokens(projection(div))
                    actual['eff'].update(words=len(source),bodyTokensIdentical=got==source)
                    print('EFF independently matched original cover and alt:',same_hero);print('EFF field body normalized token equality:',got==source,'tokens',len(got),len(source),'in tech?',u in e_urls)
        except Exception as ex:print('Feed check unavailable:',sid,type(ex).__name__,str(ex)[:170])
    rows={k:r for d in ed.values() for k,r in d['stories'].items()};actual['refs']={}
    for k in ('2c0878f105824372281094fd','80416d42ae1d717e2c8bde06'):
        if k not in rows:continue
        v=rows[k];actual['refs'][k]={'url':v[2],'title':v[1],'mode':md.get(v[2],{}).get('reader',{}).get('mode','legacy')}
    collect.validate_package(package,m['checked'],fixture=True)
    Path('fixture-data.json').write_bytes(collect.json_bytes(package))
    Path('reader-metadata-input.json').write_bytes(collect.json_bytes(md))
    Path('../review-evidence.json').write_text(json.dumps(actual,ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__':main()
