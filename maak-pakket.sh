#!/usr/bin/env bash
# Bouwt het productiepakket: de gebouwde site met alleen de pakketten die hij nodig heeft. Gebruik: ./maak-pakket.sh <doelbestand.tar.gz>
set -euo pipefail
cd "$(dirname "$0")"; uit=$(realpath -m "$1"); mkdir -p "$(dirname "$uit")"; d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
export NEXT_TELEMETRY_DISABLED=1
npm ci --no-audit --no-fund; npm test; rm -rf .next; npx next build
cp package.json package-lock.json next.config.mjs README.md "$d/"; cp -r public "$d/"
(cd "$d" && npm ci --omit=dev --no-audit --no-fund)
rm -rf "$d"/node_modules/@next/swc-* "$d"/node_modules/@img "$d"/node_modules/sharp   # alleen nodig om te bouwen
rsync -a --exclude cache --exclude dev --exclude diagnostics --exclude types --exclude 'trace*' .next "$d/"
tar -C "$d" --owner=0 --group=0 -czf "$uit" .; ls -la "$uit"
