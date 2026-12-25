#!/usr/bin/env bash
# Prints the spec files that were added or changed between two commits, one per line.
# Deleted specs are left out: there is nothing to run.
set -euo pipefail

base=$1
head=$2

git diff --name-only --diff-filter=d "$base...$head" -- ':(glob)tests/**/*.spec.ts'
