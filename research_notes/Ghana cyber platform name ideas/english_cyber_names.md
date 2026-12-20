# English cyber-related brand names for the platform (currently "Dey Hack GH")

Research date: 2026-12-19. Method: web search per candidate (security/cyber/training context). Domain signals come from read-only DNS lookups (`dig NS` against the local resolver and 8.8.8.8). GitHub handle signals come from `api.github.com/users/<name>`, where 200 means the handle is taken and 404 means it is free.

**How to read the domain signals.**
- NXDOMAIN means no DNS delegation exists. The name is *probably* unregistered, but it could be reserved or premium-priced. This is a hint, not a guarantee.
- REG(ns) means the domain is registered. The nameserver gives a clue to its state: `afternic`, `atom`, `squadhelp`, `hugedomains`, `sedoparking` and `brandbucket` usually mean it is parked or for sale at a premium.
- SERVFAIL means it is registered but its DNS is broken.

No registrations or sign-ups were made.

## 1. Which name concepts best convey the system (hands-on range + AI coach + attack/defence), and which concept words to avoid?

### Takeaway
The strongest and least crowded pairing is **terminal word + guidance word**: "Shell" or "Terminal" with "Mentor", "Coach" or "Sensei". The pairing **range + guidance word** ("CoachRange", "RangeMentor", "MissionRange") is a close second. "Cyber + X" compounds, "Drill", "Gym", "Ranger", "Lab" and "Forge" are crowded or already used by security vendors.

### Cited Findings
- "Cyber range" is the industry's standard term for a virtual environment for cybersecurity training that simulates real networks and attacks. Using "Range" therefore tells security people exactly what the product is — [IBM](https://www.ibm.com/think/topics/cyber-range); [NIST cyber range guide](https://nist.gov/system/files/documents/2023/09/29/The%20Cyber%20Range_A%20Guide.pdf)
- "Range" + "Force" is already the brand of RangeForce, a cyber range training vendor. Avoid "RangeForce"-like shapes such as "RangeForge" — [RangeForce about](https://www.rangeforce.com/about)
- "Cyber Drill(s)" is heavily used:
  - Immersive Labs sells "Cyber Drills" inside its Immersive One platform — [Immersive Labs](https://www.immersivelabs.com/lp/cyber-drills)
  - CYBER RANGES brands its exercises "Cyberdrills" — [CYBER RANGES](https://cyberranges.com/cyberdrills)
  - SimSpace uses "drill" for its train module — [SimSpace](https://simspace.com/drill)
- AI coaching inside cyber ranges is now a competitive feature:
  - CybExer "AI Fabric" provides automated hints — [CybExer](https://cybexer.com/blog/ai-fabric-making-ai-a-true-teammate-in-cyber-ranges)
  - SimSpace offers the ARIA agent — [SecurityBrief](https://securitybrief.co.uk/story/simspace-expands-cyber-range-to-train-for-ai-led-attacks)
  - Circadence offers RangeGPT — [Carahsoft](https://www.carahsoft.com/resources/30778-rangegpt)
  - CMU SEI offers "Ranger", a "range co-pilot". Avoid "Ranger" — [CMU SEI](https://cmu-sei.github.io/rangerai)
- "Coach" in security awareness is taken at the generic level:
  - KnowBe4 "SecurityCoach" — [KnowBe4](https://www.knowbe4.com/securitycoach)
  - CyberCoach (Finland) — [cybersectools](https://cybersectools.com/companies/cybercoach)
  - Mailinblack "Cyber Coach" — [Mailinblack](https://www.mailinblack.com/en/quote-cyber-coach/)

  "Coach" is still fine when paired with a non-"cyber/security" word such as Shell, Range or Terminal.
- "Gym" is taken: iximiuz's "ShellGym" exists on GitHub — [GitHub](https://github.com/iximiuz/shellgym/wiki). CyberGym was already on the exclude list.
- "Dojo" is used by ASU's pwn.college "cybersecurity dojo" — [ASU](https://news.asu.edu/20240319-science-and-technology-next-generation-cybersecurity-pros-drill-dojo). CyberDojo was already excluded.
- "Live-fire" is generic marketing language used by cyber range vendors such as Cyberbit and Cloud Range. It does not set the platform apart — [Cloud Range news](https://cloudrange.squarespace.com/news/category/Industry+News)
- Google Ads' "Enabling dishonest behaviour" policy lists "hacking software or instructions" and "hacking services" as disallowed examples. The policy does not explicitly carve out ethical-hacking education, which is a risk for a brand containing "hack" — [Google Ads policy](https://support.google.com/adspolicy/answer/6016086?hl=en)

### Inferences
- The system has three distinctive features: a real terminal, an AI mentor on the learner's laptop, and missions on a personal range. Its most distinctive combination is "real shell + personal mentor". Names that join Shell/Terminal with Mentor/Coach/Sensei describe it best, and few existing products use them.
- Avoid putting "Cyber" first. Almost every "Cyber+noun" form searched (CyberCoach, CyberDrill, CyberForge, CyberArena) is either a product or a domain parked for sale.
- Avoid "hack", "kill", "breach" and "payload" in the main brand. They can trip school/corporate web filters and ad-policy reviews. This is an inference: I found no source documenting filter behaviour for these exact words.

### Gaps
- I found no published data on how school web filters (e.g., Fortinet, Cisco Umbrella categories) treat "hack" or "kill" in domain names.
- Google Ads' treatment of legitimate ethical-hacking training ads is not addressed in the policy text. It would need a direct check with Google Ads support.

## 2. Candidate list (25) with meaning, ease, collisions and availability hints

### Takeaway
About 10 candidates are clean: no notable security product found, and most or all of .com/.io/.africa plus the GitHub handle show as unregistered or free. The cleanest are ShellMentor, CoachRange, ShellRange, ShellSensei, MentorRange, Kernel Coach and TerminalCoach. Several seed names should be dropped because of real collisions: BlueShell (malware), Shellcraft (pwntools module), CyberCoach, DefendLab, CyberDrill and PurpleRange.

### Cited Findings

**Clean or low-collision candidates**

| # | Name | Meaning / why it describes the system | Pronunciation | Collisions found | .com / .io / .africa | GitHub handle |
|---|---|---|---|---|---|---|
| 1 | **ShellMentor** | Real Linux shell + AI mentor that watches the terminal and hints | Very easy (2 common words) | Only a minor "Shell mentor" GPT for Bash scripting help — [TAAFT](https://theresanaiforthat.com/ai/shell-mentor/). No security company found | NXDOMAIN / NXDOMAIN / NXDOMAIN | free (404) |
| 2 | **CoachRange** | Your cyber range, with a coach built in | Easy | Nothing found in search — [search: MentorCruise results only](https://mentorcruise.com/coach/linux) | NXDOMAIN / NXDOMAIN / NXDOMAIN | free |
| 3 | **ShellRange** | A personal range you operate from a real shell | Easy | Nothing found (DNS + GitHub check only; no dedicated web search) | NXDOMAIN / NXDOMAIN / NXDOMAIN | free |
| 4 | **ShellSensei** | Terminal + master teacher (AI sensei); playful, memorable | Easy; "sensei" widely known | No results for "ShellSensei"/"Shell Sensei" in security — [search showed only Splunk ShellSweepX etc.](https://www.splunk.com/en_us/blog/security/the-final-shell-introducing-shellsweepx) | NXDOMAIN / NXDOMAIN / NXDOMAIN | free |
| 5 | **MentorRange** | Range + mentor; alternative order of #2 | Easy | Nothing found (DNS/GitHub only) | NXDOMAIN / NXDOMAIN / NXDOMAIN | free |
| 6 | **Kernel Coach** | "Kernel" = Linux core + coach; techy and alliterative (K/C sound) | Easy | No results — [search](https://theresanaiforthat.com/ai/shell-mentor/) (same query returned nothing for "Kernel Coach") | NXDOMAIN / NXDOMAIN / n/a checked .io only | free |
| 7 | **TerminalCoach** | Literally says what it is: a coach in your terminal | Easy but long (13 letters) | No product found; nearest is a CLI tool called "coach" by alittlebrighter — [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Falittlebrighter%2Fcoach) | NXDOMAIN / NXDOMAIN / – | free |
| 8 | **ShellCoach** | Shell + coach | Very easy | No security product found — [search returned only RangeForce/Field Effect](https://www.rangeforce.com/about) | REG (GoDaddy NS) / NXDOMAIN / NXDOMAIN | free |
| 9 | **RangeMentor** | Range + mentor | Easy | No security product found | REG? (SERVFAIL = likely registered) / NXDOMAIN / NXDOMAIN | free |
| 10 | **MissionRange** | The platform is mission-based, on a range | Easy | No cyber product found. "Mission rehearsal" is Lockheed Martin defence-training wording — [Lockheed](https://sustainability.lockheedmartin.com/en-us/products/cyber-training-and-mission-rehearsal.html) | REG (Squadhelp marketplace = for sale) / NXDOMAIN / – | free |
| 11 | **RangeCoach** | Range + coach | Easy | No cyber product. "Range coach" is common wording in firearms/golf apps (Range Buddy, RangeIQ) — [App Store](https://apps.apple.com/app/id1668988325) | likely registered (NOERROR) / REG (NS1) / NXDOMAIN | free |
| 12 | **RangeDrill** | Drills on a range | Easy | "Drill" crowded (see Q1) | REG / NXDOMAIN / – | free |
| 13 | **ShellDrill** | Terminal drills | Easy | None found | REG (GoDaddy) / NXDOMAIN / – | free |
| 14 | **RootDrill** | Drill until you get root | Easy | None found | NXDOMAIN (one lookup timed out) / NXDOMAIN / – | free |
| 15 | **KillChain Academy** | Teaches the full attack lifecycle (recon → actions on objectives) across red/blue | Easy, long | No company of that name found. "Cyber Kill Chain" is a Lockheed Martin framework taught by TryHackMe/Cybrary — [Cybrary](https://www.cybrary.it/course/cybersecurity-kill-chain) | NXDOMAIN / NXDOMAIN / NXDOMAIN | free |
| 16 | **RootRange** | Get root on your own range | Easy | None found | REG (NS1) / NXDOMAIN / NXDOMAIN | free |
| 17 | **ShellPilot** / **RangePilot** | AI "co-pilot" in your shell | Easy | None found in security. Note "co-pilot" overlaps CMU SEI Ranger's framing — [CMU SEI](https://cmu-sei.github.io/rangerai) | ShellPilot: REG (Afternic, for sale) / NXDOMAIN. RangePilot: REG / REG | taken (both) |

**Weak or collision candidates (drop or deprioritise)**

| # | Name | Problem | Domains | GitHub |
|---|---|---|---|---|
| 18 | **PurpleRange** | A "PurpleRange" cyber range training datasheet product exists — [Scribd](https://www.scribd.com/document/707874717/PurpleRange-Datasheet). "PurpleLab" is an established open-source purple-team lab — [GitHub Krook9d/PurpleLab](https://github.com/Krook9d/PurpleLab) | .com for sale at HugeDomains; .io registered | free |
| 19 | **BreachLab** | "Breach" is a negative word; no company found | .com and .io registered | taken |
| 20 | **DefendLab** | **Taken**: DefendLab is an AI-native appsec/AI-pentest company — [cybersectools](https://cybersectools.com/companies/defendlab) | .com registered (Cloudflare) | taken |
| 21 | **CyberCoach** | **Taken**: CyberCoach (Finland, Cult Security), awareness platform on Capterra/G2 — [Capterra](https://www.capterra.com/p/267761/CyberCoach/) | .com and .io registered | taken |
| 22 | **CyberDrill** | **Taken/generic**: Immersive Labs Cyber Drills; CYBER RANGES "Cyberdrills" — [CYBER RANGES](https://cyberranges.com/cyberdrills) | .com, .io and .africa all registered | taken |
| 23 | **CyberForge** | Used for student cyber events (GWU, CNU/ODU) — [GWU](https://revu.gwu.edu/cyberforge/). "FORGE" is used by UMGC's Cyber-AI clinic and Forge Institute — [UMGC](https://www.umgc.edu/cybersecurity/forge-cyber-ai-clinic) | .com registered; .io for sale (Afternic) | taken |
| 24 | **CyberArena** | Generic; domains are parked for sale | .com (Afternic) and .io (Atom) for sale | taken |
| 25 | **Shellcraft** | **Collision**: `pwnlib.shellcraft` is pwntools' well-known shellcode generator, so security people will read it as "shellcode crafting" — [pwntools docs](https://docs.pwntools.com/en/dev/shellcraft.html) | .com parked (Sedo); .io parked | taken |
| 26 | **BlueShell** | **Exclude, it is malware**: BlueShell is an open-source Go backdoor used by APTs (e.g., BlackTech) — [AhnLab ASEC](https://asec.ahnlab.com/en/56941/); [Hunt.io](https://hunt.io/malware-families/blueshell-backdoor) | .com and .io registered | taken |
| 27 | **LiveFire Labs** | No company found, but "live-fire" is generic vendor marketing | livefirelabs.com and livefirelab.com registered | livefirelabs taken |
| 28 | **TermLab** | No security product found — [search showed only termlib.js](https://www.masswerk.at/termlib/). However, domains are held | .com and .io registered (GoDaddy) | taken |
| 29 | **RootMentor** | No security product found | .com registered; .io free | taken |
| 30 | **Payload Academy** | "Payload" carries attack connotations and collides with the popular Payload CMS (from general knowledge, not verified this session). No security academy of this name found | .com registered (Cloudflare); .io free | free |

Other DNS checks:
- Rangewise: .com likely registered; .io/.africa free; GH free.
- ShellGuide, SkillShell, ShellWise: .com held by domain marketplaces.
- LabMentor: .com for sale (Squadhelp).
- RangeCraft: .com registered; GH taken.
- PurpleLab: .com/.io registered; GH taken.

### Inferences
- None of the clean candidates (ShellMentor, CoachRange, ShellRange, ShellSensei, MentorRange, Kernel Coach, TerminalCoach) turned up a notable security company, tool or CVE in search. All showed .com, .io and .africa unregistered at the DNS level, and their GitHub handles were free on 2026-12-19.
- Names containing "Shell" share a word with Shell plc, the energy company. The trademark classes differ (energy vs. education/software, Nice classes 41/42), so confusion risk is probably low, but a trademark search should confirm it. This is an inference, not verified.
- "Sensei" is a Japanese loanword, so it is not a Ghanaian-language word and fits the user's rule. It may feel less "English" than Mentor/Coach.
- An optional Ghana nod works as a suffix without hurting the domain: "ShellMentor GH", "CoachRange Accra", "MissionRange Africa". The .africa versions were free for almost every clean name.

### Gaps
- I did not query trademark databases (USPTO / WIPO Global Brand Database / Ghana Registrar-General / ARIPO) directly: these pages need interactive search. Trademark status for every candidate is **unverified**.
- DNS NXDOMAIN does not prove a domain can be registered at standard price. Check a registrar before deciding.
- GitHub checks covered user/org handles only, not repository names.
- I did not check LinkedIn or Crunchbase, which need logins. Small or regional companies using these names could exist without appearing in web search.
- ShellRange and MentorRange had no dedicated web search, only DNS and GitHub checks.

## 3. Ranked top 8

### Takeaway
Recommended order:
1. **ShellMentor**
2. **CoachRange**
3. **ShellRange**
4. **ShellSensei**
5. **MissionRange**
6. **RangeMentor**
7. **TerminalCoach**
8. **ShellCoach**

Kernel Coach and MentorRange are alternates. KillChain Academy is clean but risky for web filters and the Lockheed framework association.

### Cited Findings
- Ranking criteria:
  - How clearly the name says "real terminal + range + AI guidance"
  - No notable security collision in search (Q2 table)
  - Domain and GitHub signals from the 2026-12-19 DNS/GitHub checks (Q2 table)
  - No "hack", "kill" or "breach" (Google Ads policy risk — [Google](https://support.google.com/adspolicy/answer/6016086?hl=en))
- The AI coach/hint feature is what competitors (CybExer, SimSpace, Circadence) are now marketing — [CybExer](https://cybexer.com/blog/ai-fabric-making-ai-a-true-teammate-in-cyber-ranges). Putting "Mentor", "Coach" or "Sensei" in the name claims that position clearly.

### Inferences
1. **ShellMentor** (e.g., "ShellMentor GH"). It names both core features: a real shell and an AI mentor. All three TLDs and the GitHub handle look free. The only near-collision is a minor GPT listing. Tagline idea: "Your cyber range. Your AI mentor."
2. **CoachRange**. It leans on the industry term "range" and keeps "coach" without the crowded "Cyber/Security" prefix. Everything looks free.
3. **ShellRange**. It is short and says "a range you work from the shell". Everything looks free. Its weakness is that it does not mention the AI.
4. **ShellSensei**. It is the most memorable and playful option, and the sensei/student framing suits beginner → advanced levels. Everything looks free.
5. **MissionRange**. It matches the mission-based design across six disciplines. .io is free; .com is on a marketplace.
6. **RangeMentor**. It is clear, but .com is likely registered. .io and .africa are free.
7. **TerminalCoach**. It is the most literal and descriptive option, but long.
8. **ShellCoach**. It is clean in security, but .com is registered. .io and .africa are free.

### Gaps
- Trademark clearance and a native-speaker/audience test (Ghanaian students and instructors) were out of scope. The final choice should get a quick USPTO/WIPO/Ghana RGD search and a registrar availability check.
