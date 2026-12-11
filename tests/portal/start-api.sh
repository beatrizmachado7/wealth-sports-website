#!/usr/bin/env bash
# API do portal para os testes E2E: usa UMA CÓPIA do conteúdo, nunca o conteúdo real do projeto.
set -e
ROOT=/tmp/wealth-portal-e2e
rm -rf "$ROOT" && mkdir -p "$ROOT/src"
cp -r src/content src/data src/assets "$ROOT/src/" 2>/dev/null || true
mkdir -p "$ROOT/public" && cp -r public/parceiros "$ROOT/public/"
export PORTAL_MODE=local PORTAL_CONTENT_ROOT="$ROOT" PORTAL_DATA_DIR="$ROOT/.data" PORTAL_PORT=4322 PORTAL_UPSTREAM=http://localhost:4323
export PORTAL_SESSION_SECRET=segredo-de-teste-com-mais-de-32-caracteres PORTAL_SETUP_TOKEN=codigo-e2e
exec node --experimental-strip-types portal/dev-server.ts
