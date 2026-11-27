#!/usr/bin/env bash
set -euo pipefail
# Test only; never deploy and never need production credentials.
bun install --frozen-lockfile
bun add --dev --exact @cloudflare/vite-plugin@1.70.1 wrangler@4.168.0
bunx vite build --config vite.independent.config.mjs
bunx wrangler deploy --dry-run --outdir .independent-dry-run
