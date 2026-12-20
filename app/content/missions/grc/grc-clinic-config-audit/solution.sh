#!/usr/bin/env bash
# Reference solution for grc-clinic-config-audit. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
E=server-snapshot/etc
echo "permit_root_login=$(grep -E '^[[:space:]]*PermitRootLogin' "$E/ssh/sshd_config" | awk '{print $2}' | head -n1)"
echo "pass_max_days=$(awk '$1=="PASS_MAX_DAYS"{print $2}' "$E/login.defs")"
echo "uid0_account=$(awk -F: '$3==0 && $1!="root"{print $1}' "$E/passwd")"
echo "empty_password_account=$(awk -F: '$2==""{print $1}' "$E/shadow")"
echo "retention_control=$(grep -i 'retention' controls.csv | cut -d, -f1)"
