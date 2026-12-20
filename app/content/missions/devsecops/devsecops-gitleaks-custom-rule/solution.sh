#!/usr/bin/env bash
# Reference solution for devsecops-gitleaks-custom-rule. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
# Copied repos may be owned by another user; let git (and gitleaks) read them anyway.
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cat > "$T/oyoko.toml" <<'TOML'
title = "Oyoko Telecom rules"

[extend]
useDefault = true

[[rules]]
id = "oyoko-service-token"
description = "Oyoko Telecom internal service token"
regex = '''oyk_svc_[a-z0-9]{24}'''
keywords = ["oyk_svc_"]
TOML
cd ussd-gateway
gitleaks dir . -c "$T/oyoko.toml" --no-banner -f json -r "$T/dir.json" >/dev/null 2>&1 || true
gitleaks git . -c "$T/oyoko.toml" --no-banner -f json -r "$T/git.json" >/dev/null 2>&1 || true
gitleaks dir . -c "$T/oyoko.toml" --max-archive-depth 2 --no-banner -f json -r "$T/arc.json" >/dev/null 2>&1 || true
R='select(.RuleID == "oyoko-service-token")'
echo "plain_file=$(jq -r ".[] | $R | select(.Tags | index(\"decoded:base64\") | not) | .File" "$T/dir.json")"
echo "encoded_file=$(jq -r ".[] | $R | select(.Tags | index(\"decoded:base64\")) | .File" "$T/dir.json")"
echo "history_unique=$(jq "[.[] | $R | .Secret] | unique | length" "$T/git.json")"
echo "first_leak_commit=$(jq -r "[.[] | $R] | sort_by(.Date) | .[0].Commit[:7]" "$T/git.json")"
tok=$(jq -r ".[] | $R | select(.File | contains(\".zip!\")) | .Secret" "$T/arc.json")
echo "archive_token_suffix=${tok: -6}"
