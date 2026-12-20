---
slug: soc-02-reading-logs
title: "Reading logs: Windows, Linux and web"
minutes: 20
objectives:
  - Recognise the key Windows Security event IDs 4624, 4625, 4672, 4688 and 4720
  - Interpret logon types and failure reasons
  - Read Linux auth.log entries from sshd
  - Spot attack patterns in web server access logs
quiz:
  - prompt: Which Windows Security event ID records a failed logon?
    choices: ["4624", "4625", "4672", "4720"]
    answer: 1
    explanation: 4625 is "an account failed to log on". 4624 is a successful logon, 4672 means special privileges were assigned to a new logon, and 4720 means a user account was created.
  - prompt: A 4624 event shows Logon Type 10. What kind of logon is that?
    choices: ["Interactive at the keyboard", "Network (for example SMB)", "RemoteInteractive (RDP)", "Service"]
    answer: 2
    explanation: Type 10 is RemoteInteractive, usually Remote Desktop. Type 2 is interactive, type 3 is network and type 5 is service.
  - prompt: "In auth.log you see many lines saying \"Failed password for invalid user admin from 203.0.113.9\". What does \"invalid user\" tell you?"
    choices: ["The password was correct", "The username does not exist on the server, which suggests guessing", "The user is locked out", "SSH keys were used"]
    answer: 1
    explanation: sshd logs "invalid user" when the account does not exist. Many different invalid usernames from one IP suggest automated brute force or credential guessing.
  - prompt: In two or three sentences, explain why a 4720 event at 02:00 followed by a 4732 (member added to a security-enabled local group) deserves attention.
    rubric: A full answer mentions (1) that 4720 is account creation and the follow-up event adds it to a group, possibly Administrators (persistence or privilege escalation), (2) that the unusual time is a red flag, and (3) checking for a change ticket and who created it (the subject account).
    points: 2
    explanation: A new account created at 2 a.m. and immediately added to a privileged group is a classic persistence move. Check who created it (the Subject fields) and whether a change request exists. If not, escalate.
---
## Logs are your eyes

A SOC analyst spends most of the day reading logs. Alerts tell you where to look. Logs tell you what actually happened. Learn a small set of log types very well before trying to learn everything.

## Windows Security events

These events are found in the Windows **Security** log (Event Viewer, or forwarded to your SIEM). Learn these first:

- **4624: successful logon.** Check the *Logon Type*, the *Account Name*, the *Source Network Address* and the *Logon Process*.
- **4625: failed logon.** Check the *Failure Reason* and the *Status/Sub Status* codes. For example, `0xC000006A` means a bad password and `0xC0000064` means the user does not exist.
- **4672: special privileges assigned to new logon.** This appears when an admin-level account logs on. It is normal for admins, but suspicious for a receptionist's account.
- **4688: a new process was created.** It shows the process name and, if command-line auditing is enabled, the full command line. This is essential for spotting malicious PowerShell.
- **4720: a user account was created.** Check who created it and when.

Common **logon types**: 2 is interactive (keyboard), 3 is network (file shares and many remote tools), 5 is service, 7 is unlock, and 10 is RemoteInteractive (RDP).

Example of a suspicious sequence on a file server at a Kumasi SME:

```text
2026-03-14 01:52:10 4625 Account: j.asante   Type: 3  Src: 203.0.113.44  Status: 0xC000006A
2026-03-14 01:52:12 4625 Account: j.asante   Type: 3  Src: 203.0.113.44  Status: 0xC000006A
... (38 more)
2026-03-14 01:55:41 4624 Account: j.asante   Type: 3  Src: 203.0.113.44
2026-03-14 01:55:41 4672 Account: j.asante   Privileges: SeDebugPrivilege, SeBackupPrivilege...
2026-03-14 01:57:03 4688 Process: C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
                         CommandLine: powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0A...
```

That reads as: many failures, then a success from the same external IP, admin rights, then hidden encoded PowerShell. This is almost certainly a compromise. Escalate.

## Linux: auth.log and sshd

On Debian and Ubuntu systems, authentication events go to `/var/log/auth.log`. On RHEL-family systems they go to `/var/log/secure`. On systemd systems you can also use `journalctl -u ssh` (the unit is `sshd` on some distributions).

```text
Mar 14 02:10:01 api-01 sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51122 ssh2
Mar 14 02:10:03 api-01 sshd[2213]: Failed password for root from 203.0.113.9 port 51130 ssh2
Mar 14 02:14:27 api-01 sshd[2301]: Accepted publickey for deploy from 192.0.2.15 port 40022 ssh2: ED25519 SHA256:...
Mar 14 02:15:10 api-01 sudo:   deploy : TTY=pts/0 ; PWD=/home/deploy ; USER=root ; COMMAND=/usr/bin/systemctl restart app
```

Useful one-liners for counting failures:

```bash
grep "Failed password" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head
grep "Accepted" /var/log/auth.log
```

The first command counts failed attempts per source IP (assuming the standard message format). Always check whether any IP that failed many times later shows up in an `Accepted` line.

## Web access logs

Apache and Nginx use the "combined" format: client IP, time, request, status, size, referrer and user agent.

```text
198.51.100.23 - - [14/Mar/2026:10:02:11 +0000] "GET /rest/products/search?q=apple%27)) HTTP/1.1" 500 312 "-" "sqlmap/1.8"
198.51.100.23 - - [14/Mar/2026:10:02:12 +0000] "GET /rest/products/search?q=apple%27))%20UNION%20SELECT... HTTP/1.1" 200 5120 "-" "sqlmap/1.8"
192.0.2.40 - - [14/Mar/2026:10:05:00 +0000] "POST /api/login HTTP/1.1" 401 52 "-" "okhttp/4.12.0"
```

Red flags in web logs include SQL keywords or encoded quotes (`%27`) in parameters, `../` path traversal, scanner user agents (`sqlmap`, `nuclei`, `Nikto`), bursts of 401/403 responses (brute force), and a 500 error followed by a 200 with a large response (a successful injection).

## Habits of a good analyst

- Always check **time zones**. Ghana uses GMT (UTC+0) all year, but cloud logs may be in UTC and appliances in local vendor time. Normalise before you correlate.
- Pivot on one field at a time: the IP, then the username, then the host.
- Write down the exact log lines you relied on. They become evidence.
