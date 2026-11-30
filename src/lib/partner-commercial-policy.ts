/** Proposed commercial policy: preview only, never a payment, ownership record or authorization check.
 * Paise are nonnegative integers, with separate capital, service profit and AI ledgers.
 */
export const PARTNER_CAPITAL_SHARE_BPS=1500n;
export const PARTNER_SERVICE_PROFIT_SHARE_BPS=1500n;
export const AI_COST_MARKUP_BPS=1000n;
function money(n:bigint){if(typeof n!=="bigint"||n<0n)throw new Error("Nonnegative integer paise required");return n;}
function portion(n:bigint,bps:bigint){return (money(n)*bps+5000n)/10000n;}
export function partnerCommercialPreview(agreedCapitalBase:bigint,eligibleServiceRevenue:bigint,agreedServiceCosts:bigint,allocatedAiCost:bigint){
 const capitalParticipation=portion(agreedCapitalBase,PARTNER_CAPITAL_SHARE_BPS);
 const serviceProfit=money(eligibleServiceRevenue)-money(agreedServiceCosts);
 const serviceProfitShare=portion(serviceProfit>0n?serviceProfit:0n,PARTNER_SERVICE_PROFIT_SHARE_BPS);
 const aiMarkup=portion(allocatedAiCost,AI_COST_MARKUP_BPS);
 return {capitalParticipation,serviceProfit,serviceProfitShare,aiCost:allocatedAiCost,aiMarkup,aiChargeBeforeTax:allocatedAiCost+aiMarkup};
}
export function parseRupees(value:string):bigint{
 const s=value.trim();
 if(!/^\d{1,12}(\.\d{1,2})?$/.test(s))throw new Error("Enter a nonnegative INR amount with at most two decimal places.");
 const [whole="",fraction=""]=s.split(".");
 return BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0"));
}
export function formatPaise(n:bigint):string{
 const sign=n<0n?"−":"";const absolute=n<0n?-n:n;
 return sign+"₹"+(absolute/100n).toLocaleString("en-IN")+"."+(absolute%100n).toString().padStart(2,"0");
}
