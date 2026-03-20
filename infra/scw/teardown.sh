#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Scaleway infrastructure teardown — deletes all resources created by setup.sh
# Run from the repo root:  bash infra/scw/teardown.sh
# Continues past individual failures so all resources are attempted.
# -----------------------------------------------------------------------------
set -eo pipefail  # no -u: state file may not have all vars

REGION="nl-ams"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE_FILE="$SCRIPT_DIR/.deployed.env"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log()  { echo -e "${BLUE}▶ $*${NC}"; }
ok()   { echo -e "${GREEN}✔ $*${NC}"; }
warn() { echo -e "${YELLOW}⚠ $*${NC}"; }

ERRORS=0

[[ -f "$STATE_FILE" ]] || { warn "No state file at $STATE_FILE — nothing to tear down"; exit 0; }

# shellcheck disable=SC1090
source "$STATE_FILE"

# Safe reads with empty fallback
API_CONTAINER_ID="${API_CONTAINER_ID:-}"
UI_CONTAINER_ID="${UI_CONTAINER_ID:-}"
CONTAINER_NS_ID="${CONTAINER_NS_ID:-}"
REGISTRY_NS_ID="${REGISTRY_NS_ID:-}"
RDB_ID="${RDB_ID:-}"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${RED} Scaleway Todo — Teardown${NC}"
echo " This will permanently delete all deployed resources."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
[[ -n "$API_CONTAINER_ID" ]] && echo "  API container:    $API_CONTAINER_ID"
[[ -n "$UI_CONTAINER_ID" ]]  && echo "  UI container:     $UI_CONTAINER_ID"
[[ -n "$CONTAINER_NS_ID" ]]  && echo "  Container ns:     $CONTAINER_NS_ID"
[[ -n "$REGISTRY_NS_ID" ]]   && echo "  Registry ns:      $REGISTRY_NS_ID"
[[ -n "$RDB_ID" ]]           && echo "  RDB instance:     $RDB_ID"
echo ""
read -rp "  Type 'yes' to confirm deletion: " confirm
[[ "$confirm" == "yes" ]] || { warn "Aborted."; exit 0; }
echo ""

# Try a deletion; skip and record failure if it errors or ID is empty
delete() {
  local label="$1" id="$2"; shift 2
  if [[ -z "$id" ]]; then
    warn "$label — no ID in state, skipping"
    return
  fi
  log "Deleting $label ($id)..."
  if "$@" 2>/dev/null; then
    ok "$label deleted"
  else
    warn "$label not found or already deleted — skipping"
  fi
}

# Delete in reverse dependency order; each step is independent
delete "API container" "$API_CONTAINER_ID" \
  scw container container delete "$API_CONTAINER_ID" region="$REGION" || ERRORS=$((ERRORS+1))

delete "UI container" "$UI_CONTAINER_ID" \
  scw container container delete "$UI_CONTAINER_ID" region="$REGION" || ERRORS=$((ERRORS+1))

delete "Container namespace" "$CONTAINER_NS_ID" \
  scw container namespace delete "$CONTAINER_NS_ID" region="$REGION" || ERRORS=$((ERRORS+1))

delete "Registry namespace" "$REGISTRY_NS_ID" \
  scw registry namespace delete "$REGISTRY_NS_ID" region="$REGION" || ERRORS=$((ERRORS+1))

if [[ -n "$RDB_ID" ]]; then
  log "Deleting RDB instance $RDB_ID (this takes a moment)..."
  if scw rdb instance delete "$RDB_ID" region="$REGION" 2>/dev/null; then
    scw rdb instance wait "$RDB_ID" region="$REGION" 2>/dev/null || true
    ok "RDB instance deleted"
  else
    warn "RDB instance not found or already deleted — skipping"
  fi
else
  warn "RDB instance — no ID in state, skipping"
fi

log "Removing state file..."
rm -f "$STATE_FILE"
ok "State file removed"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [[ "$ERRORS" -eq 0 ]]; then
  echo -e "${GREEN} Teardown complete.${NC}"
else
  echo -e "${YELLOW} Teardown complete with $ERRORS skipped resource(s).${NC}"
  echo " Check the Scaleway console to confirm nothing was left behind."
fi
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
