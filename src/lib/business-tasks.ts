export const TASK_DEPARTMENTS={engineering:"Civil & engineering",hr:"HR & manpower",legal:"Legal & compliance",finance:"Finance & accounts",procurement:"Procurement",customer_service:"Customer service",marketing:"Marketing",academy:"Academy"} as const;
export type TaskDepartment=keyof typeof TASK_DEPARTMENTS;
export const TASK_STATES=["draft","submitted","changes_requested","approved","completed","cancelled"] as const;
export type TaskState=typeof TASK_STATES[number];
export const TASK_LABELS:Record<TaskState,string>={draft:"Draft",submitted:"Awaiting approval",changes_requested:"Changes requested",approved:"Approved for manual execution",completed:"Completed manually",cancelled:"Cancelled"};
export const NEXT_STATES:Record<TaskState,readonly TaskState[]>={draft:["submitted","cancelled"],submitted:["approved","changes_requested","cancelled"],changes_requested:["draft","cancelled"],approved:["completed","cancelled"],completed:[],cancelled:[]};
export const NEEDS_NOTE:readonly TaskState[]=["approved","changes_requested","cancelled","completed"];
export function canTransition(from:TaskState,to:TaskState,note:string,previousNote:string){return NEXT_STATES[from].includes(to)&&(!NEEDS_NOTE.includes(to)||(note.trim().length>0&&note.trim()!==previousNote&&note.length<=2000));}
export function validTaskDraft(title:string,description:string,reference:string){return title.trim().length>0&&title.trim().length<=200&&description.length<=6000&&reference.length<=500;}
export function isTaskState(value:string):value is TaskState{return (TASK_STATES as readonly string[]).includes(value);}
