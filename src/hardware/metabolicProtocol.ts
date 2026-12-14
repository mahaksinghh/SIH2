export type Analyte = 'glucose' | 'cholesterol' | 'triglycerides';
export type Range = 'ok' | 'below' | 'above';
export const disclaimer = 'Screening aid only. Confirm readings with a laboratory test and a doctor. Not for clinical use.';
export function classify(a: Analyte, value: number, hours: number, range: Range = 'ok') {
 if (!['glucose','cholesterol','triglycerides'].includes(a) || !Number.isFinite(hours) || hours < 0 || !Number.isFinite(value) || value < 0 || value > 65535 || !['ok','below','above'].includes(range)) throw new Error('Invalid or missing input');
 if (range !== 'ok') return { value:null, category:range === 'below' ? 'Below range' : 'Above range', advice:'Please consult a doctor.'+(a==='glucose'?' Confirm with a laboratory test.':''), disclaimer };
 const v=Math.round(value);
 let category: string;
 if (a==='glucose') category=hours>=8 ? v<100?'Normal':v<126?'In the range associated with prediabetes':'In the range associated with diabetes' : v<200?'No flag, repeat fasting':'High';
 else if (a==='cholesterol') category=v<200?'Desirable':v<240?'Borderline high':'High';
 else category=hours<9?'Not interpretable, repeat fasting':v<150?'Normal':v<200?'Borderline high':v<500?'High':'Very high';
 const advice=(category==='Normal'||category==='Desirable'?'':'Please consult a doctor. ')+(a==='glucose'?'Confirm with a laboratory test.':'');
 return {value:v,category,advice,disclaimer};
}
