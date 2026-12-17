#!/usr/bin/env bash
set -euo pipefail

pattern='(AIza[0-9A-Za-z_-]{30,}|ya29\.[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16}|sk_(live|test)_[0-9A-Za-z]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[baprs]-[A-Za-z0-9-]{20,}|-----BEGIN ([A-Z ]+ )?PRIVATE KEY-----)'

if git grep -nEI "$pattern" -- .; then
  echo "::error::Potential provider credential or private key found in tracked files"
  exit 1
fi

echo "Extended provider secret scan passed"
