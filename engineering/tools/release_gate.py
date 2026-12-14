"""Fail-closed report. Human release authorization not implemented."""
import pathlib,json,csv,hashlib
root=pathlib.Path(__file__).resolve().parents[1]; evidence=root/"evidence"
mapping=json.loads((evidence/"traceability.json").read_text())
config=json.loads((evidence/"configuration.json").read_text())
rows=list(csv.DictReader((evidence/"test_runs.csv").open()))
problems=list(csv.DictReader((evidence/"problems.csv").open()))
required=set().union(*map(set,mapping.values()),{"T4-07"})
missing=[]
for t in sorted(required):
 matches=[r for r in rows if r["test_id"]==t and r["result"]=="PASS" and r["environment"]==("USABILITY" if t=="T4-07" else "PHYSICAL") and r["reviewer"] and r["tester"] and r["reviewer"]!=r["tester"]]
 if not matches:missing.append(t)
print(json.dumps(dict(release="BLOCKED",missing_physical_or_reviewed_evidence=missing,configuration=config["status"],open_problems=[r["problem_id"] for r in problems if r["status"]!="CLOSED"],reason="Offline inventory only. Use revision trace, independent provenance, approved configuration and authorized review."),indent=2))
raise SystemExit(1)
