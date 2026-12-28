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
from collect import robots_permission,head_image,assist_article_photos,ARTICLE_METADATA_SOURCES,ARTICLE_HEAD_LIMIT,ROBOTS_LIMIT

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
    def test_nested_media_and_publisher_cdn_quality(self):
        v=sources['guardian-world-f0f6ff70']
        xml=b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Headline</title><link>https://www.theguardian.com/world/test</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>
        <media:group><media:content url="https://i.guim.co.uk/img/media/test.jpg?width=140&amp;s=small" width="140" />
        <media:content url="https://i.guim.co.uk/img/media/test.jpg?width=700&amp;s=large" width="700" />
        <media:content url="https://i.guim.co.uk/img/media/test.jpg?width=1400&amp;s=huge" width="1400" /></media:group>
        </item></channel></rss>"""
        row=next(extract(xml,v))
        self.assertEqual(row[3],'https://i.guim.co.uk/img/media/test.jpg?width=700&s=large')
        self.assertFalse(picture_ok(row[3],sources['nyt-world-d1ad923e']))
        self.assertFalse(safe(row[3],v)) # CDN does not broaden article links
    def test_literal_image_type_and_preserve_legacy(self):
        v=sources['undark-f5e6bb8e']
        xml=b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Science</title><link>https://undark.org/story/</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>
        <media:content type="image" medium="image" url="https://undark.org/wp-content/uploads/test.jpg" />
        </item></channel></rss>"""
        self.assertEqual(next(extract(xml,v))[3],'https://undark.org/wp-content/uploads/test.jpg')
        v=sources['middle-east-eye-48194092']
        xml=b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Headline</title><link>https://www.middleeasteye.net/news/test</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>
        <media:content url="https://www.middleeasteye.net/old.jpg" type="image/jpeg" />
        <media:group><media:content url="https://www.middleeasteye.net/new.jpg" type="image/jpeg" width="720"/></media:group></item></channel></rss>"""
        self.assertEqual(next(extract(xml,v))[3],'https://www.middleeasteye.net/old.jpg')
    def test_shared_cdn_tenant_and_tracking(self):
        trnn=sources['the-real-news-network-ca012ec3'];tech=sources['techdirt-d6aef8b9']
        good='https://i0.wp.com/therealnews.com/wp-content/uploads/test.jpg'
        self.assertTrue(picture_ok(good,trnn));self.assertFalse(picture_ok(good,tech))
        self.assertFalse(picture_ok('https://i0.wp.com/unrelated.example.com/test.jpg',trnn))
        self.assertFalse(picture_ok('https://i0.wp.com/therealnews.com/wp-content/uploads/../tracking.gif',trnn))
        self.assertFalse(picture_ok('https://i0.wp.com/therealnews.com/wp-content/uploads/test.m3u8',trnn))
        ghost=sources['404-media-be6d5392']
        self.assertTrue(picture_ok('https://storage.ghost.io/c/0f/76/0f76b548-bc58-4f25-abc3-3f5ebca07da4/content/images/test.jpg',ghost))
        self.assertFalse(picture_ok('https://storage.ghost.io/c/6f/ad/6fad5a21-601b-4ea2-b70d-6b3c28cd62be/content/images/test.jpg',ghost))
        friend=sources['motherhood-and-marxism-2615ce7d']
        self.assertTrue(picture_ok('https://substackcdn.com/image/fetch/f_auto/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2Ftest.png',friend))
        self.assertFalse(picture_ok('https://substackcdn.com/image/fetch/f_auto/https%3A%2F%2Funrelated.example.com%2Ftest.png',friend))
        npr=sources['npr-us-news-a5a20d82']
        self.assertFalse(picture_ok('https://npr.brightspotcdn.com/dims3/?url=https%3A%2F%2Funrelated.example.com%2Ftest.png',npr))
        self.assertEqual(registry()['404-media-be6d5392']['imagePaths'],ghost['photoPaths'])
    def test_encoded_html_and_no_video(self):
        v=sources['techdirt-d6aef8b9']
        xml=b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Headline</title><link>https://www.techdirt.com/story/</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>
        <description><![CDATA[<img src="https://i0.wp.com/unrelated.example.com/test.jpg"><img data-src="https://i0.wp.com/www.techdirt.com/wp-content/uploads/test.jpg" width="700">]]></description>
        </item></channel></rss>"""
        self.assertEqual(next(extract(xml,v))[3],'https://i0.wp.com/www.techdirt.com/wp-content/uploads/test.jpg')
        v=sources['nbc-news-48c777cc']
        xml=b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Headline</title><link>https://www.nbcnews.com/story/</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>
        <media:content url="https://media-cldnry.s-nbcnews.com/test.gif" medium="video" />
        </item></channel></rss>"""
        self.assertFalse(next(extract(xml,v))[3])
    def test_robots_head_only_conservative(self):
        u='https://www.aljazeera.com/news/public'
        v=sources['al-jazeera-fcfd0998']
        self.assertTrue(robots_permission(b"User-agent: *\nAllow: /",u)[0])
        self.assertFalse(robots_permission(b"User-agent: *\nDisallow: /news/*",u)[0])
        self.assertFalse(robots_permission(b"User-agent: *\nCrawl-delay: 10",u)[0])
        self.assertFalse(robots_permission(b"publisher error page",u)[0])
        good=b'<head><meta property="og:image" content="https://www.aljazeera.com/wp-content/uploads/photo.jpg"></head>'
        self.assertEqual(head_image(good,u,v),'https://www.aljazeera.com/wp-content/uploads/photo.jpg')
        self.assertFalse(head_image(b'<head></head><body><meta property="og:image" content="https://www.aljazeera.com/wrong.jpg"></body>',u,v))
        self.assertFalse(head_image(b'<head><meta property="og:image" content="https://other.example.com/wrong.jpg"></head>',u,v))
        self.assertFalse(head_image(b'<head><meta property="og:image" content="https://www.aljazeera.com/og-default.jpg"></head>',u,v))
        self.assertTrue(picture_ok('https://static.dw.com/image/test.jpg',sources['dw-6ba6f022']))
        self.assertFalse(picture_ok('https://static.dw.com/other/test.jpg',sources['dw-6ba6f022']))
    def test_bounded_article_enrichment_and_matching_retention(self):
        sid='al-jazeera-fcfd0998';v=sources[sid]
        rows=[['Title',v['site']+'news/test-'+str(i),NOW-i,''] for i in range(4)]
        # Prior accepted image matches exact source ID and story URL, nothing else.
        old='https://www.aljazeera.com/wp-content/uploads/old-photo.jpg'
        prior={'main':{'stories':{'a':[sid,rows[0][0],rows[0][1],NOW,old],
            'b':['inside-climate-news-24314789',rows[3][0],rows[3][1],NOW,'https://insideclimatenews.org/wp-content/uploads/other.jpg']}}}
        calls=[]
        def fake(url,cap,head):
            calls.append((url,cap,head))
            if not head:return 200,b'User-agent: *\nAllow: /',True
            suffix=url.rsplit('-',1)[1]
            return 200,('<head><meta property="og:image" content="https://www.aljazeera.com/wp-content/uploads/test-'+suffix+'.jpg"></head>').encode(),True
        with patch('collect.metadata_prefix',side_effect=fake),patch('collect.time.sleep'):
            stats=assist_article_photos({sid:rows},prior,NOW)
        self.assertEqual(stats['robots_checks'],1);self.assertEqual(stats['article_requests'],2);self.assertEqual(stats['accepted'],2)
        self.assertEqual(len(calls),3)
        self.assertEqual(calls[0][1:],(ROBOTS_LIMIT,False))
        self.assertTrue(all(c[1:]==(ARTICLE_HEAD_LIMIT,True) for c in calls[1:]))
        self.assertEqual(rows[0][3],old);self.assertTrue(rows[1][3] and rows[2][3]);self.assertFalse(rows[3][3])
        # A source with a native feed photo does not trigger article lookup.
        with patch('collect.metadata_prefix') as req:
            assist_article_photos({sid:rows},prior,NOW)
            req.assert_not_called()
    def test_article_metadata_blocked_policy(self):
        sid='dw-6ba6f022';v=sources[sid]
        rows=[['Title',v['site']+'test-'+str(i),NOW-i,''] for i in range(3)]
        with patch('collect.metadata_prefix',return_value=(403,b'',False)) as request:
            stats=assist_article_photos({sid:rows},{},NOW)
        self.assertEqual(stats['article_requests'],0)
        self.assertEqual(request.call_count,1)
        self.assertFalse(any(r[3] for r in rows))
        self.assertEqual(len(ARTICLE_METADATA_SOURCES),3)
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
