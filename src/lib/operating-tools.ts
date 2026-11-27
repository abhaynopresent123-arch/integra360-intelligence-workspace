export const roundMoney=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function validNumber(s:string,max=1e9){return /^(?:\d{1,10})(?:\.\d{1,4})?$/.test(s.trim())&&Number(s)<=max;}
export function quote(quantity:number,rate:number,markup:number,tax:number){
 if(![quantity,rate,markup,tax].every(Number.isFinite)||quantity<=0||rate<0||quantity>1e9||rate>1e9||markup<0||markup>100||tax<0||tax>100)return null;
 const cost=roundMoney(quantity*rate),net=roundMoney(cost*(1+markup/100)),taxAmount=roundMoney(net*tax/100);
 if(!Number.isSafeInteger(Math.round((net+taxAmount)*100)))return null;
 return {cost,net,taxAmount,total:roundMoney(net+taxAmount)};
}
export function progress(plan:number,actual:number,target:number){
 if(![plan,actual,target].every(Number.isFinite)||plan<0||actual<0||target<=0||plan>target)return null;
 return {plannedPercent:roundMoney(plan/target*100),actualPercent:roundMoney(actual/target*100),variance:roundMoney(actual-plan),remaining:roundMoney(Math.max(0,target-actual))};
}
export function payroll(scheduled:number,paid:number,basic:number,allowance:number,deductions:number){
 if(![scheduled,paid,basic,allowance,deductions].every(Number.isFinite)||scheduled<=0||scheduled>31||paid<0||paid>scheduled||basic<0||allowance<0||deductions<0)return null;
 const earned=roundMoney(basic*paid/scheduled),gross=roundMoney(earned+allowance),net=roundMoney(gross-deductions);
 if(net<0)return null;return {earned,gross,net};
}
export function cashflow(opening:number,receipts:number,payments:number,reserve:number){
 if(![opening,receipts,payments,reserve].every(Number.isFinite)||receipts<0||payments<0||reserve<0)return null;
 const closing=roundMoney(opening+receipts-payments);return {closing,netMovement:roundMoney(receipts-payments),reserveGap:roundMoney(Math.max(0,reserve-closing))};
}
