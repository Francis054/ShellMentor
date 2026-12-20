#!/usr/bin/env bash
# Reference solution for devsecops-git-history-secret. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
# Copied repos may be owned by another user; let git (and gitleaks) read them anyway.
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cd momo-merchant-api
# The working tree is clean today...
gitleaks dir . --no-banner -r "$T/dir.json" -f json >/dev/null 2>&1 || true
# ...but the history is not.
gitleaks git . --no-banner -r "$T/git.json" -f json >/dev/null 2>&1 || true
python3 - "$T/git.json" <<'PY'
import json, sys
f = json.load(open(sys.argv[1]))[0]
print("rule_id=" + f["RuleID"])
print("leaked_file=" + f["File"])
print("leak_commit=" + f["Commit"][:7])
print("leak_author_email=" + f["Email"])
PY
echo "fix_commit_message=$(git log --format=%s -n1 -- config/settings.py)"
