#!/bin/bash
# engine files as the storefront would serve them (Shopify's minifier) -> camera-lab/engine
cd "$(dirname "$0")"; A=${1:-/home/claude/wt-engine/assets}; mkdir -p engine; for f in bo-tryon-photo.js bo-tryon-photo-fit.js; do /home/claude/tryon/engine-v5/tools/as_served.sh $A/$f engine/$f; done; ls -la engine
