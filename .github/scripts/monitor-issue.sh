#!/usr/bin/env bash
set -euo pipefail

mode="${1:?expected failure or recovery}"
run_url="${2:-}"
log_file="${3:-}"
title="${TITLE:-Monitor: production check failed}"

issue="$(gh issue list --state open --search "$title in:title" --json number --jq '.[0].number // empty')"

case "$mode" in
  failure)
    log_tail=""
    if [[ -n "$log_file" && -f "$log_file" ]]; then
      log_tail="$(tail -c 3000 "$log_file")"
    fi
    body="$(printf 'Run: %s\n\n\`\`\`\n%s\n\`\`\`\n' "$run_url" "$log_tail")"
    if [[ -n "$issue" ]]; then
      gh issue comment "$issue" --body "$body"
    else
      gh issue create --title "$title" --body "$body"
    fi
    ;;
  recovery)
    if [[ -n "$issue" ]]; then
      gh issue close "$issue" --comment "Recovered: $run_url"
    fi
    ;;
  *)
    echo "Unknown mode: $mode" >&2
    exit 2
    ;;
esac
