"""JSON bridge. CSV inputs only, no user-provided paths."""
import csv, datetime, hashlib, json, math, pathlib, sys, tempfile
from calibration import run
from repeatability import analyze

def digest(rows):
    return hashlib.sha256(json.dumps(sorted(rows),separators=(',',':')).encode()).hexdigest()

def limits(rows):
    values=[]
    for r in rows:
        day=datetime.date.fromisoformat(r['day'])
        rgb=tuple(float(r[c]) for c in 'rgb')
        if not r['card_id'].strip() or not all(math.isfinite(x) and x>=0 for x in rgb):
            raise ValueError('invalid sample')
        values.append((day.isoformat(),r['card_id'],*rgb))
    first=min(v[0] for v in values)
    baseline=[v for v in values if v[0]==first]
    bounds={}
    for card in sorted(set(v[1] for v in values)):
        group=[v[2:] for v in baseline if v[1]==card]
        if len(group)!=30:raise ValueError('30 samples per card required')
        bounds[card]=[[min(c),max(c)] for c in zip(*group)]
    return dict(day=first,sha256=digest(baseline),bounds=bounds)

def execute(data):
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp)
        raw=root/'readings.csv'
        raw.write_text(data['readings'])
        if data['action']=='calibration':
            split=root/'split.csv'
            split.write_text(data['split'])
            run(raw,split,root/'report',data['version'],data['fitLot'])
            return json.loads((root/'report').read_text())
        with raw.open(newline='') as f:rows=list(csv.DictReader(f))
        result=limits(rows)
        if data['action']=='lock':
            if len({r['day'] for r in rows})!=1:raise ValueError('Only day one may be locked')
            return result
        if result!=data['locked']:raise ValueError('Day one differs from lock')
        if len({r['day'] for r in rows})!=3:raise ValueError('Require three shared days')
        return dict(results=analyze(raw),lock=result)
if __name__=='__main__':
    print(json.dumps(execute(json.load(sys.stdin)),allow_nan=False))
