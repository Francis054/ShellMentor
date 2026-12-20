---
slug: grc-01-grc-basics
title: "GRC basics: governance, risk and compliance"
minutes: 15
objectives:
  - Define governance, risk management and compliance and explain how they connect
  - Distinguish policies, standards, procedures and guidelines
  - Describe the roles of the board, management and the three lines model in security
quiz:
  - prompt: "\"All laptops must use full-disk encryption with AES-256 via BitLocker or FileVault\" is best described as a what?"
    choices: ["Policy", "Standard", "Procedure", "Guideline"]
    answer: 1
    explanation: A standard sets specific, mandatory technical requirements that support a policy. The policy might say "company data must be protected at rest". A procedure would give the step-by-step instructions for enabling BitLocker.
  - prompt: Which activity is primarily compliance?
    choices: ["Deciding the organisation's risk appetite", "Checking that the company meets the requirements of the Data Protection Act 2012 (Act 843) and producing evidence", "Choosing which threats are most likely", "Writing the IT strategy"]
    answer: 1
    explanation: Compliance means meeting external obligations (laws, regulations, contracts) and internal ones (policies), and being able to prove it.
  - prompt: Who is ultimately accountable for information security risk in an organisation?
    choices: ["The newest IT intern", "The board and senior management", "The antivirus vendor", "The external auditor"]
    answer: 1
    explanation: Accountability sits with the board and senior management. They can delegate tasks to the CISO and IT, but not their accountability.
  - prompt: In two or three sentences, explain why "being compliant" does not automatically mean "being secure".
    rubric: A full answer mentions (1) that compliance is a minimum baseline or point-in-time check against specific requirements, (2) that threats evolve faster than regulations and audits, and (3) that controls can exist on paper without working well, so risk-based security is needed beyond the checklist.
    points: 2
    explanation: Compliance shows that you met a defined baseline at audit time. Attackers do not follow the checklist, and a control that exists on paper may not work in practice. Risk-based security goes beyond the minimum.
---
## Three words that work together

**GRC** stands for Governance, Risk and Compliance. Together they make sure security is directed by the business, focused on what matters most, and provable to regulators, customers and auditors.

- **Governance** is *how the organisation is directed and controlled*. It covers who decides, who is accountable, how security supports business goals, and how leadership oversees it. Examples: a board-approved information security policy, a CISO reporting to the CEO or a board committee, and a security steering committee.
- **Risk management** is *identifying, assessing and treating risks* to an acceptable level, guided by the organisation's **risk appetite** (how much risk leadership will accept to pursue its goals).
- **Compliance** is *meeting obligations and proving it*. Obligations include laws (in Ghana, Act 1038 and Act 843), sector rules (for example, Bank of Ghana directives for banks), contracts (for example, PCI DSS for card payments) and internal policies.

Think of it this way: governance sets direction, risk management decides priorities, and compliance checks that obligations are met. A mature organisation, such as a Ghanaian bank or a large telco, connects all three. An SME in Kumasi may start with a single person doing all three on a small scale, and that is fine.

## The documentation hierarchy

Security documents form a hierarchy, from the general to the specific:

1. **Policy.** A high-level statement of intent and rules, approved by leadership. It changes rarely. Example: *"Access to systems is granted on a least-privilege, need-to-know basis and reviewed regularly."*
2. **Standard.** Specific, mandatory requirements that support a policy. Example: *"Passwords must be at least 14 characters; MFA is required for all remote and admin access."*
3. **Procedure.** Step-by-step instructions for doing a task the right way. Example: *"How to onboard a new staff member's account in Active Directory: steps 1 to 9."*
4. **Guideline.** Recommended but optional advice. Example: *"Consider using a password manager to generate passphrases."*

A common mistake is to put technical details in the policy. Every time the technology changes, the board would have to re-approve the document. Keep policies short and stable, and put the specifics in standards and procedures.

## Roles and lines of defence

The **three lines model** (from the Institute of Internal Auditors) is widely used in Ghanaian banks and large organisations:

- **First line:** operational management and IT, who own and run the controls day to day.
- **Second line:** risk management, compliance and information security functions, which set frameworks and challenge and monitor the first line.
- **Third line:** internal audit, which gives independent assurance to the board.

The **board** and senior management hold accountability. **External auditors and regulators** provide outside assurance.

Other key roles:

- **Asset or risk owners** are the business managers accountable for specific systems and risks, for example the Head of Payments for the MoMo integration.
- A **Data Protection Supervisor** may be appointed under Act 843 to oversee data protection compliance. Check the Data Protection Commission's current guidance.

## What GRC work looks like day to day

- Maintaining the policy set and making sure staff acknowledge it.
- Running risk assessments and keeping the **risk register** up to date (lesson 3).
- Mapping controls to frameworks and laws (lesson 4).
- Collecting **evidence** for audits, such as access review records, training completion and backup test results.
- Tracking audit findings until they are closed.
- Reporting to leadership in business language.

## Key takeaways

- Governance gives direction, risk management sets priorities, and compliance provides proof.
- Policies say *what* and *why*, standards say *what exactly*, and procedures say *how*.
- Compliance is the floor, not the ceiling.
