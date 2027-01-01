"""Offline regression cases, run python -m unittest discover -s tests -p test_reader_routing.py"""
import json,sys,tempfile,unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import collect,reading,reader_metadata as md,portable
from reader_policy import CC_BY,checked_doc,observe,resolve,validated

PUB={'name':'Example Press','site':'https://example.org/','url':'https://example.org/feed','enabled':True}
U='https://example.org/notes'
RFI='https://www.rfi.fr/en/international/20261230-world-bids-farewell-to-year-of-war-ai-fears-and-climate-devastation'
DN='https://www.democracynow.org/2026/12/31/people_have_the_power_patti_smith'
ATTR='xmlns:c="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:cc="http://creativecommons.org/ns#"'
def item(raw,extra='',mark=True,kind='c:encoded',lic=CC_BY,summary='',url=U,by='Marin'):
    html='<article itemprop="articleBody">'+raw+'</article>' if mark else raw
    return ('<rss '+ATTR+'><channel><item><title>Field report</title><link>'+url+'</link><pubDate>Thu, 31 Dec 2026 16:00:00 GMT</pubDate><dc:creator>'+by+'</dc:creator><description>'+summary+'</description><cc:license>'+lic+'</cc:license><'+kind+'><![CDATA['+html+']]></'+kind+'>'+extra+'</item></channel></rss>').encode()
def get(raw,v=PUB):
    sink={};r=list(collect.extract(raw,v,sink))[0];return r,sink[r[1]]
def allow(raw,**kw):return get(item(raw,**kw))[1]['reader']
def photo(path,license=True):
    return '<figure><img src="'+path+'" alt="A frog" width="500"><figcaption>Lia Reed / a frog by the shore'+(' <a href="'+CC_BY+'">CC BY</a>' if license else '')+'</figcaption></figure>'
class Route(unittest.TestCase):
 def test_unknown_and_long_teaser(self):
    long='Sentence from a long press preview. '*80
    for b in [allow('<p>'+long+'</p>',kind='description',mark=False),allow('<p>'+long+'</p>',mark=False),allow('<p>'+long+' Read more…</p>'),allow('<p>Complete.</p>',lic='')]:
        self.assertEqual(b['mode'],'source')
 def test_real_short_full_article(self):
    p=allow('<p>Road reopened.</p>');self.assertEqual(p['mode'],'full')
    self.assertIn('<p>Road reopened.</p>',validated(p,U,'title',PUB,'Marin')['html'])
 def test_real_rfi_and_dn_paths(self):
    for sid,u,k,mode in [('rfi-068ae84c',RFI,'2c0878f105824372281094fd','source'),('democracy-now-98e943d2',DN,'80416d42ae1d717e2c8bde06','video')]:
        p=collect.sources[sid];r,m=get(item('A publisher summary of the actual report.',kind='description',mark=False,url=u),p)
        self.assertEqual(collect.hashlib.sha256(u.encode()).hexdigest()[:24],k)
        self.assertEqual(m['reader']['mode'],mode)
 def test_foreign_names_and_external_atom(self):
    for raw in [('<item '+ATTR+'><media:content url="https://example.org/a.jpg"><media:title>Caption</media:title></media:content></item>'),('<entry xmlns="http://www.w3.org/2005/Atom"><content src="https://example.org/a"/></entry>')]:
        self.assertEqual(observe(ET.fromstring(raw))[0],[])
 def test_bt_feed_contract_and_restricted_body(self):
    pub=collect.sources['breakthrough-news-2094e34d'];u='https://breakthroughnews.org/2026/12/31/editorial/'
    def verify(text):
        raw=item('<p class="wp-block-paragraph">'+text+'</p>'+photo('/wp-content/uploads/2026/12/rights-needed.jpg',False),url=u,mark=False,lic='')
        return get(raw,pub)[1]['reader']
    ok=verify('All the article text is here.');self.assertEqual(ok['variant'],'text-only');self.assertIn('by-sa',ok['license'])
    self.assertNotIn('doc',verify('This content is for members only.'))
    self.assertNotIn('doc',verify('Originally published in another newspaper.'))
 def test_structured_atom_and_wp(self):
    raw='<entry xmlns="http://www.w3.org/2005/Atom"><link rel="license" href="'+CC_BY+'"/><content type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml" itemprop="articleBody"><p>Short &amp; complete.</p></div></content></entry>'
    p=resolve(U,'Dispatch',PUB,'Marin',observe(ET.fromstring(raw)));self.assertEqual(p['mode'],'full')
    self.assertEqual(md.wp({'content':{'protected':True,'rendered':'private'}},'Title',U,PUB)['reader']['mode'],'source')
 def test_media_dominance_not_incidental_embed(self):
    v='<iframe src="https://video.example.org/a"></iframe>'
    for intro in ['','<p>Here is our interview.</p>']:
        self.assertEqual(allow(intro+v)['mode'],'video')
    body='<p>Road reopened.</p><p>The last service runs Friday.</p>'
    self.assertEqual(allow(body+v)['mode'],'full')
    self.assertEqual(allow(body+'<footer>'+v+'</footer>')['mode'],'full')
    self.assertEqual(allow(body,extra='<enclosure type="audio/mpeg" url="https://example.org/a.mp3"/>')['mode'],'audio')
 def test_explicit_media_first_paths(self):
    for url,mode in [('https://example.org/live/updates','live'),('https://example.org/photo-essays/this','gallery'),('https://example.org/watch/coverage','video')]:
        self.assertEqual(allow('<p>Words.</p>',url=url)['mode'],mode)
 def test_two_figures_order_rights_and_no_autoload(self):
    p=allow('<h2>Road</h2>'+photo('/one.jpg')+'<p>Then <a href="/report">the report</a>.</p>'+photo('/two.jpg')+'<blockquote>Quiet.</blockquote>')
    proof=validated(p,U,'title',PUB,'Marin');s=proof['html']
    self.assertEqual(proof['photos'],2);self.assertLess(s.index('one.jpg'),s.index('the report'));self.assertLess(s.index('the report'),s.index('two.jpg'))
    for piece in ('data-photo=','alt="A frog"','Lia Reed','<h2>Road</h2>','<blockquote>Quiet.</blockquote>','href="https://example.org/report"'):self.assertIn(piece,s)
    for piece in (' src=','srcset=','<iframe',' autoplay','poster=','<script'):self.assertNotIn(piece,s)
    self.assertEqual(allow('<p>Notice.</p>'+photo('/one.jpg',False))['mode'],'source')
 def test_noninline_media(self):
    attachment='<media:content url="https://example.org/image.jpg" type="image/jpeg"><media:credit>Photographer Ray</media:credit>{}</media:content>'
    self.assertEqual(allow('<p>Notice.</p>',extra=attachment.format(''))['mode'],'source')
    live=allow('<p>Notice.</p>',extra=attachment.format('<media:license href="'+CC_BY+'"/>'));self.assertEqual(live['photos'],1)
    self.assertIn('Photographer Ray',validated(live,U,'Test',PUB,'Marin')['html'])
 def test_verified_text_only_is_not_a_full_image_edition(self):
    a=allow('<h2>One</h2><p>Full publisher prose remains.</p>'+photo('/unknown.jpg',False))
    doc=validated(a,U,'A',PUB,'Marin');self.assertEqual(doc['mode'],'source');self.assertIn('Full publisher prose remains.',doc['textHtml'])
    self.assertNotIn('unknown.jpg',doc['textHtml']);self.assertNotIn('<img',doc['textHtml'])
    self.assertNotIn('textHtml',validated(allow('<p>Unlicensed story.</p>',lic=''),U,'A',PUB,'Marin'))
 def test_unaccounted_hero(self):
    p=allow('<p>This is the complete dispatch.</p>')
    self.assertEqual(validated(p,U,'Title',PUB,'Marin','https://example.org/unmatched.jpg')['why'],'unverified-entry-picture')
 def test_legacy_unknown_and_bad_sidecars(self):
    raw={'v':1,'mode':'full','field':'rss:encoded','license':CC_BY,'doc':[['arbitrary-html',[]]],'photos':0}
    self.assertEqual(validated(raw,U,'a',PUB,'Marin')['mode'],'source')
    self.assertEqual(validated(None,DN,'a',PUB,'Marin')['mode'],'video')
 def test_no_tracker_or_sidebars(self):
    body='<p>All of the notice.</p><aside>'+photo('/other.jpg')+'</aside><img src="https://example.org/pixel.gif" width="1">'
    p=allow(body);s=validated(p,U,'a',PUB,'Marin')['html']
    self.assertEqual(p['photos'],0);self.assertNotIn('pixel',s);self.assertNotIn('other.jpg',s)
 def test_explicit_multilingual_media_and_nasa_photo(self):
    for title,mode in [('10 videos para entender el mundo','video'),('Vidéo: Une émission','video'),('En images : les paysages','gallery'),('Em fotos: o rio','gallery'),('Ao vivo: apuração','live'),('Écouter : Le débat','audio')]:
        self.assertEqual(resolve(U,title,PUB,'Marin',([], '', set()))['mode'],mode)
    self.assertEqual(resolve(U,'News about videos online',PUB,'Marin',([], '', set()))['mode'],'source')
    self.assertEqual(resolve('https://www.nasa.gov/image-detail/test/','A photograph',PUB,'Marin',([], '', set()))['mode'],'gallery')
 def test_multilingual_shortcuts_not_full(self):
    for label in ('Leer más','Lire la suite','Leia mais','Continuer la lecture','Read full story','Continue reading at the original','Learn more'):
        v=allow('<p>Full body as far as the preview goes.</p><a href="/notes">'+label+'</a>')
        self.assertEqual((v['mode'],v['why']),('source','truncated'))
    v=allow('<img src="/thumbnail.jpg">',mark=False,lic='')
    self.assertEqual(v['why'],'feed-excerpt')
 def test_feed_player_primary_vs_supplementary(self):
    player='<media:content url="https://video.example.org/stream"><media:player url="https://video.example.org/player"/></media:content>'
    embed='<figure class="wp-block-embed is-type-video"><iframe src="https://video.example.org/player"></iframe></figure>'
    prose='<p>A story or transcript.</p>'*14
    self.assertEqual(allow(embed+prose,extra=player)['mode'],'video')
    self.assertEqual(allow(prose+embed,extra=player)['mode'],'full')
    self.assertEqual(allow('<p>Ordinary article.</p>'+prose+embed)['mode'],'full')
    self.assertEqual(allow('<p>Ordinary article.</p>'+prose+'<aside>'+embed+'</aside>',extra=player)['mode'],'full')
 def test_media_rss_credit_and_description_are_not_article_fields(self):
    raw=item('<p>Complete dispatch.</p>',extra='<media:credit>Photo person</media:credit>',summary='Actual publisher summary with a meaningful article sentence.')
    # An earlier foreign caption/creator is not the real direct RSS metadata.
    raw=raw.replace(b'<dc:creator>Marin</dc:creator>',b'<media:creator>Not the writer</media:creator><dc:creator>Marin</dc:creator>')
    raw=raw.replace(b'<description>',b'<media:description>Caption only not article prose.</media:description><description>',1)
    _,m=get(raw);self.assertEqual(m['by'],'Marin');self.assertIn('Actual publisher summary',m['first'])
 def test_multiple_atom_authors(self):
    raw=b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Dispatch</title><link href="https://example.org/notes"/><updated>2026-12-31T16:00:00Z</updated><author><name>Writer One</name></author><author><name>Writer Two</name></author><summary>Words about the news are here.</summary></entry></feed>'
    _,m=get(raw);self.assertEqual(m['by'],'Writer One / Writer Two')
 def test_known_cms_account_not_byline(self):
    pub=collect.sources['venezuelanalysis-f835f191']
    _,m=get(item('<p>Complete story.</p>',url='https://venezuelanalysis.com/news/story/',by='ricardo'),pub)
    self.assertNotIn('by',m)
    self.assertNotIn('by',md.head_fields(b'<head><meta name="author" content="ricardo"></head>','T',pub))
class PreserveFeed(unittest.TestCase):
 def shown(self,raw,v=PUB,cover=''):
    row,m=get(raw,v);from reader_policy import display_feed
    p=validated(m['reader'],row[1],row[0],v,m.get('by'),cover)
    return display_feed(p,m.get('feed'),row[1],v,cover,None,m.get('first',''))
 def test_complete_looking_encoded_body_without_full_proof(self):
    text=''.join('<p>Publisher provided paragraph number '+str(i)+' with enough actual words to make a proper news field.</p>' for i in range(7))
    d=self.shown(item(text,mark=False,lic=''))
    self.assertEqual(d['mode'],'feed');self.assertEqual(d['feedStatus'],'publisher-feed')
    self.assertEqual(d['html'].count('<p'),7);self.assertIn('paragraph number 6',d['html'])
 def test_long_rss_description_can_be_feed_body(self):
    text=''.join('<p>A substantial signed news paragraph from the publisher description field with meaningful context.</p>' for _ in range(12))
    d=self.shown(item(text,kind='description',mark=False,lic=''))
    self.assertEqual(d['mode'],'feed');self.assertEqual(d['html'].count('<p'),12)
 def test_short_excerpt_remains_visible_at_local_preview(self):
    d=self.shown(item('<p>Actual publisher intro, but short.</p>',kind='description',mark=False,lic=''))
    self.assertEqual(d['mode'],'source');self.assertIn('Actual publisher intro',d['previewHtml'])
 def test_media_first_still_has_supplied_preview(self):
    long=''.join('<p>Actual transcript with many distinct words supplied by the publisher in each paragraph.</p>' for _ in range(15))
    d=self.shown(item(long,url='https://example.org/video/interview',mark=False,lic=''))
    self.assertEqual(d['mode'],'video');self.assertIn('Actual transcript',d['previewHtml']);self.assertNotIn('<iframe',d['previewHtml'])
 def test_truncated_body_cannot_be_called_complete(self):
    long='<p>Actual material in an excerpt. </p>'*50+'<p>Read more.</p>'
    d=self.shown(item(long,mark=False,lic=''))
    self.assertEqual(d['mode'],'source');self.assertIn('Actual material',d['previewHtml'])
 def test_known_tracker_condition_keeps_excerpt_only(self):
    v=collect.sources['propublica-2c3f9057'];url='https://www.propublica.org/article/example'
    d=self.shown(item('<p>Long article under source reprint restrictions.</p>'*50,url=url,summary='A real public RSS summary of this article. It explains the context and source of the report, the important details and the exact action described by the publisher in the feed available to readers today.',mark=False,lic=''),v)
    self.assertEqual(d['mode'],'source');self.assertIn('real public RSS summary',d['previewHtml']);self.assertIn('readers today',d['previewHtml']);self.assertNotIn('Long article',d['previewHtml'])
 def test_supplementary_enclosure_not_automatic_audio_routing(self):
    long='<p>Substantive publisher text with explanatory detail and a sample attachment, not a program.</p>'*14
    d=self.shown(item(long,mark=False,lic='',extra='<enclosure type="audio/mpeg" url="https://example.org/sample.mp3"/>'))
    self.assertEqual(d['mode'],'feed')
 def test_opt_in_multiple_feed_images_and_caption(self):
    long='<p>Substantive publisher supplied story paragraph with further words and a genuine news report.</p>'*12
    raw=item(long+photo('/example1.jpg',False)+photo('/example2.jpg',False),mark=False,lic='')
    d=self.shown(raw,cover='https://example.org/example1.jpg')
    self.assertEqual(d['mode'],'feed');self.assertEqual(d['photos'],2);self.assertIn('Lia Reed',d['html'])
    self.assertNotIn(' src=',d['html']);self.assertNotIn('srcset=',d['html'])
 def test_verified_text_without_photo_is_local(self):
    d=self.shown(item('<p>Full publisher prose remains.</p>'+photo('/unknown.jpg',False)))
    self.assertEqual(d['mode'],'feed');self.assertEqual(d['feedStatus'],'verified-text');self.assertIn('Full publisher prose',d['html'])
 def test_legacy_feed_text_restored(self):
    from reader_policy import display_feed
    d=display_feed({'mode':'source','why':'unknown'},None,U,PUB,legacy=['Publisher retained text fragment with enough wording to form a complete paragraph.']*12)
    self.assertEqual(d['mode'],'feed');self.assertIn('Publisher retained text',d['html'])
 def test_exact_https_content_namespace_preserves_real_publisher_body(self):
    text='<p>Actual article paragraph, supplied with all other text.</p>'*12
    raw=item(text,mark=False,lic='').replace(b'http://purl.org/rss/1.0/modules/content/',b'https://purl.org/rss/1.0/modules/content/')
    d=self.shown(raw)
    self.assertEqual(d['mode'],'feed');self.assertEqual(d['html'].count('<p'),12)
 def test_syndication_footer_and_photo_credit_are_not_reuse_bans(self):
    text='<p>Actual article paragraph, supplied with all other text and no claim of reuse.</p>'*12
    raw=item(text+'<p>Photo courtesy of the publisher.</p><p>This post first appeared on the publisher.</p>',mark=False,lic='',summary='Short summary of this news.')
    self.assertEqual(self.shown(raw)['mode'],'feed')
    banned=item(text+'<p>This article may not be republished.</p>',mark=False,lic='',summary='Short summary of this news.')
    d=self.shown(banned);self.assertEqual(d['mode'],'source');self.assertNotIn('Actual article paragraph',d['previewHtml'])
 def test_newsletter_other_article_cta_is_not_truncated_copy(self):
    text='<p>Actual article paragraph, given in full as feed material with additional detail.</p>'*14
    raw=item(text+'<p><a href="https://example.org/another">Read more</a></p>',mark=False,lic='')
    self.assertEqual(self.shown(raw)['mode'],'feed')
    raw=item(text+'<p><a href="https://example.org/notes?utm_source=rss">Read more</a></p>',mark=False,lic='')
    self.assertEqual(self.shown(raw)['mode'],'source')
if __name__=='__main__':unittest.main()
