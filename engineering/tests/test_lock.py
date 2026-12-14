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
 def test_lot_errors_and_metrics(self):
  root=pathlib.Path(__file__).resolve().parents[2]/'public/engineering'
  raw=(root/'synthetic-readings.csv').read_text()
  data=dict(action='calibration',version=3,fitLot='A',readings=raw,split=(root/'synthetic-split.csv').read_text())
  r=execute(data)
  for name,curve in r['results'].items():
   self.assertEqual((curve['fit_count'],curve['validation_count']),(4,4))
   self.assertEqual(curve['points'][-1]['residual'],2)
   self.assertAlmostEqual(curve['levels'][-1]['bias_pct'],100*2/150)
   self.assertEqual(curve['levels'][-1]['cv_pct'],0)
  self.assertEqual(r['results']['glucose']['glucose_by_lot'][-1]['fraction'],1)
  for bad in [raw.replace('A501','A500'),raw.replace(',25\n',',NaN\n'),'\n'.join(raw.splitlines()[:-1]),raw.replace('lot,','invalid,')]:
   with self.assertRaises(ValueError):execute({**data,'readings':bad})
 def test_nonzero_sample_cv(self):
  root=pathlib.Path(__file__).resolve().parents[2]/'public/engineering'
  raw=(root/'synthetic-readings.csv').read_text().replace('A1500,150,75','A1500,150,70').replace('A1501,150,75','A1501,150,80')
  report=execute(dict(action='calibration',version=1,fitLot='A',readings=raw,split=(root/'synthetic-split.csv').read_text()))
  for a in ['cholesterol','triglycerides']:
   level=report['results'][a]['levels'][0]
   self.assertAlmostEqual(level['cv_pct'],100*200**.5/150)
   self.assertFalse(level['lipid_target_met'])
