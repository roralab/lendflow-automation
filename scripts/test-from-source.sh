#!/usr/bin/env bash
#
# Builds the backend and the web apps from source, starts them on this machine with an empty
# database, runs the tests against them, and removes everything again. Nothing deployed is touched.
#
#   scripts/test-from-source.sh <backend dir> <frontend dir> "<apps>" ["<suites>"]
#   scripts/test-from-source.sh ../lendflow-api ../lendflow-web "customer-web" "SMOKE"
#
# A suite is the tag in the test titles. The suites run in the order given, by default smoke and then
# regression, and the first one that fails stops the rest. Each leaves its report in reports/<suite>.
#
# Needs Docker, Node 22 and pnpm. The frontend build writes to apps/<app>/dist in its directory.
set -euo pipefail

backend=$(cd "$1" && pwd)
frontend=$(cd "$2" && pwd)
read -ra apps <<<"$3"
read -ra suites <<<"${4:-SMOKE REGRESSION}"

cd "$(dirname "${BASH_SOURCE[0]}")/.."
name="ui-tests-$$"
logs=$(mktemp -d)
workers=()
rm -rf reports

cleanup() {
  local status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- backend log"
    docker logs --tail 80 "$name-api" 2>&1 || true
  fi
  for pid in ${workers[@]+"${workers[@]}"}; do kill "$pid" 2>/dev/null || true; done
  docker rm -f "$name-api" "$name-db" >/dev/null 2>&1 || true
  docker network rm "$name" >/dev/null 2>&1 || true
  docker image rm "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

wait_for() { # what url log
  for _ in $(seq 1 60); do
    if curl -sf -m 5 -o /dev/null "$2"; then return; fi
    sleep 1
  done
  echo "$1 does not answer on $2:" >&2
  curl -sS -m 5 -o /dev/null -w "HTTP %{http_code}\n" "$2" >&2 || true
  if [ -n "${3:-}" ]; then cat "$3" >&2; fi
  exit 1
}

echo "--- backend"
docker build --quiet --target runtime --tag "$name" "$backend"
docker network create "$name" >/dev/null
docker run -d --name "$name-db" --network "$name" \
  -e POSTGRES_USER=lendflow -e POSTGRES_PASSWORD=lendflow -e POSTGRES_DB=lendflow \
  postgres:16-alpine >/dev/null
for _ in $(seq 1 30); do
  # Over TCP: while it initialises, Postgres answers on its socket only.
  if docker exec "$name-db" pg_isready -q -h 127.0.0.1 -U lendflow; then break; fi
  sleep 1
done

# The bank officer that approves a verification. The password lives as long as this backend.
export KYC_OFFICER_USERNAME=kyc.officer1
KYC_OFFICER_PASSWORD=$(openssl rand -hex 16)
export KYC_OFFICER_PASSWORD

api=(
  --network "$name"
  -e "DATABASE_URL=postgresql+asyncpg://lendflow:lendflow@$name-db:5432/lendflow"
  -e "JWT_SECRET=$(openssl rand -hex 32)"
  # The tests verify a mobile number with the code that the API returns in this mode.
  -e OTP_MODE=fixed
  -e "STAFF_PASSWORD=$KYC_OFFICER_PASSWORD"
  # Uploads go to a local folder. The default one is not writable inside the image.
  -e STORAGE_DIR=/tmp/storage
)
docker run --rm "${api[@]}" "$name" alembic upgrade head
docker run -d --name "$name-api" "${api[@]}" -p 127.0.0.1::8000 "$name" >/dev/null
# Docker can need a moment before it knows which port it picked.
address=""
for _ in $(seq 1 20); do
  address=$(docker port "$name-api" 8000/tcp 2>/dev/null | head -1) || true
  if [ -n "$address" ]; then break; fi
  sleep 0.5
done
origin="http://$address"
wait_for "The backend" "$origin/ready"

# The Playwright configuration wants an address for every app, also for one that is not under test.
export CUSTOMER_WEB_URL=http://not-started.invalid
export BANKER_WEB_URL=http://not-started.invalid
export LOAN_OPS_WEB_URL=http://not-started.invalid

projects=()
port=${FIRST_PORT:-8791}
for app in "${apps[@]}"; do
  echo "--- $app"
  # Built and served the way Cloudflare does it.
  bash "$frontend/scripts/cf-build.sh" "$app" >"$logs/$app-build.log" 2>&1 || {
    cat "$logs/$app-build.log" >&2
    exit 1
  }
  (
    cd "$frontend/apps/$app"
    exec "$frontend/node_modules/.bin/wrangler" dev --local --ip 127.0.0.1 --port "$port" \
      --inspector-port "$((port + 1000))" --var "API_ORIGIN:$origin"
  ) >"$logs/$app.log" 2>&1 &
  workers+=($!)
  wait_for "$app" "http://127.0.0.1:$port/api/auth/otp-settings" "$logs/$app.log"

  variable=$(tr 'a-z-' 'A-Z_' <<<"$app")_URL
  export "$variable=http://127.0.0.1:$port"
  projects+=("--project=$app")
  port=$((port + 1))
done

for suite in "${suites[@]}"; do
  echo "--- $suite"
  status=0
  ENV=dev pnpm exec playwright test "${projects[@]}" --grep "@$suite" || status=$?
  mkdir -p "reports/$suite"
  cp -R playwright-report test-results "reports/$suite/"
  if [ "$status" -ne 0 ]; then exit "$status"; fi
done
