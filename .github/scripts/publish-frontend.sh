#!/usr/bin/env bash
set -euo pipefail

: "${RELEASE_SHA:?RELEASE_SHA is required}"
: "${FRONTEND_TAG:?FRONTEND_TAG is required}"
: "${BUNDLE:?BUNDLE is required}"
if [[ ! "$RELEASE_SHA" =~ ^[0-9a-f]{40}$ || "$FRONTEND_TAG" != "sha-${RELEASE_SHA:0:8}" ]]; then
  echo 'Release tag does not match the full commit SHA' >&2; exit 1
fi

script_directory=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
node_bin=${NODE_BIN:-node}
[[ -s "$BUNDLE" ]]
"$node_bin" "$script_directory/release-attestation.mjs" dist "$RELEASE_SHA" "$GITHUB_RUN_ID" "$BUNDLE"

mc alias set deploy http://localhost:9000 "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY"
mc mb --ignore-existing deploy/blog-frontend-releases
archive="deploy/blog-frontend-releases/$FRONTEND_TAG"
existing=$(mc ls --recursive --json "$archive/")
if [[ -z "$existing" ]]; then
  # Local recursive copy preserves the existing sha-<8>/dist/ layout.
  mc cp --recursive dist/ "$archive/"
  mc cp "$BUNDLE" "$archive/release.sigstore.json"
else
  # Replaying the same run may reuse a complete archive but must never overwrite it.
  mkdir archived
  mc cp --recursive "$archive/" archived/
  archived=archived
  if [[ -d "archived/$FRONTEND_TAG" ]]; then archived="archived/$FRONTEND_TAG"; fi
  cmp dist/release.json "$archived/dist/release.json"
  "$node_bin" "$script_directory/release-attestation.mjs" "$archived/dist" "$RELEASE_SHA" "$GITHUB_RUN_ID" "$archived/release.sigstore.json"
fi

source "$script_directory/activate-frontend.sh" dist
echo "Published verified release $FRONTEND_TAG"
