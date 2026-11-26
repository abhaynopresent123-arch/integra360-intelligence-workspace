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
