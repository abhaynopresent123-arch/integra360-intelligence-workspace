import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { DIVISIONS } from "@/lib/divisions";

export const Route = createFileRoute("/services/")({
  head: () => ({
    links: [{ rel: "canonical", href: publicCanonical("/services") }],
    meta: [
      { title: "Services | Integra360 Consulting & Intelligence" },
      {
        name: "description",
        content: "The six Integra360 services: Civil, Finance, HR, Legal, AI and Academy.",
      },
      { property: "og:title", content: "Integra360 services" },
      {
        property: "og:description",
        content: "Civil, Finance, HR, Legal, AI and Academy: six divisions working as one.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: publicCanonical("/services") },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Services,
});

function Services() {
  const [query,setQuery]=useState("");
  const shown=DIVISIONS.filter(d=>[d.name,d.short,d.summary,...d.focus].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Our services"
        title="What help do you need?"
        intro="Whether you are an individual, contractor, company or government office, tell us what help you need. We will discuss the work before making any commitment."
      />
      <section className="mx-auto max-w-6xl px-5 py-16">
        <label className="block max-w-xl font-medium">Search services<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try manpower, tender, payroll or contract" className="field mt-2 w-full"/></label><p className="my-4 text-sm text-muted-foreground" aria-live="polite">{shown.length} matching services</p>{shown.length===0&&<p className="mb-4">No match. <Link to="/contact" className="text-primary underline">Tell us what you need</Link> or clear your search.</p>}
        <ul className="divide-y divide-border border-y border-border">
          {shown.map((d, i) => (
            <li key={d.slug}>
              <Link
                to="/services/$slug"
                params={{ slug: d.slug }}
                className="group grid gap-3 py-8 transition-colors hover:bg-card/60 md:grid-cols-[3rem_18rem_1fr_auto] md:items-baseline md:px-4"
              >
                <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                <span className="font-display text-4xl group-hover:text-primary">{d.name}</span>
                <span className="text-muted-foreground">{d.summary}</span>
                <ArrowRight className="hidden size-5 self-center text-muted-foreground group-hover:text-primary md:block" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </SiteLayout>
  );
}
