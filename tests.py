"""Offline security, retention, complete-catalog and output-contract tests."""
import copy
import hashlib
import unittest
from unittest.mock import patch
import subprocess
from urllib.parse import urljoin
from collect import (ROOT,sources,desks,screens,DATA_DESKS,MAIN,DAY,AGGREGATE_CAP,config,make,validate,
    extract,assemble,validate_package,validate_catalog,fetch,collect_feeds,json_bytes,safe,picture_ok,https_host)
from build import registry,secure_path,header_and_meta,STATIC

NOW=1800000000

class Desk(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows={sid:[['Test fixture headline',urljoin(v['site'],'test-'+sid+'-'+str(i)),NOW-i,''] for i in range(8)]
            for sid,v in sources.items() if v['enabled']}
        cls.good=make(cls.rows,NOW)
    def setUp(self):
        self.r=copy.deepcopy(self.rows)
        self.d=copy.deepcopy(self.good)
        validate(self.d,NOW)
    def test_catalog_and_aggregates(self):
        validate_catalog()
        self.assertEqual(len(screens),33)
        self.assertEqual(len(DATA_DESKS),25)
        p=assemble(self.r,NOW,archive=True)
        validate_package(p,NOW,fixture=True)
        self.assertEqual(len(p['editions']),25)
        self.assertEqual(sum(x['state']=='module' for x in p['manifest']['desks']),8)
        for sid,cap in AGGREGATE_CAP.items():
            agg=p['editions'][sid]
            self.assertEqual(len(agg['stories']),cap)
            self.assertEqual(len({k for l in agg['lanes'] for k in l}),cap)
            self.assertLessEqual(max(map(len,agg['lanes']))-min(map(len,agg['lanes'])),1)
        friend='motherhood-and-marxism-2615ce7d'
        for sid in (MAIN,'palestine-only','movement-left','business','commons-care'):
            self.assertIn(friend,p['editions'][sid]['sources'])
        with self.assertRaises(ValueError):validate_package(p,NOW,fixture=False)
    def test_retention_and_partial_failure(self):
        key=next(iter(self.d['sources']))
        self.r[key]=None
        new=make(self.r,NOW+120,self.d)
        validate(new,NOW+120)
        self.assertEqual(new['sources'][key],NOW)
        old=assemble(self.rows,NOW,archive=True)
        for k in config['lanes'][1]['sources']:self.r[k]=None
        p=assemble(self.r,NOW+120,old['editions'])
        validate_package(p,NOW+120)
        self.assertEqual(p['editions'][MAIN],old['editions'][MAIN])
        self.assertEqual(next(i for i in p['manifest']['desks'] if i['id']==MAIN)['state'],'delayed')
        expired=make(self.r,NOW+DAY+1,new)
        self.assertNotIn(key,expired['sources'])
    def test_empty_and_no_synthetic_freshness(self):
        with self.assertRaises(ValueError):validate(make({},NOW),NOW)
        for k in config['lanes'][1]['sources']:self.r[k]=None
        with self.assertRaises(ValueError):validate(make(self.r,NOW+10,self.d),NOW+10)
        p=assemble({},NOW)
        with self.assertRaises(ValueError):validate_package(p,NOW)
    def test_bad_links_or_lane_identity(self):
        bads=('javascript:alert(1)','https://example.org/','http://localhost/',
              'https://127.0.0.1/','https://www.aljazeera.com:444/','https://www.aljazeera.com@evil.com/')
        for bad in bads:
            d=copy.deepcopy(self.d);next(iter(d['stories'].values()))[2]=bad
            with self.assertRaises(ValueError):validate(d,NOW)
        d=copy.deepcopy(self.d);d['desk']='../../not-a-desk'
        with self.assertRaises(ValueError):validate(d,NOW)
        d=copy.deepcopy(self.d);d['lanes'][0].append('not-a-story')
        with self.assertRaises(ValueError):validate(d,NOW)
    def test_hash_and_manifest_tampering(self):
        p=assemble(self.r,NOW,archive=True)
        next(iter(p['editions'][MAIN]['stories'].values()))[1]='changed out of band'
        with self.assertRaises(ValueError):validate_package(p,NOW,fixture=True)
        p=assemble(self.r,NOW,archive=True)
        p['manifest']['desks'][0]['id']='../escape'
        with self.assertRaises(ValueError):validate_package(p,NOW,fixture=True)
    def test_rss_and_wordpress(self):
        v={'name':'Example','url':'https://publisher.example.com/feed','site':'https://publisher.example.com/','feedFormat':''}
        xml=b'<rss><channel><item><title>&lt;b&gt;Hello&lt;/b&gt;</title><link>/news</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate><enclosure url="https://unrelated.example.com/image.jpg" type="image/jpeg"/></item></channel></rss>'
        item=next(extract(xml,v))
        self.assertEqual(item[0],'Hello');self.assertFalse(item[-1])
        with self.assertRaises(ValueError):list(extract(b'<!DOCTYPE rss>'+xml,v))
        v['feedFormat']='wordpress-json'
        rows=[{'title':{'rendered':'Public essay'},'link':'https://publisher.example.com/a','date_gmt':'2026-01-01T00:00:00','_embedded':{'wp:featuredmedia':[{'source_url':'https://publisher.example.com/p.jpg'}]}}]
        self.assertEqual(next(extract(json_bytes(rows),v))[-1],'https://publisher.example.com/p.jpg')
    def test_network_pin_and_no_private_or_uncatalogued_fetch(self):
        with patch('collect.socket.getaddrinfo',return_value=[(None,None,None,None,('127.0.0.1',443))]),patch('collect.subprocess.run') as run:
            with self.assertRaises(ValueError):fetch('https://publisher.example.com/feed')
            run.assert_not_called()
        with patch('collect.socket.getaddrinfo',return_value=[(None,None,None,None,('8.8.8.8',443))]),patch('collect.subprocess.run',return_value=subprocess.CompletedProcess([],0,b'<rss/>\n200',b'')) as run:
            self.assertEqual(fetch('https://publisher.example.com/feed',allowed_endpoints={'https://publisher.example.com/feed'}),b'<rss/>')
            args=run.call_args.args[0]
            self.assertIn('--noproxy',args);self.assertIn('--resolve',args);self.assertIn('publisher.example.com:443:8.8.8.8',args)
            self.assertNotIn('-k',args);self.assertNotIn('--location',args)
        with patch('collect.socket.getaddrinfo') as dns:
            with self.assertRaises(ValueError):fetch('https://publisher.example.com/feed',allowed_endpoints=set())
            dns.assert_not_called()
    def test_duplicate_endpoint_one_fetch(self):
        v={'name':'Test','url':'https://publisher.example.com/feed','site':'https://publisher.example.com/','enabled':True,'feedFormat':''}
        xml=b'<rss><channel><item><title>Public</title><link>/story</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate></item></channel></rss>'
        with patch.dict(sources,{'alias-a':dict(v),'alias-b':dict(v)},clear=True),patch('collect.fetch',return_value=xml) as get:
            out=collect_feeds()
            self.assertEqual(get.call_count,1)
            self.assertEqual(out['alias-a'],out['alias-b'])
    def test_build_allowlist(self):
        self.assertEqual(len(STATIC),44)
        self.assertTrue(any('little-greenhouse' in s for s in STATIC))
        self.assertNotIn('data/cache',STATIC)
        with self.assertRaises(ValueError):secure_path(ROOT/'reader'/'..')
        h,meta=header_and_meta((ROOT/'reader'/'_headers').read_text('utf8'))
        self.assertTrue(all(len(line)<=2000 for line in h.splitlines()))
        self.assertIn("connect-src 'self'",h)
        self.assertIn("https://motherhoodandmarxism.substack.com",meta)
        self.assertNotIn("img-src 'self' data: https:;",meta)
        self.assertEqual(registry()['motherhood-and-marxism-2615ce7d']['language'],'en')

if __name__=='__main__':unittest.main()
