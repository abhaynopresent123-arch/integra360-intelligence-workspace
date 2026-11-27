import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { ClipboardList, FlaskConical, Inbox, LayoutDashboard, Layers, LogOut, Users } from "lucide-react";

import { AuthenticatorGate } from "@/components/workspace/AuthenticatorGate";
import { IndividualStatus } from "@/components/workspace/IndividualStatus";
import { PartnerWorkspace } from "@/components/workspace/PartnerWorkspace";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { canManageTeam, ROLE_LABEL } from "@/lib/tenders";
import { WorkspaceProvider, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace")({
  head: () => ({
    meta: [{ title: "Workspace | Integra360" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: ProtectedWorkspace,
});

const NAV = [
  { to: "/workspace", label: "Dashboard", icon: LayoutDashboard, exact: true, adminOnly: false },
  { to: "/workspace/tenders", label: "Tenders", icon: ClipboardList, exact: false, adminOnly: false },
  { to: "/workspace/examples", label: "Learn by example", icon: FlaskConical, exact: false, adminOnly: false },
  { to: "/workspace/team", label: "People & permissions", icon: Users, exact: false, adminOnly: true },
  { to: "/workspace/enquiries", label: "Customer enquiries", icon: Inbox, exact: false, adminOnly: true },
  { to: "/workspace/modules", label: "Business tools", icon: Layers, exact: false, adminOnly: false },
] as const;

function ProtectedWorkspace(){return <AuthenticatorGate><WorkspaceLayout/></AuthenticatorGate>;}

function WorkspaceLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useQuery(workspaceQuery);
  const [selectedOrg, setSelectedOrg] = useState("");

  useEffect(() => {
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        void navigate({ to: "/auth", replace: true });
      } else if (event === "SIGNED_IN" && data?.workspace && session?.user.id !== data.workspace.userId) {
        queryClient.clear();
        window.location.reload();
      }
    });
    return () => subscription.subscription.unsubscribe();
  }, [queryClient, navigate, data?.workspace?.userId]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const shell = (body: React.ReactNode) => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-5 text-center">
      <Logo />
      {body}
    </div>
  );

  if (isLoading) return shell(<p className="text-muted-foreground">Opening your workspace…</p>);
  if (error || !data) {
    return shell(
      <>
        <p role="alert" className="max-w-sm text-muted-foreground">
          The workspace could not be loaded. Please try again.
        </p>
        <div className="flex gap-3">
          <Button onClick={() => void refetch()}>Try again</Button>
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </>,
    );
  }
  if (!data.workspace) {
    return shell(
      <>
        <div className="max-w-md">
          <h1 className="font-display text-3xl">No organisation access yet</h1>
          <p className="mt-3 text-muted-foreground">
            You are signed in as {data.email}, but this account has not been added to an organisation.
            An active company membership is required. Contact the owner.
          </p>
        </div>
        <IndividualStatus email={data.email} />
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </>,
    );
  }

  const choice = data.ownerOrganizations?.find((o) => o.id === selectedOrg);
  const ws = choice ? {...data.workspace, organizationId:choice.id, organizationName:choice.name} : data.workspace;
  const items = ws.isOwner ? NAV.filter((n) => !n.adminOnly || canManageTeam(ws.role)) : [];

  return (
    <WorkspaceProvider value={ws}>
      <div className="min-h-screen bg-background lg:grid lg:grid-cols-[16rem_1fr]">
        <aside className="border-b border-border bg-surface-deep lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-5 py-4">
            <Link to="/workspace" aria-label="Workspace dashboard">
              <Logo />
            </Link>
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => void signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
          <div className="px-5 pb-4">
            <p className="eyebrow">Company</p>
            <p className="mt-1 font-semibold">{ws.organizationName}</p>
            <p className="text-xs text-muted-foreground">
              {ws.isOwner ? "Founder / Owner" : ROLE_LABEL[ws.role]} · {ws.email}
            </p>
            {(data.ownerOrganizations?.length ?? 0)>0 && <label className="mt-3 block text-xs">Switch company<select className="mt-1 w-full rounded-lg border border-primary/40 bg-background p-2.5 text-sm" value={ws.organizationId} onChange={e => setSelectedOrg(e.target.value)}>{data.ownerOrganizations?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
          </div>
          <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible">
            {items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact }}
                className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground", "aria-current": "page" }}
              >
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hidden border-t border-border p-3 lg:block">
            <Button variant="ghost" className="w-full justify-start" onClick={() => void signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </aside>
        <main className="min-w-0 px-5 py-8 lg:px-10 lg:py-10">
          {ws.isOwner ? <Outlet key={ws.userId+":"+ws.organizationId} /> : <PartnerWorkspace key={ws.userId+":"+ws.organizationId} />}
        </main>
      </div>
    </WorkspaceProvider>
  );
}
