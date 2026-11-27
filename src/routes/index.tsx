import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, LockKeyhole } from "lucide-react";

import { ServiceArt } from "@/components/ui/ServiceArt";
import { SiteLayout } from "@/components/site/SiteLayout";
import { HelpChat } from "@/components/site/HelpChat";
import { HindiHelp } from "@/components/site/HindiHelp";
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
        content: "Help with construction, workers, accounts and business — all in one place.",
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
    <svg viewBox="-20 -10 440 420" className="mx-auto w-full max-w-md" role="img" aria-label="Our services arranged in a full circle around Integra360">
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
    title: "Tell us what you need",
    text: "We first listen to your needs, work location and budget.",
  },
  {
    step: "02",
    title: "Find the right help",
    text: "We look at the work, cost, manpower and contract requirements together.",
  },
  {
    step: "03",
    title: "Agree on the next steps",
    text: "We record what is agreed, so you know what to do next.",
  },
];

function Index() {
  return (
    <SiteLayout>
      <section className="bg-blueprint border-b border-border/70">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="eyebrow">Integra360 · Business and work support</p>
            <h1 className="mt-5 font-display text-[2.65rem] leading-[1.04] sm:text-6xl lg:text-7xl">
              Your work. Your business. <span className="italic text-primary">Our support.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Need workers, help with construction, tenders, accounts or contracts? Tell us what you need. We also offer free calculators and practical training.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="shadow-glow">
                <Link to="/services">
                  Find help <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#free-tools">Try free tools</a>
              </Button>
            </div>
          </div>
          <div className="grid gap-3 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-6"><p className="eyebrow">Start here</p>{([{title:"I need workers or construction help",body:"Tell us the work site, type of work and number of workers.",href:"/contact#physical-services",art:"civil"},{title:"I need help with my business",body:"Explore accounts, contracts, manpower and engineering.",href:"/services",art:"customers"},{title:"I want to learn and calculate",body:"Try free calculators and practical learning.",href:"#free-tools",art:"tools"}] as const).map(x=><a key={x.title} href={x.href} className="visual-link flex min-h-24 items-center gap-3 rounded-2xl border border-border bg-background/60 p-3 sm:p-4"><ServiceArt kind={x.art} className="size-14 sm:size-16"/><span className="min-w-0 flex-1"><span className="block font-semibold">{x.title}</span><span className="mt-1 block text-sm text-muted-foreground">{x.body}</span></span><ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-primary"/></a>)}</div>
        </div>
      </section>

      <section id="ask-integra360" className="scroll-mt-24 mx-auto max-w-6xl px-5 py-8"><HelpChat /></section>
      <HindiHelp />
      <section className="mx-auto max-w-6xl px-5 py-20" aria-labelledby="divisions-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Our services</p>
            <h2 id="divisions-heading" className="mt-3 font-display text-4xl md:text-5xl">
              How can we help you?
            </h2>
          </div>
          <Link to="/services" className="text-sm text-primary underline-offset-4 hover:underline">
            See all services
          </Link>
        </div>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DIVISIONS.map((d) => (
            <li key={d.slug} className="min-w-0">
              <Link
                to="/services/$slug"
                params={{ slug: d.slug }}
                className="visual-link group flex h-full flex-col rounded-2xl border border-border bg-card p-5 sm:p-6"
              >
                <ServiceArt kind={d.slug} className="size-20"/>
                <span className="mt-4 flex items-start justify-between gap-2 font-semibold text-xl leading-snug">
                  {d.name}
                  <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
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
            Three simple steps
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
            <h2 className="mt-3 font-display text-4xl">A private work area for our partners</h2>
            <p className="mt-4 text-muted-foreground">
              Approved partners can manage tenders and business work in a private area. Private business records are not shown on this public site.
            </p>
          </div>
          <div className="flex flex-col items-start justify-center gap-3 md:items-end">
            <Button asChild variant="outline" size="lg">
              <Link to="/auth">
                <LockKeyhole /> Owner / partner login
              </Link>
            </Button>
            <p className="text-sm text-muted-foreground">Access is by invitation only.</p>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
