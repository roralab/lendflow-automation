#!/usr/bin/env bash
# Keeps the full Playwright HTML report of a CI run in an encrypted file: the repository is public,
# and the report holds the addresses, passwords and sign-in tokens that the tests used.
#
#   scripts/html-report.sh pack <file>   encrypts playwright-report/ into <file>, with $DATA_KEY
#   scripts/html-report.sh open <file>   opens the artifact downloaded from GitHub, with the
#                                        DATA_KEY of .env.dev
set -euo pipefail
cd "$(dirname "$0")/.."

cipher=(-aes-256-cbc -md sha256 -pbkdf2 -iter 600000 -pass env:DATA_KEY)

command=${1:-}
file=${2:-}
if [ -z "$file" ]; then
  echo "Usage: $0 pack|open <file>" >&2
  exit 1
fi

case "$command" in
  pack)
    : "${DATA_KEY:?is not set}"
    tar -cz playwright-report | openssl enc -e -salt "${cipher[@]}" -out "$file"
    ;;
  open)
    DATA_KEY=$(sed -n 's/^DATA_KEY=//p' .env.dev)
    export DATA_KEY
    : "${DATA_KEY:?is not set in .env.dev}"
    folder=$(mktemp -d)
    trap 'rm -rf "$folder"' EXIT
    # GitHub hands out every artifact as a zip file; Safari unpacks it by itself.
    if [[ "$file" == *.zip ]]; then
      unzip -q "$file" -d "$folder"
      file=$(find "$folder" -name '*.enc' | head -n 1)
    fi
    if ! openssl enc -d "${cipher[@]}" -in "$file" -out "$folder/report.tar.gz" 2> /dev/null; then
      echo "Cannot decrypt $file: DATA_KEY in .env.dev differs from the GitHub secret." >&2
      exit 1
    fi
    tar -xzf "$folder/report.tar.gz" -C "$folder"
    pnpm exec playwright show-report "$folder/playwright-report"
    ;;
  *)
    echo "Unknown command: $command" >&2
    exit 1
    ;;
esac
