import unittest, json, tempfile, os
from pathlib import Path
from unittest.mock import patch
import cadence
from collect import screens
from cadence import decision,due
class Schedule(unittest.TestCase):
 def test_confirm_live(self):
  from hashlib import sha256
  names=['world','iran-palestine','palestine-only']
  packets=[k.encode() for k in names]
  expected=json.dumps(dict(checked=1000,desks=[
   dict(id=k,sha256=sha256(k.encode()).hexdigest()) for k in names])).encode()
  with patch('cadence.fetch',side_effect=[b'old',expected,b'incorrect',expected,*packets]) as get,patch('cadence.time.sleep') as sleep:
   cadence.confirm_live(expected)
   self.assertEqual(get.call_count,7)
   self.assertEqual(sleep.call_count,2)
  with patch('cadence.fetch',side_effect=OSError()) as get,patch('cadence.time.sleep'),self.assertRaises(RuntimeError):
   cadence.confirm_live(expected)
  self.assertEqual(get.call_count,4)
 def test_delay(self):
  for minutes in (55,70,95,100,120,570):
   self.assertEqual(due({'checked':100},100+minutes*60),minutes>=100)
 def test_guard(self):
  def packet(t,**kwargs):
   return dict(checked=t,desks=[dict({'id':'world','state':'ready','contentId':'same','checked':t,'sha256':str(t)},**kwargs)])
  old=packet(1000)
  for seconds,want in [(0,False),(7200,False),(14400,True)]:
   self.assertEqual(decision(old,packet(1000+seconds))[0],want)
  for change in [dict(contentId='other'),dict(carriedSourceCount=1),dict(missingSources=['a'])]:
   self.assertTrue(decision(old,packet(8200,**change))[0])
  for bad in [dict(state='unavailable'),dict(checked=500)]:
   with self.assertRaises(ValueError):decision(old,packet(8200,**bad))
 def test_read_through_transient_failure(self):
  data={'version':1,'checked':1234,'desks':[{'id':s['id']} for s in screens]}
  with patch('cadence.fetch',side_effect=[OSError(),json.dumps(data)]) as fetch, patch('cadence.time.sleep'):
   self.assertEqual(cadence.published(),data)
   self.assertEqual(fetch.call_count,2)
  for invalidate in ({'archive':True},{'checked':True},{'desks':[]}):
   with patch('cadence.fetch',return_value=json.dumps(dict(data,**invalidate))),self.assertRaises(ValueError):
    cadence.published()
 def test_actions_output(self):
  with tempfile.TemporaryDirectory() as folder:
   out=Path(folder)/'result';summary=Path(folder)/'summary'
   for event,age,expected,recovery in [('schedule',10,'false','no'),('schedule',121,'true','no'),
     ('workflow_dispatch',1,'true','no'),('push',0,'true','no'),
     ('workflow_dispatch',10,'false','yes'),('workflow_dispatch',121,'true','yes')]:
    out.write_text('')
    env=dict(GITHUB_OUTPUT=str(out),GITHUB_STEP_SUMMARY=str(summary),GITHUB_EVENT_NAME=event,MONSTERRA_RECOVERY=recovery)
    with patch.dict(os.environ,env),patch('cadence.published',return_value={'checked':30000-age*60}) as read,patch('cadence.time.time',return_value=30000),patch('cadence.sys.argv',['cadence.py','collect']):
     cadence.main()
     self.assertEqual(read.called,event=='schedule' or recovery=='yes')
     self.assertEqual(out.read_text().strip(),'go='+expected)
if __name__=='__main__':unittest.main()
