import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { DIVISIONS } from "@/lib/divisions";

export const Route = createFileRoute("/services/")({
  head: () => ({
    links: [{ rel: "canonical", href: publicCanonical("/services") }],
    meta: [
      { title: "Divisions | Integra360 Consulting & Intelligence" },
      {
        name: "description",
        content: "The six Integra360 divisions: Civil, Finance, HR, Legal, AI and Academy.",
      },
      { property: "og:title", content: "Integra360 divisions" },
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
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Divisions"
        title="Six divisions, one team"
        intro="Each division can be engaged on its own. Most work draws on more than one."
      />
      <section className="mx-auto max-w-6xl px-5 py-16">
        <ul className="divide-y divide-border border-y border-border">
          {DIVISIONS.map((d, i) => (
            <li key={d.slug}>
              <Link
                to="/services/$slug"
                params={{ slug: d.slug }}
                className="group grid gap-3 py-8 transition-colors hover:bg-card/60 md:grid-cols-[5rem_14rem_1fr_auto] md:items-baseline md:px-4"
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
