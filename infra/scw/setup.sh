#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Scaleway infrastructure setup — creates all resources via the scw CLI
# Run from the repo root:  bash infra/scw/setup.sh
# Re-running is safe: existing IDs in .deployed.env are reused, not recreated.
# -----------------------------------------------------------------------------
set -euo pipefail

REGION="nl-ams"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
STATE_FILE="$SCRIPT_DIR/.deployed.env"

# ── colours ──────────────────────────────────────────────────────────────────
BLUE='\033[0;34m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${BLUE}▶ $*${NC}"; }
ok()   { echo -e "${GREEN}✔ $*${NC}"; }
warn() { echo -e "${YELLOW}⚠ $*${NC}"; }
die()  { echo -e "${RED}✖ $*${NC}" >&2; exit 1; }

# ── helpers ───────────────────────────────────────────────────────────────────
ask() {
  local prompt="$1" default="${2:-}" val
  if [[ -n "$default" ]]; then
    read -rp "  $prompt [$default]: " val
    echo "${val:-$default}"
  else
    read -rp "  $prompt: " val
    echo "$val"
  fi
}

ask_secret() {
  local prompt="$1" val
  read -rsp "  $prompt: " val; echo >&2
  echo "$val"
}

save_state() { echo "$1=$2" >> "$STATE_FILE"; }

load_state() {
  # shellcheck disable=SC1090
  [[ -f "$STATE_FILE" ]] && source "$STATE_FILE" || true
}

wait_for_container() {
  local id="$1" label="$2"
  log "Waiting for $label to finish deploying..."
  local status="" raw=""
  for _ in $(seq 1 30); do
    raw=$(scw container container get "$id" region="$REGION" -o json)
    status=$(echo "$raw" | jq -r '.status')
    [[ "$status" == "ready" ]] && { ok "$label is ready"; return 0; }
    if [[ "$status" == "error" ]]; then
      echo ""
      echo -e "${RED}Container error details:${NC}"
      echo "$raw" | jq -r '
        "  Status:        " + .status,
        "  Error message: " + (.error_message // "none"),
        "  Image:         " + .registry_image
      '
      return 1
    fi
    echo -n "."
    sleep 10
  done
  echo ""
  warn "Timed out waiting for $label (status: $status)"
  return 1
}

# Deploy a container and retry up to 3 times on Scaleway platform errors.
# Scaleway sometimes returns a transient "internal error" right after an image
# is pushed, before the registry propagates.  A short back-off fixes this.
deploy_container() {
  local id="$1" label="$2" attempt
  for attempt in 1 2 3; do
    log "Deploying $label (attempt $attempt/3)..."
    scw container container deploy "$id" region="$REGION" > /dev/null || true
    if wait_for_container "$id" "$label"; then
      return 0
    fi
    if [[ $attempt -lt 3 ]]; then
      warn "Deploy failed — waiting 30 s before retry..."
      sleep 30
    fi
  done
  echo ""
  echo -e "${YELLOW}Tips:${NC}"
  echo "  1. Check the image is accessible: scw registry image list region=$REGION"
  echo "  2. Check container logs in the Scaleway console → Serverless → Containers → $label → Logs"
  echo "  3. Test the image locally: docker run --rm <image>"
  die "$label failed to reach ready state after 3 deploy attempts"
}

# ── prerequisites ─────────────────────────────────────────────────────────────
log "Checking prerequisites..."
command -v scw    >/dev/null || die "scw CLI not found — https://github.com/scaleway/scaleway-cli"
command -v docker >/dev/null || die "docker not found"
command -v jq     >/dev/null || die "jq not found — brew install jq"
scw config get default-project-id &>/dev/null || die "scw not configured — run: scw init"
ok "Prerequisites OK"

# ── inputs ────────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo " Scaleway Todo — Infrastructure Setup"
echo " Region: $REGION   State file: $STATE_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

load_state

PROJECT_NAME="${PROJECT_NAME:-$(ask "Project name (used as resource prefix)" "todo")}"
ENV="${ENV:-$(ask "Environment" "prod")}"
DB_USER="${DB_USER:-$(ask "Database username" "todouser")}"
DB_PASSWORD="${DB_PASSWORD:-$(ask_secret "Database password (hidden)")}"
DB_NAME="${DB_NAME:-$(ask "Database name" "todos")}"

PREFIX="${PROJECT_NAME}-${ENV}"

# Persist inputs so re-runs are non-interactive (state file is gitignored)
save_state "PROJECT_NAME" "$PROJECT_NAME"
save_state "ENV"          "$ENV"
save_state "DB_USER"      "$DB_USER"
save_state "DB_PASSWORD"  "$DB_PASSWORD"
save_state "DB_NAME"      "$DB_NAME"

# ── registry namespace ────────────────────────────────────────────────────────
if [[ -z "${REGISTRY_NS_ID:-}" ]]; then
  log "Creating container registry namespace..."
  REGISTRY_NS_ID=$(scw registry namespace create \
    name="${PREFIX}-registry" \
    region="$REGION" \
    is-public=false \
    -o json | jq -r '.id')
  save_state "REGISTRY_NS_ID" "$REGISTRY_NS_ID"
  ok "Registry namespace created: $REGISTRY_NS_ID"
else
  ok "Reusing registry namespace: $REGISTRY_NS_ID"
fi

REGISTRY_ENDPOINT=$(scw registry namespace get "$REGISTRY_NS_ID" region="$REGION" -o json | jq -r '.endpoint')
ok "Registry endpoint: $REGISTRY_ENDPOINT"

# ── container namespace ───────────────────────────────────────────────────────
if [[ -z "${CONTAINER_NS_ID:-}" ]]; then
  log "Creating serverless container namespace..."
  CONTAINER_NS_ID=$(scw container namespace create \
    name="${PREFIX}-ns" \
    region="$REGION" \
    -o json | jq -r '.id')
  save_state "CONTAINER_NS_ID" "$CONTAINER_NS_ID"
  ok "Container namespace created: $CONTAINER_NS_ID"
else
  ok "Reusing container namespace: $CONTAINER_NS_ID"
fi

# ── managed database ──────────────────────────────────────────────────────────
if [[ -z "${RDB_ID:-}" ]]; then
  log "Creating managed PostgreSQL instance (this takes ~5 minutes)..."
  RDB_ID=$(scw rdb instance create \
    name="${PREFIX}-db" \
    node-type=DB-DEV-S \
    engine=PostgreSQL-15 \
    user-name="$DB_USER" \
    password="$DB_PASSWORD" \
    region="$REGION" \
    is-ha-cluster=false \
    -o json | jq -r '.id')
  save_state "RDB_ID" "$RDB_ID"
  ok "RDB instance created: $RDB_ID — waiting for it to be ready..."
  scw rdb instance wait "$RDB_ID" region="$REGION"
  ok "RDB instance is ready"
else
  ok "Reusing RDB instance: $RDB_ID"
fi

# Create the application database
log "Ensuring database '$DB_NAME' exists..."
scw rdb database create \
  instance-id="$RDB_ID" \
  name="$DB_NAME" \
  region="$REGION" 2>/dev/null || warn "Database may already exist — continuing"

# Grant the app user full access to the database
# (Scaleway creates databases owned by _rdb_superadmin; the app user needs explicit grants)
log "Granting '$DB_USER' ALL privileges on '$DB_NAME'..."
scw rdb privilege set \
  instance-id="$RDB_ID" \
  database-name="$DB_NAME" \
  user-name="$DB_USER" \
  permission=all \
  region="$REGION"
ok "Privileges granted"

# Get the endpoint
RDB_IP=$(scw rdb instance get "$RDB_ID" region="$REGION" -o json | jq -r '.endpoints[0].ip')
RDB_PORT=$(scw rdb instance get "$RDB_ID" region="$REGION" -o json | jq -r '.endpoints[0].port')
DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${RDB_IP}:${RDB_PORT}/${DB_NAME}?sslmode=require"
save_state "DATABASE_URL" "$DATABASE_URL"
ok "Database endpoint: ${RDB_IP}:${RDB_PORT}"

# ── build and push API image ──────────────────────────────────────────────────
API_IMAGE="${REGISTRY_ENDPOINT}/${PROJECT_NAME}-api:latest"

log "Logging in to Scaleway Container Registry..."
scw registry login region="$REGION"

log "Building API image (linux/amd64)..."
docker build --platform linux/amd64 -f "$REPO_ROOT/Dockerfile.api" -t "$API_IMAGE" "$REPO_ROOT"
log "Pushing API image..."
docker push "$API_IMAGE"
ok "API image pushed: $API_IMAGE"
# Give the registry a moment to propagate before Scaleway Serverless pulls it
log "Waiting for registry to propagate..."
sleep 15

# ── create API container ──────────────────────────────────────────────────────
if [[ -z "${API_CONTAINER_ID:-}" ]]; then
  log "Creating API serverless container..."
  API_CONTAINER_ID=$(scw container container create \
    name="${PREFIX}-api" \
    namespace-id="$CONTAINER_NS_ID" \
    registry-image="$API_IMAGE" \
    port=3001 \
    cpu-limit=1120 \
    memory-limit=1120 \
    min-scale=0 \
    max-scale=5 \
    environment-variables.NODE_ENV=production \
    secret-environment-variables.0.key=DATABASE_URL \
    secret-environment-variables.0.value="$DATABASE_URL" \
    region="$REGION" \
    -o json | jq -r '.id')
  save_state "API_CONTAINER_ID" "$API_CONTAINER_ID"
  ok "API container created: $API_CONTAINER_ID"
else
  log "Updating API container image..."
  scw container container update "$API_CONTAINER_ID" \
    registry-image="$API_IMAGE" \
    region="$REGION" > /dev/null
  ok "API container updated: $API_CONTAINER_ID"
fi

deploy_container "$API_CONTAINER_ID" "API container"

API_DOMAIN=$(scw container container get "$API_CONTAINER_ID" region="$REGION" -o json | jq -r '.domain_name')
API_URL="https://${API_DOMAIN}"
ok "API live at: $API_URL"

# ── run migrations ────────────────────────────────────────────────────────────
# Non-fatal: if the DB isn't reachable from the local machine the script keeps
# going.  The API container runs migrations at startup so they will be applied
# once the DB is accessible.
log "Running database migrations..."
if docker run --rm \
     -e DATABASE_URL="$DATABASE_URL" \
     "$API_IMAGE" \
     node dist/api/migrate.js; then
  ok "Migrations complete"
else
  warn "Migrations failed — the API container will retry at startup."
  warn "  To run manually: docker run --rm -e DATABASE_URL='...' $API_IMAGE node dist/api/migrate.js"
fi

# ── build and push UI image ───────────────────────────────────────────────────
UI_IMAGE="${REGISTRY_ENDPOINT}/${PROJECT_NAME}-ui:latest"

log "Building UI image (linux/amd64, baking API_URL=${API_URL})..."
docker build --platform linux/amd64 -f "$REPO_ROOT/Dockerfile.ui" \
  --build-arg API_URL="$API_URL" \
  -t "$UI_IMAGE" \
  "$REPO_ROOT"
log "Pushing UI image..."
docker push "$UI_IMAGE"
ok "UI image pushed: $UI_IMAGE"
log "Waiting for registry to propagate..."
sleep 15

# ── create UI container ───────────────────────────────────────────────────────
if [[ -z "${UI_CONTAINER_ID:-}" ]]; then
  log "Creating UI serverless container..."
  UI_CONTAINER_ID=$(scw container container create \
    name="${PREFIX}-ui" \
    namespace-id="$CONTAINER_NS_ID" \
    registry-image="$UI_IMAGE" \
    port=3000 \
    cpu-limit=560 \
    memory-limit=560 \
    min-scale=0 \
    max-scale=5 \
    environment-variables.NODE_ENV=production \
    environment-variables.NEXT_PUBLIC_API_URL="$API_URL" \
    region="$REGION" \
    -o json | jq -r '.id')
  save_state "UI_CONTAINER_ID" "$UI_CONTAINER_ID"
  ok "UI container created: $UI_CONTAINER_ID"
else
  log "Updating UI container image..."
  scw container container update "$UI_CONTAINER_ID" \
    registry-image="$UI_IMAGE" \
    region="$REGION" > /dev/null
  ok "UI container updated: $UI_CONTAINER_ID"
fi

deploy_container "$UI_CONTAINER_ID" "UI container"

UI_DOMAIN=$(scw container container get "$UI_CONTAINER_ID" region="$REGION" -o json | jq -r '.domain_name')
ok "UI live at: https://${UI_DOMAIN}"

# ── summary ───────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN} Deployment complete!${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  UI:              https://${UI_DOMAIN}"
echo "  API:             ${API_URL}"
echo "  API health:      ${API_URL}/health"
echo "  API ready:       ${API_URL}/ready"
echo ""
echo "  Registry:        ${REGISTRY_ENDPOINT}"
echo "  API container:   ${API_CONTAINER_ID}"
echo "  UI container:    ${UI_CONTAINER_ID}"
echo ""
echo -e "  ${YELLOW}GitHub Actions secrets to configure:${NC}"
echo "    SCW_REGISTRY_ENDPOINT = ${REGISTRY_ENDPOINT}"
echo "    SCW_API_CONTAINER_ID  = ${API_CONTAINER_ID}"
echo "    SCW_UI_CONTAINER_ID   = ${UI_CONTAINER_ID}"
echo "    DATABASE_URL          = (see $STATE_FILE)"
echo "    API_URL               = ${API_URL}"
echo ""
echo "  State saved to: $STATE_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
