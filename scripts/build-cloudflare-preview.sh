#!/usr/bin/env bash
set -euo pipefail
# Visual-only preview: never configure real credentials or enable private features.
export VITE_SUPABASE_URL=https://preview-only.invalid
export VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_visual_preview_not_a_credential
export VITE_KNOWLEDGECORE_STAGING=false
export INTEGRA_AI_ENABLED=false
bun install --frozen-lockfile
bun add --dev --exact @cloudflare/vite-plugin@1.70.1 wrangler@4.168.0
bunx vite build --config vite.independent.config.mjs
