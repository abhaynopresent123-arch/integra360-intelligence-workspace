import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, LockKeyhole } from "lucide-react";

import { SiteLayout } from "@/components/site/SiteLayout";
import { PublicTools } from "@/components/site/PublicTools";
import { Button } from "@/components/ui/button";
import { DIVISIONS } from "@/lib/divisions";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "canonical", href: publicCanonical("/") }],
    meta: [
      { title: "Integra360 | Construction, Manpower & Business Consultancy" },
      {
        name: "description",
        content:
          "Integra360 by Ranjeet Consultancy provides an enquiry platform for construction, infrastructure, manpower, HR, finance and contract support in India.",
      },
      { property: "og:title", content: "Integra360 Consulting & Intelligence" },
      {
        property: "og:description",
        content: "Integrated Expertise. Infinite Possibilities. Six divisions, one consultancy.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: publicCanonical("/") },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

/* Retained original brand illustration for later design review. */
export function Orbit() {
  const nodes = DIVISIONS.map((d, i) => {
    const angle = ((-90 + i * 60) * Math.PI) / 180;
    return {
      name: d.name,
      x: Number((200 + 150 * Math.cos(angle)).toFixed(1)),
      y: Number((200 + 150 * Math.sin(angle)).toFixed(1)),
      lx: Number((200 + 186 * Math.cos(angle)).toFixed(1)),
      ly: Number((200 + 186 * Math.sin(angle)).toFixed(1)),
    };
  });
  return (
    <svg viewBox="-20 -10 440 420" className="mx-auto w-full max-w-md" role="img" aria-label="Six divisions arranged in a full circle around Integra360">
      <circle cx="200" cy="200" r="150" className="fill-none stroke-border" strokeWidth="1" />
      <circle cx="200" cy="200" r="104" className="animate-orbit fill-none stroke-primary/40" strokeWidth="1" strokeDasharray="2 10" />
      <circle cx="200" cy="200" r="58" className="fill-primary/10 stroke-primary/50" strokeWidth="1" />
      <text x="200" y="197" textAnchor="middle" className="fill-foreground font-display text-[30px]">
        360
      </text>
      <text x="200" y="216" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px] uppercase tracking-[0.2em]">
        Integrated
      </text>
      {nodes.map((n) => (
        <g key={n.name}>
          <line x1="200" y1="200" x2={n.x} y2={n.y} className="stroke-border/60" strokeWidth="1" />
          <circle cx={n.x} cy={n.y} r="6" className="fill-primary" />
          <circle cx={n.x} cy={n.y} r="11" className="fill-none stroke-primary/40" strokeWidth="1" />
          <text x={n.lx} y={n.ly + 4} textAnchor="middle" className="fill-foreground font-mono text-[11px] uppercase tracking-[0.12em]">
            {n.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

const APPROACH = [
  {
    step: "01",
    title: "Understand the decision",
    text: "We start from the decision you need to make and the information you already have.",
  },
  {
    step: "02",
    title: "Bring the right disciplines",
    text: "Engineering, commercial, people and legal questions are handled together rather than in sequence.",
  },
  {
    step: "03",
    title: "Leave a working record",
    text: "Decisions, reasons and next steps are captured so your team can act on them and revisit them.",
  },
];

function Index() {
  return (
    <SiteLayout>
      <section className="bg-blueprint border-b border-border/70">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="eyebrow">Integra360 Consulting &amp; Intelligence</p>
            <h1 className="mt-5 font-display text-[3.2rem] leading-[1.02] sm:text-7xl">
              Practical help for <span className="italic text-primary">people and businesses.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Find construction and manpower support, business consultancy, financial planning, contract support and practical learning — in one place.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="shadow-glow">
                <Link to="/services">
                  Find a service <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#free-tools">Try free tools</a>
              </Button>
            </div>
          </div>
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-5"><p className="eyebrow">Start here</p>{[{title:"I need workers or construction support",body:"Tell us the work location, scope and manpower required.",href:"/contact#physical-services"},{title:"I need help with my business",body:"Explore finance, contracts, HR and engineering services.",href:"/services"},{title:"I want to learn and plan",body:"Try free calculators or explore training support.",href:"#free-tools"}].map(x=><a key={x.title} href={x.href} className="block rounded-lg border border-border p-4 hover:border-primary focus-visible:outline focus-visible:outline-2"><span className="font-semibold">{x.title}</span><span className="mt-1 block text-sm text-muted-foreground">{x.body}</span></a>)}</div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20" aria-labelledby="divisions-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Six divisions</p>
            <h2 id="divisions-heading" className="mt-3 font-display text-4xl md:text-5xl">
              A full circle of expertise
            </h2>
          </div>
          <Link to="/services" className="text-sm text-primary underline-offset-4 hover:underline">
            View all divisions
          </Link>
        </div>
        <ul className="mt-10 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {DIVISIONS.map((d, i) => (
            <li key={d.slug} className="bg-background">
              <Link
                to="/services/$slug"
                params={{ slug: d.slug }}
                className="group flex h-full flex-col p-7 transition-colors hover:bg-card"
              >
                <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                <span className="mt-6 flex items-center justify-between font-display text-3xl">
                  {d.name}
                  <ArrowUpRight className="size-5 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </span>
                <span className="mt-2 text-sm text-muted-foreground">{d.short}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <PublicTools />
      <section className="border-y border-border/70 bg-surface-deep" aria-labelledby="approach-heading">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="eyebrow">How we work</p>
          <h2 id="approach-heading" className="mt-3 font-display text-4xl md:text-5xl">
            Joined-up by design
          </h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {APPROACH.map((a) => (
              <li key={a.step} className="border-t border-primary/40 pt-6">
                <span className="font-mono text-xs text-primary">{a.step}</span>
                <h3 className="mt-3 text-xl font-semibold">{a.title}</h3>
                <p className="mt-2 text-muted-foreground">{a.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12" aria-labelledby="faq"><h2 id="faq" className="font-display text-4xl">Frequently asked questions</h2><div className="mt-6 space-y-3">{[{q:"Do I need an account?",a:"No. Use the free tools and send an enquiry without registration. The private workspace is invitation-only."},{q:"How much does a service cost?",a:"Free tools cost nothing. Consultancy and physical services are scoped and quoted separately before work starts. There is no online checkout yet."},{q:"Can I request services outside India?",a:"You may enquire with your country and work location. Availability, qualifications and local requirements must be assessed before any commitment."},{q:"Can I get a job through Integra360?",a:"You may enquire about manpower and training support. We do not guarantee employment or request recruitment payments through this website."},{q:"Is this professional advice?",a:"Free tools are estimates and general guidance. Engineering, legal and financial decisions require qualified review."}].map(x=><details key={x.q} className="rounded-lg border border-border p-4"><summary className="cursor-pointer font-semibold">{x.q}</summary><p className="mt-2 text-muted-foreground">{x.a}</p></details>)}</div><div className="mt-6 flex flex-wrap gap-3"><Button asChild><Link to="/contact">Request help</Link></Button><Button asChild variant="outline"><a href="tel:+918210650120">Call Integra360</a></Button></div></section>
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-8 rounded-2xl border border-border bg-card p-8 shadow-card md:grid-cols-[1.4fr_1fr] md:p-12">
          <div>
            <p className="eyebrow">Partner workspace</p>
            <h2 className="mt-3 font-display text-4xl">A private workspace for partner organisations</h2>
            <p className="mt-4 text-muted-foreground">
              Partner teams track tender opportunities, eligibility and bid decisions in a private,
              invitation-only workspace. Business data is never shown on this public site.
            </p>
          </div>
          <div className="flex flex-col items-start justify-center gap-3 md:items-end">
            <Button asChild variant="outline" size="lg">
              <Link to="/auth">
                <LockKeyhole /> Partner sign in
              </Link>
            </Button>
            <p className="text-sm text-muted-foreground">Access is by invitation only.</p>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
