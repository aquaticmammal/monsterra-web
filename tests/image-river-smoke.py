"""Firefox actual local archive assets and controlled current-photo network fixture."""
import os,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]/'reader'
files=sorted((root/'assets'/'river-archive').glob('*.webp'))
# Use the first REAL archive WebP as deterministic payload for successful simulated remote photos.
GOOD=files[0].read_bytes()
fixture='''<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="/hosted-modules/hosted-modules.css"><main id=c></main><script src="/hosted-modules/hosted-modules.js"></script>'''
setup=r'''window.policy=false;window.MonsterraPrivacy={isStealth:()=>window.policy};window.loads=[];
window.setStealth=x=>{window.policy=x;window.dispatchEvent(new CustomEvent('monsterra:stealth',{detail:{enabled:x}}));};
const publisher=(name)=>({name,site:'https://publisher.invalid/',hosts:['publisher.invalid'],images:['photo.invalid'],language:'en'});
let group=(id,sources)=>({id,state:'ready',lanes:[{sources}]});
window.ctx={manifest:{desks:[group('wild-earth',['earth']),group('science-health',['space']),group('culture',['art']),group('world',['wire']),{id:'image-river',state:'module',lanes:[{lane:'Earth / Ocean',sources:['earth']},{lane:'Space / Science',sources:['space']},{lane:'Archive / Wonder',sources:['art']}]}]},publishers:{earth:publisher('Earth source'),space:publisher('Space source'),art:publisher('Art source'),wire:publisher('Wire source')},loadDesk:async(id)=>{
window.loads.push(id);const data={'wild-earth':[{id:'earth',n:'earth-no-photo',pic:''}],'science-health':[{id:'space',n:'fail',pic:'fail.webp'},{id:'space',n:'ok-space',pic:'ok.webp'}],culture:[{id:'art',n:'ok-art',pic:'art.webp'},{id:'art',n:'duplicate',pic:'art.webp'}],world:[{id:'wire',n:'ordinary-world',pic:'wire.webp'}]}[id];
return {stories:Object.fromEntries(data.map((r,i)=>[r.n,[r.id,r.n,'https://publisher.invalid/'+r.n,1000-i,r.pic?'https://photo.invalid/'+r.pic:'']]))};
}};
window.mount=(id)=>MonsterraModules.mount(id,document.querySelector('#c'),ctx);
'''
def test(b,viewport):
    ctx=b.new_context(viewport=viewport)
    page=ctx.new_page(); requests=[]; errors=[]; hold_next=[False]; held=[]; fail_all=[False]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    def route(r):
        u=r.request.url
        if u.startswith('https://fixture.invalid'):
            if u.endswith('/hosted-modules.js'):r.fulfill(body=(root/'hosted-modules'/'hosted-modules.js').read_bytes(),content_type='text/javascript')
            elif u.endswith('/hosted-modules.css'):r.fulfill(body=(root/'hosted-modules'/'hosted-modules.css').read_bytes(),content_type='text/css')
            elif '/assets/river-archive/' in u:
                f=next(x for x in files if u.endswith('/'+x.name))
                if hold_next[0]:hold_next[0]=False;held.append(r)
                else:r.fulfill(body=f.read_bytes(),content_type='image/webp')
            else:r.fulfill(body=fixture,content_type='text/html')
        elif u.startswith('https://photo.invalid/'):
            if hold_next[0]:hold_next[0]=False;held.append(r)
            elif fail_all[0] or '/fail.webp' in u:r.fulfill(status=404,body='not-found')
            else:r.fulfill(body=GOOD,content_type='image/webp')
        else:r.abort()
    page.route('**/*',route)
    page.goto('https://fixture.invalid/');page.evaluate(setup)
    photo=lambda:page.locator('.hm-river-photo img')
    photos=lambda:[x for x in requests if '/assets/river-archive/' in x or x.startswith('https://photo.invalid')]
    remote=lambda:[x for x in requests if x.startswith('https://photo.invalid')]
    view=page.get_by_role('combobox',name='Image River view')
    channel=page.get_by_role('combobox',name='Image River channel')
    assert not photos()
    page.evaluate("mount('image-river')")
    photo().first.wait_for()
    assert not page.evaluate('loads') and not remote() and len(photos())==1
    assert 'Curated visual archive' in page.locator('.hm-river-caption').inner_text()
    assert photo().evaluate('(i)=>i.complete&&i.naturalWidth>0')
    actual=set()
    for _ in files:
        img=photo();old=img.get_attribute('src');actual.add(old)
        assert img.evaluate('(i)=>i.complete&&i.naturalWidth>0')
        assert page.locator('.hm-river-caption a').get_attribute('href').startswith(('https://images.nasa.gov/','https://oceanexplorer.noaa.gov/'))
        page.get_by_role('button',name='Next').click()
        page.wait_for_function("old=>document.querySelector('.hm-river-photo img')?.src!==old&&document.querySelector('.hm-river-photo img')?.naturalWidth>0",arg=old)
    assert len(actual)==14 and len(files)==14
    assert not page.evaluate('loads') and not remote()
    if viewport['width']>1000:
        old=photo().get_attribute('src');page.get_by_role('button',name='Play river').click()
        page.wait_for_function("old=>document.querySelector('.hm-river-photo img')?.src!==old&&document.querySelector('.hm-river-photo img')?.naturalWidth>0",arg=old,timeout=15000)
        page.get_by_role('button',name='Pause river').click()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Select current photographs; absent Earth references visibly fall back to the dated archive.
    view.select_option('river');page.wait_for_function("document.querySelector('.hm-river-photo img')?.src.startsWith('https://photo.invalid/')");assert set(page.evaluate('loads'))=={'wild-earth','science-health','culture'}
    view.select_option('classic');page.wait_for_function("!!document.querySelector('.hm-river-photo img[src$=\"wire.webp\"]')");assert 'world' in page.evaluate('loads')
    view.select_option('river');page.wait_for_function("document.querySelector('.hm-river-photo img')?.src.startsWith('https://photo.invalid/')")
    channel.select_option('0')
    page.wait_for_function("document.querySelector('.hm-river-notice')?.textContent.includes('No current photo references')&&document.querySelector('.hm-river-photo img')?.src.includes('/assets/river-archive/')")
    assert view.input_value()=='archive'
    channel.select_option('all')
    # Force actual remote failures and prove the archive (actual local WebP) rescues the view.
    fail_all[0]=True
    page.evaluate("window.baseLoad=ctx.loadDesk;ctx.loadDesk=async id=>{const d=await baseLoad(id);for(const r of Object.values(d.stories))if(r[4])r[4]+='?failtest';return d;};mount('image-river')")
    view.select_option('river')
    page.wait_for_function("document.querySelector('.hm-river-notice')?.textContent.includes('could be decoded')&&document.querySelector('.hm-river-photo img')?.src.includes('/assets/river-archive/')")
    assert photo().evaluate('(i)=>i.complete&&i.naturalWidth>0') and view.input_value()=='archive'
    assert 'Curated visual archive' in page.locator('.hm-river-caption').inner_text()
    # Cold and active Stealth both suppress all local AND external photo requests.
    page.evaluate("setStealth(true)")
    assert not photo().count()
    before=len(photos())
    page.evaluate("mount('reddit-desk');mount('image-river')")
    page.wait_for_timeout(100)
    assert len(photos())==before and not photo().count()
    view.select_option('river');page.wait_for_timeout(100);assert len(photos())==before
    # Re-enable and verify pending current network request is canceled on Stealth.
    fail_all[0]=False
    page.evaluate("setStealth(false);ctx.loadDesk=async id=>{const d=await baseLoad(id);for(const r of Object.values(d.stories))if(r[4])r[4]+='?pendingtest';return d;};mount('image-river')")
    photo().wait_for()
    view.select_option('river');page.wait_for_function("document.querySelector('.hm-river-photo img')?.src.startsWith('https://photo.invalid/')")
    old=photo().get_attribute('src');hold_next[0]=True;page.get_by_role('button',name='Next').click()
    for _ in range(25):
        if held:break
        page.wait_for_timeout(100)
    assert held and photo().get_attribute('src')==old
    page.evaluate("setStealth(true)")
    assert not photo().count()
    before=len(photos())
    try:held.pop().fulfill(body=GOOD,content_type='image/webp')
    except Exception:pass
    page.wait_for_timeout(200);assert not photo().count() and len(photos())==before
    page.evaluate("setStealth(false);mount('image-river')");photo().wait_for();before=len(photos())
    page.evaluate("()=>{ctx.loadDesk=async(id)=>{if(id==='science-health')await new Promise(resolve=>window.resumeLoad=resolve);return baseLoad(id);};}")
    view.select_option('river');page.wait_for_function("typeof window.resumeLoad==='function'")
    page.evaluate("setStealth(true);window.resumeLoad()");page.wait_for_timeout(200);assert not photo().count() and len(photos())==before
    page.evaluate("setStealth(false);document.body.dataset.imageAssist='off';mount('image-river')")
    page.wait_for_timeout(100);assert not photo().count() and len(photos())==before
    assert not errors,errors
    print('PASS',viewport,'all 14 decoded actual local archive photos; no startup/gallery preloads; no publisher requests in archive; curated data loads; empty/failed current→explicit archive; classic retained; cold/active Stealth suppresses every photo; pending request canceled; Images off')
    ctx.close()
if __name__=='__main__':
    with sync_playwright() as x:
        b=x.firefox.launch(executable_path=os.environ.get('FIREFOX','/tmp/monsterra-audit-browsers/firefox-1538/firefox/firefox'),headless=True)
        try:
            for v in ({'width':1366,'height':768},{'width':390,'height':844}):test(b,v)
        finally:b.close()
