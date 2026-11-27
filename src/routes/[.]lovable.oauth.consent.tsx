import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

function externalAssistantConnectionsClosed(): boolean { return true; }

function ConsentShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-blueprint flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <Logo />
      <main className="mt-8 w-full max-w-md rounded-xl border border-border bg-card p-7 shadow-card">{children}</main>
    </div>
  );
}

export const Route = createFileRoute("/.lovable/oauth/consent")({
  // The session lives in the browser, so this page cannot be prepared on the server.
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Connect an assistant | Integra360" },
      { name: "description", content: "Approve or cancel an assistant's request to connect to your Integra360 workspace." },
      { property: "og:title", content: "Connect an assistant | Integra360" },
      { property: "og:description", content: "Approve or cancel a connection to your Integra360 workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  beforeLoad: async ({ search, location }) => {
    // No new external assistant grants before live OAuth and authorization acceptance.
    if (externalAssistantConnectionsClosed()) throw new Error("External assistant connections are not available during the initial public launch.");
    if (!search.authorization_id) throw new Error("This connection link is incomplete. Start again from your assistant.");
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/auth", search: { redirect: location.pathname + location.searchStr } });
    }
    return { email: data.session.user.email ?? "" };
  },
  loader: async ({ location }) => {
    const authorizationId = new URLSearchParams(location.searchStr).get("authorization_id") ?? "";
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
    if (error) throw new Error("This connection request has expired or is no longer valid. Start again from your assistant.");
    if (!data) throw new Error("This connection request could not be read. Start again from your assistant.");
    if (!("client" in data)) throw redirect({ href: data.redirect_url });
    return { clientName: data.client.name || "An assistant", redirectUri: data.redirect_uri, scope: data.scope ?? "" };
  },
  component: Consent,
  errorComponent: ({ error }) => (
    <ConsentShell>
      <p className="eyebrow">Connection request</p>
      <h1 className="mt-2 font-display text-2xl">This request could not be opened</h1>
      <p role="alert" className="mt-3 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong. Start again from your assistant."}
      </p>
    </ConsentShell>
  ),
});

const SCOPE_LABEL: Record<string, string> = {
  openid: "Confirm who you are",
  profile: "Share your basic profile",
  email: "Share your email address",
};

function Consent() {
  const details = Route.useLoaderData();
  const { email } = Route.useRouteContext();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { clientName, redirectUri } = details;
  const scopes = details.scope.split(/\s+/).filter(Boolean);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorization_id)
      : await supabase.auth.oauth.denyAuthorization(authorization_id);
    const target = data?.redirect_url;
    if (error || !target) {
      setBusy(false);
      setError(approve ? "The connection could not be approved. Please try again." : "The request could not be cancelled. Please try again.");
      return;
    }
    window.location.href = target;
  }

  async function switchAccount() {
    await supabase.auth.signOut();
    window.location.reload();
  }

  return (
    <ConsentShell>
      <p className="eyebrow">Connection request</p>
      <h1 className="mt-2 font-display text-2xl">Connect {clientName} to Integra360</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        This lets {clientName} use this workspace as you. It will be able to read the tenders you are permitted to see.
      </p>

      <dl className="mt-5 space-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Signed in as</dt>
          <dd className="break-all">
            {email}{" "}
            <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={switchAccount} disabled={busy}>
              Use a different account
            </button>
          </dd>
        </div>
        {redirectUri && (
          <div>
            <dt className="text-muted-foreground">Returns you to</dt>
            <dd className="break-all font-mono text-xs">{redirectUri}</dd>
          </div>
        )}
        {scopes.length > 0 && (
          <div>
            <dt className="text-muted-foreground">It will also</dt>
            <dd>
              <ul className="list-disc pl-5">
                {scopes.map((s) => (
                  <li key={s}>{SCOPE_LABEL[s] ?? `Additional permission requested: ${s}`}</li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>

      <p className="mt-5 text-xs text-muted-foreground">
        This does not bypass your workspace permissions. Access you do not have stays closed.
      </p>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>
          {busy ? "Please wait…" : "Approve"}
        </Button>
        <Button className="flex-1" variant="outline" disabled={busy} onClick={() => decide(false)}>
          Cancel connection
        </Button>
      </div>
    </ConsentShell>
  );
}
