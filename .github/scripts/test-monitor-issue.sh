#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

cat > "$tmp/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$GH_CALL_LOG"
if [[ "$1" == "issue" && "$2" == "list" ]]; then
  printf '%s' "${GH_FAKE_ISSUE:-}"
fi
MOCK
chmod +x "$tmp/gh"
printf 'smoke failure details\n' > "$tmp/smoke.log"

export PATH="$tmp:$PATH"
export GH_CALL_LOG="$tmp/calls"
export TITLE="Monitor: production check failed"
export RUN_URL="https://example.test/actions/123"

GH_FAKE_ISSUE="" bash "$root/monitor-issue.sh" failure "$RUN_URL" "$tmp/smoke.log"
grep -Fq "issue create --title $TITLE" "$GH_CALL_LOG"

: > "$GH_CALL_LOG"
GH_FAKE_ISSUE="42" bash "$root/monitor-issue.sh" failure "$RUN_URL" "$tmp/smoke.log"
grep -Fq "issue comment 42" "$GH_CALL_LOG"

: > "$GH_CALL_LOG"
GH_FAKE_ISSUE="42" bash "$root/monitor-issue.sh" recovery "$RUN_URL"
grep -Fq "issue close 42" "$GH_CALL_LOG"

echo "monitor issue handler tests passed"
