---
slug: intel-04-intel-to-action
title: "Turning intelligence into action: briefs, detections and attribution caution"
minutes: 20
objectives:
  - Write a short, actionable intelligence brief with BLUF, confidence and recommendations
  - Explain what a Sigma rule is and sketch one from a TTP
  - Explain why attribution must be handled with caution
quiz:
  - prompt: What does BLUF stand for in an intelligence brief?
    choices: ["Basic Log Upload Format", "Bottom Line Up Front", "Blue Team Lead Uses First", "Best Likely Use Factor"]
    answer: 1
    explanation: Bottom Line Up Front means stating the key judgement and the recommended action in the first lines, so that busy readers get the point immediately.
  - prompt: What is Sigma?
    choices: ["A malware family", "A generic, vendor-neutral format for writing log-based detection rules that can be converted to SIEM queries", "A threat actor from West Africa", "A CVSS metric"]
    answer: 1
    explanation: Sigma rules are YAML descriptions of log-based detections. Tools such as pySigma convert them into Splunk, Elastic, Sentinel and other query languages.
  - prompt: A phishing domain is registered through a Ghanaian reseller and the email text mentions Accra. What can you conclude about attribution?
    choices: ["The attacker is definitely in Ghana", "Very little. Infrastructure and language can be bought, borrowed or faked, so you need much stronger evidence", "It is a nation-state", "It is an insider"]
    answer: 1
    explanation: Location of infrastructure, language and lures are weak attribution signals that are easy to fake (false flags). Attribution requires multiple independent lines of evidence and should come with an explicit confidence level.
  - prompt: In two or three sentences, explain why a SOC usually benefits more from detecting the TTP than from knowing exactly which group is behind an attack.
    rubric: A full answer mentions (1) that defensive actions (block, detect, patch) are largely the same regardless of who the actor is, (2) that attribution is slow, uncertain and prone to error or false flags, and (3) that TTP-based detection catches other actors using the same methods.
    points: 2
    explanation: The defensive steps (detect the behaviour, close the gap, contain the incident) rarely depend on who the attacker is, and attribution is slow and easily misled. Detecting the technique also protects you against every other group that uses it.
---
## Intelligence must change something

The test of intelligence is simple: **did someone make a better decision or take an action because of it?** This lesson covers three ways to make that happen: a clear brief, a detection rule, and disciplined analysis that avoids overclaiming.

## Writing a short intel brief

Executives and SOC leads are busy. Use this structure:

1. **BLUF (Bottom Line Up Front).** One or two sentences: what is happening, what it means for us, and what we should do.
2. **Key judgements**, each with a confidence level (low, moderate or high) and the reason for it.
3. **Details**: what was observed, with timeline, TTPs (ATT&CK IDs) and defanged IOCs.
4. **Recommendations**: specific actions, each with a suggested owner.
5. **Sources and handling**: where the information came from, and the TLP label.

Example:

```text
TLP:AMBER
INTEL BRIEF 2026-014 - SMS phishing targeting our MoMo merchants
BLUF: Since 10 March, an SMS campaign has impersonated our merchant
support line to steal merchant PINs. We assess with HIGH confidence it
will continue this month. Recommend blocking the domains below, warning
merchants via the app, and adding a detection for new-device logins
within 1 hour of a PIN reset.

Key judgements
- HIGH: 37 merchants reported the SMS; 4 confirmed account takeovers.
- MODERATE: the same kit targeted another regional fintech (partner sharing, TLP:GREEN).

Indicators: hxxps://merchant-verify[.]example[.]com, 198.51.100[.]61
TTPs: T1566 (SMS link, credential phishing), T1078 (valid accounts)
Owners: Fraud ops (merchant comms), SOC (detection), IT (DNS block)
```

Keep it to one page. Put the long technical detail in an appendix.

## From TTP to detection: the Sigma idea

**Sigma** is an open, vendor-neutral format for describing log-based detections in YAML. You write the logic once, then convert it, for example with `sigma-cli` and pySigma backends, into Splunk SPL, Elastic, Microsoft Sentinel KQL and other formats. This makes it easy to share detections across organisations that use different SIEMs.

A simplified rule for "Office application spawns PowerShell":

```yaml
title: Office application spawning PowerShell
id: 5b7e2c1a-0000-4000-8000-000000000001
status: experimental
description: Detects Word or Excel starting PowerShell, common after malicious attachments
logsource:
  product: windows
  category: process_creation
detection:
  selection_parent:
    ParentImage|endswith:
      - '\winword.exe'
      - '\excel.exe'
  selection_child:
    Image|endswith:
      - '\powershell.exe'
      - '\pwsh.exe'
  condition: selection_parent and selection_child
falsepositives:
  - Rare legitimate macros used by finance teams
level: high
tags:
  - attack.execution
  - attack.t1059.001
```

Converting it (the exact commands depend on the backends you have installed):

```bash
sigma convert -t splunk -p sysmon office_spawn_powershell.yml
```

Good detection habits:

- Test against real data. How many hits did it produce last month?
- Document the known false positives, and tune with care.
- Aim high on the Pyramid of Pain: detect behaviour, not just hashes.
- Track coverage against ATT&CK so you can see your gaps.

## Attribution: proceed with caution

It is tempting to say "this was Group X". Be careful:

- **Infrastructure is cheap and shared.** VPS providers, bulletproof hosting and compromised servers are used by many actors.
- **Tools are shared or leaked.** Commodity malware and commercial red-team tools are used by many different groups.
- **False flags are real.** Language strings, time zones and lures can be planted deliberately.
- **Bias creeps in.** Analysts can anchor on the first hypothesis. Use structured techniques, such as the analysis of competing hypotheses, and get peer review.

Professional practice:

- Separate **observed facts** from **assessments**.
- Use calibrated confidence language and explain the gaps in your evidence.
- Ask whether attribution changes the decision at all. For most SOCs and SMEs, the response (block, detect, patch, educate) is the same whoever the actor is.
- Public attribution, especially to a state, has legal and diplomatic consequences. Leave it to the appropriate authorities, such as the CSA and law enforcement.

## Key takeaways

- Lead with the bottom line and recommendations.
- Turn TTPs into detections you can test and share.
- Be humble about attribution, and always state your confidence.
