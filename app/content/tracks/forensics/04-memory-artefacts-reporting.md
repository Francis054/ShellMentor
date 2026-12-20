---
slug: forensics-04-memory-artefacts-reporting
title: Memory and artefact analysis, and writing the report
minutes: 25
objectives:
  - Run core Volatility 3 plugins (windows.pslist, windows.netscan, windows.malfind) and interpret their output
  - Use prefetch and browser artefacts as evidence of execution and activity
  - Structure a forensic report that is clear, neutral and reproducible
try_it:
  label: Open the forensics workspace
  route: /forensics
quiz:
  - prompt: Which Volatility 3 plugin lists network connections and listening sockets found in a Windows memory image?
    choices: ["windows.pslist", "windows.netscan", "windows.malfind", "windows.hashdump"]
    answer: 1
    explanation: windows.netscan scans memory for TCP and UDP endpoints and connections, including the owning process.
  - prompt: windows.malfind flags a region in explorer.exe with PAGE_EXECUTE_READWRITE protection that begins with "MZ". What does this suggest?
    choices: ["Normal Windows behaviour, ignore it", "Possible code injection, because an executable image sits in private memory that is writable and executable", "The disk is failing", "A browser cache file"]
    answer: 1
    explanation: Private RWX memory containing a PE header (MZ) is a classic sign of injected code. It still needs to be verified, because some legitimate software (for example JIT compilers and security tools) can trigger malfind.
  - prompt: What does a Windows prefetch file mainly provide evidence of?
    choices: ["Files that were deleted", "That a program was executed, with a run count and recent run times", "The user's browser passwords", "Network connections"]
    answer: 1
    explanation: Prefetch (C:\Windows\Prefetch\*.pf) records that an executable ran, how many times, and its last run times (up to eight on Windows 8 and later), along with files it referenced.
  - prompt: In two or three sentences, explain why a forensic report should separate findings (facts) from opinions, and avoid overstating conclusions.
    rubric: A full answer mentions (1) that the report may be used in legal or disciplinary proceedings, so it must be objective and defensible, (2) that facts should be traceable to evidence and methods while opinions are clearly labelled with reasoning and limitations, and (3) that overstating (for example "the user did X" when only the account did) can be challenged and undermine the whole report.
    points: 2
    explanation: Reports may end up in court or a disciplinary hearing, so every fact must be traceable to evidence and every opinion clearly labelled and justified. Saying "the user did it" when the evidence only shows "the account did it" invites challenges that can discredit the whole report.
---
## Memory analysis with Volatility 3

**Volatility 3** is the open-source standard for analysing memory images. It detects the OS and symbols automatically. You run plugins against the image:

```bash
vol -f FIN-07.raw windows.info
vol -f FIN-07.raw windows.pslist
vol -f FIN-07.raw windows.pstree
vol -f FIN-07.raw windows.cmdline
vol -f FIN-07.raw windows.netscan
vol -f FIN-07.raw windows.malfind
```

(Depending on how it was installed, the command may be `vol`, `vol.py` or `python3 vol.py`.)

### windows.pslist and windows.pstree

These plugins list the processes from the kernel's active process list, with PID, parent PID (PPID), start time and more. Look for:

- **Wrong parents:** `WINWORD.EXE` starting `powershell.exe`, or `svchost.exe` whose parent is not `services.exe`.
- **Look-alike names:** `scvhost.exe`, `lsasss.exe`, or `svchost.exe` running from the wrong path (check `windows.cmdline` or `windows.dlllist`).
- **Odd timing:** a process that started just after the phishing email was opened.

```text
PID   PPID  ImageFileName   CreateTime
3120  2988  WINWORD.EXE     2026-03-15 09:14:10 UTC
4412  3120  powershell.exe  2026-03-15 09:14:22 UTC
5108  4412  wus.exe         2026-03-15 09:16:38 UTC
```

`windows.psscan` scans memory for process structures and can find processes that have exited or been unlinked (hidden). Compare it with pslist.

### windows.netscan

This plugin shows TCP and UDP endpoints, their states and the owning process:

```text
Proto  LocalAddr        ForeignAddr         State        PID   Owner
TCPv4  10.10.5.27:49822 203.0.113.200:443   ESTABLISHED  5108  wus.exe
```

An unknown binary with an established connection to an external IP is a strong lead. Check the IP against threat intelligence and firewall logs.

### windows.malfind

This plugin finds memory regions that look like injected code. It focuses on private memory with execute and write permissions, and shows a hex and disassembly preview. A region starting with `MZ` (a PE header) inside a process such as `explorer.exe` is suspicious. You can dump regions for further analysis, but expect false positives from JIT-compiling software such as browsers and .NET applications. **malfind gives you leads, not verdicts.**

## Windows artefacts

### Prefetch

`C:\Windows\Prefetch\NAME-HASH.pf` shows that a program **ran**. Prefetch files record the run count, the last run time(s) (up to eight on Windows 8 and later) and the files and directories referenced. Parse them with tools such as Eric Zimmerman's PECmd:

```bash
PECmd.exe -d C:\Cases\EV-003\Prefetch --csv C:\Cases\out
```

Notes: prefetch is often disabled on servers by default, and attackers may delete `.pf` files. Their absence does not prove that nothing ran.

### Browser artefacts

Chromium-based browsers (Chrome, Edge) store history in an SQLite database called `History` in the user's profile, for example:

```text
C:\Users\f.adjei\AppData\Local\Google\Chrome\User Data\Default\History
```

The `urls`, `visits` and `downloads` tables show visited URLs, times and downloaded files. Firefox uses `places.sqlite`. Browser timestamps use their own epochs, for example Chrome uses microseconds since 1601-01-01, so convert them carefully. Tools such as Hindsight, or plaso parsers, do this for you.

For a phishing case, this can show a user visiting a fake *Ghana.gov payslip* login page, then downloading `Payslip_March.docm` from it.

### Other artefacts worth learning next

Amcache, ShimCache, the SRUM database, LNK files and jump lists, registry `Run` keys, and the `UserAssist` key.

## Writing the forensic report

A good report is **clear, objective and reproducible**. A typical structure:

1. **Summary**: the key findings in plain language for non-technical readers.
2. **Scope and authority**: who requested the examination, the legal basis, and the questions asked.
3. **Evidence received**: the items list with hashes and the chain of custody reference.
4. **Methodology**: tools and versions, and the steps taken, in enough detail for another examiner to repeat them.
5. **Findings**: facts, each traced to an artefact or exhibit, with timestamps in UTC.
6. **Timeline**: the key events in order.
7. **Opinion and conclusions**: clearly labelled, with reasoning and confidence.
8. **Limitations**: what could not be examined and why, for example an encrypted volume or missing logs.
9. **Appendices**: tool output and exhibit references.

Writing rules:

- Say "the account `f.adjei` logged on", not "Mr Adjei logged on", unless other evidence ties the person to the keyboard.
- Avoid jargon in the summary, and define terms the first time you use them.
- Report evidence that **contradicts** the working theory as well as evidence that supports it.
- Handle personal data in the report according to the Data Protection Act 2012 (Act 843). Include only what is necessary.
