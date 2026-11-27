import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Check } from "lucide-react";

import { SectionAssistant } from "@/components/site/SectionAssistant";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { DIVISIONS, getDivision } from "@/lib/divisions";

export const Route = createFileRoute("/services/$slug")({
  loader: ({ params }) => {
    const division = getDivision(params.slug);
    if (!division) throw notFound();
    return { division };
  },
  head: ({ loaderData }) => {
    const d = loaderData?.division;
    if (!d) {
      return { meta: [{ title: "Division not found | Integra360" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${d.name} services | Integra360 Consulting & Intelligence`;
    return {
      links: [{ rel: "canonical", href: publicCanonical(`/services/${d.slug}`) }],
      meta: [
        { title },
        { name: "description", content: d.summary.slice(0, 155) },
        { property: "og:title", content: title },
        { property: "og:description", content: d.short },
        { property: "og:type", content: "website" },
        { property: "og:url", content: publicCanonical(`/services/${d.slug}`) },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: DivisionPage,
});

function DivisionPage() {
  const { division: d } = Route.useLoaderData();
  const others = DIVISIONS.filter((x) => x.slug !== d.slug);
  return (
    <SiteLayout>
      <PageHero eyebrow={d.short} title={d.name} intro={d.summary} art={d.slug} />
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <Link to="/services" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden="true" /> All services
          </Link>
          <h2 className="mt-8 font-display text-3xl">What we can help with</h2>
          <ul className="mt-6 space-y-4">
            {d.focus.map((f) => (
              <li key={f} className="flex gap-3 border-b border-border/60 pb-4">
                <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <h2 className="mt-12 font-display text-3xl">What we aim to help you achieve</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {d.outcomes.map((o) => (
              <li key={o} className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
                {o}
              </li>
            ))}
          </ul>
        </div>
        <aside className="h-fit rounded-xl border border-border bg-card p-7 shadow-card">
          <p className="eyebrow">Need help?</p>
          <h2 className="mt-3 font-display text-2xl">Tell us about your work</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Tell us what you need, where the work is and when you need it. We agree on the work before starting.
          </p>
          <Button asChild className="mt-6 w-full">
            <Link to="/contact" search={{ division: d.slug }}>
              Enquire about {d.name}
            </Link>
          </Button>
          <SectionAssistant key={d.slug} section={d.slug}/>
          <h3 className="eyebrow mt-10">Other services</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  to="/services/$slug"
                  params={{ slug: o.slug }}
                  className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:border-primary hover:text-primary"
                >
                  {o.name}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </SiteLayout>
  );
}
