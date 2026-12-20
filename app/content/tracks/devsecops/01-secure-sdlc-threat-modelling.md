---
slug: devsecops-01-secure-sdlc-threat-modelling
title: "Secure SDLC and shift-left: threat modelling with STRIDE"
minutes: 20
objectives:
  - Explain the secure software development lifecycle and what "shift left" means
  - Run a lightweight threat model using a data flow diagram and STRIDE
  - Turn threats into testable security requirements
try_it:
  label: Open the DevSecOps workspace
  route: /devsecops
quiz:
  - prompt: In STRIDE, what does the "E" stand for?
    choices: ["Encryption", "Elevation of privilege", "Exfiltration", "Exposure"]
    answer: 1
    explanation: STRIDE stands for Spoofing, Tampering, Repudiation, Information disclosure, Denial of service and Elevation of privilege.
  - prompt: A merchant can change the "amount" field in a MoMo payment request after it has been approved. Which STRIDE category is this?
    choices: ["Spoofing", "Tampering", "Repudiation", "Denial of service"]
    answer: 1
    explanation: Unauthorised modification of data, such as an amount in transit or at rest, is tampering. A typical mitigation is a server-side integrity check or signature on the approved transaction.
  - prompt: Why is "shift left" valuable?
    choices: ["It moves security work to the end so developers are not slowed down", "Finding and fixing issues during design and coding is usually far cheaper and faster than after release", "It removes the need for penetration testing", "It means only the security team writes code"]
    answer: 1
    explanation: Security issues found during design or coding are cheaper to fix and never reach customers. Later testing, such as pentests, is still needed. Shift left adds to it rather than replacing it.
  - prompt: "In two or three sentences, turn this threat into a testable security requirement: \"An attacker could brute-force customer PINs on the mobile money API.\""
    rubric: A full answer mentions (1) a specific, measurable control such as lockout or rate limiting after N failed attempts within a time window, (2) a monitoring or alerting element, or additional factors (device binding, OTP), and (3) that it can be verified by a test, for example an automated test that sends N+1 wrong PINs and expects a lock or HTTP 429.
    points: 2
    explanation: "Example: \"The PIN verification endpoint must lock the wallet after 5 failed attempts in 15 minutes and return HTTP 429 for further attempts from that device. Each lock must raise a SOC alert.\" An automated integration test sends 6 wrong PINs and checks for the lock and the alert."
---
## Security belongs in every phase

The **secure software development lifecycle (SSDLC)** builds security activities into each phase of development, instead of bolting on a pentest a week before launch:

1. **Requirements:** define security and privacy requirements, including legal ones such as Act 843 for customer data.
2. **Design:** threat model the architecture and choose secure patterns.
3. **Implementation:** follow secure coding standards, use peer review, keep secrets out of code, and run SAST in the IDE or on pull requests.
4. **Verification:** use SAST, DAST, SCA, security unit tests and pentests for high-risk releases.
5. **Release and deployment:** harden configuration, scan images and IaC, sign artefacts.
6. **Operations:** monitor, manage vulnerabilities, respond to incidents, and feed lessons back.

**Shift left** means moving security activities earlier in this flow. A design flaw found on a whiteboard costs an hour. The same flaw found in production at a Ghanaian bank may cost an incident, a regulator conversation and customer trust. Well-known references include the NIST Secure Software Development Framework (SSDF, SP 800-218) and OWASP SAMM.

## Threat modelling

Threat modelling asks four questions (from the Threat Modeling Manifesto):

1. What are we working on?
2. What can go wrong?
3. What are we going to do about it?
4. Did we do a good enough job?

### Step 1: draw a data flow diagram (DFD)

Keep it simple: external entities, processes, data stores, data flows and **trust boundaries** (where the level of trust changes, for example between the internet and the API, or between the API and the telco's MoMo gateway).

```text
[Customer mobile app] --HTTPS--> (API gateway) --> (Payments service) --> [Transactions DB]
                                                          |
                                         ===== trust boundary =====
                                                          |
                                                 [Telco MoMo API]
```

### Step 2: apply STRIDE to each element and flow

- **S, Spoofing** (authenticity). Can someone pretend to be a customer or the telco callback? *Mitigations:* strong authentication, signed webhooks, and mutual TLS.
- **T, Tampering** (integrity). Can the amount or recipient be changed? *Mitigations:* server-side validation, message signing, and integrity checks.
- **R, Repudiation** (non-repudiation). Can a merchant deny initiating a refund? *Mitigations:* tamper-evident audit logs with user, time and request ID.
- **I, Information disclosure** (confidentiality). Do error messages or logs leak phone numbers or PINs? *Mitigations:* encryption, masking and least privilege.
- **D, Denial of service** (availability). Can a flood of payment requests exhaust the service? *Mitigations:* rate limits, quotas and autoscaling.
- **E, Elevation of privilege** (authorisation). Can a normal user call admin endpoints? *Mitigations:* server-side authorisation checks on every request, and deny by default.

### Step 3: record and rank the threats

For each threat, note the affected element, a short scenario, a risk rating, the mitigation and an owner, and track them as backlog items. Tools such as OWASP Threat Dragon or the Microsoft Threat Modeling Tool help, but a whiteboard and a spreadsheet are enough to start.

## From threats to security requirements

A good requirement is **specific, testable and owned**. Compare:

- Weak: *"The API must be secure."*
- Strong: *"Every request to `/admin/*` must be authorised server-side against the caller's role. Requests from non-admin tokens must return 403. This is verified by automated tests in CI."*

The **OWASP ASVS** (Application Security Verification Standard) is an excellent source of ready-made, testable requirements at three levels of rigour. For example, an app handling MoMo payments should aim for at least ASVS Level 2.

Example user story with security acceptance criteria:

```text
As a customer I want to reset my wallet PIN.
Security acceptance criteria:
- Reset requires OTP to the registered number + national ID check.
- OTP valid 5 minutes, single use, max 3 attempts.
- Successful reset forces logout of all other sessions and sends an SMS notice.
- All resets logged with device ID; alerts on >3 resets per day per account.
```

## Making it stick

- Threat model at design time, then again whenever the architecture changes, for example when you add a new payment provider.
- Keep sessions short and collaborative: developers, architect, product owner and security.
- Track mitigations as backlog items, so they are not forgotten in a document.
- Train developers. Security champions within each team multiply the effect.
