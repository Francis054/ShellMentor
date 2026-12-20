---
slug: soc-01-what-a-soc-does
title: What a SOC does
minutes: 15
objectives:
  - Describe the purpose of a Security Operations Centre and its analyst tiers
  - Explain what a SIEM does with logs
  - Walk through the alert lifecycle from detection to closure
  - Distinguish true positives, false positives and benign true positives, and define MTTD and MTTR
quiz:
  - prompt: An alert fires for "multiple failed logins". You find it was an IT admin who mistyped their password five times, and the rule worked as designed. What is the best classification?
    choices: ["True positive", "False positive", "Benign true positive", "False negative"]
    answer: 2
    explanation: The rule correctly detected the behaviour it was built for, but the activity was not malicious. That is a benign true positive. A false positive is when the rule fires on something it should not have matched.
  - prompt: Which tier usually performs first-line alert triage?
    choices: ["Tier 1", "Tier 2", "Tier 3", "The CISO"]
    answer: 0
    explanation: Tier 1 analysts monitor the queue and triage alerts. Tier 2 investigates escalations in depth, and Tier 3 hunts threats and handles complex incidents and engineering.
  - prompt: What does MTTD measure?
    choices: ["The average time to detect a threat after it begins", "The average time to deploy a patch", "The total number of alerts per day", "The time to train a new analyst"]
    answer: 0
    explanation: MTTD (mean time to detect) measures how long threats go unnoticed. MTTR usually means mean time to respond (or recover) once something has been detected.
  - prompt: In two or three sentences, explain why a SOC that produces too many false positives is a security risk, not just an annoyance.
    rubric: A full answer mentions (1) alert fatigue, where analysts become desensitised or rush, (2) real attacks being missed or delayed in a noisy queue (higher MTTD), and (3) the need to tune detection rules.
    points: 2
    explanation: Too many false positives cause alert fatigue. Analysts start closing alerts quickly, and real attacks hide in the noise, which raises MTTD. Tuning rules is part of security, not housekeeping.
---
## The SOC's job

A **Security Operations Centre (SOC)** is the team, processes and tools that watch an organisation's systems around the clock, detect attacks and coordinate the response. A large Ghanaian bank or telco may run its own 24/7 SOC. Many SMEs in Accra and Kumasi instead pay a managed security service provider (MSSP) to run one for them.

The SOC answers three questions continuously:

1. Is something bad happening right now?
2. How bad is it, and what is affected?
3. What should we do about it, and who needs to know?

## Analyst tiers

- **Tier 1 (triage).** Tier 1 analysts watch the alert queue, gather context, decide true or false positive, and either close the alert or escalate it. This is where most people start their careers.
- **Tier 2 (investigation and response).** Tier 2 analysts dig deeper into escalations, scope the incident, and recommend or perform containment.
- **Tier 3 (hunting and engineering).** Tier 3 analysts hunt for threats that no alert caught, write and tune detections, and handle the hardest incidents.
- **SOC manager.** The manager handles people, metrics and reporting to leadership.

## The SIEM

A **SIEM** (Security Information and Event Management) system collects logs from firewalls, VPNs, servers, endpoints, cloud services and applications, then normalises, stores and correlates them. Detection rules run over these logs and raise **alerts**. Examples include Splunk, Microsoft Sentinel, Elastic Security, Wazuh and QRadar. Wazuh and the Elastic stack are popular with smaller Ghanaian organisations because they have open-source options.

A simple correlation rule might read: *"More than 20 failed VPN logins from one IP in 5 minutes, across more than 5 usernames."*

## The alert lifecycle

1. **Detection.** A rule or tool raises an alert.
2. **Triage.** A Tier 1 analyst checks the alert. Is it real? What is the context: the user, the asset, the time, and any change tickets?
3. **Classification.** The analyst decides whether it is a true positive, a false positive or a benign true positive, and maps it to MITRE ATT&CK.
4. **Escalation or closure.** The analyst escalates real threats with a clear summary, or closes the alert with notes.
5. **Response.** The team contains, eradicates and recovers (see lesson 4).
6. **Feedback.** The team tunes rules, adds context such as allow-lists, and updates playbooks.

Always write notes, even when you close an alert. The next analyst should understand your decision without asking you.

## True positives, false positives and benign true positives

- **True positive (TP).** The alert matched malicious activity. For example, password spraying from an unknown IP.
- **False positive (FP).** The alert fired but the detection logic was wrong for this case. For example, an "encoded PowerShell" rule triggered on a word in a log file name.
- **Benign true positive (BTP).** The rule correctly detected the behaviour, but the behaviour is authorised. For example, the vulnerability scanner the IT team runs every Tuesday triggers a "port scan" alert.
- **False negative.** An attack happened and no alert fired. This is the most dangerous outcome, because nobody knows to respond.

## Metrics that matter

- **MTTD (mean time to detect).** The average time from the start of malicious activity to its detection.
- **MTTR (mean time to respond or recover).** The average time from detection to containment or resolution. Always define which one you mean.
- Other useful metrics are the alert volume per analyst, the false positive rate per rule, and the escalation accuracy.

Metrics should drive improvement, not punishment. If one rule produces 90% of your false positives, tune it.

## Key takeaways

- Tier 1 triage is about **context and judgement**, not just clicking "close".
- Classify carefully and document why.
- Noisy rules hurt detection. Feed lessons back into tuning.
