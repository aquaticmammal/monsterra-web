"""Bounded manual audit of configured public feed metadata; no stored article bodies."""
import collections,json,sys,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import collect
NAMES={'The Real News Network','teleSUR English','Electronic Intifada','Mondoweiss','Common Dreams','CounterPunch','Peoples Dispatch','African Arguments','African Feminism','Labor Notes','Truthout','Venezuelanalysis','Waging Nonviolence','Agencia Presentes','Agencia Publica','Basta!','Reporterre','Mediapart','Brasil de Fato','Mongabay Latam','La Jornada','NODAL','The Revelator','Open Rights Group'}
def audit(v):
    try:
        raw=collect.fetch(v['url']);sink={};t=time.monotonic();rows=list(collect.extract(raw,v,sink))
        return dict(source=v['name'],feed=v['url'],count=len(rows),unique=len(sink),
                    parseMs=round((time.monotonic()-t)*1000),
                    modes=dict(collections.Counter(x.get('reader',{}).get('mode') for x in sink.values())),
                    reasons=dict(collections.Counter(x.get('reader',{}).get('why') for x in sink.values())),
                    withoutByline=sum('by' not in x for x in sink.values()),
                    media=[dict(title=r[0],url=r[1],mode=sink[r[1]]['reader']['mode'])
                           for r in rows if sink[r[1]]['reader']['mode'] in ('video','gallery','live','audio')])
    except Exception as e:
        return dict(source=v['name'],feed=v['url'],error=collect.failure_label(e))
def main():
    chosen={v['url']:v for v in collect.sources.values() if v['name'] in NAMES and v['enabled']}
    # Avoid parallel duplicate DNS/publisher access. If a publisher has two
    # configured endpoints, serialize their requests in one host worker.
    groups=collections.defaultdict(list)
    for v in chosen.values():groups[collect.https_host(v['url'])].append(v)
    def host(vs):return [audit(v) for v in vs]
    with ThreadPoolExecutor(max_workers=6) as pool:
        data=[r for group in pool.map(host,groups.values()) for r in group]
    result=dict(endpoints=len(data),successful=sum('count' in x for x in data),
                perEndpointRecords=sum(x.get('count',0) for x in data),results=data)
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
