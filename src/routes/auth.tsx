import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { safeRedirectPath } from "@/lib/session";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const r = search["redirect"];
    return typeof r === "string" ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Partner sign in | Integra360" },
      { name: "description", content: "Sign in to the invitation-only Integra360 partner workspace." },
      { property: "og:title", content: "Partner sign in | Integra360" },
      { property: "og:description", content: "Invitation-only access to the Integra360 partner workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const goToWorkspace = () => {
    const target = safeRedirectPath(search.redirect);
    if (target) router.history.replace(target);
    else void navigate({ to: "/workspace", replace: true });
  };

  // Already signed in: go straight to the workspace.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) goToWorkspace();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email) {
      toast.error("Enter your email address");
      return;
    }
    setBusy(true);
    setMessage(null);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setBusy(false);
      if (error) toast.error(error.message);
      else setMessage("If that email has access, a password reset link is on its way.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      toast.error("Sign in failed. Check your email and password.");
      return;
    }
    goToWorkspace();
  }

  return (
    <div className="bg-blueprint flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <Link to="/" aria-label="Integra360 home">
        <Logo />
      </Link>
      <main className="mt-8 w-full max-w-sm rounded-xl border border-border bg-card p-7 shadow-card">
        <p className="eyebrow">Partner workspace</p>
        <h1 className="mt-2 font-display text-3xl">{mode === "signin" ? "Sign in" : "Reset your password"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Owner and partner access is by approval only. Individual registration and paid services are not yet open.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <input id="email" name="email" type="email" autoComplete="email" required className="field mt-2" />
          </div>
          {mode === "signin" && (
            <div>
              <Label htmlFor="password">Password</Label>
              <input id="password" name="password" type="password" autoComplete="current-password" required className="field mt-2" />
            </div>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Send reset link"}
          </Button>
        </form>
        {message && (
          <p role="status" className="mt-4 text-sm text-primary">
            {message}
          </p>
        )}
        <button
          type="button"
          className="mt-5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          onClick={() => {
            setMode(mode === "signin" ? "forgot" : "signin");
            setMessage(null);
          }}
        >
          {mode === "signin" ? "Forgot your password?" : "Back to sign in"}
        </button>
      </main>
    </div>
  );
}
