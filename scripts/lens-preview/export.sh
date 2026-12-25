#!/usr/bin/env bash
# Exports the standalone «وش عدسته؟» / Lens Rush web preview (see entry.tsx) without touching the app's own entry or config.
# It builds from a throwaway project folder that points Metro back at this repo.
#   bash scripts/lens-preview/export.sh [out-dir]     default out-dir: /tmp/barakat-lens-preview
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${1:-/tmp/barakat-lens-preview}"
rm -rf "$OUT" && mkdir -p "$OUT"
ln -s "$REPO/node_modules" "$OUT/node_modules"
ln -s "$REPO/assets" "$OUT/assets"
cat > "$OUT/package.json" <<JSON
{ "name": "barakat-lens-preview", "version": "1.0.0", "main": "index.js", "private": true }
JSON
cat > "$OUT/app.json" <<JSON
{ "expo": { "name": "Lens Rush preview", "slug": "barakat-lens-preview", "web": { "bundler": "metro", "output": "single" } } }
JSON
echo "import '$REPO/scripts/lens-preview/entry';" > "$OUT/index.js"
cat > "$OUT/metro.config.js" <<JS
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.watchFolders = ['$REPO'];
config.resolver.nodeModulesPaths = ['$REPO/node_modules'];
module.exports = config;
JS
cd "$OUT"
EXPO_NO_TELEMETRY=1 CI=1 npx expo export -p web --output-dir dist
echo "Preview exported to $OUT/dist  (serve it with any static server, e.g. npx serve $OUT/dist)"
