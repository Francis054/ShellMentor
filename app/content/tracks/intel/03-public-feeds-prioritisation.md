---
slug: intel-03-public-feeds-prioritisation
title: "Using public feeds: KEV, NVD, CVSS and EPSS"
minutes: 20
objectives:
  - Explain what CVE, NVD and CVSS each provide
  - Use the CISA Known Exploited Vulnerabilities (KEV) catalogue to identify urgent patches
  - Explain the idea behind EPSS and how it complements CVSS
  - Prioritise a patch backlog using exposure, exploitation and asset criticality
try_it:
  label: Open the Intel feed and find a KEV entry that affects software common in Ghana
  route: /intel
quiz:
  - prompt: What does inclusion in the CISA KEV catalogue tell you about a vulnerability?
    choices: ["It has a CVSS score of 10", "There is reliable evidence it has been exploited in the wild", "It affects only US government systems", "A patch is not available"]
    answer: 1
    explanation: KEV lists vulnerabilities with evidence of active exploitation. That is a strong signal to patch urgently, wherever you are.
  - prompt: What does EPSS estimate?
    choices: ["The financial loss from a breach", "The probability that a vulnerability will be exploited in the wild in the next 30 days", "How hard a vulnerability is to fix", "The CVSS base score"]
    answer: 1
    explanation: EPSS, from FIRST, is a data-driven estimate of the likelihood of exploitation activity in the next 30 days. CVSS measures severity, not likelihood.
  - prompt: Which of these should usually be patched first?
    choices: ["CVSS 9.8 in an internal test library not reachable from any network, not in KEV", "CVSS 7.5 on the internet-facing VPN appliance, listed in KEV", "CVSS 5.0 on a printer, EPSS very low", "All three at the same time, in CVSS order"]
    answer: 1
    explanation: Known exploitation plus internet exposure on a critical access path beats a higher theoretical score on an unreachable component.
  - prompt: In two or three sentences, explain why patching strictly by CVSS score is a weak strategy.
    rubric: A full answer mentions (1) that CVSS base scores measure technical severity, not the likelihood of exploitation, (2) that many high-CVSS issues are never exploited while some medium ones are, and (3) the need to consider exploitation evidence (KEV, EPSS), exposure and asset criticality.
    points: 2
    explanation: CVSS tells you how bad a flaw could be, not whether anyone is exploiting it or whether it matters to your environment. Combining KEV, EPSS, internet exposure and asset criticality puts the limited patching time of a Ghanaian IT team where it reduces the most risk.
---
## The vocabulary

- **CVE** (Common Vulnerabilities and Exposures) is a unique ID for a publicly disclosed vulnerability, for example `CVE-2024-3400`. It is assigned by a CVE Numbering Authority under the CVE Program.
- **NVD** (the US National Vulnerability Database, run by NIST) enriches CVEs with CVSS scores, affected product lists (CPE) and references. NVD has had enrichment backlogs since 2024, so a new CVE may lack a score at first. Check the vendor advisory too.
- **CVSS** (Common Vulnerability Scoring System) scores *severity* from 0.0 to 10.0. Version 3.1 is still the most widely used, and version 4.0 (released November 2023) is being adopted. The base score bands are None (0), Low (0.1–3.9), Medium (4.0–6.9), High (7.0–8.9) and Critical (9.0–10.0).

A CVSS vector such as `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` (9.8) tells you the flaw is reachable over the network, easy to exploit, needs no privileges or user interaction, and has a high impact on confidentiality, integrity and availability.

## CISA KEV: "is anyone actually exploiting this?"

The US Cybersecurity and Infrastructure Security Agency maintains the **Known Exploited Vulnerabilities (KEV) catalogue**. A CVE is added when there is reliable evidence of active exploitation and clear remediation guidance. US federal agencies have binding deadlines to fix KEV entries. Everyone else can use KEV as a free, high-signal priority list.

KEV entries often affect technology that Ghanaian banks, telcos and government agencies run: VPN and firewall appliances, email servers, file transfer software and web application frameworks. The catalogue is published as JSON and CSV, so you can match it automatically against your asset inventory:

```bash
curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json \
  | jq -r '.vulnerabilities[] | select(.vendorProject=="Fortinet") | "\(.cveID)  \(.dateAdded)  \(.vulnerabilityName)"' | head
```

## EPSS: "how likely is exploitation soon?"

The **Exploit Prediction Scoring System (EPSS)**, maintained by FIRST, gives each CVE a probability (0 to 1) that exploitation activity will be observed in the next 30 days, along with a percentile. It is built from real-world data such as exploit code availability and observed attack traffic, and it is updated daily.

- CVSS answers: *how bad would it be?*
- EPSS answers: *how likely is it to be exploited soon?*
- KEV answers: *is it already being exploited?*

EPSS is a probability, not a guarantee. A low score does not mean "safe forever".

## A practical prioritisation model

For a small IT team at an Accra microfinance company, a simple ordering works:

1. **KEV-listed and internet-facing** (VPNs, firewalls, mail gateways, public web apps): patch or mitigate within days, as an emergency change.
2. **KEV-listed and internal**, or **high EPSS and internet-facing**: next in line, within the normal urgent cycle.
3. **High or critical CVSS on crown-jewel systems** (core banking, MoMo integration, customer database): scheduled quickly.
4. **Everything else**: the normal patch cycle, with risk acceptance documented where you cannot patch.

Also consider:

- **Asset criticality.** Does the system hold customer data or move money?
- **Compensating controls.** Is the vulnerable feature disabled? Is the system behind a WAF or only reachable over VPN?
- **Vendor advisories.** Sometimes the fix is a configuration change, not a patch.

## Example triage

```text
Asset                      CVE            CVSS  EPSS  KEV  Exposure  Priority
Branch VPN appliance       CVE-XXXX-1111  9.8   0.94  yes  internet  1 - now
HR web portal (Java)       CVE-XXXX-2222  8.1   0.02  no   internal  3
Staff laptops (browser)    CVE-XXXX-3333  8.8   0.40  yes  users     2
```

(The CVE numbers are placeholders. Use real data from the feed.)

## Try it

Open the **Intel** page. Find one recently added KEV entry, look up its CVSS score and, if available, its EPSS score, and decide which kinds of Ghanaian organisations should care. Compare the AI digest with the original advisory. Did the summary miss anything important?
