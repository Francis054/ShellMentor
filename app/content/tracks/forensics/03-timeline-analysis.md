---
slug: forensics-03-timeline-analysis
title: Timeline analysis
minutes: 20
objectives:
  - Explain MAC(B) timestamps and how they behave on NTFS and Linux file systems
  - Correlate file system times with logs from multiple sources
  - Describe the super-timeline concept and the plaso / log2timeline workflow
  - Recognise timestamp pitfalls such as time zones and timestomping
try_it:
  label: Open the forensics workspace
  route: /forensics
quiz:
  - prompt: In MACB notation, what does the B stand for?
    choices: ["Backup time", "Birth (creation) time", "Boot time", "Block time"]
    answer: 1
    explanation: MACB means Modified, Accessed, Changed (metadata or MFT entry change) and Born (creation).
  - prompt: On Linux ext4, what does the ctime timestamp record?
    choices: ["File creation time", "The last time the file's metadata (inode) changed", "The last time the file was read", "The time the file was copied"]
    answer: 1
    explanation: On Unix file systems, ctime is the inode change time, for example after permissions, ownership or content change. Creation (birth) time is stored separately on ext4 as crtime.
  - prompt: What is a super-timeline?
    choices: ["A timeline of only web browser history", "A single chronological view that merges timestamps from file systems, logs, registry, browsers and other artefacts", "A backup schedule", "A list of CVEs by date"]
    answer: 1
    explanation: A super-timeline, produced by tools such as plaso (log2timeline), combines many artefact types into one sorted timeline, so you can see the sequence of events across sources.
  - prompt: In two or three sentences, explain why time zone normalisation is critical when correlating a Windows workstation, a cloud firewall and a MoMo application server's logs.
    rubric: A full answer mentions (1) that different sources record in different zones or formats (UTC, local, vendor default), (2) that without normalisation the sequence of events can be wrong (cause appears after effect) or matches are missed, and (3) converting everything to one reference (UTC; Ghana is UTC+0 but devices may not be set correctly) and documenting any clock skew.
    points: 2
    explanation: Each source may log in a different time zone or have a drifting clock, so without normalisation, events appear out of order and the story breaks. Convert everything to UTC, which matches Ghana's GMT, check each device's clock offset and document it.
---
## Why timelines?

Most investigations come down to one question: **what happened, in what order?** A timeline turns thousands of scattered artefacts into a story: *the phishing email arrived at 09:12, the attachment was opened at 09:14, PowerShell ran at 09:14:22, a new service was created at 09:16, and data was sent out at 11:40.*

## MAC(B) times

File systems record several timestamps per file:

- **M (Modified):** the file content last changed.
- **A (Accessed):** the file was last read. This is often unreliable. Windows disables last-access updates by default on many versions, and Linux commonly mounts with `relatime`.
- **C (Changed):**
  - On NTFS, the MFT entry (metadata) changed.
  - On Unix, ctime is the inode change time.
- **B (Born):** when the file was created. NTFS stores this, and ext4 stores crtime.

On **NTFS**, each file has timestamps in two attributes: `$STANDARD_INFORMATION` (easy for user tools to change) and `$FILE_NAME` (updated mainly by the kernel during operations such as create, move and rename). If the `$STANDARD_INFORMATION` times are much earlier than the `$FILE_NAME` times, that may indicate **timestomping**, where an attacker backdates a file to hide it.

Copying versus moving affects timestamps differently, and the rules vary by operating system and tool. Test your assumptions before drawing conclusions.

```bash
stat suspicious.sh
```

```text
  File: suspicious.sh
Access: 2026-03-15 09:20:11.000000000 +0000
Modify: 2026-03-15 09:18:47.000000000 +0000
Change: 2026-03-15 09:18:47.000000000 +0000
 Birth: 2026-03-15 09:18:47.000000000 +0000
```

## Correlating sources

File timestamps alone rarely tell the full story. Correlate them with:

- **Windows event logs**: logons (4624), process creation (4688), service installs (7045 in the System log), and scheduled tasks.
- **Registry**: run keys, USB device history and recently used files.
- **Browser history**: downloads and visited URLs.
- **Prefetch and Amcache** (lesson 4): evidence of program execution.
- **Network sources**: firewall, proxy, DNS and VPN logs, plus the SIEM.
- **Application logs**: for example the MoMo integration server's transaction log or the web server's access log.

Example of a manual correlation, with all times in UTC:

```text
09:12:03  Mail gateway   Delivered "Payslip_March.docm" to f.adjei@ministry.example.com.gh
09:14:10  Prefetch       WINWORD.EXE run (FIN-07)
09:14:22  Security 4688  powershell.exe -nop -w hidden -enc ... (parent WINWORD.EXE)
09:14:25  Proxy          GET hxxp://198.51.100[.]88/a.ps1 200
09:16:40  System 7045    Service "WinUpdSvc" installed, path C:\ProgramData\wus.exe
09:16:41  $MFT (B)       C:\ProgramData\wus.exe created
11:40:05  Firewall       FIN-07 -> 203.0.113[.]200:443  480 MB out
```

## The super-timeline: plaso / log2timeline

**plaso** is an open-source framework that parses hundreds of artefact types and produces one combined, sortable timeline. Its main tools are `log2timeline.py` (extraction) and `psort.py` (filtering and output).

```bash
# extract events from an image into a plaso storage file
log2timeline.py --storage-file GH-IR-2026-031.plaso /cases/GH-IR-2026-031/EV-003.E01

# output a CSV for a window of 180 minutes either side of a pivot time
psort.py -o l2tcsv -w timeline.csv --slice "2026-03-15T09:14:22" --slice_size 180 GH-IR-2026-031.plaso
```

Super-timelines can contain millions of rows. Analysts filter by time window, artefact type or keyword, and review the results in tools such as Timeline Explorer or Timesketch. Start from a **pivot point**, a known-bad event such as the first alert, and work outwards in both directions.

## Pitfalls

- **Time zones.** Ghana is on GMT (UTC+0) all year, but servers, appliances and cloud services may be set to other zones, or their clocks may drift. Record each source's offset and normalise everything to UTC.
- **Clock skew.** Compare device clocks against a reliable time source and document any difference.
- **Timestamp precision.** NTFS stores 100-nanosecond units, while some logs use seconds. Allow for this when matching events.
- **Anti-forensics.** Look out for timestomping, cleared event logs (Security event 1102), and deleted prefetch files.
- **Confirmation bias.** Let the timeline tell the story. Don't force events to fit your first theory.

## Key takeaways

- Know what each timestamp actually means on each file system.
- Correlate across independent sources. Agreement between sources builds confidence.
- Normalise time zones before you trust the sequence of events.
