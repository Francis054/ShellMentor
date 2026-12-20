---
slug: grc-04-frameworks-control-mapping
title: "Frameworks and control mapping: ISO/IEC 27001:2022 and NIST CSF 2.0"
minutes: 25
objectives:
  - Describe the structure of ISO/IEC 27001:2022 and its Annex A control themes
  - Name the six functions of NIST CSF 2.0 and what each covers
  - Map a single control across ISO 27001, NIST CSF 2.0 and Ghanaian law
  - Identify audit evidence that shows a control is working
try_it:
  label: Map four controls to NIST CSF 2.0, ISO 27001 themes and Ghanaian law
  route: /practice/grc-control-mapping
quiz:
  - prompt: How many controls does Annex A of ISO/IEC 27001:2022 contain, and in how many themes?
    choices: ["114 controls in 14 domains", "93 controls in 4 themes", "108 controls in 6 functions", "50 controls in 3 themes"]
    answer: 1
    explanation: The 2022 revision has 93 controls in four themes, namely organisational (37), people (8), physical (14) and technological (34). The 2013 edition had 114 controls in 14 domains.
  - prompt: Which function was added in NIST CSF 2.0?
    choices: ["Identify", "Recover", "Govern", "Detect"]
    answer: 2
    explanation: CSF 2.0 (February 2024) added Govern, which covers strategy, roles, policy, risk management and supply chain risk, to the five original functions.
  - prompt: "\"Quarterly restore tests of backups\" maps most directly to which ISO 27001:2022 theme?"
    choices: ["People", "Physical", "Technological", "None"]
    answer: 2
    explanation: Information backup is control 8.13, in the technological theme.
  - prompt: In two or three sentences, explain why an auditor asks for evidence such as logs, tickets or reports, rather than accepting a written policy as proof a control works.
    rubric: A full answer mentions (1) the difference between control design (documented) and operating effectiveness (actually performed), (2) that evidence must cover the audit period and be sampled, for example tickets or logs over several months, and (3) that policies alone can be "shelfware" that nobody follows.
    points: 2
    explanation: A policy shows that the control was designed, not that it operates. Auditors sample records from across the period, such as access review sign-offs, MFA enrolment reports and restore test logs, to confirm the control actually works.
---
## Why frameworks?

Frameworks give you a recognised set of controls, so you don't miss whole areas and can show others that your security is systematic. In Ghana you will mostly meet **ISO/IEC 27001** (certifiable, popular with banks, telcos and outsourcing firms) and the **NIST Cybersecurity Framework (CSF)**, which is free and widely used as a common language. Sector requirements, such as PCI DSS for card payments and Bank of Ghana directives, are layered on top.

## ISO/IEC 27001:2022

ISO/IEC 27001 specifies requirements for an **information security management system (ISMS)**. Its main clauses (4–10) cover:

- context and scope;
- leadership;
- planning, including risk assessment and treatment;
- support (resources, competence, awareness, documented information);
- operation;
- performance evaluation (monitoring, internal audit, management review);
- improvement.

Organisations are certified against these clauses by an accredited certification body.

**Annex A** lists reference controls. You select the ones you need through your risk assessment and justify each inclusion or exclusion in a **Statement of Applicability (SoA)**. The 2022 edition has **93 controls in four themes**:

- **Organisational (5.x): 37 controls**, for example policies, roles, asset inventory, supplier security, incident management, and legal and privacy requirements.
- **People (6.x): 8 controls**, for example screening, awareness and training, disciplinary process, and remote working.
- **Physical (7.x): 14 controls**, for example perimeters, entry controls, equipment protection, and secure disposal.
- **Technological (8.x): 34 controls**, for example endpoint protection, privileged access, authentication, malware protection, vulnerability management, backup, logging, monitoring, cryptography and secure development.

A few controls you will use often (the short names are our own paraphrases, not the standard's wording):

- 5.7: gathering and using threat intelligence
- 5.15: rules for controlling access
- 5.24: planning and preparing for incident management
- 5.34: protecting privacy and personal data
- 6.3: security awareness, education and training
- 8.5: strong authentication mechanisms
- 8.8: handling technical vulnerabilities
- 8.13: backing up information
- 8.15: recording event logs
- 8.16: monitoring for anomalous activity

Use the official standard for the exact control text. ISO/IEC 27002:2022 gives implementation guidance for each control.

## NIST CSF 2.0

NIST released CSF 2.0 in **February 2024**. It applies to organisations of any size and sector, not just critical infrastructure. Its core has **six functions**:

1. **Govern (GV):** strategy, risk appetite, roles and responsibilities, policy, oversight and cybersecurity supply chain risk management. This function is new in 2.0.
2. **Identify (ID):** asset management, risk assessment and improvement.
3. **Protect (PR):** identity management, authentication and access control; awareness and training; data security; platform security; technology infrastructure resilience.
4. **Detect (DE):** continuous monitoring and adverse event analysis.
5. **Respond (RS):** incident management, analysis, reporting and communication, and mitigation.
6. **Recover (RC):** incident recovery plan execution and communication.

Each function has **categories** and **subcategories** with IDs, for example `PR.AA` (Identity Management, Authentication, and Access Control) and `DE.CM` (Continuous Monitoring). Organisations describe their current and target state in **profiles**, and NIST publishes quick-start guides, including guides for small businesses.

## Mapping one control across frameworks

Mapping shows that one well-run control satisfies several obligations at once, which saves a lot of audit effort. Example control: **"MFA is enforced on all administrator and remote access accounts."**

```text
Control:      MFA on all admin and remote access
NIST CSF 2.0: Protect -> PR.AA (identity, authentication, access control)
ISO 27001:    Technological theme -> 8.5 (secure authentication);
              related 8.2 (privileged access) and 5.17 (authentication info)
Ghana law:    Act 1038 - supports security obligations for CII operators and
              CSA directives; Act 843 - a security safeguard protecting personal data
Evidence:     IdP report showing MFA enforced for the admin group; sample of
              sign-in logs with MFA claims; conditional-access policy export;
              exception list approved by risk owner
```

Mapping tips:

- Mappings are **many-to-many**. Pick the *primary* mapping and note related ones.
- Use official cross-references where they exist. NIST publishes informative references through its CSF 2.0 reference tool, which includes mappings to other frameworks.
- Keep a single **control library** in which each control lists its framework references, legal drivers, owner and evidence. Then one test of the control satisfies several audits.

## Evidence: design versus operation

Auditors test two things:

- **Design:** is the control documented and capable of addressing the risk? Evidence includes the policy, the standard and the configuration.
- **Operating effectiveness:** did it actually work throughout the period? Evidence includes samples of logs, tickets, sign-offs and reports.

Good evidence is dated, system-generated where possible, complete for the period, and traceable to the control.

## Try it

Open **grc-control-mapping**. For four controls at a Ghanaian company, choose the NIST CSF 2.0 function, the ISO 27001:2022 theme and the relevant Ghanaian law, then describe the audit evidence you would request.
