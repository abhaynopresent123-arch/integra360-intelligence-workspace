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
 * Adding people is owner-only. The database confirms the caller is the provisioned owner.
 * The old invitation flow was retired with the secure-beta access rules (invitations no
 * longer grant access), so this refuses until the owner console replaces it. Fails closed.
 */
export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteInput.parse(input))
  .handler(async ({ context }): Promise<{ status: "email_sent" | "existing_account" | "email_failed" }> => {
    const { data: isOwner, error } = await context.supabase.rpc("is_platform_owner");
    if (error || !isOwner) throw new Error("Only the owner can add people.");
    throw new Error("Adding people is paused until the owner access screen is finished.");
  });
