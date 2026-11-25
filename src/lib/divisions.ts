// Public division content. Descriptions are draft scope outlines, not claims
// about past work, credentials or clients.
export interface Division {
  slug: "civil" | "finance" | "hr" | "legal" | "ai" | "academy";
  name: string;
  short: string;
  summary: string;
  focus: string[];
  outcomes: string[];
}

export const DIVISIONS: Division[] = [
  {
    slug: "civil",
    name: "Civil",
    short: "Construction and infrastructure advisory",
    summary:
      "Support for contractors and project owners across the tender-to-delivery cycle: finding the right opportunities, preparing a disciplined bid, and keeping delivery under control.",
    focus: [
      "Tender screening and bid / no-bid decision support",
      "Eligibility and pre-qualification review",
      "Bid planning, document coordination and submission checklists",
      "Project controls: scope, schedule and cost tracking",
    ],
    outcomes: [
      "A clear, recorded reason for every bid decision",
      "Fewer missed deadlines and incomplete submissions",
    ],
  },
  {
    slug: "finance",
    name: "Finance",
    short: "Financial planning and commercial control",
    summary:
      "Practical finance support for growing businesses: understanding cash, pricing work properly and presenting numbers that decision-makers can trust.",
    focus: [
      "Budgeting, forecasting and cash-flow planning",
      "Bid costing and margin review",
      "Management reporting and dashboards",
      "Process review for billing, payables and approvals",
    ],
    outcomes: ["Numbers that tie back to source records", "Earlier warning on cash and margin pressure"],
  },
  {
    slug: "hr",
    name: "HR",
    short: "People, policy and workforce planning",
    summary:
      "Help with building the people side of the business: clear roles, fair policies and a workforce plan that matches the project pipeline.",
    focus: [
      "Organisation design and role definitions",
      "HR policies and employee handbooks",
      "Recruitment process and onboarding structure",
      "Workforce planning for project-based teams",
    ],
    outcomes: ["Clear responsibilities across teams", "Consistent, documented people processes"],
  },
  {
    slug: "legal",
    name: "Legal",
    short: "Contract and compliance support",
    summary:
      "Structured support around contracts and compliance obligations, so commercial teams know what they are signing and what they must deliver. Formal legal advice is provided only by appropriately qualified professionals.",
    focus: [
      "Contract review coordination and obligation tracking",
      "Tender condition and risk summaries",
      "Compliance checklists and registers",
      "Dispute-avoidance practices and record keeping",
    ],
    outcomes: ["Obligations visible before signature", "A reliable record when questions arise"],
  },
  {
    slug: "ai",
    name: "AI",
    short: "Responsible AI and data enablement",
    summary:
      "Sensible adoption of AI and data tools inside real business processes: starting from the decision to be improved, not the technology.",
    focus: [
      "Use-case discovery and readiness assessment",
      "Data structuring for reporting and analysis",
      "Workflow automation design with human review",
      "Governance: privacy, access control and auditability",
    ],
    outcomes: ["AI used where it measurably helps", "Controls that keep sensitive data private"],
  },
  {
    slug: "academy",
    name: "Academy",
    short: "Training and capability building",
    summary:
      "Focused learning for teams that need to apply new practices on live work: short, practical and built around the organisation's own processes.",
    focus: [
      "Tendering and bid-management fundamentals",
      "Finance for non-finance managers",
      "Working effectively with data and AI tools",
      "Custom workshops built around your processes",
    ],
    outcomes: ["Skills applied directly to current work", "Shared language across departments"],
  },
];

export const DIVISION_SLUGS = DIVISIONS.map((d) => d.slug);

export function getDivision(slug: string): Division | undefined {
  return DIVISIONS.find((d) => d.slug === slug);
}
