export const PUBLIC_ORIGIN = "https://integra360-independent.abhaynopresent123.workers.dev";
export const PUBLIC_PATHS = ["/","/about","/contact","/services","/services/civil","/services/finance","/services/hr","/services/legal","/services/ai","/services/academy"] as const;
export function publicCanonical(path: string) {
 if (!(PUBLIC_PATHS as readonly string[]).includes(path)) throw new Error("Not an indexable public route");
 return PUBLIC_ORIGIN + path;
}
