import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side integration points for future AI features.
 *
 * Nothing here calls an AI model in v1 and nothing is faked. When AI is switched on:
 * - keep every model call inside these handlers (keys are read with process.env here only,
 *   never in browser code),
 * - keep the sign-in check and the organisation check below in front of the model call,
 * - send only the fields the feature needs.
 */
export const AI_FEATURES_ENABLED = false;

export const getAiIntegrationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    return {
      enabled: AI_FEATURES_ENABLED,
      message: "AI assistance is not switched on in this version.",
    };
  });

const AssistInput = z.object({ tenderId: z.string().uuid() });

export const requestTenderAssist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AssistInput.parse(input))
  .handler(async ({ data, context }) => {
    // Read through the caller's own permissions: a tender outside their organisation is not found.
    const { data: tender, error } = await context.supabase
      .from("tenders")
      .select("id")
      .eq("id", data.tenderId)
      .maybeSingle();
    if (error || !tender) throw new Error("Tender not found.");

    if (!AI_FEATURES_ENABLED) {
      return { status: "not_enabled" as const, summary: null };
    }
    // Future: call the AI gateway here with a server-only key and return its result.
    return { status: "not_enabled" as const, summary: null };
  });
