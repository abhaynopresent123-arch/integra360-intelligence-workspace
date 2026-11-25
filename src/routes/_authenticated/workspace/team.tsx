import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader, Panel } from "@/components/workspace/parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { inviteMember } from "@/lib/team.functions";
import { canManageTeam, ROLE_LABEL, type Role } from "@/lib/tenders";
import { membersQuery, useWorkspace } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace/team")({
  head: () => ({
    meta: [{ title: "Team | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Team,
});

const ROLES: Role[] = ["admin", "partner", "staff"];
const ROLE_HELP: Record<Role, string> = {
  admin: "Everything, including inviting people, changing roles and reading website enquiries.",
  partner: "View, add, edit and delete tenders.",
  staff: "View, add and edit tenders. Cannot delete.",
};

function Team() {
  const ws = useWorkspace();
  const admin = canManageTeam(ws.role);
  const queryClient = useQueryClient();
  const invite = useServerFn(inviteMember);
  const members = useQuery(membersQuery(ws.organizationId));
  const invitations = useQuery({
    queryKey: ["invitations", ws.organizationId],
    enabled: admin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("org_invitations")
        .select("id, email, role, created_at")
        .eq("organization_id", ws.organizationId)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["members", ws.organizationId] });
    void queryClient.invalidateQueries({ queryKey: ["invitations", ws.organizationId] });
  };

  const changeRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: Role }) => {
      const { data, error } = await supabase
        .from("user_roles")
        .update({ role })
        .eq("organization_id", ws.organizationId)
        .eq("user_id", userId)
        .select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Not allowed");
    },
    onSuccess: () => {
      toast.success("Role updated");
      refresh();
    },
    onError: () => toast.error("The role could not be changed"),
  });

  const removeMember = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase
        .from("user_roles")
        .delete()
        .eq("organization_id", ws.organizationId)
        .eq("user_id", userId)
        .select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Not allowed");
    },
    onSuccess: () => {
      toast.success("Access removed");
      refresh();
    },
    onError: () => toast.error("Access could not be removed"),
  });

  const cancelInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("org_invitations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The invitation could not be cancelled"),
  });

  async function onInvite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    setBusy(true);
    try {
      const result = await invite({
        data: {
          organizationId: ws.organizationId,
          email: String(form.get("email") ?? ""),
          role: String(form.get("role") ?? "staff") as Role,
          origin: window.location.origin,
        },
      });
      if (result.status === "email_sent") toast.success("Invitation email sent");
      else if (result.status === "existing_account") toast.success("This person already has an account. They will get access the next time they sign in.");
      else toast.warning("Invitation saved, but the email could not be sent. Add the person under Users in the backend, then ask them to sign in.");
      formEl.reset();
      refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "The invitation could not be sent");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Team" description={`People with access to ${ws.organizationName}. New people can only join by invitation.`} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel>
          <h2 className="text-lg font-semibold">Members</h2>
          {members.isLoading ? (
            <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {(members.data ?? []).map((m) => {
                const self = m.userId === ws.userId;
                return (
                  <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {m.name} {self && <span className="text-xs text-muted-foreground">(you)</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                    </div>
                    {admin && !self ? (
                      <div className="flex items-center gap-2">
                        <label className="sr-only" htmlFor={`role-${m.userId}`}>
                          Role for {m.name}
                        </label>
                        <select
                          id={`role-${m.userId}`}
                          className="field h-9 w-auto"
                          value={m.role}
                          onChange={(e) => changeRole.mutate({ userId: m.userId, role: e.target.value as Role })}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (window.confirm(`Remove ${m.name}'s access to ${ws.organizationName}?`)) removeMember.mutate(m.userId);
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-xs">{ROLE_LABEL[m.role]}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel>
            <h2 className="text-lg font-semibold">Roles</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {ROLES.map((r) => (
                <div key={r}>
                  <dt className="font-medium">{ROLE_LABEL[r]}</dt>
                  <dd className="text-muted-foreground">{ROLE_HELP[r]}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          {admin && (
            <Panel>
              <h2 className="text-lg font-semibold">Invite a person</h2>
              <form onSubmit={onInvite} className="mt-4 space-y-4">
                <div>
                  <Label htmlFor="invite-email">Email</Label>
                  <input id="invite-email" name="email" type="email" required maxLength={254} className="field mt-2" />
                </div>
                <div>
                  <Label htmlFor="invite-role">Role</Label>
                  <select id="invite-role" name="role" defaultValue="staff" className="field mt-2">
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? "Sending…" : "Send invitation"}
                </Button>
              </form>
              {invitations.data && invitations.data.length > 0 && (
                <>
                  <h3 className="eyebrow mt-6">Waiting to join</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {invitations.data.map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate">
                          {i.email} <span className="text-muted-foreground">· {ROLE_LABEL[i.role]}</span>
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => cancelInvite.mutate(i.id)}>
                          Cancel
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
