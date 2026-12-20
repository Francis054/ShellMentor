# Name availability checks for the Ghana cyber-range learning platform (checked 2026-12-19)

How the checks were done (all read-only; nothing registered or submitted):
- **Domains:** a DNS `NS` lookup for each name/TLD from this machine. "REG" means the zone has nameservers, so it is almost certainly registered. "nx" means NXDOMAIN, so it is probably unregistered. "?" means the lookup timed out or was inconclusive. Where noted, the result was confirmed with `whois` (the Verisign .com whois and the .io whois). **Confidence:** .com/.io/.dev/.africa are medium-high, and high where whois confirms. **.gh / .com.gh are LOW confidence.** Several results look inconsistent (e.g. `owemfo.gh` and `suasec.com.gh` came back REG), and nic.gh has no public whois that was queried. Treat every .gh result as unverified.
- **GitHub:** the public API `api.github.com/users/<name>` (Akan list) and `https://github.com/<name>` HTTP status (English list). 404 means the user/org name is free. Unauthenticated 404s can't tell an unclaimed name from a reserved or suspended one, so confidence is medium-high.
- **Social handles:** LinkedIn `/company/<name>` returned HTTP 999 (bot block) for every probe, and X/Instagram/YouTube need a login. **All social-handle checks are unverified** unless a web search surfaced a page.
- **Trademarks:** WIPO Global Brand DB, USPTO and EUIPO need interactive searches that were not run. Ghana's Registrar-General/IP office has no fetchable public search. Trademark status below is **unverified** except where a web search surfaced a record.

## Which candidates have the cleanest availability (.com/.africa/.gh, GitHub, socials)?

### Takeaway
After the user's change of direction (English, cyber-descriptive names), the cleanest candidates are **ShellMentor, ShellSensei, KillChainLab / KillChain Academy, AttackPath Academy, RedBlueLab, HackCoach (except .com) and CyberRangeGH**. For each, whois confirms the .com as unregistered, DNS shows .io/.africa/.dev as unregistered, and the GitHub name is free. Searches found no security company using these names, apart from a ChatGPT custom GPT called "Shell Mentor".

### Cited Findings

**English candidates (current direction). Domain results are from DNS (whois-confirmed where marked [W]); GitHub from github.com/<name>; date 2026-12-19.**

| Candidate | .com | .io | .africa | .dev | .com.gh (low conf.) | GitHub | Notable collision |
|---|---|---|---|---|---|---|---|
| ShellCoach | REG (site titled "Shell Coach") | nx | nx | nx | nx | free (404) | none in security found |
| RangeCoach | REG [W: created 2009, NameCheap] | REG ("RangeCoach — Golf Practice" app) | nx | nx | nx | free | golf app at rangecoach.io |
| TermCoach | REG (no site) | nx | nx | nx | nx | free | none found |
| CyberCoach | REG | REG | nx | nx | nx | **taken** | **Blocked:** CyberCoach (Cult Security, Helsinki, est. 2018), a security-awareness training product |
| HackCoach | REG [W: created 2025-11-07, Unstoppable Domains] | nx [W: not found] | nx | nx | nx | free | none found; .com recently taken |
| ShellMentor | **nx [W: no match]** | **nx [W: not found]** | nx | nx | nx | free | ChatGPT custom GPT "Shell Mentor" (Bash helper, Oct 2023) |
| RangeMentor | REG [W: created 2015, GoDaddy] | nx | nx | nx | nx | free | none found |
| CyberDrill | REG (parked, "for sale") | REG | REG | nx | nx | **taken** | Generic industry term: Immersive Labs "Cyber Drills", CYBER RANGES "Cyberdrills", Stealien "Cyber Drill System" |
| DrillBox | REG | nx | nx | REG | nx | **taken** | none in security found |
| LiveFire Labs / LiveFireLab | both REG | nx | nx | nx | nx | livefirelabs **taken**; livefirelab free | "live-fire exercises" is a generic term (SimSpace LFX) |
| KeyStrike | REG | REG | nx | REG | nx | **taken** | **Blocked:** Keystrike, a security company (privileged-access/remote-access security, founded 2023, runs inside Acronis Cyber Platform) |
| KillChain Academy | **nx [W]** | nx | nx | nx | nx | free | "Cyber Kill Chain" is Lockheed Martin's ®-marked term |
| KillChainLab | **nx [W]** | **nx [W]** | nx | nx | nx | free | same Lockheed note |
| AttackPath Academy | **nx [W]** | nx | nx | nx | nx | free | none found |
| RedBlueLab | **nx [W]** | nx | nx | nx | nx | free | none found |
| PurpleRange | REG (Cloudflare-protected site) | REG [W: created 2023-05-25, NameCheap] | nx | nx | nx | free | none found in search, but both .com and .io are held |
| SixShield | REG (Cloudflare-protected site) | nx | nx | nx | nx | **taken** | none found in search |
| CyberForge | REG | REG | nx | nx | nx | **taken** | none confirmed; a common name, so likely many small users |
| BreachLab | REG (Cloudflare-protected site) | REG | nx | nx | nx | **taken** | none found in search |
| DefendLab | REG | nx | nx | nx | nx | **taken** | **Blocked:** DefendLab, an AI AppSec/pentest platform ("AI Product Security Engineer") |
| ShellSensei | **nx [W]** | nx | nx | nx | nx | free | none found |
| CyberRange GH (cyberrangegh) | **nx [W]** | nx | nx | nx | nx | free | "cyber range" is a generic term |

Sources for the collisions:
- CyberCoach, the Finnish security-awareness product by Cult Security (est. 2018) — [cybersectools.com](https://cybersectools.com/companies/cybercoach); [Capterra](https://www.capterra.com/p/267761/CyberCoach/); live site title "CyberCoach | A Safe Place to Practice Security Awareness and AI skills" (cybercoach.com, fetched 2026-12-19)
- Keystrike, a security company founded 2023 that runs inside Acronis Cyber Platform — [keystrike.com/about](https://keystrike.com/about); [LinkedIn company page](https://linkedin.com/company/keystrike); [CB Insights](https://www.cbinsights.com/company/keystrike)
- DefendLab, an AI-native application-security / AI-pentest platform — [cybersectools.com](https://cybersectools.com/companies/defendlab); site title "DefendLab - AI Product Security Engineer" (defendlab.com, fetched 2026-12-19)
- "Cyber Drills" is used by several vendors — [Immersive Labs](https://immersivelabs.com/products/cyber-drills); [CYBER RANGES](https://cyberranges.com/cyberdrills); [Stealien Cyber Drill System](https://cybersectools.com/tools/stealien-cyber-drill-system)
- "Live-fire exercises" is a generic industry term — [SimSpace LFX](https://www.simspace.com/resources/white-papers/overview-of-live-fire-exercises)
- "Shell Mentor" is a ChatGPT GPT for Bash scripting — [theresanaiforthat](https://theresanaiforthat.com/gpt/shell-mentor/)
- Lockheed Martin marks "Cyber Kill Chain®" on its site — [Lockheed Martin](https://lockheedmartin.com/en-us/capabilities/cyber/cyber-kill-chain.html). The USPTO registration "LOCKHEED MARTIN CYBER KILL CHAIN" (Reg. 4409610) shows as cancelled under Section 8 on 2020-06-05 — [Justia Trademarks](https://trademark.justia.com/856/75/lockheed-martin-cyber-kill-85675511.html). It is unclear whether another, active registration exists.
- Searches for "Kill Chain Academy", "KillChain Lab", "AttackPath Academy", "ShellSensei", "HackCoach", "ShellCoach", "PurpleRange", "RedBlueLab", "SixShield", "BreachLab", "Live Fire Labs" and "CyberForge" (as a cyber-range product) found no matching company or product (web searches, 2026-12-19).

**Earlier Akan/Adinkra candidates (deprioritised after the user's change of direction; kept briefly).** Every result uses DNS; .gh is low confidence; GitHub is from the API.

| Name | .com | .africa | .io | .dev | GitHub |
|---|---|---|---|---|---|
| Akoben | REG | nx | REG | nx | taken (user, 1 repo, 2014) |
| Akofena | REG | ? | nx | nx | taken (personal user, 2015) |
| MmraKrado | nx | nx | nx | nx | free |
| Nyansapo | REG | nx | nx | REG | taken (empty user, 2018) |
| Sankofa | REG | REG | REG | REG | taken; sankofacyber/sankofasec free; sankofacyber.africa REG |
| Dwennimmen | REG | nx | nx | ? | free |
| Ananse / Anansi | REG all | REG | REG | REG | both taken; ananselab taken (2025); anansesec free |
| Nkyinkyim | REG | nx | nx | nx | taken (2026) |
| HyeWonHye | REG | nx | ? | nx | taken (empty, 2012) |
| Fihankra | REG | nx | REG | nx | taken (org, 6 repos) |
| Kwatakye | nx | nx | nx | nx | taken (user, 2024) |
| Banbo / Boban | REG / REG | nx | REG / nx | nx / REG | both taken |
| Owemfo | REG | nx | nx | REG | free; owemfolab free; owemfolab.com nx |
| Akwaaba (+cyber) | REG all | REG | REG | REG | akwaaba taken; akwaabacyber free |
| KenteSec / KenteLab / KenteCyber | nx / ? / REG | nx | REG / nx / REG | nx | kentesec, kentelab free |
| AdinkraLab | nx | nx | nx | nx | free |
| BlackStarCyber | REG | nx | nx | ? | free |
| DeyHack / DeyHackGH | nx / nx | ? | nx / REG | nx | deyhack taken (empty user, 2023-10); deyhackgh free |
| Sua (+lab/cyber) | REG | nx | REG | REG | sua and sualab taken |
| Fully clean compounds (all TLDs nx, GitHub free where checked) | akofenalab, akofenasec, akofenacyber, mmrakradolab, nyansapocyber, nyansapoacademy, ananselab-domains, anansecyber, nkyinkyimlab, fihankralab, kwatakyelab, owemfolab, adinkralab, adinkracyber, getowemfo | | | | |

The GitHub details above come from `https://api.github.com/users/<name>`, queried 2026-12-19.

### Inferences
- **Best picks overall:** ShellMentor (all major TLDs free per whois/DNS, GitHub free, only a minor ChatGPT-GPT name clash) and ShellSensei (fully clean). For the "range plus mentor" story, **RedBlueLab** and **AttackPath Academy** are also fully clean. **CyberRangeGH** is clean but generic and hard to protect as a trademark.
- **KillChainLab / KillChain Academy** are free across domains and GitHub. Because Lockheed Martin still uses the ® on "Cyber Kill Chain", a legal check is advisable even though the one USPTO record found is cancelled. The risk is moderate.
- **HackCoach:** .com was registered on 2025-11-07, probably by a speculator via Unstoppable Domains, but .io, .africa and .dev are free. Usable if a non-.com primary is acceptable.
- **ShellCoach / TermCoach / RangeMentor / RangeCoach:** .com is held, but every other TLD and GitHub is free. RangeCoach clashes with a golf-practice app at rangecoach.io.
- **CyberForge, BreachLab, SixShield, DrillBox, PurpleRange, LiveFireLab(s):** the .com (often also .io) and/or GitHub are already held, though no direct security competitor was found. They are second-tier.

### Gaps
- X/Twitter, Instagram, YouTube and LinkedIn handles were not verifiable: login walls, and LinkedIn returned HTTP 999 to all probes. They need a manual check in a logged-in browser.
- No trademark database (WIPO Global Brand DB, USPTO TESS/TSDR search, EUIPO eSearch, Ghana Registrar-General) was searched interactively. Trademark status is unverified for every candidate except the Lockheed "Cyber Kill Chain" record.
- .gh / .com.gh status is unreliable from DNS alone. Confirm at nic.gh before choosing.
- App-store name collisions (Google Play / Apple App Store) were not checked.
- "nx" from DNS does not guarantee a domain is purchasable: premium/reserved names and pending deletes are possible. Confirm with a registrar search.

## Which candidates are blocked by an existing tech/security company or trademark?

### Takeaway
**CyberCoach, KeyStrike and DefendLab are blocked**: each is already the name of an active security company or product. **CyberDrill** is a generic term used by several cyber-range vendors and its .com is parked for sale. Among the Akan names, Sankofa, Ananse/Anansi and Akwaaba are heavily taken across domains.

### Cited Findings
- CyberCoach is a security-awareness training platform by Cult Security (Finland, 2018) — [cybersectools.com](https://cybersectools.com/companies/cybercoach); [Capterra](https://www.capterra.com/p/267761/CyberCoach/)
- Keystrike is a security company (founded 2023, remote/privileged-access security, integrated into Acronis Cyber Platform) — [keystrike.com/about](https://keystrike.com/about); [CB Insights](https://www.cbinsights.com/company/keystrike)
- DefendLab is an AI application-security / pentest platform — [cybersectools.com](https://cybersectools.com/companies/defendlab)
- "Cyber Drills" is a product line at Immersive Labs and CYBER RANGES, and Stealien sells a "Cyber Drill System" — [Immersive Labs](https://immersivelabs.com/products/cyber-drills); [CYBER RANGES](https://cyberranges.com/cyberdrills); [cybersectools](https://cybersectools.com/tools/stealien-cyber-drill-system)
- Lockheed Martin "Cyber Kill Chain®": the brand is still marked ®, while one USPTO registration is cancelled — [Lockheed Martin](https://lockheedmartin.com/en-us/capabilities/cyber/cyber-kill-chain.html); [Justia](https://trademark.justia.com/856/75/lockheed-martin-cyber-kill-85675511.html)

### Inferences
- Avoid CyberCoach, KeyStrike and DefendLab outright: they are the same industry and the names are identical.
- CyberDrill and LiveFire* would be hard to defend as trademarks because they are descriptive industry terms.

### Gaps
- No formal trademark-database search was done for any candidate. Before committing, search WIPO Global Brand Database, USPTO and the Ghana Registrar-General for the shortlisted names (ShellMentor, ShellSensei, RedBlueLab, AttackPath Academy, KillChainLab).
