---
slug: forensics-02-acquisition-hashing
title: Acquisition and hashing
minutes: 20
objectives:
  - Create a forensic disk image with dd or dcfldd and explain raw versus E01 formats
  - Explain the concept and tools of memory acquisition
  - Verify evidence integrity with sha256sum
  - Document an acquisition properly
try_it:
  label: Open the forensics workspace
  route: /forensics
quiz:
  - prompt: What is the main advantage of the E01 (Expert Witness) format over a raw dd image?
    choices: ["It is always smaller than the original disk and never needs verification", "It supports compression, embedded case metadata and built-in integrity checks", "It can be mounted only on Windows", "It skips unallocated space to save time"]
    answer: 1
    explanation: E01 stores case metadata, supports compression and includes checksums and an overall hash. Raw images are simple and universal but carry no metadata.
  - prompt: You hash the original drive and the image and the SHA-256 values differ. What does this mean?
    choices: ["Nothing, small differences are normal", "The image is not an exact copy (or the source changed), so investigate before relying on it", "SHA-256 is broken", "You should use MD5 instead"]
    answer: 1
    explanation: Matching hashes prove that the copy is bit-for-bit identical. A mismatch means something changed or the read was incomplete, for example because of bad sectors. Document it and investigate.
  - prompt: Which tool family is used to capture RAM from a live Linux system?
    choices: ["LiME or AVML", "sqlmap", "nmap", "gitleaks"]
    answer: 0
    explanation: LiME (a loadable kernel module) and AVML (a userland tool from Microsoft) capture Linux memory. On Windows, tools such as WinPmem or commercial equivalents are used.
  - prompt: In two or three sentences, explain why you should hash evidence at acquisition time and again before analysis or presenting it in court.
    rubric: A full answer mentions (1) that the acquisition hash establishes a baseline fingerprint, (2) that re-hashing later proves the evidence has not changed since collection (integrity), and (3) that this supports chain of custody and admissibility.
    points: 2
    explanation: The acquisition hash is the evidence's fingerprint at collection. Matching it later proves that nothing changed in storage or during analysis, which backs up the chain of custody when the evidence is challenged.
---
## Acquisition: copy everything, change nothing

Forensic acquisition creates a **bit-for-bit copy** of the evidence, including deleted files, slack space and unallocated areas, without modifying the original. Then you analyse the copy.

## Disk imaging

### Identify the device

Connect the suspect drive through a write blocker, then identify it carefully. Imaging the wrong disk, or worse, writing to it, is a career-defining mistake.

```bash
lsblk -o NAME,SIZE,MODEL,SERIAL
sudo hdparm -I /dev/sdb | grep -i serial
```

### dd

`dd` is available on almost every Unix-like system:

```bash
sudo dd if=/dev/sdb of=/cases/GH-IR-2026-031/EV-003.dd bs=4M conv=noerror,sync status=progress
```

- `if` is the input (the evidence drive) and `of` is the output file on your evidence storage.
- `conv=noerror,sync` continues past read errors and pads unreadable blocks with zeros, so offsets stay correct. Note that bad sectors mean the image hash will not match a re-read of the failing drive. Document this.

### dcfldd and dc3dd

These forensic forks of dd add hashing while imaging and logging:

```bash
sudo dcfldd if=/dev/sdb of=EV-003.dd hash=sha256 hashlog=EV-003.sha256.txt bs=4M
```

### E01 (Expert Witness Format)

The **E01** format, used by EnCase and supported by FTK Imager, X-Ways, Autopsy and libewf, stores the image together with **case metadata** (examiner, case number, notes), supports **compression**, splits into segments, and contains **built-in checksums**. Create one with `ewfacquire` from libewf, or with FTK Imager on Windows:

```bash
sudo ewfacquire /dev/sdb -t /cases/GH-IR-2026-031/EV-003 -f encase6 -c fast -d sha256
```

Raw (`.dd`, `.raw`, `.img`) is simple and universally readable. E01 is better for documentation and storage. Both are accepted when properly handled.

## Memory acquisition

RAM holds evidence that never reaches the disk: running processes, network connections, injected code, command history, and sometimes encryption keys or passwords. Capture it **before** shutting down.

- **Windows:** WinPmem, Magnet RAM Capture, or the memory-acquisition features in commercial tools and some EDR platforms.
- **Linux:** LiME (a loadable kernel module) or AVML.
- **Virtual machines:** snapshot or suspend the VM and collect the memory file (for example `.vmem` on VMware). This often has the least impact.

Concept checklist:

1. Run the tool from **external trusted media**, and write the output to external storage, never to the suspect disk.
2. Expect a small footprint. The tool itself uses some memory, so document what you ran.
3. Hash the memory file immediately after capture.

```text
winpmem_mini_x64.exe E:\GH-IR-2026-031\FIN-07.raw
```

Memory changes every millisecond, so you cannot "re-verify" it against the live system. The hash protects the *captured file* from that point on.

## Hashing and verification

A cryptographic hash is a fingerprint. Change one bit and the hash changes completely. Use **SHA-256** today. MD5 and SHA-1 have known collision attacks. They are still sometimes recorded alongside SHA-256 for legacy compatibility, but they should not be your only hash.

```bash
# hash the source (through write blocker) and the image
sudo sha256sum /dev/sdb
sha256sum /cases/GH-IR-2026-031/EV-003.dd

# record and later verify
sha256sum EV-003.dd > EV-003.dd.sha256
sha256sum -c EV-003.dd.sha256
```

```text
EV-003.dd: OK
```

For E01 files, verify with `ewfverify EV-003.E01`.

## Documenting the acquisition

Record the following for every item:

- device make, model, serial number and capacity;
- connection method and write blocker model;
- tool name and version, plus the exact command;
- start and end times (GMT);
- source and image hashes, and whether they match;
- any errors, such as bad sectors;
- where the image is stored, plus the chain of custody entry.

Keep at least two copies of the image on separate storage. Work only on a working copy, and verify its hash before you begin.
