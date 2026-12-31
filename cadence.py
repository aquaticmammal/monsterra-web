"""Scheduled runs alone use these gates. Manual releases retain explicit control."""
import hashlib, json, os, subprocess, sys, time
from pathlib import Path
from collect import BASE_ALLOWED, fetch, require, screens, stamp

def published():
    # Retry a transient CDN/network failure once. Never silently assume a
    # missing comparison packet is permission to replace a running edition.
    for attempt in range(2):
        try:
            data=json.loads(fetch(BASE_ALLOWED+'/editions/index.json',timeout=15))
            break
        except (OSError, ValueError, subprocess.SubprocessError):
            if attempt:raise
            time.sleep(2)
    require(data.get('version')==1 and not data.get('archive'),'invalid live manifest')
    require([e['id'] for e in data['desks']]==[s['id'] for s in screens],'unexpected live desks')
    require(type(data['checked']) is int and 0<data['checked']<=time.time()+60,'invalid check time')
    return data

def due(old,now):
    # Tolerate ordinary runner/collector jitter across two hourly ticks.
    return now-old['checked']>=100*60

def decision(old,new):
    if new['checked']<=old['checked']:return False,'superseded'
    def desks(m):return {d['id']:d for d in m['desks'] if d['state']!='module'}
    a,b=desks(old),desks(new)
    require(a.keys()==b.keys(),'review desk migration manually')
    for k,v in a.items():
        require(not (v['state'] in ('ready','delayed') and b[k]['state']=='unavailable'),
                'lost published desk: '+k)
        require((b[k].get('checked') or 0)>=(v.get('checked') or 0),'older desk: '+k)
    # A collection clock or a hash containing that clock alone isn't news.
    for k,v in a.items():
        if any(v.get(f)!=b[k].get(f) for f in ('contentId','state','freshness','freshSourceCount','carriedSourceCount','missingSources')):
            return True,'content or coverage changed'
    if new['checked']-old['checked']>=4*3600:return True,'four-hour freshness heartbeat'
    return False,'unchanged'

def confirm_once(expected):
    # Compare the actual manifest bytes as well as key packets. A successful
    # upload alone cannot establish that the public alias changed.
    root=BASE_ALLOWED+'/editions/'
    actual=fetch(root+'index.json',timeout=10)
    require(actual==expected,'public directory does not match this release')
    entries={d['id']:d for d in json.loads(expected)['desks']}
    for desk in ('world','iran-palestine','palestine-only'):
        digest=entries[desk].get('sha256')
        if not digest and desk=='palestine-only':continue
        body=fetch(root+desk+'.json',timeout=10)
        require(hashlib.sha256(body).hexdigest()==digest,'public desk mismatch: '+desk)

def confirm_live(expected):
    for delay in (0,5,15,30):
        if delay:time.sleep(delay)
        try:
            confirm_once(expected)
        except (OSError, ValueError, subprocess.SubprocessError) as exc:
            print('Waiting for public edition:',type(exc).__name__)
        else:
            print('Verified live edition',stamp(json.loads(expected)['checked']))
            return
    raise RuntimeError('Public directory or desk verification failed after upload. Inspect the live alias before retrying.')

def main():
    stage=sys.argv[1]
    if stage=='verify':
        confirm_live(Path('dist/editions/index.json').read_bytes())
        return
    require(stage in ('collect','publish'),'unknown stage')
    event=os.getenv('GITHUB_EVENT_NAME')
    scheduled=event=='schedule' or (event=='workflow_dispatch' and os.getenv('MONSTERRA_RECOVERY')=='yes')
    go,reason=True,'explicit check'
    if scheduled:
        old=published()
        age=int(time.time())-old['checked']
        print('Published directory',stamp(old['checked']),age//60,'minutes ago')
        if age>3*3600:print('::warning::Published directory is over three hours old')
        if stage=='collect':
            go=due(old,time.time())
            reason='collection due' if go else 'recent publication'
        else:
            with open('editions-data.json',encoding='utf8') as f:new=json.load(f)['manifest']
            go,reason=decision(old,new)
    line=f'{stage}: {go} ({reason})'
    print(line)
    with open(os.environ['GITHUB_OUTPUT'],'a') as f: print('go='+str(go).lower(),file=f)
    with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f: print(line,file=f)
if __name__=='__main__':main()
