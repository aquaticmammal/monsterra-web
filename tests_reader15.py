"""Offline acceptance coverage: source provenance, conservative comparisons and failure modes."""
import unittest, json
from xml.etree.ElementTree import fromstring
from pathlib import Path
import reader_metadata as md
from collect import extract,sources
class Reader15(unittest.TestCase):
 def test_gzip(self):
  import gzip,collect
  from unittest.mock import patch
  raw=b'<rss>news</rss>'
  self.assertEqual(collect.decode_response(gzip.compress(raw)),raw)
  with patch('collect.MAX_RAW',4), self.assertRaises(ValueError):collect.decode_response(gzip.compress(raw))
  with self.assertRaises(ValueError):collect.decode_response(gzip.compress(raw)[:-1])
 def test_dispatch(self):
  from reader_policy import media_mode
  base='https://www.middleeasteye.net/live-blog/'
  self.assertEqual(media_mode(base+'group','Updates',{}),'live')
  self.assertFalse(media_mode(base+'live-blog-update/item','A dispatch',{}))
 def test_article(self):
  from article_text import extract
  title='Water returns to the valley'
  page='<h1>'+title+'</h1><article>'+''.join('<p>'+str(i)+' Good news.'*40+'</p>' for i in range(3))+'<aside><p>advert</p></aside></article>'
  check=lambda s:extract(s,'https://example.org/report',title)
  self.assertEqual(len(check(page)['lines']),3)
  self.assertIsNone(check('<meta name="robots" content="noarchive">'+page))
  self.assertIsNone(check(page.replace('Good news','Log in to read')))
 def test_archive_identity(self):
  from wayback import capture
  url='https://example.org/story'
  row=dict(available=True,status='200',timestamp='20270101000000',url='http://web.archive.org/web/20270101000000/'+url)
  data={'archived_snapshots':{'closest':row}}
  self.assertTrue(capture(data,url,1798761600))
  self.assertFalse(capture(data,url+'2',1798761600))
  self.assertFalse(capture(data,url,1798761600+20*86400))
  row['status']='403';self.assertFalse(capture(data,url,1798761600))
 def test_cache_and_restrictions(self):
  import article_text as a
  from unittest.mock import patch
  import time
  sid='middle-east-eye-48194092';url='https://www.middleeasteye.net/news/story';title='A test story'
  row=(sid,title,url);lines=['This is paragraph '+str(x)+' with reporting.'*25 for x in range(4)]
  doc=dict(parser=2,lines=lines,at=int(time.time()),heads=[],author='J. Smith')
  def run(rules):
   with patch.object(a,'metadata_prefix',return_value=(200,rules,True)) as get:
    out=a.gather([row],cache={a.identity(*row):doc})
    self.assertEqual(get.call_count,1)
    return out
  self.assertIn(url,run(b'User-agent: *\nAllow: /'))
  self.assertFalse(run(b'User-agent: *\nDisallow: /news'))
  self.assertNotEqual(a.identity(*row),a.identity(sid,title+' edited',url))
  self.assertFalse(a.safe_text(dict(doc,lines=lines+['<script>alert(1)</script>'])))
  self.assertFalse(a.safe_text(dict(doc,lines=lines+['Continue reading'])))
  self.assertFalse(a.safe_text(dict(doc,lines=lines+['Already a subscriber?'])))
 def test_paper_reader(self):
  import article_text as a
  sid='middle-east-eye-48194092';url='https://www.middleeasteye.net/news/story'
  end='The final sentence ends here.'
  doc=dict(lines=['Text and detail. '*40,'Subheading','Details. '*40,end],at=1,heads=['Subheading'],author='Ada')
  v=a.present({},dict(pageText=doc),url,sid,'The title')
  self.assertIn('<h2 dir="auto">Subheading</h2>',v['html'])
  self.assertTrue(v['html'].endswith(end+'</p>'))
  self.assertFalse(a.present({},dict(pageText=doc),'https://unknown.invalid/no',sid,'The title'))

 def test_taxonomy_does_not_hide_story(self):
  from article_text import extract
  title='Field notes from a dry forest'
  article='<article class="post-20 post type-post byline-ada"><h1>'+title+'</h1>'+''.join('<p>'+str(n)+' Reporting and detail.'*20+'</p>' for n in range(5))+'<p>The actual last paragraph.</p></article>'
  unrelated='<main>'+''.join('<p>'+str(i)+' Related.'*20+'</p>' for i in range(5))+'</main>'
  result=extract(article+unrelated,'https://news.mongabay.com/path',title)
  self.assertEqual(len(result['lines']),6);self.assertEqual(result['lines'][-1],'The actual last paragraph.')
  self.assertFalse(extract('<title>'+title+'</title>'+unrelated,'https://news.mongabay.com/path',title))
 def test_cached_video_message(self):
  import article_text as a,time
  from unittest.mock import patch
  url='https://www.middleeasteye.net/news/report'
  row=('middle-east-eye-48194092','Report',url)
  lines=['Paragraph '+str(n)+' plus new detail.'*16 for n in range(4)]
  doc=dict(parser=2,lines=lines+['To view this video please enable JavaScript, and consider upgrading to a web browser that supports HTML5 video'],at=int(time.time()),heads=[],author='')
  with patch.object(a,'metadata_prefix',return_value=(200,b'User-agent: *\\nAllow: /',True)):
   result=a.gather([row],cache={a.identity(*row):doc})
   self.assertEqual(result[url]['lines'],lines)
 def test_clean(self):
  self.assertEqual(md.author('wire@bad.example'),'')
  self.assertEqual(md.author('bot@example.org (Jane Doe)'),'Jane Doe')
  self.assertEqual(md.plain('<script>spam</script><p>Real &amp; true.</p>'),'Real & true.')
  self.assertEqual(md.excerpt('Read more on our website','Other title'),'')
  self.assertEqual(md.excerpt('Exact headline.','Exact headline'),'')
  self.assertLessEqual(len(md.excerpt('word '*80,'z').split()),22)
 def test_absent_author(self):
  elm=fromstring('<item><description>Five words make a real excerpt.</description></item>')
  self.assertNotIn('by',md.xml(elm,'Test'))
 def test_native_extract_shape(self):
  raw=b'<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item><title>Field notes</title><link>https://www.theguardian.com/world/test</link><pubDate>Mon, 28 Dec 2026 13:00:20 GMT</pubDate><dc:creator>Iris Ray</dc:creator><description>First actual words of the story from the publisher.</description></item></channel></rss>'
  sink={};rows=list(extract(raw,sources['guardian-world-f0f6ff70'],sink));self.assertEqual(len(rows[0]),4);self.assertEqual(sink[rows[0][1]]['by'],'Iris Ray')
 def test_clock(self):
  live={'s.a':{'name':'Outlet A'}};url='https://one.example/test';pack={'editions':{'world':{'stories':{'k':['s.a','Current headline',url,100,'']}}},'manifest':{'checked':120}}
  data,_,_=md.make(pack,live,{}, {url:{'t':'First headline','s':'s.a','time':110}});self.assertEqual(data['world']['k']['oldTitle'],'First headline')
  data,_,_=md.make(pack,live,{}, {url:{'t':'Later headline','s':'s.a','time':140}});self.assertNotIn('k',data['world'])
 def test_ambiguous_topic_does_not_signal(self):
  def run(titles,urls,by={}):
   rows={str(i):[str(i),n,urls[i],90000,''] for i,n in enumerate(titles)}; pubs={str(i):{} for i in range(len(titles))}
   return md.make({'editions':{'world':{'stories':rows}},'manifest':{'checked':90060}},pubs,by)[1]
  urls=['https://'+h+'.com/example' for h in ('red','blue','yellow')];a=run(['Cuba school garden opens','New Cuba rail timetable','Cuba hospital receives beds'],urls);self.assertFalse(a['signals']);self.assertEqual(len(a['topics']['Cuba']),3)
  t=['Glacier research station resumes Antarctic penguin census','Antarctic penguin census resumes at glacier station','Penguin census returns to Antarctic glacier research station'];self.assertTrue(run(t,urls)['signals']);self.assertFalse(run(t,urls,{u:{'by':'Reuters'} for u in urls})['signals'])
 def test_register(self):
  self.assertEqual(sources['squirrel-notes']['genre'],'Opinion / commentary')
  self.assertEqual(sources['squirrel-notes']['site'],'https://zeisquirrel.substack.com/')
 def test_projection(self):
  u='https://www.theguardian.com/world/test';sid='guardian-world-f0f6ff70'
  j={'manifest':{'checked':123},'editions':{'world':{'stories':{'k':[sid,'Palestine field notes',u,100,'']},'checked':123}}}
  m={u:{'by':'Real Author','first':'Actual publisher provided description words.','method':'Publisher feed','email':'not approved','html':'not approved'}}
  world,coverage,_=md.make(j,sources,m)
  self.assertEqual(world['world']['k']['by'],'Real Author')
  self.assertFalse({'email','html'}&world['world']['k'].keys())
  self.assertEqual(coverage['checked'],123)
  self.assertEqual(coverage['topics']['Palestine'],[0])
 def test_html_meta(self):
  v=md.head_fields(b'<head><meta property="og:description" content="An actual publisher preview in the article head."><meta name="author" content="Marie Doe"></head>','test');self.assertEqual(v['by'],'Marie Doe');self.assertEqual(v['method'],'Publisher HTML metadata')
  self.assertNotIn('by',md.head_fields(b'<head><meta property="article:author" content="https://www.example.com/author"></head>','test'))
 def test_syndicated_text(self):
  import xml.etree.ElementTree as ET
  from reading import story_text
  item=ET.fromstring('<item><description>Teaser</description><encoded><![CDATA[<p>First <b>line</b>.</p><script>bad</script><p>Last &lt;img&gt;.</p>]]></encoded></item>')
  v=md.xml(item,'Title')
  self.assertEqual(v['paragraphs'],['First line.','Last <img>.'])
  self.assertIn('Last &lt;img&gt;',story_text(v['paragraphs'],'Teaser'))
  self.assertNotIn('paragraphs',md.wp({'content':{'protected':True,'rendered':'private'}},'Title'))
  self.assertIn('unavailable',story_text([],''))
if __name__=='__main__':unittest.main()
