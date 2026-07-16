#!/usr/bin/env bash
# Build production Next.js (ui-bengkel)
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo ">> node_modules belum ada, menjalankan npm ci..."
  npm ci
fi

echo ">> Build ui-bengkel (production)..."
npm run build

echo ">> Selesai. Output: .next/"
