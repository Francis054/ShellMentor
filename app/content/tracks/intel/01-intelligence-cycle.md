---
slug: intel-01-intelligence-cycle
title: The intelligence cycle and types of threat intelligence
minutes: 15
objectives:
  - Define cyber threat intelligence and how it differs from raw data
  - Describe each stage of the intelligence cycle
  - Distinguish strategic, operational, tactical and technical intelligence and their audiences
quiz:
  - prompt: Which stage of the intelligence cycle defines what the organisation needs to know?
    choices: ["Collection", "Direction (planning and requirements)", "Dissemination", "Processing"]
    answer: 1
    explanation: Direction, also called planning and requirements, sets the intelligence requirements. Everything else is driven by these questions.
  - prompt: A two-page report for the board of a Ghanaian bank about how ransomware groups are targeting African financial institutions is mainly which type of intelligence?
    choices: ["Technical", "Tactical", "Strategic", "None, it is just news"]
    answer: 2
    explanation: Strategic intelligence is high-level and focused on trends, risk and business impact, for executives and boards making long-term decisions.
  - prompt: A list of malicious IP addresses and file hashes to load into the firewall and EDR is best described as what?
    choices: ["Strategic intelligence", "Technical intelligence (indicators)", "Operational intelligence", "A risk register"]
    answer: 1
    explanation: Machine-readable indicators such as IPs, domains and hashes are technical intelligence. They are useful but short-lived.
  - prompt: In two or three sentences, explain why the feedback stage matters in the intelligence cycle.
    rubric: A full answer mentions (1) that consumers say whether the intelligence was useful, timely and actionable, (2) that this refines or changes the requirements, and (3) that without feedback the team produces reports nobody uses.
    points: 2
    explanation: Feedback tells the intel team whether its products actually helped the SOC, IT or leadership make decisions. It refines the requirements for the next cycle, so effort goes into intelligence people actually use.
---
## Data, information, intelligence

Cyber threat intelligence (CTI) is **analysed information about threats that helps someone make a decision**. Compare:

- **Data:** `198.51.100.23 connected to port 443`.
- **Information:** that IP appears in a public blocklist for phishing hosting.
- **Intelligence:** a phishing kit hosted on that IP is impersonating a Ghanaian bank's internet banking login. It started this week and targets customers through SMS. We should block it, warn customers and ask the hosting provider to take it down.

Intelligence answers "so what?" and "what should we do?" If it does not lead to a decision or action, it is just noise.

## The intelligence cycle

1. **Direction (planning and requirements).** Decide what you need to know. Write **priority intelligence requirements (PIRs)**, for example: *"Which threat actors are targeting mobile money platforms in West Africa, and how do they get in?"* or *"Are any vulnerabilities in our internet-facing VPN being actively exploited?"*
2. **Collection.** Gather data from the right sources: internal logs and incidents, open sources (vendor blogs, CISA KEV, NVD, CERT-GH advisories, news), sharing communities, commercial feeds, and dark-web monitoring if you are authorised to do it.
3. **Processing.** Normalise, translate, de-duplicate and structure the data. For example, convert a vendor PDF into a list of indicators, or tag each item with a source and date.
4. **Analysis.** Turn information into judgements. Is it relevant to us? How confident are we? What is the likely impact? Use clear confidence language (low, moderate, high) and separate facts from assessment.
5. **Dissemination.** Deliver the result to the right audience in the right format and at the right time, with the right handling label (TLP, covered in the next lesson).
6. **Feedback.** Ask whether it helped. Then refine the requirements and start again.

The cycle is continuous. A Ghanaian telco's intel team might run a daily cycle for the SOC and a quarterly one for the board.

## Four types of intelligence

### Strategic

- **Audience:** executives, the board, regulators.
- **Content:** trends, motives, geopolitical context and business risk. For example: *fraud targeting mobile money is rising across the region, and here is what it means for our investment in fraud monitoring*.
- **Format:** short reports and briefings in plain language, without jargon.

### Operational

- **Audience:** IR leads, SOC managers, threat hunters.
- **Content:** details about specific campaigns or upcoming attacks: who, what, when and how. For example: *a phishing campaign using fake CAGD payslip notices is targeting ministry staff this week*.

### Tactical

- **Audience:** SOC analysts, detection engineers, defenders.
- **Content:** adversary **TTPs** (tactics, techniques and procedures), often mapped to MITRE ATT&CK. For example: *the group uses password spraying against VPNs, then RDP and PowerShell to move laterally*.

### Technical

- **Audience:** security tools and the engineers who feed them.
- **Content:** **indicators of compromise**, such as IPs, domains, URLs and file hashes, usually in machine-readable formats (STIX, CSV).
- **Shelf life:** short. Attackers change IPs and domains quickly.

Some frameworks merge "technical" into "tactical". What matters is matching the content and format to the audience.

## Sources to start with

- Internal: your own incidents, SIEM data and phishing reports. These are often the most relevant intelligence you have.
- National: Ghana's Cyber Security Authority and CERT-GH advisories.
- Public: CISA KEV, NVD, vendor threat reports and MITRE ATT&CK group pages.
- Community: sector sharing groups, such as banking-sector CERT forums.

The **Intel** page on this platform shows a live CVE, KEV and news feed with an AI daily digest. Treat the AI summary as a starting point and verify it against the original sources.

## Key takeaways

- Start with **requirements**, not feeds.
- Match the type of intelligence to its audience.
- Always state your confidence and your sources.
