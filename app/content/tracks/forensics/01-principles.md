---
slug: forensics-01-principles
title: "Forensic principles: volatility, custody and admissibility"
minutes: 15
objectives:
  - Apply the order of volatility from RFC 3227 when collecting evidence
  - Maintain a chain of custody record
  - Explain why write blockers are used
  - Describe what makes digital evidence admissible and reliable
try_it:
  label: Open the forensics workspace
  route: /forensics
quiz:
  - prompt: According to RFC 3227, which should generally be collected first?
    choices: ["Archival backup tapes", "The hard disk", "Memory, running processes and network connections", "Physical network topology diagrams"]
    answer: 2
    explanation: RFC 3227 says to collect from most volatile to least volatile. Registers, cache, routing and ARP tables, process tables and memory disappear first, especially on power-off.
  - prompt: What is the main purpose of a hardware write blocker?
    choices: ["To speed up imaging", "To prevent any writes to the evidence drive while still allowing it to be read", "To encrypt the evidence", "To recover deleted files"]
    answer: 1
    explanation: A write blocker passes read commands to the drive and blocks writes, so that connecting the drive to your workstation does not change the evidence.
  - prompt: Which of these is a chain of custody record?
    choices: ["A list of every person who handled the evidence, when, why and how it was stored", "The SHA-256 hash only", "The suspect's statement", "A copy of the forensic tool's licence"]
    answer: 0
    explanation: Chain of custody documents every transfer and handling of the evidence. Hashes support integrity, but they do not by themselves show who had the evidence.
  - prompt: In two or three sentences, explain why pulling the power cable on a running, possibly compromised server may lose important evidence, and when it might still be the right choice.
    rubric: A full answer mentions (1) that volatile data (memory, running processes, network connections, encryption keys and fileless malware) is lost when power is cut, (2) that capturing memory first is usually preferred, and (3) that pulling power may be justified to stop active destruction such as ransomware wiping, following the incident lead's decision and documenting it.
    points: 2
    explanation: Cutting power destroys RAM, which holds running processes, network connections, decryption keys and fileless malware. If the system is actively destroying data and memory cannot be captured quickly, stopping the damage may win, but the decision must be made deliberately and documented.
---
## Forensics is about trust

Digital forensics is the identification, preservation, collection, analysis and reporting of digital evidence **in a way that can be trusted**, by a court, a regulator, an employer's disciplinary panel or an insurance company. Your technical skill is worthless if a defence lawyer can show that the evidence may have been altered.

In Ghana, digital evidence features in fraud cases (including mobile money fraud), cybercrime prosecutions, employment disputes and regulatory investigations. The Cyber Security Authority and law enforcement units such as the Ghana Police Service's cybercrime unit handle many of these cases. Private practitioners must also respect licensing requirements under the Cybersecurity Act 2020 (Act 1038) and data protection duties under Act 843.

## Order of volatility (RFC 3227)

RFC 3227, *Guidelines for Evidence Collection and Archiving*, advises collecting evidence from the **most volatile to the least volatile**:

1. Registers and cache
2. Routing table, ARP cache, process table, kernel statistics and memory
3. Temporary file systems
4. Disk
5. Remote logging and monitoring data relevant to the system
6. Physical configuration and network topology
7. Archival media

In practice, on a live Windows server at a microfinance company, you would capture **RAM first**, then volatile state such as network connections and logged-on users if your tooling does not capture them, then the disk image, then pull the relevant logs from the SIEM and firewall.

RFC 3227 also advises against running untrusted programs on the system. Use trusted tools from external media, and minimise your footprint, because every command you run changes the system a little. Record what you ran and when.

## Chain of custody

The **chain of custody** is the documented, unbroken history of the evidence: who collected it, who handled it, when, where and why, and how it was stored. A gap invites the question: "could someone have tampered with it here?"

A simple custody log entry:

```text
Case:      GH-IR-2026-031
Item:      EV-003 Seagate 1TB HDD, S/N ZA1B2C3D, from finance PC FIN-07
Collected: 2026-03-15 10:42 GMT by K. Mensah (IR), Accra HQ, room 2.14
Hash:      SHA-256 of image: 9f2c...e1a7 (full value in imaging log)
Transfer:  2026-03-15 14:05 K. Mensah -> A. Owusu (Forensic lab), sealed bag #00871
Storage:   Evidence locker L-2, access log maintained
```

Rules: label every item, seal it in tamper-evident bags, log every transfer with signatures, store it securely with controlled access, and work only on **verified copies**, never on the original.

## Write blockers

When you connect a suspect drive to your workstation, the operating system may write to it automatically, for example by updating timestamps or mounting journals. A **write blocker** prevents this:

- **Hardware write blockers** sit between the drive and your machine and block write commands. They are preferred for court work.
- **Software write blocking** (for example mounting read-only, or tools that set a block device read-only) is acceptable in some situations, but it is easier to get wrong.

Test and document your write blocker, and record its model and serial number in your notes.

## Admissibility and reliability

Courts and tribunals look for evidence that is:

- **Authentic:** it is what you say it is (supported by chain of custody and hashes).
- **Complete:** you did not cherry-pick only the parts that support one side.
- **Reliable:** collected and analysed with sound, repeatable methods and tested tools.
- **Lawfully obtained:** you had legal authority, such as a warrant, a court order, owner consent, or an employer policy that covers the device.
- **Understandable:** you can explain it clearly to non-technical people.

Your contemporaneous notes, written at the time, are part of the evidence. Note dates, times (with time zone), actions, tool versions and observations as you go. Another examiner should be able to repeat your steps and get the same results.

## Key takeaways

- Volatile first, and think before you pull the plug.
- No custody record means no trust in the evidence.
- Protect the original: use write blockers, then hashes, then work on copies.
- Make sure you have legal authority before you collect anything.
