---
slug: soc-03-mitre-attack-triage
title: MITRE ATT&CK for alert triage
minutes: 20
objectives:
  - Explain the difference between ATT&CK tactics, techniques and sub-techniques
  - Map common alerts to T1110, T1566, T1059, T1078 and T1486
  - Use ATT&CK mapping to decide what to check next during triage
try_it:
  label: Triage four alerts at an Accra mobile-money fintech
  route: /practice/soc-momo-bruteforce
quiz:
  - prompt: In ATT&CK, what is a tactic?
    choices: ["A specific tool such as Mimikatz", "The adversary's goal at a stage of the attack, for example Initial Access or Persistence", "A hash value", "A detection rule"]
    answer: 1
    explanation: Tactics are the "why", the goal at a given stage. Techniques are the "how", the method used to achieve that goal.
  - prompt: An attacker logs in to VPN with a real employee's stolen password, with no failed attempts. Which technique fits best?
    choices: ["T1110 Brute Force", "T1078 Valid Accounts", "T1486 Data Encrypted for Impact", "T1566 Phishing"]
    answer: 1
    explanation: Using legitimate credentials is T1078 Valid Accounts. If the password had been obtained by guessing, the guessing activity itself would be T1110.
  - prompt: An EDR alert shows winword.exe starting powershell.exe with an encoded command. Which technique is the best primary mapping for that process event?
    choices: ["T1059 Command and Scripting Interpreter", "T1078 Valid Accounts", "T1110 Brute Force", "None"]
    answer: 0
    explanation: PowerShell running a command is T1059 (sub-technique T1059.001 PowerShell). The Word parent process suggests that initial access came through a phishing attachment (T1566.001).
  - prompt: In two or three sentences, explain how mapping an alert to an ATT&CK technique helps a Tier 1 analyst decide what to look at next.
    rubric: A full answer mentions (1) that a technique places the alert in the attack chain (which tactic or stage), (2) that it suggests likely previous and next steps to check (for example phishing, then execution, then persistence), and (3) a common language for escalation, reporting and detection coverage.
    points: 2
    explanation: The mapping tells you where in the attack chain you are, so you can look backwards for how the attacker got in and forwards for what they will do next. It also gives the whole team a shared vocabulary for escalation and coverage gaps.
---
## A shared language for attacker behaviour

**MITRE ATT&CK** is a free, public knowledge base of adversary behaviour based on real-world observations. SOC teams use it to describe alerts consistently, to find gaps in detection, and to work out what an attacker probably did before and after the alert they are looking at.

## Tactics, techniques and sub-techniques

- **Tactics** are the adversary's *goals*, the "why". The Enterprise matrix has 14: Reconnaissance, Resource Development, Initial Access, Execution, Persistence, Privilege Escalation, Defense Evasion, Credential Access, Discovery, Lateral Movement, Collection, Command and Control, Exfiltration, and Impact.
- **Techniques** are *how* they achieve a goal, for example T1110 Brute Force under Credential Access.
- **Sub-techniques** add detail, for example T1110.003 Password Spraying or T1059.001 PowerShell.
- Some techniques sit under more than one tactic. For example, T1078 Valid Accounts appears under Initial Access, Persistence, Privilege Escalation and Defense Evasion.

## Five techniques every analyst should know

### T1110 Brute Force (Credential Access)

The attacker guesses passwords. Sub-techniques include password guessing (.001), password cracking (.002), password spraying (.003: one common password tried against many accounts) and credential stuffing (.004: reusing leaked username and password pairs). It shows up as bursts of 4625 events, sshd "Failed password" lines, or VPN authentication failures.

```text
2026-03-14 02:13:07 vpn-gw01 auth failed user=k.boateng src=203.0.113.45 reason=bad_password
2026-03-14 02:13:08 vpn-gw01 auth failed user=a.owusu   src=203.0.113.45 reason=bad_password
2026-03-14 02:13:09 vpn-gw01 auth failed user=e.mensah  src=203.0.113.45 reason=bad_password
```

One IP trying many users with one attempt each is a **password spray**.

### T1566 Phishing (Initial Access)

Includes attachments (.001), links (.002) and phishing via a service (.003, such as WhatsApp or LinkedIn messages). In Ghana, common lures include fake "MoMo reversal" requests, fake payroll (CAGD) notices and fake GRA tax refunds. Evidence comes from mail gateway logs, user reports and proxy logs showing clicks.

### T1059 Command and Scripting Interpreter (Execution)

The attacker runs PowerShell (.001), Windows cmd (.003), Unix shell (.004), Python (.006) or similar. Watch 4688 or EDR process events for unusual parent-child pairs, such as `winword.exe` starting `powershell.exe`, and for flags like `-enc`, `-nop` and `-w hidden`.

### T1078 Valid Accounts (several tactics)

The attacker logs in with real credentials, so nothing "fails". Clues include new countries or ISPs, impossible travel, logins at unusual hours, and a success immediately after a burst of failures. T1078 is hard to detect, which is why MFA and behavioural baselines matter.

### T1486 Data Encrypted for Impact (Impact)

This is ransomware. Signs are mass file modifications with new extensions, ransom notes (`README_RESTORE.txt`), deleted shadow copies (`vssadmin delete shadows`), and sudden high disk I/O on file servers. Note that legitimate backup and archiving jobs can look similar, so check the process and the schedule.

## Using ATT&CK during triage

When you map an alert, ask:

1. **What came before?** A T1078 login from an odd location: was there phishing (T1566) or a spray (T1110) first?
2. **What comes next?** After T1059 execution, look for persistence (new services, scheduled tasks, 4720 new accounts) and for command-and-control traffic.
3. **How confident am I?** Map what the evidence shows, not what you imagine. If an alert is a false positive, the technique is "None".

## Triage checklist

```text
[ ] Who: user / account and their role
[ ] What: asset (crown jewel? e.g. MoMo transaction DB)
[ ] When: time, business hours, change window?
[ ] Where: source IP / geo / known infrastructure?
[ ] Evidence: exact log lines
[ ] ATT&CK: tactic + technique
[ ] Verdict, severity, next action, rationale
```

## Try it

Open the practice scenario **soc-momo-bruteforce**. Triage four alerts at an Accra mobile-money fintech: decide the verdict, severity, ATT&CK technique and next action for each, and explain your reasoning.
