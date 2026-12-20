---
slug: devsecops-03-sast-dast-sca-ci
title: SAST, DAST and SCA in the CI pipeline
minutes: 25
objectives:
  - Distinguish SAST, DAST and SCA and what each can and cannot find
  - Run semgrep, a ZAP baseline scan and a dependency scan
  - Explain what an SBOM is and why customers and regulators ask for one
  - Build a CI pipeline that runs security checks with sensible gating
try_it:
  label: Open the DevSecOps workspace
  route: /devsecops
quiz:
  - prompt: Which type of testing analyses source code without running the application?
    choices: ["DAST", "SAST", "Penetration testing", "Load testing"]
    answer: 1
    explanation: Static Application Security Testing (SAST) analyses source code or bytecode for insecure patterns. DAST tests the running application from the outside.
  - prompt: A critical vulnerability is announced in a popular open-source logging library your app imports. Which practice finds affected projects fastest?
    choices: ["DAST", "Software composition analysis (SCA) with an up-to-date SBOM", "Code review of your own code", "Threat modelling"]
    answer: 1
    explanation: SCA tools and SBOMs list your third-party components and versions, so you can query which applications include the vulnerable library.
  - prompt: What does the ZAP baseline scan do?
    choices: ["Runs a full active attack including SQL injection payloads", "Spiders the target and reports issues found passively, without active attacks", "Scans Docker images", "Scans Git history for secrets"]
    answer: 1
    explanation: The baseline scan spiders the application for a short time and reports passive findings, such as missing headers and cookie flags. It is safe enough for CI. The full scan performs active attacks.
  - prompt: In two or three sentences, explain why a team should not fail the build on every security finding from day one.
    rubric: A full answer mentions (1) that existing findings (backlog) and false positives would block all delivery and cause developers to bypass or disable tools, (2) gating on new, high or critical findings with a triaged baseline, and (3) gradually raising the bar while tracking the backlog.
    points: 2
    explanation: Turning on hard gates against hundreds of legacy and false-positive findings stops delivery, and teams then find ways around the tools. Start by blocking only new high or critical issues, triage the backlog separately and tighten the gates over time.
---
## Three complementary views

- **SAST (Static Application Security Testing)** reads your **source code** for insecure patterns, such as SQL built by string concatenation, unsafe deserialisation or hard-coded secrets. It is fast, runs early and points at the exact line. It cannot see runtime configuration and may produce false positives.
- **DAST (Dynamic Application Security Testing)** tests the **running application** from the outside, like an attacker: missing headers, injection, cookie flags. It finds real runtime and configuration problems, but it needs a deployed environment and cannot point at the source line.
- **SCA (Software Composition Analysis)** inventories your **third-party dependencies** and matches them against known vulnerabilities (CVEs and GitHub advisories) and licence issues. Most modern applications are mostly open-source code, so SCA is essential.

None of them replaces the others, or replaces human review and pentesting for business logic flaws such as "a merchant can refund more than they were paid".

## SAST with semgrep

**Semgrep** is an open-source, multi-language static analysis tool with community rules and an easy rule syntax.

```bash
semgrep scan --config auto            # community rules chosen for your languages
semgrep scan --config p/owasp-top-ten --error   # non-zero exit on findings
```

A custom rule that flags string-built SQL queries in Python:

```yaml
rules:
  - id: python-sql-string-concat
    languages: [python]
    severity: ERROR
    message: SQL built with string formatting; use parameterised queries
    pattern-either:
      - pattern: $CUR.execute("..." + $X)
      - pattern: $CUR.execute(f"...")
```

## DAST with the ZAP baseline

**ZAP** (Zed Attack Proxy, now maintained by Checkmarx under the "ZAP by Checkmarx" name, and still open source) provides packaged scans:

```bash
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t https://staging.example.com.gh -r zap-report.html
```

- The **baseline** scan spiders for about a minute and reports passive findings. It is safe for CI against staging.
- The **full** scan performs active attacks. Use it only against environments you are authorised to attack, never against someone else's production system.

## SCA and SBOMs

Dependency scanning tools include OWASP Dependency-Check, `npm audit`, `pip-audit`, GitHub Dependabot, Trivy and Grype.

```bash
pip-audit -r requirements.txt
npm audit --audit-level=high
trivy fs --scanners vuln .
```

An **SBOM** (Software Bill of Materials) is a machine-readable list of every component and version in your software, in formats such as **CycloneDX** or **SPDX**. When the next major library vulnerability is announced, a bank with SBOMs for all its applications can answer "are we affected?" in minutes instead of weeks. Large customers and regulators increasingly ask suppliers for SBOMs.

```bash
syft dir:. -o cyclonedx-json > sbom.cdx.json
grype sbom:sbom.cdx.json --fail-on high
```

## Putting it in CI: GitHub Actions example

```yaml
# Teaching example: in a real pipeline, pin every image and action to a
# specific version or digest instead of :latest / :stable (see below).
name: security
on: [push, pull_request]
permissions:
  contents: read
jobs:
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - name: gitleaks
        run: |
          docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest git /repo --redact -v
  sast:
    runs-on: ubuntu-latest
    container: semgrep/semgrep
    steps:
      - uses: actions/checkout@v4
      - run: semgrep scan --config auto --error --severity ERROR
  sca:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: dependency scan
        run: |
          docker run --rm -v "$PWD:/src" aquasec/trivy:latest fs --scanners vuln --severity HIGH,CRITICAL --exit-code 1 /src
  dast:
    runs-on: ubuntu-latest
    needs: [sast, sca]
    steps:
      - name: ZAP baseline against staging
        run: |
          docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com.gh -I
```

The same idea in GitLab CI is a set of jobs in a `test` stage. GitLab also ships built-in templates for SAST, secret detection and dependency scanning.

```yaml
stages: [test]
include:
  - template: Jobs/SAST.gitlab-ci.yml
  - template: Jobs/Secret-Detection.gitlab-ci.yml
semgrep:
  stage: test
  image: semgrep/semgrep
  script: semgrep scan --config auto --error
```

Supply-chain hygiene for the pipeline itself:

- Pin images and actions to specific versions, or better, to commit SHAs, rather than `latest`.
- Give the pipeline token least privilege (`permissions: contents: read`).
- Protect the main branch so that security jobs must pass.

## Gating without blocking delivery

- **Start in report-only mode**, triage the existing findings, and record accepted ones with a reason.
- **Fail the build only on new high or critical findings.**
- Route findings to developers inside their pull requests, not into a separate portal they never open.
- Measure time to fix, and raise the bar each quarter.
