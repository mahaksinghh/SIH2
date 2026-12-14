"""Provisional linear bench fit, never a clinical accuracy claim."""
import csv,math,statistics as s,json,argparse,collections,hashlib,pathlib
def run(path,split_path,output):
 with open(path,newline="") as f: rows=list(csv.DictReader(f))
 with open(split_path,newline="") as f: split=list(csv.DictReader(f))
 assignment={}
 for r in split:
  key=(r["analyte"],r["level_id"])
  if not key[1].strip() or key[0] not in ("glucose","cholesterol","triglycerides") or key in assignment or r["set"] not in ("fit","validate"):raise ValueError("Invalid or duplicate split")
  assignment[key]=r["set"]
 groups=collections.defaultdict(list)
 for r in rows:
  a=r["analyte"];level=r["level_id"]
  if a not in ("glucose","cholesterol","triglycerides") or (a,level) not in assignment or r["set"]!=assignment[a,level]:raise ValueError("Split mismatch")
  x=float(r["raw"]);y=float(r["known_mgdl"])
  if not math.isfinite(x) or not math.isfinite(y) or x<0 or y<=0:raise ValueError("Invalid measurement")
  if not r["lot"] or not r["reading_id"]:raise ValueError("Missing identity")
  groups[a].append((r["lot"],level,r["set"],x,y,r["reading_id"]))
 report={}
 for a in ("glucose","cholesterol","triglycerides"):
  g=groups[a]
  if len({r[5] for r in g})!=len(g):raise ValueError("Duplicate reading")
  for level in {r[1] for r in g}:
   if len({r[4] for r in g if r[1]==level})!=1:raise ValueError("Inconsistent known level")
  lots=sorted({r[0] for r in g})
  if len(lots)!=2:raise ValueError("Exactly two strip lots required")
  fit=[r for r in g if r[2]=="fit" and r[0]==lots[0]]
  if {r[1] for r in fit}!={k[1] for k,v in assignment.items() if k[0]==a and v=="fit"}:raise ValueError("Missing fitting levels")
  validation=[r for r in g if r[2]=="validate"]
  if len({r[1] for r in fit})<2 or len({r[4] for r in fit})<2 or len({r[3] for r in fit})<2:raise ValueError("Insufficient distinct fitting levels")
  if {r[4] for r in fit}&{r[4] for r in validation}:raise ValueError("Concentration leakage")
  slope,intercept=s.linear_regression([r[3] for r in fit],[r[4] for r in fit])
  if not math.isfinite(slope) or slope==0:raise ValueError("Invalid curve")
  out=[];all_glucose=[]
  for lot in lots:
   levels={r[1] for r in validation if r[0]==lot}
   expected={k[1] for k,v in assignment.items() if k[0]==a and v=="validate"}
   if not expected or levels!=expected:raise ValueError("Missing validation levels")
   lot_hits=[]
   for level in sorted(levels):
    rr=[r for r in validation if r[0]==lot and r[1]==level]
    if len(rr)<2:raise ValueError("At least two replicates required")
    y=rr[0][4];pred=[intercept+slope*r[3] for r in rr];m=s.mean(pred)
    if m<=0 or any(v<=0 or not math.isfinite(v) for v in pred):raise ValueError("Nonpositive/invalid prediction")
    bias=100*(m-y)/y;cv=100*s.stdev(pred)/m
    lim=3 if a=="cholesterol" else 5
    hits=[abs(v-y)<=(15 if y<100 else .15*y) for v in pred]
    lot_hits.extend(hits)
    out.append(dict(lot=lot,level=level,n=len(rr),bias_pct=bias,cv_pct=cv,within_glucose_target=sum(hits) if a=="glucose" else None,lipid_target_met=(abs(bias)<=lim and cv<=lim) if a!="glucose" else None,bias_gap_pct=max(0,abs(bias)-lim) if a!="glucose" else None,cv_gap_pct=max(0,cv-lim) if a!="glucose" else None))
   all_glucose.append(dict(lot=lot,fraction=sum(lot_hits)/len(lot_hits),gap=max(0,.95-sum(lot_hits)/len(lot_hits))))
  report[a]=dict(intercept=intercept,slope=slope,fit_lot=lots[0],levels=out,glucose_by_lot=all_glucose if a=="glucose" else None)
 result=dict(status="ANALYSIS ONLY - requires approved split, curve and review",raw_sha256=hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest(),split_sha256=hashlib.sha256(pathlib.Path(split_path).read_bytes()).hexdigest(),results=report)
 with open(output,"x") as f:json.dump(result,f,indent=2,allow_nan=False)
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("readings");p.add_argument("split");p.add_argument("output");a=p.parse_args();run(a.readings,a.split,a.output)
