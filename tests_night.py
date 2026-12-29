import unittest
from cadence import decision,due
class Schedule(unittest.TestCase):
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
if __name__=='__main__':unittest.main()
