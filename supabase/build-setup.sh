#!/bin/sh
# Rebuilds setup.sql from migrations/. Run it from the supabase folder: sh build-setup.sh
cd "$(dirname "$0")" || exit 1
{
  cat <<'HDR'
-- Quizmo database setup. GENERATED from supabase/migrations/ (do not edit by hand).
-- Paste this whole file into Supabase > SQL Editor and click Run. Safe to run again.
-- To regenerate after changing a migration: sh build-setup.sh

HDR
  for f in migrations/*.sql; do
    echo "-- ========================= $f ========================="
    cat "$f"
    echo
  done
} > setup.sql
