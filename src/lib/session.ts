import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { oauthReturnPath } from "@/lib/oauth-return-path";

/** Signed-in email for showing the right header button. Never used for access decisions. */
export const sessionQuery = queryOptions({
  queryKey: ["auth-session"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.email ?? null;
  },
  staleTime: 60_000,
});

/** Only allow same-site paths as post-login destinations. */
export function safeRedirectPath(value: string | undefined): string | null {
  const path = oauthReturnPath(value);
  return path === "/" ? null : path;
}
