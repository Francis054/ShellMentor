---
slug: grc-03-risk-assessment
title: "Risk assessment: from assets to a risk register"
minutes: 20
objectives:
  - Define asset, threat, vulnerability, likelihood, impact and risk
  - Score risks on a 5×5 likelihood × impact matrix
  - Choose a risk treatment option (avoid, mitigate, transfer, accept)
  - Record risks in a risk register with owners and controls
try_it:
  label: Assess four risks for an Accra private clinic
  route: /practice/grc-accra-clinic-risk
quiz:
  - prompt: "A clinic's booking web app runs an unpatched CMS plugin. In risk terms, the unpatched plugin is the:"
    choices: ["Asset", "Threat", "Vulnerability", "Impact"]
    answer: 2
    explanation: The unpatched plugin is a weakness, which makes it a vulnerability. The booking app is the asset, criminals exploiting web apps are the threat, and disruption or a data leak is the impact.
  - prompt: On a 5×5 matrix, a risk with likelihood 4 and impact 5 scores what?
    choices: ["9", "20", "1", "45"]
    answer: 1
    explanation: Risk score = likelihood × impact = 4 × 5 = 20, which is high or critical on most scales.
  - prompt: Buying cyber insurance for ransomware recovery costs is an example of which treatment?
    choices: ["Avoid", "Mitigate", "Transfer", "Accept"]
    answer: 2
    explanation: Insurance transfers part of the financial impact to a third party. Note that it does not transfer accountability or reputational harm.
  - prompt: In two or three sentences, explain when it is reasonable to accept a risk, and what must happen when you do.
    rubric: A full answer mentions (1) that the risk is within the organisation's risk appetite, or that the cost of treatment exceeds the benefit, (2) that the acceptance is made formally by an appropriate risk owner with authority, not by IT alone, and (3) that it is documented in the risk register and reviewed periodically.
    points: 2
    explanation: Accepting is reasonable when the risk is within appetite or treating it would cost more than it saves. The risk owner must sign it off formally, record it in the register and review it regularly, because risks change.
---
## The building blocks

- **Asset**: anything of value, such as patient records, a booking web app, MoMo payment integration, servers, laptops, staff and reputation.
- **Threat**: something that could cause harm, such as ransomware gangs, fraudsters, a careless employee, fire or a power outage (very relevant with unreliable grid supply).
- **Vulnerability**: a weakness a threat can exploit, such as an unpatched system, a shared password, no backups or untrained staff.
- **Likelihood**: how probable it is that the threat exploits the vulnerability within a set period.
- **Impact**: how bad the consequence would be: financial, operational, legal or regulatory (for example under Act 843), reputational or harm to people.
- **Risk** is the combination: *a threat exploiting a vulnerability to harm an asset*, scored as **likelihood × impact**.

Write each risk as a clear sentence:

*Ransomware delivered by phishing could encrypt the clinic's patient record server because staff have not been trained and backups are not offline, causing loss of access to records and possible disclosure of health data.*

## The 5×5 matrix

Score likelihood and impact from 1 to 5 using criteria you define and agree **before** scoring, so that scores are consistent between people.

Likelihood (example criteria):

1. Rare: not expected within 5 years
2. Unlikely: could happen within 5 years
3. Possible: could happen within 1 to 2 years
4. Likely: expected within the year
5. Almost certain: expected within months or already happening

Impact (example criteria for an SME):

1. Negligible: under an hour of disruption, no personal data involved
2. Minor: a short outage, small cost, internal only
3. Moderate: a day of disruption, limited data exposure, some customer complaints
4. Major: several days of disruption, sensitive data exposed, regulator interest
5. Severe: the business stops for an extended period, large-scale sensitive data breach, harm to patients or customers

Risk score = L × I, from 1 to 25. One common banding is 1–4 low, 5–9 medium, 10–16 high and 20–25 critical. Your organisation sets its own bands and appetite.

## Risk treatment

For each risk above your appetite, choose one of four treatments:

- **Avoid**: stop the activity that creates the risk. For example, stop storing card numbers, or switch off an unused legacy portal.
- **Mitigate (reduce)**: apply controls to lower likelihood or impact. This is the most common choice. Examples include MFA, patching, offline backups, training and network segmentation.
- **Transfer (share)**: shift part of the impact to a third party, through cyber insurance or a contract with a payment processor that handles card or MoMo data. Accountability stays with you.
- **Accept**: formally decide to live with the risk because it is within appetite or treatment costs more than it saves. The **risk owner** must sign off, and the risk must be reviewed.

After treatment, re-score the **residual risk**.

## The risk register

The register is the living record of the organisation's risks. A typical entry:

```text
ID:         R-007
Risk:       Ransomware via phishing encrypts patient record server
Asset:      Patient records (EMR server)
Threat:     Criminal ransomware groups
Vuln:       No staff phishing training; backups on same network
Inherent:   L4 x I5 = 20 (Critical)
Treatment:  Mitigate
Controls:   Offline/immutable backups tested monthly; phishing training;
            MFA for remote access; EDR on servers
Owner:      Clinic Director (with IT Manager delivering controls)
Residual:   L2 x I4 = 8 (Medium)
Review:     Quarterly; next 2026-06-30
```

Good practice:

- **The owner is a business role** with the authority to make decisions and spend money, not just "IT".
- Link risks to controls and to evidence (lesson 4).
- Review the register regularly and after major changes or incidents.
- Present the top risks to leadership in business terms.

## Common pitfalls

- Scoring without agreed criteria, so that everyone's "4" means something different.
- Listing threats ("hackers") instead of risk scenarios.
- Treating "accept" as "ignore".
- Never updating the register after the first workshop.

## Try it

Open the scenario **grc-accra-clinic-risk**. For four risks at a private clinic in Accra, which has patient records, a booking web app and MoMo payments, choose the likelihood, impact, treatment and owner, then propose a control.
