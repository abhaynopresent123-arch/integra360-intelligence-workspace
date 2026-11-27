// Local, deterministic estimates. No network requests or personal information.
export function estimate(kind: "civil"|"hr"|"finance", a:number,b:number,c:number){
 if(![a,b,c].every(n=>Number.isFinite(n)&&n>=0&&n<=1e9))throw new Error("Enter nonnegative numbers up to 1 billion.");
 if(kind==="civil"){if(a<=0||b<=0||c<=0)throw new Error("All dimensions must be positive.");return a*b*c;}
 if(kind==="hr")return a*b*c;
 if(b>=a) return a-b-c;
 return a-b-c;
}
