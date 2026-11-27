import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LaunchPolicies } from "@/components/site/LaunchPolicies";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    links: [{ rel: "canonical", href: publicCanonical("/about") }],
    meta: [
      { title: "About | Integra360 Consulting & Intelligence" },
      {
        name: "description",
        content:
          "What Integra360 is, how its six divisions work together, and the principles behind its work.",
      },
      { property: "og:title", content: "About Integra360 Consulting & Intelligence" },
      {
        property: "og:description",
        content: "An integrated consultancy across Civil, Finance, HR, Legal, AI and Academy.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: publicCanonical("/about") },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: About,
});

const PRINCIPLES = [
  {
    title: "Integrated, not siloed",
    text: "Most business decisions cross disciplines. We structure our work so that engineering, finance, people and legal views are considered together.",
  },
  {
    title: "Evidence before opinion",
    text: "Recommendations are tied to source documents and recorded data. Where something is an assumption, we say so.",
  },
  {
    title: "AI with a human in charge",
    text: "We use AI to help organise and analyse information. People remain responsible for every decision and every submission.",
  },
  {
    title: "Private by default",
    text: "Partner information stays inside invitation-only workspaces with access limited to the partner's own team.",
  },
];

function About() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="About"
        title="A consultancy built around the whole decision"
        intro="Integra360 Consulting & Intelligence brings six disciplines under one roof: Civil, Finance, HR, Legal, AI and Academy. The aim is simple: fewer hand-offs, clearer decisions."
      />
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="eyebrow">What the name means</p>
          <h2 className="mt-3 font-display text-4xl">Integra. 360.</h2>
          <p className="mt-4 text-muted-foreground">
            <strong className="text-foreground">Integra</strong> stands for integration: disciplines
            working as one team. <strong className="text-foreground">360</strong> stands for the full
            view: looking at an opportunity from every side before committing to it.
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <li key={p.title} className="bg-background p-7">
              <h3 className="text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="border-t border-border/70 bg-surface-deep">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
          <h2 className="font-display text-3xl">Have a question about working with us?</h2>
          <Button asChild size="lg">
            <Link to="/contact">Make an enquiry</Link>
          </Button>
        </div>
      </section>
      <LaunchPolicies />
    </SiteLayout>
  );
}
