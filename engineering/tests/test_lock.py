import unittest,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'tools'))
from bench_analysis import execute
from calibration import artifact,verify
class Locked(unittest.TestCase):
 def test_lock(self):
  def fixture(n):return 'day,card_id,r,g,b\n'+''.join(f'2026-01-0{d},A,{1 if d<3 else 2},1,1\n'*30 for d in range(1,n+1))
  locked=execute(dict(action='lock',readings=fixture(1)))
  data=dict(action='repeat',readings=fixture(3),locked=locked)
  self.assertEqual([r['within_day1_envelope'] for r in execute(data)['results']],[True,True,False])
  data['readings']=fixture(3).replace('A,1','A,2',1)
  with self.assertRaises(ValueError):execute(data)
  with self.assertRaises(ValueError):execute(dict(action='lock',readings=fixture(3)))
 def test_coefficients(self):
  b=artifact(2,1,2,3)
  self.assertEqual(verify(b,2,1),(2,3))
  for args in [(b,1,1),(b,2,0),('ff'+b[2:],2,1),(artifact(2,1,0,0),2,1)]:
   with self.assertRaises(ValueError):verify(*args)
