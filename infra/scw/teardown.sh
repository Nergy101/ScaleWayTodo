#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Scaleway infrastructure teardown — deletes all resources created by setup.sh
# Run from the repo root:  bash infra/scw/teardown.sh
# -----------------------------------------------------------------------------
set -euo pipefail

REGION="nl-ams"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE_FILE="$SCRIPT_DIR/.deployed.env"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log()  { echo -e "${BLUE}▶ $*${NC}"; }
ok()   { echo -e "${GREEN}✔ $*${NC}"; }
warn() { echo -e "${YELLOW}⚠ $*${NC}"; }
die()  { echo -e "${RED}✖ $*${NC}" >&2; exit 1; }

[[ -f "$STATE_FILE" ]] || die "No state file found at $STATE_FILE — nothing to tear down"

# shellcheck disable=SC1090
source "$STATE_FILE"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${RED} Scaleway Todo — Teardown${NC}"
echo " This will permanently delete all deployed resources."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
[[ -n "${API_CONTAINER_ID:-}" ]] && echo "  API container:      $API_CONTAINER_ID"
[[ -n "${UI_CONTAINER_ID:-}" ]]  && echo "  UI container:       $UI_CONTAINER_ID"
[[ -n "${CONTAINER_NS_ID:-}" ]]  && echo "  Container ns:       $CONTAINER_NS_ID"
[[ -n "${REGISTRY_NS_ID:-}" ]]   && echo "  Registry ns:        $REGISTRY_NS_ID"
[[ -n "${RDB_ID:-}" ]]           && echo "  RDB instance:       $RDB_ID"
echo ""
read -rp "  Type 'yes' to confirm deletion: " confirm
[[ "$confirm" == "yes" ]] || { warn "Aborted."; exit 0; }
echo ""

delete() {
  local label="$1"; shift
  log "Deleting $label..."
  if "$@" 2>/dev/null; then
    ok "$label deleted"
  else
    warn "$label not found or already deleted — skipping"
  fi
}

# Delete in reverse dependency order
delete "API container" \
  scw container container delete "$API_CONTAINER_ID" region="$REGION"

delete "UI container" \
  scw container container delete "$UI_CONTAINER_ID" region="$REGION"

delete "Container namespace" \
  scw container namespace delete "$CONTAINER_NS_ID" region="$REGION"

delete "Registry namespace" \
  scw registry namespace delete "$REGISTRY_NS_ID" region="$REGION"

log "Deleting RDB instance (this takes a moment)..."
if scw rdb instance delete "$RDB_ID" region="$REGION" 2>/dev/null; then
  scw rdb instance wait "$RDB_ID" region="$REGION" 2>/dev/null || true
  ok "RDB instance deleted"
else
  warn "RDB instance not found or already deleted — skipping"
fi

log "Removing state file..."
rm -f "$STATE_FILE"
ok "State file removed"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN} Teardown complete.${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
