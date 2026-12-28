#!/usr/bin/env bash
#
# Builds the backend and the apps under test from source, starts them on this machine with an empty
# database, runs the tests against them, and removes everything again. Nothing deployed is touched.
#
#   scripts/test-from-source.sh <backend dir> <frontend dir> "<apps>" ["<suites>"]
#   scripts/test-from-source.sh ../lendflow-api ../lendflow-web "customer-web" "SMOKE"
#   scripts/test-from-source.sh ../lendflow-api "" "api"
#
# The app "api" stands for the backend itself: its tests need no web app and no frontend directory.
#
# A suite is the tag in the test titles. The suites run in the order given, by default smoke and then
# regression, and the first one that fails stops the rest. Each leaves its report in reports/<suite>.
#
# Needs Docker, Node 22 and pnpm. The frontend build writes to apps/<app>/dist in its directory.
set -euo pipefail

backend=$(cd "$1" && pwd)
frontend=${2:+$(cd "$2" && pwd)}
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

# Bank staff for this backend only, encrypted the way the tests expect. The real accounts and their
# key are not needed here.
staff_password=$(openssl rand -hex 16)
DATA_KEY=$(openssl rand -base64 32)
ENCRYPTED_DATA_DIR="$logs/data"
export DATA_KEY ENCRYPTED_DATA_DIR
mkdir -p "$ENCRYPTED_DATA_DIR/banker-web"
STAFF_PASSWORD=$staff_password node --experimental-strip-types --no-warnings --input-type=module -e "
  import { writeFileSync } from 'node:fs';
  import { encrypt } from './helpers/encryption.ts';
  const kycOfficer = { username: 'kyc.officer1', password: process.env.STAFF_PASSWORD };
  writeFileSync(
    process.env.ENCRYPTED_DATA_DIR + '/banker-web/accounts.enc',
    encrypt(JSON.stringify({ kycOfficer }), process.env.DATA_KEY),
  );
"

api=(
  --network "$name"
  -e "DATABASE_URL=postgresql+asyncpg://lendflow:lendflow@$name-db:5432/lendflow"
  -e "JWT_SECRET=$(openssl rand -hex 32)"
  # The tests verify a mobile number with the code that the API returns in this mode.
  -e OTP_MODE=fixed
  -e "STAFF_PASSWORD=$staff_password"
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
export API_URL=$origin
for app in "${apps[@]}"; do
  projects+=("--project=$app")
  if [ "$app" = api ]; then continue; fi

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
