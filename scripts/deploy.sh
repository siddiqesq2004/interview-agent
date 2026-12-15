#!/usr/bin/env bash
# Zero-downtime deploy, run on the VPS from the app folder after the new code
# is checked out (see .github/workflows/deploy.yml).
#
# The site runs two copies of the API (backend, backend2) and of the website
# (frontend, frontend2) behind nginx. We restart them one at a time and only
# move on once the restarted copy reports healthy, so students are always
# served by at least one copy. If a new copy never becomes healthy the deploy
# stops and the other copy keeps serving the previous version.
set -euo pipefail

cd "$(dirname "$0")/.."
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi
mkdir -p uploads

log() { echo "==> $*"; }

# Optional: SKIP_BUILD=1 (images already built), FORCE_RECREATE=1 (restart every
# copy even if nothing changed, still one at a time).
RECREATE_FLAG=""
[ "${FORCE_RECREATE:-0}" = "1" ] && RECREATE_FLAG="--force-recreate"

wait_healthy() {
  local name="$1" timeout="${2:-240}" waited=0 status
  while true; do
    status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$name" 2>/dev/null || echo missing)
    if [ "$status" = "healthy" ]; then log "$name is healthy"; return 0; fi
    if [ "$waited" -ge "$timeout" ]; then
      echo "::error::$name did not become healthy within ${timeout}s (status: $status)"
      docker logs --tail 80 "$name" || true
      return 1
    fi
    sleep 3; waited=$((waited + 3))
  done
}

# Restart one service (only if its image or settings changed) and wait for it.
roll() {
  local service="$1" container="$2"
  log "Updating $service"
  $DC up -d --no-build --no-deps $RECREATE_FLAG "$service"
  wait_healthy "$container" 300
}

reload_nginx() {
  local mounted running
  mounted=$(docker inspect -f '{{range .Mounts}}{{.Destination}} {{end}}' nginx_proxy 2>/dev/null || true)
  running=$(docker inspect -f '{{.State.Running}}' nginx_proxy 2>/dev/null || echo false)
  if [[ "$mounted" == *"/etc/nginx/site"* && "$running" == "true" ]]; then
    log "Reloading nginx config"
    docker exec nginx_proxy nginx -t -c /etc/nginx/site/nginx.conf
    docker exec nginx_proxy nginx -s reload -c /etc/nginx/site/nginx.conf
  else
    # First deploy with the new layout: nginx has to be recreated once (a 1-2 second blip).
    log "Starting nginx with the new config layout"
    $DC up -d --no-build --no-deps nginx
  fi
}

# Raise the host nginx connection limit (Ubuntu's default of 768 caps the site
# at a few hundred students at once). Safe: it is tested and rolled back on error.
tune_host_nginx() {
  local conf=/etc/nginx/nginx.conf
  [ -w "$conf" ] && command -v nginx >/dev/null 2>&1 || return 0
  local cur
  cur=$(grep -Eo '^\s*worker_connections\s+[0-9]+' "$conf" | grep -Eo '[0-9]+' | head -1 || true)
  if [ -n "$cur" ] && [ "$cur" -lt 8192 ]; then
    log "Raising host nginx worker_connections from $cur to 16384"
    cp "$conf" "$conf.bak-interview-agent"
    sed -i -E 's/^(\s*)worker_connections\s+[0-9]+;/\1worker_connections 16384;/' "$conf"
    grep -q 'worker_rlimit_nofile' "$conf" || sed -i -E '0,/^events/s//worker_rlimit_nofile 65536;\nevents/' "$conf"
    if nginx -t >/dev/null 2>&1; then
      systemctl reload nginx || nginx -s reload || true
    else
      echo "Host nginx test failed, restoring the previous config"
      cp "$conf.bak-interview-agent" "$conf"
    fi
  fi
}

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  log "Building images (the running site keeps serving during the build)"
  $DC build
  $DC pull -q db pgbouncer redis nginx || true
fi

log "Database, cache and connection pooler"
$DC up -d --no-build db redis
wait_healthy postgres_db 180
wait_healthy redis_cache 120
$DC up -d --no-build pgbouncer
wait_healthy pgbouncer 120

# Second copies first: on the very first run they are brand new, so nothing stops.
roll backend2 fastapi_backend_2
roll frontend2 nextjs_frontend_2
reload_nginx
roll backend fastapi_backend
roll frontend nextjs_frontend

log "Background workers (they finish the job in hand before restarting)"
$DC up -d --no-build --no-deps $RECREATE_FLAG celery_worker speech_worker

# Anything else (and remove containers no longer in the compose file).
$DC up -d --no-build --remove-orphans
reload_nginx

tune_host_nginx || true

docker image prune -f >/dev/null || true
$DC ps
log "Deploy finished"
