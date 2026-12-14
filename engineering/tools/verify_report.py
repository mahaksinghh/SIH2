"""Summarize a completed regression log without granting release."""
import argparse, hashlib, json, pathlib, re
p=argparse.ArgumentParser()
p.add_argument('log',type=pathlib.Path)
p.add_argument('revision')
p.add_argument('--exit-code',required=True,type=int)
a=p.parse_args()
data=a.log.read_bytes()
text=data.decode(errors='replace')
markers={'kit_protocol':'19 Tests 0 Failures','kit_safety':'5 Tests 0 Failures','production_audit':'found 0 vulnerabilities','authentication':'PASS production browser context','parity':'PASS synthetic C and TypeScript category parity','replay':'PASS recorded CSV replay','firefox':'PASS Firefox browser','network':'PASS network interruption','ble':'PASS T4-02/03/06','history':'PASS T4-04','copy':'PASS T4-05','security':'PASS expired/revoked','calibration':'PASS CSV rejection','capa':'PASS browser problem','reader':'PASS synthetic reader sequence','packet':'90 accepted, 10 corrupt rejected',
'python':r'Ran \d+ tests? in [^\n]+\s+OK','typescript':r'(?:ℹ|#) fail 0','browser':'PASS mobile Chromium',
'chart':'PASS CAPA transition','api':'PASS restart, trace and metadata tampering',
'application':'End-to-end validation passed','unity':r'native\s+test_protocol\s+PASSED','build':'built in ','cross_compile':r'esp32dev\s+SUCCESS'}
found={k:bool(re.search(v,text)) for k,v in markers.items()}
ok=all(found.values()) and a.exit_code==0
print(json.dumps(dict(revision=a.revision,sha256=hashlib.sha256(data).hexdigest(),
 markers=found,process_exit=a.exit_code,regression='PASS' if ok else 'FAIL',
 physical='NOT RUN',release='BLOCKED'),indent=2))
raise SystemExit(0 if ok else 1)
