// Public service descriptions are proposed scope, not claims about credentials or past work.
export interface Division {
  slug: "civil" | "finance" | "hr" | "legal" | "ai" | "academy";
  name: string;
  short: string;
  summary: string;
  focus: string[];
  outcomes: string[];
}
export const DIVISIONS: Division[] = [
 {slug:"civil",name:"Construction & Civil Works",short:"Tenders, estimates and site work",summary:"Help for contractors and project owners, from finding suitable tenders to planning and tracking construction work.",focus:["Find suitable tenders and decide whether to bid","Check required experience, licences and financial eligibility","Prepare a bill of quantities (BOQ), bid plan and document checklist","Track work quantities, time and costs"],outcomes:["Understand the requirements before bidding","Keep track of documents, work and deadlines"]},
 {slug:"finance",name:"Accounts & Finance",short:"Budget, bills and money planning",summary:"Plan your business expenses, estimate work costs and keep track of money coming in and going out.",focus:["Prepare budgets and cash-flow plans","Estimate tender costs and profit margins","Prepare business reports from your records","Review bills, amounts due and payment approvals"],outcomes:["Understand your income and expenses","Spot possible cash shortages early"]},
 {slug:"hr",name:"Manpower & HR",short:"Workers, staff, attendance and wages",summary:"Plan how many workers and staff you need, define their work and maintain clear employment records.",focus:["Define jobs, duties and staffing needs","Prepare HR policies and employee handbooks","Plan recruitment and joining formalities","Plan manpower for projects and review attendance and wages"],outcomes:["Clear duties for workers and staff","Better organised employment records"]},
 {slug:"legal",name:"Contracts & Legal Support",short:"Agreements, work orders and compliance",summary:"Understand contract terms, responsibilities and required records before agreeing to work. Formal legal advice is provided only by qualified professionals.",focus:["Arrange contract review and track responsibilities","Check tender conditions and possible risks","Prepare compliance checklists and registers","Keep records to help avoid disputes"],outcomes:["Understand obligations before signing","Maintain records for future review"]},
 {slug:"ai",name:"AI & Digital Tools",short:"Simpler office work with technology",summary:"Find practical ways to use artificial intelligence (AI) and digital tools to reduce repetitive office work. Public live AI chat is not open yet.",focus:["Find suitable tasks for AI tools","Organise records for reporting and analysis","Plan automated steps with human review","Protect private data and control access"],outcomes:["Use AI where it can save time","Keep people in charge and private data protected"]},
 {slug:"academy",name:"Training & Learning",short:"Practical skills for work and business",summary:"Learn useful skills for everyday work through practical training suited to your needs.",focus:["Learn how to read tenders and prepare bids","Understand basic finance for business and site teams","Learn to work with data and AI tools","Discuss training suited to your team's work"],outcomes:["Apply learning to everyday tasks","Help teams work together more clearly"]},
];
export const DIVISION_SLUGS = DIVISIONS.map((d) => d.slug);
export function getDivision(slug: string): Division | undefined {
  return DIVISIONS.find((d) => d.slug === slug);
}
