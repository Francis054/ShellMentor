---
slug: soc-04-incident-response
title: Incident response basics
minutes: 20
objectives:
  - Describe the NIST SP 800-61 incident response lifecycle
  - Choose an appropriate containment action and explain its trade-offs
  - Write a clear escalation summary
  - Explain the incident reporting duty for critical information infrastructure under Act 1038
try_it:
  label: Triage a phishing campaign against a government ministry
  route: /practice/soc-ministry-phishing
quiz:
  - prompt: In the classic NIST SP 800-61 lifecycle, which phase comes after Detection and Analysis?
    choices: ["Preparation", "Containment, Eradication and Recovery", "Post-Incident Activity", "Identification"]
    answer: 1
    explanation: The lifecycle in Rev. 2 is Preparation; Detection and Analysis; Containment, Eradication and Recovery; and Post-Incident Activity (lessons learned).
  - prompt: A finance laptop shows active ransomware encryption. What is the best immediate containment step?
    choices: ["Reboot it to stop the process", "Isolate the host from the network (for example with EDR network containment), keeping it powered on if possible", "Wait until Monday", "Delete the ransom note"]
    answer: 1
    explanation: Network isolation stops spread while preserving volatile evidence in memory. Rebooting may destroy evidence and does not stop encryption elsewhere.
  - prompt: Under Ghana's Cybersecurity Act 2020 (Act 1038), who has a legal duty to report cybersecurity incidents to the Cyber Security Authority?
    choices: ["Every citizen who sees spam", "Owners or operators of designated critical information infrastructure", "Only foreign companies", "No one, reporting is voluntary for all"]
    answer: 1
    explanation: Act 1038 places incident reporting obligations on owners and operators of designated critical information infrastructure (CII). Check the current Act and CSA directives for the exact timelines and procedures.
  - prompt: In two or three sentences, explain the trade-off between disabling a compromised user's account immediately and monitoring it quietly for a while.
    rubric: A full answer mentions (1) that disabling stops further damage quickly, (2) that it may tip off the attacker, who could switch to other access they already have, and (3) that monitoring can reveal scope but risks more harm, so the decision depends on impact and is made by IR leadership.
    points: 2
    explanation: Disabling the account stops the immediate harm but warns the attacker, who may already have other footholds. Quiet monitoring can reveal the full scope, but it accepts more risk, so IR leadership decides based on what is at stake.
---
## When an alert becomes an incident

An **incident** is an event that actually or potentially threatens the confidentiality, integrity or availability of systems or data, or breaks security policy. Once Tier 1 escalates a true positive, incident response (IR) begins. Good IR is calm, documented and planned in advance.

## The NIST SP 800-61 lifecycle

NIST SP 800-61 is the most widely used incident handling guide. Its classic lifecycle (Revision 2) has four phases:

1. **Preparation.** Plans, playbooks, contact lists, tools, logging and training, all in place *before* the incident.
2. **Detection and Analysis.** Confirm the incident, scope it (which hosts, accounts and data), and prioritise it.
3. **Containment, Eradication and Recovery.** Stop the spread, remove the attacker and malware, restore services safely.
4. **Post-Incident Activity.** Hold a lessons-learned review, improve detections and update the plan.

NIST published **Revision 3** in 2025. It reorganises the guidance around the six NIST CSF 2.0 functions (Govern, Identify, Protect, Detect, Respond, Recover), so that incident response is part of overall risk management. The four classic phases are still a useful mental model, and you will see both in practice.

## Containment choices

Containment buys time. Pick the action that fits the evidence:

- **Block an IP or domain.** Fast and low-impact. Good for brute force from one source or for phishing infrastructure. Easy for attackers to get around.
- **Disable an account or reset its credentials.** Use this when an account is compromised (T1078). Also revoke sessions and tokens, because a password reset alone may not end existing cloud sessions.
- **Isolate a host.** Use this when malware or hands-on-keyboard activity is on an endpoint (T1059, T1486). EDR network isolation keeps the machine on, so memory evidence is preserved for forensics.
- **Segment or shut down a service.** A last resort for critical spread, for example cutting a branch network from the core banking system.

Always weigh **business impact**. Isolating the MoMo transaction server at month-end affects thousands of customers. That decision belongs to the incident manager and the business owner, not to a Tier 1 analyst acting alone.

## Escalating well

An escalation should be readable in 30 seconds:

```text
[ESCALATION] P1 - Suspected account compromise, VPN
What:   a.owusu logged in to VPN from 198.51.100.77 at 02:31 GMT after
        412 failed logins from that IP across 57 accounts (password spray).
Impact: account has access to merchant settlement portal.
Done:   source IP blocked on firewall at 02:40; ticket INC-2291.
Ask:    approve disabling a.owusu + session revocation; IR lead to scope.
Evidence: SIEM search link, raw log extract attached.
```

Keep a **timeline** from the first minute: what happened, what you saw and what you did, with times. It feeds the report and any legal process.

## Reporting incidents in Ghana

The **Cybersecurity Act 2020 (Act 1038)** established the **Cyber Security Authority (CSA)**. It provides for the designation of **critical information infrastructure (CII)**, which covers sectors such as finance, energy, telecommunications and government services, and requires owners and operators of CII to **report cybersecurity incidents** to the Authority. The CSA also hosts the national CERT (CERT-GH) and works with sectoral CERTs, for example in banking.

Practical points:

- Know whether your organisation is designated as CII, and what reporting procedure and timeline the current Act and CSA directives require. Do not rely on memory or hearsay. Check the official text.
- Sector regulators may impose their own requirements. For example, the Bank of Ghana's cyber and information security directive applies to regulated financial institutions.
- If personal data is involved, the **Data Protection Act 2012 (Act 843)** and the Data Protection Commission may also be relevant.
- Members of the public and non-CII organisations can also report incidents to the CSA through its official channels.

Your IR plan should name who decides to report, who submits the report, and what information it contains.

## After the incident

Hold a blameless lessons-learned meeting within days, while memories are fresh. Ask what worked, what was slow, and which detection or control would have stopped the attack earlier. Then actually make those changes. That step is where the real value of IR lies.
