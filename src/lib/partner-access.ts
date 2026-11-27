export type Grant={tool:string;action:string;project_id:string|null};
export function allowed(grants:readonly Grant[],tool:string,action:string,projectId:string|null=null){
 return grants.some(g=>g.tool===tool&&g.action===action&&(g.project_id===null||g.project_id===projectId));
}
export function anyScope(grants:readonly Grant[],tool:string,action:string){
 return grants.some(g=>g.tool===tool&&g.action===action);
}
