#!/usr/bin/env bash
set -euo pipefail

# The caller has already certified this local copy and holds the shared deployment lock.
dist=${1:?verified dist directory required}
scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
"${NODE_BIN:-node}" "$scripts/frontend-assets.mjs" prepare < "$dist/release.json"
mc mirror --overwrite --exclude 'index.html' --exclude 'release.json' "$dist/" deploy/blog-frontend/
mc cp "$dist/index.html" deploy/blog-frontend/index.html
mc cp "$dist/release.json" deploy/blog-frontend/release.json
