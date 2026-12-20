# Practice missions

Hands-on missions that learners solve in a real Linux terminal (the **workbench**: user `learner`, home `/home/learner`, closed lab network, no internet). An AI coach helps; the server checks answers against the answer key in `mission.yaml`.

## Layout

```
content/missions/
  _shared/wordlists/           installed in the workbench as /opt/wordlists/
    common-dirs.txt            web paths for gobuster (Juice Shop and DVWA paths included)
    passwords.txt              common passwords (includes password, admin123, 123456, abc123)
    users.txt                  common usernames (includes admin)
  <module>/<slug>/
    mission.yaml               card, brief and answer key (schema below)
    files/                     optional; copied read-only to /opt/missions/<slug>/ in the image,
                               then to ~/missions/<slug>/ when the workbench starts
    build.sh                   optional; run ONCE at image build, as root, cwd /opt/missions/<slug>
                               (offline and deterministic: bash, python3 stdlib, git, coreutils, ...)
    solution.sh                required; NEVER copied into the image. Run by the tests inside the
                               workbench (cwd ~/missions/<slug>, as learner, targets reachable).
                               Prints one key=answer line per objective.
```

`module` is one of `pentest`, `soc`, `forensics`, `devsecops`, `intel`, `grc`. Slugs are lower-kebab-case, globally unique and start with the module name.

## mission.yaml

```yaml
slug: soc-momo-ssh-bruteforce
module: soc                    # pentest|soc|forensics|devsecops|intel|grc
title: "Night shift at KwikPay: who broke in?"
level: beginner                # beginner|intermediate|advanced
lab: workbench                 # workbench (no target) | juice-shop | dvwa
minutes: 25
order: 1                       # order within the module
summary: One or two sentences for the mission card.
brief_md: |
  Markdown brief: story, evidence in ~/missions/<slug>/, tools, rules.
objectives:                    # 3-5, getting harder
  - key: attacker_ip
    prompt: Which IP address ran the brute-force attack?
    answers: ["203.0.113.45"]  # compared case-insensitively after trimming and collapsing whitespace
    # or: answer_regex: '^87d08be[0-9a-f]{0,33}$'   (Python re; use answers OR answer_regex)
    points: 10
    hint: A nudge, not the answer.
```

## Rules for authors

- Every answer must be derivable by running commands in the workbench (and against the lab target for pentest missions). `solution.sh` proves it: `#!/usr/bin/env bash`, `set -eu` (NOT pipefail: `head`/`awk exit` closing a pipe early would randomly abort the script), non-interactive, prints exactly the objective keys.
- All organisations, people, IP addresses (RFC 5737 / private ranges), domains (`.example`) and secrets are fictional. Never commit a real-looking secret literally: assemble it in `build.sh` (see `devsecops-git-history-secret`).
- Keep each mission under 2 MB.
- Do not base answers on output that changes between runs or versions (lynis scores, Juice Shop challenge flags, HTTP `Server` headers).

## Current missions

| Module | Order | Slug | Level | Lab |
|---|---|---|---|---|
| pentest | 1 | pentest-juice-recon | beginner | juice-shop |
| pentest | 2 | pentest-dvwa-sqli-rce | intermediate | dvwa |
| pentest | 3 | pentest-leaked-hash-crack | beginner | workbench (build.sh) |
| pentest | 4 | pentest-juice-api-idor | intermediate | juice-shop |
| pentest | 5 | pentest-dvwa-brute-lfi-upload | advanced | dvwa |
| soc | 1 | soc-momo-ssh-bruteforce | beginner | workbench |
| soc | 2 | soc-ministry-c2-hunt | intermediate | workbench |
| soc | 3 | soc-kentekart-weblog-triage | beginner | workbench |
| soc | 4 | soc-hospital-password-spray | intermediate | workbench |
| soc | 5 | soc-telco-beacon-exfil | advanced | workbench |
| forensics | 1 | forensics-usb-deleted-file | beginner | workbench |
| forensics | 2 | forensics-pcap-dns-exfil | intermediate | workbench |
| forensics | 3 | forensics-exif-land-fraud | beginner | workbench (build.sh) |
| forensics | 4 | forensics-linux-server-triage | intermediate | workbench (build.sh) |
| forensics | 5 | forensics-browser-carve | advanced | workbench (build.sh) |
| devsecops | 1 | devsecops-git-history-secret | beginner | workbench (build.sh) |
| devsecops | 2 | devsecops-bandit-agent-portal | intermediate | workbench |
| devsecops | 3 | devsecops-container-config-review | beginner | workbench (build.sh) |
| devsecops | 4 | devsecops-dependency-advisory-audit | intermediate | workbench |
| devsecops | 5 | devsecops-gitleaks-custom-rule | advanced | workbench (build.sh) |
| intel | 1 | intel-yara-kev-triage | beginner | workbench |
| intel | 2 | intel-stix-attack-mapping | intermediate | workbench |
| intel | 3 | intel-ioc-defanged-report | beginner | workbench |
| intel | 4 | intel-phish-feed-jq | intermediate | workbench (build.sh) |
| intel | 5 | intel-actor-infra-pivot | advanced | workbench (build.sh) |
| grc | 1 | grc-clinic-config-audit | beginner | workbench |
| grc | 2 | grc-momo-risk-register | intermediate | workbench |
| grc | 3 | grc-access-review-leavers | beginner | workbench |
| grc | 4 | grc-vendor-risk-scoring | intermediate | workbench |
| grc | 5 | grc-policy-as-code-baseline | advanced | workbench (build.sh) |
