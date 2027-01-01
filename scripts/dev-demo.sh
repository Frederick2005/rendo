#!/usr/bin/env bash
set -euo pipefail

if ! supabase status >/dev/null 2>&1; then
  supabase start
fi

# Only load the local API URL and public browser-safe key. Never import the
# service-role key or database credentials into the web process environment.
local_api_env="$(supabase status -o env | grep -E '^(API_URL|PUBLISHABLE_KEY|ANON_KEY)=')"
eval "$local_api_env"

: "${API_URL:?Supabase API_URL is missing}"
public_key="${PUBLISHABLE_KEY:-${ANON_KEY:-}}"
: "${public_key:?Supabase publishable/anon key is missing}"

export SUPABASE_URL="$API_URL"
export SUPABASE_PUBLISHABLE_KEY="$public_key"
export VITE_SUPABASE_URL="$API_URL"
export VITE_SUPABASE_PUBLISHABLE_KEY="$public_key"

exec pnpm dev
