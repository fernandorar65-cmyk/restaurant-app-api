#!/usr/bin/env bash
# Builds the Azure Functions deployment package (azure-deploy.zip): compiled
# code, production dependencies, host.json and package.json. Staged in a
# temporary folder so the project's node_modules is left untouched.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

cd "$root"
npm run build
cp -R dist host.json package.json package-lock.json "$stage"/
(cd "$stage" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
rm -f azure-deploy.zip
(cd "$stage" && zip -qr "$root/azure-deploy.zip" dist node_modules host.json package.json)
echo "azure-deploy.zip ($(du -h azure-deploy.zip | cut -f1))"
