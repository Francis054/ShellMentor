---
slug: intel-02-iocs-ttps-tlp
title: IOCs, TTPs, the Pyramid of Pain and TLP 2.0
minutes: 20
objectives:
  - Distinguish indicators of compromise (IOCs) from tactics, techniques and procedures (TTPs)
  - Explain the Pyramid of Pain and why behaviour-based detection lasts longer
  - Defang indicators before sharing them
  - Apply the four TLP 2.0 labels correctly
quiz:
  - prompt: According to the Pyramid of Pain, which indicator is hardest for an attacker to change?
    choices: ["File hash", "IP address", "Domain name", "TTPs"]
    answer: 3
    explanation: TTPs sit at the top of the pyramid. Changing how you operate is far harder than recompiling a binary (new hash) or renting a new server (new IP).
  - prompt: Which is the correctly defanged version of the URL http://pay-momo.example.com/login?
    choices: ["http://pay-momo.example.com/login", "hxxp://pay-momo[.]example[.]com/login", "pay-momo.example.com", "https://pay-momo.example.com/login"]
    answer: 1
    explanation: Replacing http with hxxp and dots with [.] stops the link from being clickable or auto-resolved by tools and chat apps.
  - prompt: "A report is labelled TLP:AMBER+STRICT. Who may you share it with?"
    choices: ["Anyone, publicly", "Your community of peers", "Only within your own organisation, on a need-to-know basis", "Only the named recipients in the meeting"]
    answer: 2
    explanation: AMBER+STRICT restricts sharing to the recipient's own organisation. Plain AMBER also allows the recipient's clients, on a need-to-know basis.
  - prompt: In two or three sentences, explain why a SOC should not rely only on IP and hash blocklists.
    rubric: A full answer mentions (1) that IPs and hashes are trivial for attackers to change (low on the Pyramid of Pain), (2) that blocklists go stale and can cause false positives (for example shared hosting or CDN IPs), and (3) that behaviour or TTP-based detections last longer and catch new variants.
    points: 2
    explanation: Hashes and IPs sit at the bottom of the Pyramid of Pain. An attacker can change them in minutes, and old entries create false positives. Detections built on behaviour, such as a Word document spawning PowerShell, keep working when the indicators change.
---
## IOCs versus TTPs

- **Indicators of compromise (IOCs)** are observable artefacts that suggest malicious activity: file hashes, IP addresses, domains, URLs, email sender addresses, registry keys or file names.
- **TTPs (tactics, techniques and procedures)** describe *how* an adversary operates. For example: *they send fake MoMo reversal SMS messages with a link to a credential-harvesting page, then use the stolen PINs from a new device within an hour*.

IOCs answer "have we seen this exact thing?" TTPs answer "are we seeing this kind of behaviour?" You need both, but they age very differently.

## The Pyramid of Pain

David Bianco's **Pyramid of Pain** ranks indicators by how much pain it causes the attacker when you detect and block them. From bottom to top:

1. **Hash values.** Trivial to change. Recompile or add one byte and you get a new hash.
2. **IP addresses.** Easy. The attacker rents a new VPS or uses a proxy.
3. **Domain names.** Simple, though slightly costlier, because a new domain must be registered.
4. **Network and host artefacts.** Annoying. Examples include URL patterns, user-agent strings, named pipes and registry keys that the tooling creates.
5. **Tools.** Challenging. The attacker must find or build a new tool and learn to use it.
6. **TTPs.** Tough. The attacker must change how they operate.

Lesson for defenders: use IOCs for quick wins, but invest in detections higher up the pyramid. A rule for "Office application spawns PowerShell with an encoded command" catches many campaigns, whatever hash they use.

## Defanging indicators

When you put malicious URLs or IPs in emails, chat, tickets or reports, **defang** them so nobody clicks them by accident and no tool fetches them automatically:

```text
Live:     http://momo-reversal.example.com/verify?id=233
Defanged: hxxp://momo-reversal[.]example[.]com/verify?id=233

Live:     203.0.113.66
Defanged: 203.0.113[.]66

Email:    support@ghana-payroll.example
Defanged: support[@]ghana-payroll[.]example
```

Re-fang them only inside the tool that needs them, such as a blocklist import. Many platforms, including CyberChef and MISP, can defang and re-fang automatically.

## Sharing intelligence: TLP 2.0

The **Traffic Light Protocol (TLP)**, maintained by FIRST, tells recipients how widely they may share information. **TLP 2.0** (August 2022) has these labels:

- **TLP:RED.** For the eyes and ears of the individual recipients only. No further disclosure. Typically used in a meeting or a direct conversation.
- **TLP:AMBER+STRICT.** May be shared only within the recipient's **own organisation**, on a need-to-know basis.
- **TLP:AMBER.** May be shared within the recipient's organisation **and its clients**, on a need-to-know basis.
- **TLP:GREEN.** May be shared within the recipient's **community**, for example the Ghana banking sector's security forum, but not published publicly.
- **TLP:CLEAR.** No restriction on disclosure, subject to copyright. It replaced the older TLP:WHITE.

Practical rules:

- Write the label in full, such as `TLP:AMBER+STRICT`, at the top of the document or the start of the email subject.
- If you need to share wider than the label allows, ask the **original source** for permission.
- TLP is about **sharing**, not classification. It does not replace your organisation's data classification or legal obligations.

## A worked example

Your SOC sees a phishing page impersonating a Ghanaian bank. You share this note with the banking-sector CERT community:

```text
TLP:GREEN
Subject: Credential phishing targeting retail banking customers
Observed: 2026-03-14
Lure: SMS "Your account is suspended, verify at ..."
URL: hxxps://secure-login-gh[.]example[.]com/ib/
Hosting IP: 198.51.100[.]44
TTP: T1566.002 (link), credential harvesting, SMS delivery
Confidence: high (page captured, kit analysed)
Action: block domain/IP; watch for logins from new devices after SMS campaigns
```

The IOCs will change next week. The TTP (an SMS lure, a fake login page, then a takeover from a new device) is what helps other banks build lasting defences.
