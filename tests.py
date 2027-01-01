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
from collect import eligible_source_rows,previous_editions,PriorEditions,BASE_ALLOWED,usable_photo_reference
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
    def test_publisher_adapters_remain_scoped(self):
        from collect import failure_label, source_date
        def parse(key,url,day='31 Dec 2026 16:00:01 +0000'):
            v=next(v for k,v in sources.items() if k.startswith(key))
            raw=f'<rss><item><title>Test</title><link>{url}</link><pubDate>{day}</pubDate></item></rss>'
            return list(extract(raw.encode(),v))
        self.assertEqual(parse('democracy-now-','http://www.democracynow.org/story')[0][1],
                         'https://www.democracynow.org/story')
        for bad in ['http://www.democracynow.org.evil.com/a','http://attacker.com@www.democracynow.org/story',
                    'http://www.democracynow.org:80/a','javascript:alert(1)']:
            self.assertEqual(parse('democracy-now-',bad),[])
        self.assertTrue(parse('bbc-world-','https://www.bbc.co.uk/news/test'))
        self.assertFalse(parse('bbc-world-','http://www.bbc.co.uk/news/test'))
        self.assertFalse(parse('bbc-world-','https://news.bbc.co.uk/test'))
        self.assertEqual(parse('mongabay-latam-','/story','31 Dic 2026 16:00:01 +0000'),
                         parse('mongabay-latam-','/story'))
        self.assertEqual(source_date('2026-12-20T12:00:00+0000',{}),source_date('2026-12-20T12:00:00Z',{}))
        for weekday in 'Mon Tue Wed Thu Fri Sat Sun'.split():
            for offset in ['+0000','-0500','+0230']:
                stamp=weekday+', 31 Dec 2026 16:00:01 '+offset
                self.assertEqual(source_date(stamp,{}),source_date(stamp[5:],{}))
                self.assertGreater(source_date(stamp,{}),0)
        self.assertEqual(failure_label(ValueError('bad URL private text')),'ValueError')
        self.assertEqual(failure_label(subprocess.CalledProcessError(22,['curl'],output=b'body\n403')),'HTTP 403')

    def test_inert_html_and_real_doctype(self):
        v=sources['africa-is-a-country-12f14be0']
        raw=b'<feed><entry><title>Test</title><id>https://africasacountry.com/story</id><published>2026-12-20T12:00:00Z</published><content><![CDATA[<!DOCTYPE html><html>Text</html>]]></content></entry></feed>'
        self.assertEqual(len(list(extract(raw,v))),1)
        self.assertFalse(list(extract(raw,dict(v,atomPermalink=False))))
        self.assertFalse(list(extract(raw.replace(b'africasacountry.com',b'other.com'),v)))
        for prefix in (b'<!DOCTYPE feed>',b'<!DOCTYPE feed SYSTEM "https://example.org/a">',
                       b'<!DOCTYPE feed [<!ENTITY x "test">]>'):
            with self.assertRaises(ValueError):list(extract(prefix+raw,v))

    def test_quiet_accountability_lane(self):
        s=desks['palestine-only']
        back='mondoweiss-6d976870'
        old=make(self.r,NOW,desk_id=s['id'])
        self.assertFalse(any(old['stories'][k][0]==back for k in old['lanes'][2]))
        for k in s['lanes'][2]['sources']:
            if k!=back:self.r[k]=[['Expired',sources[k]['site'],NOW-9*DAY,'']]
        def check(hours):
            n=NOW+hours*3600
            p=assemble(self.r,n,{s['id']:old},fixture_desks={s['id']})
            d=p['editions'][s['id']]
            info=next(i for i in p['manifest']['desks'] if i['id']==s['id'])
            validate(d,d['checked'],partial=info['state']=='delayed')
            return d,info
        self.assertEqual(check(2)[0],old)
        d,info=check(7)
        self.assertEqual(info['freshness'],'mixed')
        self.assertEqual(info['state'],'delayed')
        self.assertFalse(d['lanes'][2])
        self.r[back][0][0]='Campaign calls for sanctions'
        d,info=check(7)
        self.assertEqual(info['state'],'ready')
        self.assertEqual(len(d['lanes'][2]),1)
        self.assertTrue(set(d['lanes'][2]).isdisjoint(d['lanes'][0]))
        self.r.clear()
        self.assertEqual(check(8)[0],old)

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
    def test_source_carry_between_desks_is_time_limited(self):
        # The old web export contains only its legacy desk. A temporary
        # direct-source failure must not suppress an eligible configured writer
        # across restored desks that never had a previous snapshot.
        sid='motherhood-and-marxism-2615ce7d'
        prior={MAIN:self.good}
        self.r[sid]=None
        current=assemble(self.r,NOW+3600,prior)
        validate_package(current,NOW+3600)
        for name in (MAIN,'business','movement-left','palestine-only','commons-care'):
            self.assertEqual(current['editions'][name]['sources'][sid],NOW)
        other='world'
        self.assertNotIn(sid,current['editions'][other]['sources'])
        # A global all-outage must not manufacture "fresh" source successes.
        outage=assemble({},NOW+3600,prior)
        self.assertIsNone(next(x['checked'] for x in outage['manifest']['desks'] if x['id']=='business'))
        expired=assemble(self.r,NOW+DAY+1,prior)
        self.assertNotIn(sid,expired['editions']['business']['sources'])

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
    def test_typed_atom_image_enclosure(self):
        v={'site':'https://publisher.example.com/','url':'https://publisher.example.com/feed','name':'Test'}
        template='<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Story</title><link rel="alternate" href="/story"/><updated>2026-12-28T19:00:00Z</updated>{}</entry></feed>'
        for rel,mime,url,expected in (
            ('enclosure','image/jpeg','https://publisher.example.com/cover.jpg','https://publisher.example.com/cover.jpg'),
            ('enclosure','image/jpeg','https://other.example.com/cover.jpg',''),
            ('enclosure','audio/mpeg','https://publisher.example.com/episode.mp3',''),
            ('enclosure','image/svg+xml','https://publisher.example.com/logo',''),
            ('related','image/jpeg','https://publisher.example.com/other.jpg',''),
        ):
            xml=template.format(f'<link rel="{rel}" type="{mime}" href="{url}"/>').encode()
            row=next(extract(xml,v));self.assertEqual(row[1],v['site']+'story')
            self.assertEqual(row[3],expected)

    def test_atom_source_banner_and_foreign_namespace_are_not_entry_photos(self):
        v={'site':'https://publisher.example.com/','url':'https://publisher.example.com/feed','name':'Test'}
        template='<feed xmlns="http://www.w3.org/2005/Atom" xmlns:other="https://publisher.example.com/ext"><entry><title>Story</title><link rel="alternate" href="/story"/><updated>2026-12-28T19:00:00Z</updated>{}</entry></feed>'
        banner='<source><link rel="enclosure" type="image/jpeg" href="/channel-banner.jpg"/></source>'
        foreign='<other:link rel="enclosure" type="image/jpeg" href="/extension-banner.jpg"/>'
        image='<link rel="enclosure" type="image/jpeg" href="/entry.jpg"/>'
        self.assertFalse(next(extract(template.format(banner+foreign).encode(),v))[-1])
        self.assertEqual(next(extract(template.format(banner+foreign+image).encode(),v))[-1],v['site']+'entry.jpg')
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
        # A partially populated feed now fills its eligible newest holes,
        # but never revisits already accepted addresses.
        with patch('collect.metadata_prefix',side_effect=fake),patch('collect.time.sleep'):
            stats=assist_article_photos({sid:rows},prior,NOW)
        self.assertEqual(stats['robots_checks'],1);self.assertEqual(stats['article_requests'],1)
        self.assertEqual(stats['accepted'],1)
        with patch('collect.metadata_prefix') as req:
            assist_article_photos({sid:rows},prior,NOW)
            req.assert_not_called()
    def test_partial_image_cliff_and_publisher_budget(self):
        sid='dw-6ba6f022';v=sources[sid];not_opted='telesur-english-ce590f08'
        known='https://static.dw.com/image/real.jpg'
        rows=[['First already has a photo',v['site']+'a',NOW,known]]
        rows.extend([['Missing',v['site']+name,NOW-i,''] for i,name in enumerate(('b','c','d'),1)])
        stale=['Old',v['site']+'old',NOW-8*DAY,''];rows.append(stale)
        other=[['Other',sources[not_opted]['site']+'public',NOW,'']]
        def heads(url,cap,head):
            if not head:return (200,b'User-agent: *\nAllow: /',True)
            # First requested candidate declares a reused site photo, not a
            # second new story photograph; only the unique image may qualify.
            img=known if url.endswith('/b') else 'https://static.dw.com/image/unique.jpg'
            return (200,('<head><meta property="og:image" content="'+img+'"></head>').encode(),True)
        with patch('collect.metadata_prefix',side_effect=heads) as req,patch('collect.time.sleep'):
            stats=assist_article_photos({sid:rows,not_opted:other},{},NOW)
        self.assertEqual(stats['article_requests'],2);self.assertEqual(stats['accepted'],1)
        self.assertEqual(req.call_count,3)
        self.assertEqual(rows[0][3],known);self.assertFalse(rows[1][3]);self.assertTrue(rows[2][3])
        self.assertFalse(rows[3][3]);self.assertFalse(stale[3]);self.assertFalse(other[0][3])
        self.assertTrue(all('dw.com' in call.args[0] for call in req.call_args_list))
    def test_quality_excludes_only_observed_nonphotos(self):
        kbs=sources['kbs-inter-korea-e4acd60b'];rev=sources['the-revelator-1bf64776']
        root='https://world.kbs.co.kr/'
        badge='https://therevelator.org/wp-content/uploads/2025/07/cc4-by-nc-nd-300x105-1.png'
        # Previously published packet integrity remains verifiable.
        self.assertTrue(picture_ok(root,kbs));self.assertTrue(picture_ok(badge,rev))
        self.assertFalse(usable_photo_reference(root,kbs));self.assertFalse(usable_photo_reference(badge,rev))
        self.assertTrue(usable_photo_reference('https://world.kbs.co.kr/image?id=123',kbs))
        self.assertTrue(usable_photo_reference('https://therevelator.org/wp-content/uploads/a.jpg',rev))
        for v,src in ((kbs,root),(rev,badge)):
            xml=('<rss><channel><item><title>News</title><link>'+v['site']+'story</link>'
                '<pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>'
                '<enclosure type="image/jpeg" url="'+src+'"/></item></channel></rss>').encode()
            self.assertEqual(next(extract(xml,v))[-1],'')
    def test_source_budget_counts_distinct_eligible_rows(self):
        sid='guardian-world-f0f6ff70';v=sources[sid]
        good=[['Story',v['site']+'ok-'+str(i),NOW-i,''] for i in range(24)]
        dup=[['Repeat',v['site']+'repeat',NOW+5,'']]*24
        future=[['Ahead',v['site']+'ahead-'+str(i),NOW+3600,''] for i in range(24)]
        rows=eligible_source_rows(future+dup+good,v,NOW,7*DAY)
        self.assertEqual(len(rows),24)
        self.assertEqual(len({r[1] for r in rows}),24)
        self.assertEqual(len(make({sid:future+dup+good},NOW,desk_id='world')['stories']),24)
    def test_partial_and_retained_news_are_distinct(self):
        allgood=assemble(self.r,NOW)
        sid='guardian-world-f0f6ff70';self.r[sid]=None
        initial=allgood['editions']
        # Other source rows are newly fetched on each simulated run.
        def observed_at(t):
            return {k:None if rows is None else [[title,url,t-i,photo] for i,(title,url,_,photo) in enumerate(rows)]
                    for k,rows in self.r.items()}
        n=NOW+DAY-1
        within=assemble(observed_at(n),n,initial);validate_package(within,n)
        get=lambda p,id:next(i for i in p['manifest']['desks'] if i['id']==id)
        e=get(within,'world');self.assertEqual(e['freshness'],'mixed')
        self.assertEqual(e['carriedSourceCount'],1);self.assertNotIn(sid,e['missingSources'])
        self.assertEqual(within['editions']['world']['sources'][sid],NOW)
        n=NOW+DAY+1
        after=assemble(observed_at(n),n,within['editions']);validate_package(after,n)
        e=get(after,'world');self.assertEqual(e['freshness'],'mixed')
        self.assertEqual(e['checked'],n);self.assertIn(sid,e['missingSources'])
        self.assertNotIn(sid,after['editions']['world']['sources'])
        self.assertTrue(e['contentChanged']);self.assertEqual(e['contentChangeObservedAt'],n)
        # All-source outage retains last-good full data, not an invented new check.
        down=assemble({},n+DAY,after['editions']);validate_package(down,n+DAY)
        e=get(down,'world');self.assertEqual(e['freshness'],'retained')
        self.assertEqual(e['checked'],n);self.assertFalse(e['contentChanged'])
        self.assertEqual(e['freshSourceCount'],0);self.assertEqual(down['editions']['world'],after['editions']['world'])
    def test_content_clock_check_not_content_change(self):
        first=assemble(self.r,NOW)
        with self.assertRaisesRegex(ValueError,'previous desk check'):
            assemble({},NOW,first['editions'])
        with self.assertRaisesRegex(ValueError,'previous desk check'):
            assemble(self.r,NOW-1,first['editions'])
        n=NOW+120
        unchanged=assemble(self.r,n,first['editions']);validate_package(unchanged,n)
        get=lambda p,sid:next(i for i in p['manifest']['desks'] if i['id']==sid)
        e=get(unchanged,'world');self.assertEqual(e['checked'],n);self.assertFalse(e['contentChanged'])
        self.assertIsNone(e['contentChangeObservedAt'])
        self.assertEqual(e['contentId'],get(first,'world')['contentId'])
        self.assertNotEqual(e['sha256'],get(first,'world')['sha256'])
        sid='guardian-world-f0f6ff70'
        self.r[sid][0][0]='Updated title'
        changed=assemble(self.r,n+60,unchanged['editions']);validate_package(changed,n+60)
        e=get(changed,'world');self.assertTrue(e['contentChanged']);self.assertEqual(e['contentChangeObservedAt'],n+60)
        self.assertNotEqual(e['contentId'],get(unchanged,'world')['contentId'])
        p=PriorEditions();p.update(changed['editions']);p.entries={e['id']:e for e in changed['manifest']['desks']}
        held=assemble(self.r,n+120,p);validate_package(held,n+120)
        e=get(held,'world');self.assertFalse(e['contentChanged']);self.assertEqual(e['contentChangeObservedAt'],n+60)
        e['freshSourceCount']+=1
        with self.assertRaises(ValueError):validate_package(held,n+120)
    def test_cold_world_gate_and_old_fallback(self):
        p=assemble(self.r,NOW)
        for sid in __import__('collect').desk_sources(desks['world']):self.r[sid]=None
        cold=assemble(self.r,NOW)
        self.assertIn(MAIN,cold['editions']);self.assertNotIn('world',cold['editions'])
        with self.assertRaisesRegex(ValueError,'World landing'):validate_package(cold,NOW)
        restored=assemble(self.r,NOW+DAY+1,p['editions'])
        validate_package(restored,NOW+DAY+1)
        self.assertEqual(restored['editions']['world'],p['editions']['world'])
    def test_prior_matches_manifest_even_during_rollout(self):
        p=assemble(self.r,NOW);world=p['editions']['world']
        newer=assemble(self.r,NOW+120,p['editions']);world2=newer['editions']['world']
        entry=lambda p:next(i for i in p['manifest']['desks'] if i['id']=='world')
        manifest=lambda p:json_bytes({'version':1,'checked':p['manifest']['checked'],'desks':[entry(p)]})
        m1,m2=manifest(p),manifest(newer);d1,d2=json_bytes(world),json_bytes(world2)
        from unittest.mock import call
        # Old directory, new file: never admit it under old digest. A
        # second directory and body that agree yield the new prior.
        replies=[m1,d2,m2,m2,d2,m2]
        with patch('collect.fetch',side_effect=replies) as fetcher,patch('collect.time.time',return_value=NOW+120):
            prior=previous_editions(BASE_ALLOWED)
        self.assertEqual(prior['world'],world2);self.assertEqual(fetcher.call_count,6)
        self.assertEqual(prior.entries['world']['sha256'],entry(newer)['sha256'])
        # Two inconsistent attempts cannot become a mixed or unverified snapshot.
        with patch('collect.fetch',side_effect=[m1,d2,m1,m1,d2,m1]),patch('collect.time.time',return_value=NOW+120):
            self.assertEqual(previous_editions(BASE_ALLOWED),{})
        # Exact original one-desk directory remains a supported migration.
        old=world if world['desk']==MAIN else p['editions'][MAIN]
        payload=json_bytes(old);legacy=json_bytes({'checked':NOW,'sha256':hashlib.sha256(payload).hexdigest()})
        with patch('collect.fetch',side_effect=[legacy,payload,legacy]),patch('collect.time.time',return_value=NOW):
            self.assertEqual(previous_editions(BASE_ALLOWED)[MAIN],old)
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
        self.assertTrue({'field.css','field.js'}.issubset(STATIC))
        self.assertEqual(len(set(STATIC)-{'links.js','folio.js','folio.css','field.css','field.js','assets/chamber-light.otf','assets/shop-aisle.jpg'}),132)
        self.assertIn('assets/chamber-light.otf',STATIC)
        self.assertEqual((ROOT/'reader/assets/chamber-light.otf').read_bytes()[:4],b'OTTO')
        self.assertTrue({'offline/index.html','offline/pack.css','offline/book.js','offline/pack.js',
                         'sources.js','light/ink.js','light/ink.css','canopy.css','canopy.js'}<=set(STATIC))
        self.assertEqual(len([p for p in STATIC if p.startswith("arcade/play/")]),63)
        self.assertNotIn("arcade/published-manifest.json",STATIC)
        self.assertEqual(len([p for p in STATIC if p.startswith("assets/river-archive/") and p.endswith(".webp")]),14)
        self.assertTrue({"readership.js","readership.css"}.issubset(set(STATIC)))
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
