export function mfaScreen(current:string|null,next:string|null):"allow"|"challenge"|"unavailable" {
 if(current==="aal2"&&(next==="aal2"||next==="aal1"))return "allow";
 if(current==="aal1"&&next==="aal2")return "challenge";
 if(current==="aal1"&&next==="aal1")return "allow";
 return "unavailable";
}
export function validTotp(code:string){return /^\d{6}$/.test(code.trim());}
