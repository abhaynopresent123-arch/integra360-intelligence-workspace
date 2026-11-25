import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set your password | Integra360" },
      { name: "description", content: "Set or reset the password for your Integra360 workspace account." },
      { property: "og:title", content: "Set your password | Integra360" },
      { property: "og:description", content: "Set or reset your Integra360 workspace password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The invitation or reset link signs the person in; only then may they set a password.
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const description = hash.get("error_description");
    if (description) setLinkError(description.replace(/\+/g, " "));
    let cancelled = false;
    const check = async (attempt: number) => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) setState("ready");
      else if (attempt < 4) setTimeout(() => void check(attempt + 1), 500);
      else setState("invalid");
    };
    void check(0);
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password.length < 10) {
      toast.error("Use at least 10 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("The two passwords do not match");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password saved");
    void navigate({ to: "/workspace", replace: true });
  }

  return (
    <div className="bg-blueprint flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <Link to="/" aria-label="Integra360 home">
        <Logo />
      </Link>
      <main className="mt-8 w-full max-w-sm rounded-xl border border-border bg-card p-7 shadow-card">
        <p className="eyebrow">Partner workspace</p>
        <h1 className="mt-2 font-display text-3xl">Set your password</h1>
        {state === "checking" && <p className="mt-4 text-sm text-muted-foreground">Checking your link…</p>}
        {state === "invalid" && (
          <div className="mt-4 space-y-4 text-sm text-muted-foreground">
            <p role="alert">{linkError ?? "This link is invalid or has expired."}</p>
            <p>Ask your administrator for a new invitation, or request a new reset link.</p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/auth">Go to sign in</Link>
            </Button>
          </div>
        )}
        {state === "ready" && (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="password">New password</Label>
              <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className="field mt-2" />
              <p className="mt-1.5 text-xs text-muted-foreground">At least 10 characters.</p>
            </div>
            <div>
              <Label htmlFor="confirm">Repeat password</Label>
              <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} className="field mt-2" />
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Saving…" : "Save password"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
