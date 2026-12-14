import unittest, tempfile, pathlib, csv, json, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from calibration import run
from repeatability import analyze
class AnalysisTests(unittest.TestCase):
 def test_calibration_and_leakage(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d); split=p/"split.csv"; readings=p/"read.csv"
   with split.open("w",newline="") as f:
    w=csv.writer(f);w.writerow(["analyte","level_id","set"])
    for a in ("glucose","cholesterol","triglycerides"):
     for i in range(3):w.writerow([a,str(i),"fit" if i<2 else "validate"])
   with readings.open("w",newline="") as f:
    w=csv.writer(f);w.writerow(["analyte","lot","level_id","set","reading_id","known_mgdl","raw"])
    for a in ("glucose","cholesterol","triglycerides"):
     for lot in ("A","B"):
      for i,y in enumerate((50,100,150)):
       for n in range(2):w.writerow([a,lot,str(i),"fit" if i<2 else "validate",f"{lot}{i}{n}",y,y/2])
   run(readings,split,p/"result.json")
   r=json.loads((p/"result.json").read_text())["results"]
   for a in r:
    self.assertAlmostEqual(r[a]["slope"],2)
    for level in r[a]["levels"]:self.assertAlmostEqual(level["bias_pct"],0);self.assertAlmostEqual(level["cv_pct"],0)
   original=split.read_text()
   split.write_text(original+"glucose,extra,fit\n")
   with self.assertRaises(ValueError):run(readings,split,p/"missing.json")
   split.write_text(original)
   text=readings.read_text().replace(",150,75.0",",100,50.0");readings.write_text(text)
   with self.assertRaises(ValueError):run(readings,split,p/"bad.json")
 def test_repeatability(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d)/"reads.csv"
   with p.open("w",newline="") as f:
    w=csv.writer(f);w.writerow(["day","card_id","r","g","b"])
    for day in range(1,4):
     for i in range(30):w.writerow([f"2026-01-0{day}","A",100+i%2+(10 if day==3 else 0),100,100])
   r=analyze(p);self.assertTrue(r[1]["within_day1_envelope"]);self.assertFalse(r[2]["within_day1_envelope"])
if __name__=="__main__":unittest.main()
