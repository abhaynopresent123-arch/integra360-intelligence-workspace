import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // External assistant connections have not passed live OAuth/tenant acceptance.
      // Keep their endpoints closed during the enquiry-only public release.
      const path = new URL(request.url).pathname.replace(/\/+$/, "");
      if (path === "/mcp" || path.startsWith("/mcp/") ||
          path === "/.well-known/oauth-protected-resource" ||
          path.startsWith("/.well-known/oauth-protected-resource/") ||
          path === "/.lovable/oauth/consent" || path.startsWith("/.lovable/oauth/consent/")) {
        return new Response("External assistant connections are not available during the initial public launch.", {
          status: 503, headers: {"content-type":"text/plain; charset=utf-8","cache-control":"no-store"},
        });
      }
      // This dedicated branch is a visual-only demo, never a live business workspace.
      if (!["GET","HEAD"].includes(request.method) || !(path === "" || path === "/about" || path === "/contact" || path === "/services" || /^\/services\/[a-z-]+$/.test(path))) {
        return new Response("Visual preview only. Private workspaces, login and submissions are disabled.", {status:403,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const headers = new Headers(normalized.headers);
      headers.set("X-Content-Type-Options","nosniff");
      headers.set("Referrer-Policy","strict-origin-when-cross-origin");
      headers.set("X-Frame-Options","DENY");
      // Never allow shared caching of dynamic SSR or server function responses.
      headers.set("Cache-Control","private, no-store");
      headers.set("X-Robots-Tag","noindex, nofollow");
      headers.set("Content-Security-Policy","connect-src 'self'");
      if (path === "/workspace" || path.startsWith("/workspace/") || path === "/auth" || path === "/reset-password" || !["GET","HEAD"].includes(request.method)) {
        headers.set("X-Robots-Tag","noindex, nofollow");
      }
      return new Response(normalized.body,{status:normalized.status,statusText:normalized.statusText,headers});
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
