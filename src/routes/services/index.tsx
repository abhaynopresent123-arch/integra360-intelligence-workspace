import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { ServiceArt } from "@/components/ui/ServiceArt";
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
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((d) => (
            <li key={d.slug}>
              <Link
                to="/services/$slug"
                params={{ slug: d.slug }}
                className="visual-link group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6"
              >
                <ServiceArt kind={d.slug} className="size-20"/>
                <span className="text-xl font-semibold group-hover:text-primary">{d.name}</span>
                <span className="text-muted-foreground">{d.summary}</span>
                <span className="mt-auto flex items-center gap-2 pt-3 text-sm font-medium text-primary">See details <ArrowRight className="size-4" aria-hidden="true"/></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </SiteLayout>
  );
}
