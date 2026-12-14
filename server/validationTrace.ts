import {riskControls} from '../src/hardware/riskControls';
export const mapping:Record<string,string[]> = {
  "SR-01": [
    "T1-02"
  ],
  "SR-02": [
    "T1-01"
  ],
  "SR-03": [
    "T1-03",
    "T1-04",
    "T4-06"
  ],
  "SR-04": [
    "T3-11"
  ],
  "SR-05": [
    "T1-06",
    "L2"
  ],
  "SR-06": [
    "T3-12",
    "T4-01"
  ],
  "SR-07": [
    "T3-01",
    "T3-02",
    "T3-03",
    "T3-04",
    "T3-05",
    "T3-06"
  ],
  "SR-08": [
    "T3-07",
    "T3-08",
    "T3-09",
    "T3-10"
  ],
  "SR-09": [
    "T3-01",
    "T3-02",
    "T3-03",
    "T3-04",
    "T3-05",
    "T3-06",
    "T3-07",
    "T3-08",
    "T3-09",
    "T3-14"
  ],
  "SR-10": [
    "T3-13",
    "T4-05"
  ],
  "SR-11": [
    "T4-02",
    "T4-05"
  ],
  "SR-12": [
    "T1-05",
    "T4-03",
    "T4-04"
  ],
  "SR-13": [
    "T1-07"
  ]
};
export function requiredEnvironments(t:string):string[]{return t.startsWith('T3-')||['T1-05','T1-06'].includes(t)?['NATIVE','ESP32']:t==='T4-07'?['USABILITY']:['PHYSICAL'];}
export function assessTrace(records:any[],reviews:any[],problems:any[],closures:any[],revision:{commit:string;firmware:string;calibration:string}){
 const relevant=records.filter(r=>r.commit===revision.commit&&r.firmware===revision.firmware&&r.calibration===revision.calibration);
 const accepted=(r:any)=>r.integrity===true&&r.result==='PASS'&&reviews.some(v=>v.evidenceId===r.id&&v.sha256===r.sha256&&v.reviewer!==r.tester&&v.decision==='ACCEPT')&&!reviews.some(v=>v.evidenceId===r.id&&v.decision==='REJECT');
 const tests=[...new Set([...Object.values(mapping).flat(),'T4-07'])].sort().map(testId=>({testId,missing:requiredEnvironments(testId).filter(env=>!relevant.some(r=>r.testId===testId&&r.environment===env&&accepted(r))),unresolvedFailure:relevant.some(r=>r.testId===testId&&r.result==='FAIL'&&!relevant.some(p=>p.testId===testId&&p.environment===r.environment&&p.date>r.date&&accepted(p)))}));
 const requirements=Object.entries(mapping).map(([id,ids])=>({id,tests:ids,controls:riskControls.filter(r=>r.sr===id),problems:problems.filter(p=>p.requirement===id).map(p=>p.id),complete:ids.every(t=>tests.some(x=>x.testId===t&&!x.missing.length&&!x.unresolvedFailure))}));
 const openProblems=problems.filter(p=>!closures.some(c=>p.state==='Closed'&&c.id===p.history.at(-1)?.id&&c.problemId===p.id&&c.actor!==p.actor&&relevant.some(r=>r.id===c.evidenceId&&r.testId===p.testId&&r.date>p.date&&r.commit===p.commit&&r.firmware===p.firmware&&r.calibration===p.calibration&&requiredEnvironments(p.testId).includes(r.environment)&&c.actor!==r.tester&&accepted(r)&&!relevant.some(f=>f.testId===r.testId&&f.environment===r.environment&&f.result==='FAIL'&&f.date>=r.date))));
 const softwareMissing=tests.filter(t=>t.testId!=='T4-07'&&!relevant.some(r=>r.testId===t.testId&&r.environment==='NATIVE'&&accepted(r))).map(t=>t.testId);
 const reviewLedger=relevant.map(r=>({id:r.id,test:r.testId,result:r.result,environment:r.environment,integrity:r.integrity,accepted:accepted(r),decisions:reviews.filter(v=>v.evidenceId===r.id)}));
 const software=softwareMissing.length||openProblems.length||tests.some(t=>t.unresolvedFailure)?'BLOCKED':'REVIEW REQUIRED';
 const physical=tests.some(t=>t.missing.some(e=>e!=='NATIVE'))?'BLOCKED':'REVIEW REQUIRED';
 return {revision,tests,requirements,software,physical,softwareMissing,reviewLedger,openProblems:openProblems.map(p=>p.id),evidenceComplete:tests.every(t=>!t.missing.length&&!t.unresolvedFailure)&&!openProblems.length,release:'BLOCKED',reason:'Independent physical provenance, approved configuration and release authorization required'};
}
