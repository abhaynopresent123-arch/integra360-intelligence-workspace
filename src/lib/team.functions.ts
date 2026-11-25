import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const InviteInput = z.object({
  organizationId: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(["admin", "partner", "staff"]),
  origin: z.string().url().max(300),
});

/**
 * Invites a person to an organisation. Runs on the server only:
 * 1. the caller must be signed in (requireSupabaseAuth),
 * 2. the database confirms the caller is an admin of that organisation,
 * 3. the invitation is recorded under the caller's own permissions,
 * 4. only then is the privileged "send invitation email" call made.
 */
export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isAdmin, error: roleError } = await supabase.rpc("current_user_has_role", {
      _org_id: data.organizationId,
      _roles: ["admin"],
    });
    if (roleError || !isAdmin) throw new Error("Only an admin can invite people.");

    await supabase
      .from("org_invitations")
      .delete()
      .eq("organization_id", data.organizationId)
      .eq("email", data.email);
    const { error: insertError } = await supabase.from("org_invitations").insert({
      organization_id: data.organizationId,
      email: data.email,
      role: data.role,
      invited_by: userId,
    });
    if (insertError) throw new Error("The invitation could not be saved.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${new URL(data.origin).origin}/reset-password`,
    });

    if (!inviteError) return { status: "email_sent" as const };
    const alreadyHasAccount =
      inviteError.code === "email_exists" || /already/i.test(inviteError.message);
    // An existing account is added to the organisation the next time that person signs in.
    return { status: alreadyHasAccount ? ("existing_account" as const) : ("email_failed" as const) };
  });
