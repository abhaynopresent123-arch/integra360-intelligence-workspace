import { publicCanonical } from "@/lib/public-seo";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { ServiceRequest } from "@/components/site/ServiceRequest";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { DIVISIONS, DIVISION_SLUGS } from "@/lib/divisions";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { division?: string } => {
    const d = search["division"];
    return typeof d === "string" && (DIVISION_SLUGS as string[]).includes(d) ? { division: d } : {};
  },
  head: () => ({
    links: [{ rel: "canonical", href: publicCanonical("/contact") }],
    meta: [
      { title: "Make an enquiry | Integra360 Consulting & Intelligence" },
      {
        name: "description",
        content: "Send an enquiry to Integra360 about Civil, Finance, HR, Legal, AI or Academy services.",
      },
      { property: "og:title", content: "Make an enquiry | Integra360" },
      { property: "og:description", content: "Tell us what you are working on and which division you need." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: publicCanonical("/contact") },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

const EnquirySchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(254),
  organisation: z.string().trim().max(200),
  division: z.enum(["civil", "finance", "hr", "legal", "ai", "academy", "general"]),
  message: z.string().trim().min(10, "Please write at least 10 characters").max(4000),
});

function Contact() {
  const { division } = Route.useSearch();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(busy)return;
    const form = new FormData(e.currentTarget);
    // Hidden field that real visitors never fill in.
    if (String(form.get("website") ?? "") !== "") {
      setSent(true);
      return;
    }
    if (form.get("contact_consent") !== "yes") { toast.error("Please confirm that we may use your details to respond."); return; }
    const parsed = EnquirySchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      organisation: form.get("organisation") ?? "",
      division: form.get("division"),
      message: form.get("message"),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.from("enquiries").insert({
      name: parsed.data.name,
      email: parsed.data.email,
      organisation: parsed.data.organisation || null,
      division: parsed.data.division,
      message: parsed.data.message,
    });
    setBusy(false);
    if (error) {
      toast.error("Your enquiry could not be sent. Please try again.");
      return;
    }
    setSent(true);
  }

  const err = (field: string) =>
    errors[field] ? (
      <p id={`${field}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
        {errors[field]}
      </p>
    ) : null;
  const aria = (field: string) =>
    errors[field] ? { "aria-invalid": true, "aria-describedby": `${field}-error` } : {};

  return (
    <SiteLayout>
      <PageHero
        art="customers"
        eyebrow="Contact us"
        title="Tell us what help you need"
        intro="Use the form below to ask for business help, workers or construction services. You do not need to register or pay to send an enquiry."
      />
      <section className="mx-auto max-w-2xl px-5 pt-8"><div className="grid gap-3 sm:grid-cols-2"><a href="#general-enquiry" className="rounded-lg border border-border p-4 font-semibold">Ask for business help</a><a href="#physical-services" className="rounded-lg border border-border p-4 font-semibold">Request workers or construction help</a></div><p className="mt-4 text-sm text-muted-foreground">Prefer to speak directly? <a className="underline" href="tel:+918210650120">Call +91 8210650120</a> or <a className="underline" href="mailto:abhaynopresent123@gmail.com">send an email</a>.</p></section>
      <section id="general-enquiry" className="scroll-mt-24 mx-auto max-w-2xl px-5 py-10"><h2 className="font-display text-3xl mb-4">Business enquiry</h2>
        {sent ? (
          <div role="status" className="rounded-xl border border-primary/40 bg-card p-8 text-center shadow-card">
            <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden="true" />
            <h2 className="mt-4 font-display text-3xl">Enquiry received</h2>
            <p className="mt-2 text-muted-foreground">Thank you. Your message has been recorded for review. This is not a booking or contract.</p><Button className="mt-4" variant="outline" onClick={()=>setSent(false)}>Send another enquiry</Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">Your name</Label>
                <input id="name" name="name" autoComplete="name" required maxLength={120} className="field mt-2" {...aria("name")} />
                {err("name")}
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className="field mt-2" {...aria("email")} />
                {err("email")}
              </div>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="organisation">Company / firm name (optional)</Label>
                <input id="organisation" name="organisation" autoComplete="organization" maxLength={200} className="field mt-2" />
              </div>
              <div>
                <Label htmlFor="division">Service needed</Label>
                <select id="division" name="division" defaultValue={division ?? "general"} className="field mt-2">
                  <option value="general">Not sure — please guide me</option>
                  {DIVISIONS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="message">How can we help?</Label>
              <textarea id="message" name="message" required rows={6} maxLength={4000} placeholder="Tell us what work you need, the location and when you need it." className="field mt-2 h-auto py-2.5" {...aria("message")} />
              {err("message")}
            </div>
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="contact_consent" value="yes" required/>I agree that Integra360 may store and use my contact details and message to respond to this enquiry. Do not include confidential documents, identity numbers, banking information or sensitive worker details.</label>
            <p className="text-xs text-muted-foreground">Read our <a href="/about#privacy" className="underline">privacy notice</a> and <a href="/about#terms" className="underline">website terms</a>.</p>
            <Button type="submit" size="lg" disabled={busy} className="w-full sm:w-auto">
              {busy ? "Sending…" : "Send enquiry"}
            </Button>
          </form>
        )}
      </section>
      <ServiceRequest />
    </SiteLayout>
  );
}
