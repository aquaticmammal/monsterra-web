import copy,unittest
from collect import sources,config,make,validate,extract
NOW=1800000000

class Desk(unittest.TestCase):
    def setUp(self):
        self.rows={sid:[['Local test item',v['site']+'story-'+str(i),NOW-i,''] for i in range(6)] for sid,v in sources.items() if v['enabled']}
        self.good=make(self.rows,NOW)
        validate(self.good,NOW)
    def test_retention(self):
        key=next(iter(self.rows))
        self.rows[key]=None
        once=make(self.rows,NOW+7200,self.good)
        validate(once,NOW+7200)
        self.assertEqual(once['sources'][key],NOW)
        again=make(self.rows,NOW+86401,once)
        self.assertNotIn(key,again['sources'])
    def test_empty(self):
        with self.assertRaises(ValueError):validate(make({},NOW),NOW)
        for k in config['lanes'][1]['sources']:self.rows[k]=None
        with self.assertRaises(ValueError):validate(make(self.rows,NOW+10,self.good),NOW+10)
    def test_bad_links(self):
        for bad in ('javascript:alert(1)','https://example.org/','http://localhost/'):
            d=copy.deepcopy(self.good)
            next(iter(d['stories'].values()))[2]=bad
            with self.assertRaises(ValueError):validate(d,NOW)
    def test_feed(self):
        v=next(iter(sources.values()))
        xml=b'<rss><channel><item><title>&lt;b&gt;Hello&lt;/b&gt;</title><link>/news</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate><enclosure url="https://unrelated.invalid/image.jpg" type="image/jpeg"/></item></channel></rss>'
        item=next(extract(xml,v))
        self.assertEqual(item[0],'Hello')
        self.assertFalse(item[-1])
        with self.assertRaises(ValueError):list(extract(b'<!DOCTYPE rss>'+xml,v))
if __name__=='__main__':unittest.main()
