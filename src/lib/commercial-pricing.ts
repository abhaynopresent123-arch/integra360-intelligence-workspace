export function parseDraftPrice(value:string):number|null {
 const v=value.trim();
 if(!v)return null;
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(v))throw new Error("Enter an INR price with up to two decimal places.");
 const [whole="0",fraction=""]=v.split(".");
 const minor=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(minor)||minor<100||minor>100000000)throw new Error("Draft price must be between ₹1 and ₹10,00,000.");
 return minor;
}
export function draftPriceText(minor:number|null){return minor===null?"":(minor/100).toFixed(2);}

export function parseDocumentCost(value:string):number|null {
 const v=value.trim();if(!v)return null;
 if(!/^\d{1,6}(\.\d{1,2})?$/.test(v))throw new Error("Enter actual allocated cost in INR, to two decimals.");
 const [whole="0",fraction=""]=v.split(".");
 const n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(n<1||n>90909090)throw new Error("Cost outside supported range.");
 return n;
}
export function documentPrice(cost:number|null):number|null{
 if(cost===null)return null;
 if(!Number.isInteger(cost)||cost<1||cost>90909090)throw new Error("Invalid cost");
 return Math.ceil(cost*110/100);
}
