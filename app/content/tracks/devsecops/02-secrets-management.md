---
slug: devsecops-02-secrets-management
title: "Secrets management: leaks, gitleaks and rotation"
minutes: 20
objectives:
  - Explain how secrets leak into source code and why Git history makes it worse
  - Scan a repository with gitleaks and interpret the findings
  - Respond correctly to a leaked secret, rotating it before cleaning history
  - Prevent future leaks with pre-commit hooks and a secrets manager
try_it:
  label: Start the "Leaky repository (DevSecOps)" lab and run gitleaks
  route: /pentest
quiz:
  - prompt: A developer committed an API key, then deleted it in the next commit. Is the key still exposed?
    choices: ["No, the latest version of the file does not contain it", "Yes, it remains in the Git history and in any clones or forks", "Only if the repository is private", "No, Git removes deleted lines automatically"]
    answer: 1
    explanation: Git keeps every commit. Anyone with a clone, a fork or access to the history can retrieve the key. That is why gitleaks scans all commits.
  - prompt: You find a live payment-gateway secret key in a public repository. What is the first thing to do?
    choices: ["Rewrite the Git history to remove it", "Revoke or rotate the key at the provider, then check its usage logs for abuse", "Make the repository private and do nothing else", "Email the developer to be more careful"]
    answer: 1
    explanation: Assume the key is compromised. Rotate or revoke it first, then review the provider logs for misuse. Cleaning history and adding prevention come after. They do not make an exposed key safe.
  - prompt: Where should an application running in production get its database password from?
    choices: ["Hard-coded in the source code", "A secrets manager or the platform's secret store, injected at runtime", "A comment in the Dockerfile", "A shared WhatsApp group"]
    answer: 1
    explanation: Secrets should live in a dedicated store, such as HashiCorp Vault, a cloud secrets manager or Kubernetes Secrets with encryption, and be injected at runtime with least-privilege access.
  - prompt: In two or three sentences, explain why a pre-commit secret scan is useful even if the CI pipeline also runs gitleaks.
    rubric: A full answer mentions (1) that pre-commit stops the secret before it ever enters Git history, while CI detects it after it has been committed and pushed, (2) that once pushed, the secret must be treated as exposed and rotated, and (3) that defence in depth applies, because pre-commit hooks can be skipped, so CI remains the backstop.
    points: 2
    explanation: A pre-commit hook catches the secret before it is ever recorded in history or pushed, which avoids a rotation. CI scanning is still needed because hooks can be bypassed or not installed, so the two layers complement each other.
---
## How secrets leak

Secrets are passwords, API keys, tokens, private keys and connection strings. They leak into code all the time:

- *"Just for testing"*, hard-coded in `config.js` and then forgotten.
- `.env` files committed because `.gitignore` was missing.
- Keys pasted into a Dockerfile, a CI YAML file or a Jupyter notebook.
- Debug logs that print full request headers, including `Authorization`.
- Public repositories, or private ones later made public, plus forks and old clones on laptops.

For a Ghanaian fintech, one leaked payment-gateway or MoMo API key can let an attacker initiate transactions, read customer data or run up bills. Automated bots scan public GitHub for keys **within minutes** of a push.

## Why Git history matters

Deleting a secret in a new commit does not remove it. Every earlier commit still contains it, and so does every clone and fork. Scanning must cover the **whole history**, not only the current files.

## Scanning with gitleaks

**gitleaks** detects secrets using regular expressions and entropy rules for hundreds of secret types (AWS keys, Slack tokens, private keys, generic passwords and many more).

```bash
# scan the full git history of a repository (gitleaks v8.19+ syntax)
gitleaks git /path/to/repo -v --redact

# scan files on disk (e.g. a folder that isn't a git repo)
gitleaks dir /path/to/folder -v

# older v8 syntax you will still see in tutorials
gitleaks detect --source /path/to/repo -v
```

Example finding (redacted):

```text
Finding:     DB_PASSWORD = "S3cr*********"
Secret:      S3cr*********
RuleID:      generic-api-key
Entropy:     3.92
File:        config/settings.py
Line:        14
Commit:      4f1c2a9e...
Author:      dev@example.com.gh
Date:        2026-01-22T10:31:07Z
```

Read each finding: what type of secret, in which file, at which commit, and whether it is still valid. Some findings are false positives, such as test fixtures or example values. Mark them in a `.gitleaksignore` file or with an inline `gitleaks:allow` comment after review, never automatically.

## Responding to a leaked secret

Follow this order:

1. **Rotate or revoke** the secret at its source: generate a new key at the provider and disable the old one. Assume the old one is compromised.
2. **Investigate** the provider's access logs for misuse during the exposure window. If you find abuse, treat it as an incident and escalate.
3. **Update** the applications to use the new secret, delivered from a secrets manager.
4. **Clean history** if needed, using `git filter-repo` or BFG, and coordinate with everyone who has clones. This reduces future exposure, but it does **not** undo the leak.
5. **Prevent recurrence**: add pre-commit hooks, CI scanning and developer training.

## Preventing leaks

### Pre-commit hook

Use the `pre-commit` framework so that every developer scans staged changes before committing:

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.0
    hooks:
      - id: gitleaks
```

```bash
pip install pre-commit
pre-commit install
```

Pin `rev` to a release you have checked, and update it regularly.

### CI backstop

Run gitleaks in CI on every push and pull request, and fail the build on new findings. Hooks can be skipped with `--no-verify`, so CI is your safety net.

### Keep secrets out of code entirely

- Use a **secrets manager**, such as HashiCorp Vault, AWS Secrets Manager, Azure Key Vault or GCP Secret Manager, or your CI platform's encrypted secrets.
- Inject secrets at runtime through environment variables or mounted files, with least-privilege access.
- Prefer **short-lived credentials** (OIDC federation from CI to the cloud) over long-lived keys.
- Add `.env` and similar files to `.gitignore` from day one, and commit a `.env.example` with placeholder values.

## Try it

Go to the **lab console** and start the **"Leaky repository (DevSecOps)"** lab. Run **gitleaks** against the `leaky-app` repository. For each finding, note the secret type, file, commit and date, then write the response steps you would take if this were your company's real repository.
