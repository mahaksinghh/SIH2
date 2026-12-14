import csv,statistics as s,collections,math,argparse,json,datetime
def analyze(path):
 groups=collections.defaultdict(list)
 with open(path,newline="") as f: rows=list(csv.DictReader(f))
 for r in rows:
  d=datetime.date.fromisoformat(r["day"]);v=[float(r[k]) for k in ("r","g","b")]
  if not r["card_id"] or not all(math.isfinite(x) and x>=0 for x in v):raise ValueError("Invalid sample")
  groups[r["card_id"],d].append(v)
 report=[]
 for card in sorted({k[0] for k in groups}):
  days=sorted(d for c,d in groups if c==card)
  if len(days)!=3 or any(len(groups[card,d])!=30 for d in days):raise ValueError("Require three days of 30 reads per card")
  base=list(zip(*groups[card,days[0]]))
  bounds=[(min(x),max(x)) for x in base]
  for d in days:
   channels=list(zip(*groups[card,d]))
   report.append(dict(card=card,day=str(d),means=[s.mean(x) for x in channels],spread=[max(x)-min(x) for x in channels],day1_bounds=bounds,within_day1_envelope=all(min(x)>=lo and max(x)<=hi for x,(lo,hi) in zip(channels,bounds))))
 if not report:raise ValueError("No evidence")
 return report
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("readings");a=p.parse_args();print(json.dumps(dict(status="PROPOSED envelope only; approve and lock day-one limit before subsequent days",results=analyze(a.readings)),indent=2))
