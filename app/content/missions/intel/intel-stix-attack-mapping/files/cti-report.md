# FLASH REPORT: Harmattan Viper targets mobile money operators

**Source:** Ghana FinSec Sharing Group (fictional) | **TLP:AMBER** (training copy) | **Date:** 30 September 2026

## Summary
Between August and September 2026 a financially motivated group we track as **Harmattan Viper** attacked
finance teams at two mobile money operators and one rural bank in Ghana. The goal was to steal
agent float data and payment approval credentials.

## What happened

1. **Initial access.** Finance staff received emails from `payments@invoice-portal-gh.example` with an
   Excel workbook attached, `Q3_Payment_Schedule.xlsm`. The email asked them to "enable content to
   view the schedule". No links were used; the payload was in the attached file itself.
2. **Execution.** When macros were enabled, the workbook's VBA macro wrote `kora.dll` to
   `%APPDATA%` and started it with `rundll32.exe`. Our report lists this as the user opening a
   malicious file.
3. **Persistence.** KoraLoader added the value `KoraSvc` under the user's
   `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` key.
4. **Command and control.** The implant beaconed every 5 minutes over HTTPS to
   `cdn-kora-sync.example` (198.51.100.140).
5. **Collection.** The operators searched shared drives for files with "float", "agent" and
   "reconciliation" in the name and staged them in a password-protected archive.
6. **Exfiltration.** The archive was uploaded over the same HTTPS channel the implant used for
   command and control (`https://cdn-kora-sync.example/upload`). No cloud storage or
   separate protocol was seen.

## Recommendations
- Block macros in files from the internet (Mark of the Web) through Group Policy.
- Hunt for `rundll32.exe` loading DLLs from `%APPDATA%`.
- Add the indicators in the attached STIX 2.1 bundle (`hv-bundle.json`) to your blocklists.
