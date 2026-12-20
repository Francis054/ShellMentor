#!/usr/bin/env bash
# Reference solution for devsecops-bandit-agent-portal. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# bandit exits 1 when it finds issues, which is expected here
bandit -r agent-portal -f json -o "$T/b.json" -q || true
python3 - "$T/b.json" <<'PY'
import json, sys, os
r = json.load(open(sys.argv[1]))["results"]
print("high_count=%d" % sum(1 for x in r if x["issue_severity"] == "HIGH"))
sqli = next(x for x in r if "SQL injection" in x["issue_text"])
print("sqli_test_id=" + sqli["test_id"])
print("sqli_line=%d" % sqli["line_number"])
shell = next(x for x in r if x["test_id"].startswith("B60") and "shell=True" in x["issue_text"])
print("cmdi_test_id=" + shell["test_id"])
pw = next(x for x in r if x["test_id"] in ("B105", "B106", "B107"))
print("hardcoded_password_location=%s:%d" % (os.path.basename(pw["filename"]), pw["line_number"]))
PY
