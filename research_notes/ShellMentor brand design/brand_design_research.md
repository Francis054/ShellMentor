# ShellMentor: brand & flyer design research
Researched 2026-12-19. Brief for a logo and a 4K promotional flyer. Tags: [V] = verified from a source this session; [O] = my own observation or general design knowledge that I could not verify with a source this session (TryHackMe's site was blocked to the fetcher).

---
## 1. How competitors present themselves

| Brand | Logo type | Colour | Hero / how labs are shown |
|---|---|---|---|
| **Hack The Box** | Symbol (cube) + wordmark [O] | Neon lime **#9FEF00** (Simple Icons brand colour [V]) on a dark navy UI [O] | H1 "Cyber workforce development for human and agentic teams"; CTAs "For business / For individuals"; proof further down: "5m+ learners", G2 4.8 / Capterra 4.9 / Trustpilot 4.8 [V]. Has a public brand-asset pack [V]. |
| **TryHackMe** | Wordmark-led [O] | Dark navy UI with bright accents [O] (site not fetchable, so verify) | Gamified "learn by doing" rooms, with screenshots of the browser-based attack box [O] |
| **OffSec** (rebranded 1 Mar 2023) | **Circular symbol** (echoes the "O"), which went from a "door" icon to a **path**, + wordmark [V] | Changed from red/black to a **teal ("Skyfoam") → purple gradient**. Gradient = "trial, failure, adaptation, growth, triumph" [V] | Tagline "The Path to a Secure Future"; moved from attack-only to defence and job-role paths [V]. **Takeaway: "path/journey" is the standard metaphor for mentorship.** |
| **Immersive** (was Immersive Labs, renamed 12 Feb 2025) | Abstract geometric mark called the "Nexus" (stands for exchange and connection) [V] | Blue glows on dark backgrounds, white type; "bold, humanist typography" [V] | Tagline "Be Ready" / "Prove. Improve. Be Ready." Dropped "Labs" from the name because it felt too narrow [V]. Imagery: silhouetted figure under a large white geometric symbol [V]. |
| **PortSwigger Web Security Academy** | Parent-brand wordmark [O] | Orange PortSwigger brand [O] | H1 "Free, online web security training from the creators of Burp Suite"; "100% free"; labs shown as topic cards tagged "labs"; Hall of Fame; friendly, slightly funny tone [V] |
| **LetsDefend** | Wordmark [O] | (not stated) | H1 "Hands-On Blue Team Training": "investigating real cyber attacks inside a simulated SOC"; proof: **400K learners · 150+ countries · 20M labs completed**; CTAs Sign-Up / For Business plus app-store badges [V] |
| **CyberDefenders** | Wordmark [O] | (not stated) | Eyebrow "#1 Go-to platform for SOC analysts"; H1 "Build A World-Class SOC Team"; 4.9/5 rating, SANS award, logo strip; "No artificial data. No simulated shortcuts." Labs described in text, not screenshots [V] |
| **picoCTF** | became **CyLab Security Academy** in 2026 [V] | | Wordmark only; "Same team, new mission" [V] |

**Patterns to copy or avoid**
- Almost all of them use a **dark UI with one neon or saturated accent**. ShellMentor's Ghana palette (black, gold, green, red) already stands out: nobody else uses gold with green.
- Logos are **one simple symbol plus a sans wordmark**. Monogram and abstract marks (OffSec, Immersive) have replaced literal hacker imagery: no hoodies, skulls or binary rain.
- The hero formula is: a short H1 about **an outcome or career** + one line on **hands-on, real labs** + 2 CTAs + **numbers as proof** (learners, labs, countries, ratings).
- Labs appear as **cards or real screenshots**, not stock photos. → ShellMentor should show **a real terminal screenshot with the AI mentor hint panel**. That is the product's point of difference.
- Several brands dropped the word "hack" or "offensive" as they grew (OffSec, Immersive, picoCTF→CyLab). This supports the rename away from "Dey Hack GH".
- Sources: https://www.hackthebox.com/ · https://pub.dev/documentation/simple_icons/latest/simple_icons/SimpleIconColors/hackthebox-constant.html · https://www.hackthebox.com/newsroom · https://www.offsec.com/blog/experience-the-refreshed-offsec/ · https://help.offsec.com/hc/en-us/articles/13549369454612-Brand-Refresh-FAQ · https://www.immersivelabs.com/resources/blog/the-evolution-of-immersive · https://www.immersivelabs.com/resources/press/immersive-labs-rebrands-as-immersive · https://portswigger.net/web-security · https://letsdefend.io/ · https://cyberdefenders.org/ · https://picoctf.org/

---
## 2. Logo best practice and concepts

**Rules**
- **Design for 16 px first**, then scale up. Use one bold shape, solid fills, no gradients, no thin hairlines (they disappear at 16 px). Keep to 2–3 colours at most. Test by squinting at it at 16 px. If the logo is mostly text, use **one letter or glyph** for the favicon. https://dev.to/alphashark/what-makes-a-logo-work-at-16x16-pixels-c4i · https://creativebloq.com/illustrator/create-perfect-favicon-12112760
- **Design in monochrome first.** If the mark needs colour to be recognised, it depends too much on colour. https://faviconbuilder-app.pages.dev/guides/favicon-design-best-practices/
- Deliverables: full-colour on dark, full-colour on light, **1-colour white**, **1-colour black**, a square symbol-only version (favicon 16/32/48, app icon 180/512), and a horizontal lockup (symbol + wordmark). Clear space around the logo = the height of the ">" chevron.
- **Black star nod.** The star stands for African freedom and unity ("Lodestar of African Freedom"). Theodosia Okoh designed the flag in 1957 [V]. Use **one five-point star as a single accent, not the whole flag**: no flag rectangle, and no star behind text. https://en.wikipedia.org/wiki/Flag_of_Ghana · https://en.wikipedia.org/wiki/Black_Star_of_Africa
- **Adinkra option.** **Nyansapo** (wisdom knot: "untied only by the wise"; KNUST uses it in its logo) and **Mate Masie** ("what I hear, I keep": knowledge, learning) both fit "mentor" well. **Use them respectfully and simplified, and say where they come from in the brand notes.** Nyansapo is detailed, so it can't be the favicon. Better as a decorative pattern or watermark on the flyer. https://adinkrasymbols.org/symbols/nyansapo · https://adinkrasymbols.org/symbols/mate-masie · https://home.nps.gov/afbg/learn/historyculture/adinkra-symbols.htm

**Concepts (ranked). All can be drawn as SVG with basic shapes on a 64×64 grid.**
1. **"Prompt Star" (recommended).** A thick `>` chevron (polyline, round caps, stroke 8) in green #35c47c. Where the `_` cursor would sit, a **gold #FCD116 five-point star** sits on a short gold underscore bar. Reads as `>★_`: "the prompt is guided by the star". Works at 16 px (chevron + star). Mono version: all white. Option: put it inside a rounded square in #0b0f0c for the app icon.
2. **"Terminal Lodestar."** A rounded-rectangle terminal window (outline, three dots for the title bar removed at small sizes). Inside it, `>_` sits bottom-left and a **small black or gold star** top-right, with a dotted path (3 circles) from the prompt up to the star. Tells the "mentor guides you to the goal" story. Favicon: drop the path and keep the window + star.
3. **"Mentor Bubble."** A speech bubble (rounded rect + triangular tail) in forest green #006B3F, with `>_` inside in gold. Speech bubble = AI mentor, prompt = shell. Very readable at 16 px, but generic (chat apps use bubbles), so add the star as the cursor to make it distinctive.
4. **"S-Path monogram."** An "S" made of two stacked chevrons (`>` over `<`), shaped like a path that ends in a star at the top. Combines Shell, Mentor's path (like OffSec's path metaphor) and the star. Strong as a symbol, harder to get right. Test the stroke weights at 16 px.
5. **"Guiding Compass."** A circle with a 4-point compass needle; the north tip is a five-point gold star and the south is a `>` chevron. Elegant but busier. Better as a badge or certificate seal than as the main logo.
6. **"Nyansapo Prompt"** (pattern use only). A simplified wisdom knot drawn as four interlocking rounded loops, with `>_` in the centre. Culturally rich, but too detailed for a favicon. Use as a flyer watermark or for "Mentor" certificates.
- **Avoid:** literal seashells (the word "shell" invites them), hoodie or skull hacker figures, padlocks (overused), green binary rain, the full flag rectangle, red and green next to each other as the main pair (colour-blind clash). Use red only as a tiny accent or for alerts.

---
## 3. Fonts (all free under the SIL Open Font License 1.1)
- **Space Grotesk** (OFL 1.1; geometric, techy, distinctive "a/G"; good for the display wordmark): https://github.com/floriankarsten/space-grotesk
- **JetBrains Mono** (OFL 1.1, free for commercial use, no attribution needed; for terminal/code text and the `>_` glyph): https://github.com/JetBrains/JetBrainsMono
- **Inter** (OFL 1.1; for UI and body copy, very legible at small sizes): https://github.com/rsms/inter
- **IBM Plex Sans/Mono** (OFL only; the earlier Apache dual licence was withdrawn): a good alternative family that includes matching Sans and Mono. https://en.wikipedia.org/wiki/IBM_Plex · https://www.ibm.com/design/language/typography/typeface
- OFL lets you embed and bundle the fonts and use them in logos. You may not sell the fonts on their own, and a **modified** font may not keep its Reserved Font Name. https://openfontlicense.org/ofl-fonts/
- **Wordmark recommendation:** "Shell" in **JetBrains Mono Bold** (green #35c47c or white) + "Mentor" in **Space Grotesk Bold** (white on dark, #0b0f0c on light), no space between them, letter-spacing −1 to −2 %. The change of typeface shows "terminal + human mentor". Alternative: the whole word in Space Grotesk Bold with only the `>` symbol in mono. **Convert the wordmark to outlines (SVG paths)** so it doesn't depend on the font being installed.
- Flyer: headings in Space Grotesk 700, body in Inter 400/500, terminal text and code in JetBrains Mono. Use at most 2 typefaces per layout, plus mono for code.

---
## 4. Flyer / poster best practice

**Hierarchy**
- The headline block takes about the **top third** of the layout. The headline should be at least **3× the body size**. If the hierarchy isn't working, **fix size first**. Check it by shrinking the design to a thumbnail: the headline and CTA must still be readable. https://www.vistaprint.com/hub/hierarchy-in-graphic-design/ · https://www.creativebloq.com/posters/4-rules-visual-hierarchy-poster-design-91516904
- Order: **Logo → headline (≤8 words) → subline (≤20 words) → hero visual (real terminal + mentor hint screenshot) → 3–5 feature callouts (icon + 2–5 words + 1 line) → proof bar → CTA + QR → footer (URL, "Built in Ghana", star)**.
- Give a **reason to scan** next to the QR code (e.g. "Scan to start Mission 1 free"). QR code minimum **30–40 mm** printed indoors. Keep a **4-module quiet zone** (ISO/IEC 18004 [O]) and dark-on-light modules. If the background is dark, put the QR code on a white card. https://www.adobe.com/express/learn/blog/poster-layout-design
- Social proof (use only real numbers): "30 hands-on missions · 6 career tracks · AI mentor runs 100 % on your laptop". Add learner or instructor counts and quotes once they are real.
- Whitespace: margins of at least 5 % of the short side (≥108 px at 2160). Leave about 40 % of the canvas empty. One focal visual.
- Print: 300 DPI; 3 mm (0.125″) bleed; a CMYK PDF for the printer. The Ghana gold #FCD116 shifts in CMYK, so ask for a proof. https://www.vistaprint.com/hub/how-to-design-posters/

**Sizes**
- **Landscape 4K 3840×2160 (16:9):** for screens, projectors, LinkedIn/X, YouTube thumbnails (scaled down). Layout: text column on the left (~45 %), terminal screenshot on the right (~55 %).
- **Portrait 2160×3840 (9:16):** for WhatsApp Status, Instagram/TikTok Stories and phone shares (2× the standard 1080×1920). **Safe zone:** keep text and the QR code out of the top ~500 px and bottom ~500–800 px at 2160×3840 (≈250 px top and 250–400 px bottom at 1080×1920). https://chatarmin.com/en/blog/whats-app-image-size-guide · https://www.spurnow.com/en/blogs/whatsapp-image-size
- Print A-series (ratio 1:√2): A3 at 300 DPI = 3508×4961; A4 = 2480×3508. Make the portrait version a separate layout; don't stretch the 9:16 one.

**Legibility**
- WCAG and Section 508 set **no minimum font size**. Contrast is what matters: **AA = 4.5:1 for normal text, 3:1 for large text (≥24 px or ≥18.7 px bold); AAA = 7:1**. https://www.section508.gov/develop/fonts-typography
- For signage, about **1 inch of letter height per 10 ft of viewing distance**. https://wmich.edu/digital-accessibility/digital-signage
- Suggested pixel sizes at 4K (my rule of thumb [O], scaling 1080p sizes ×2): headline **160–220 px**; subline 64–80 px; callout titles 56–64 px; body **≥40 px** (never below 32 px); footer/URL ≥36 px. The portrait 2160-wide version uses the same numbers.
- **Measured contrast for the existing palette** (computed this session):
  - #FCD116 gold on #0b0f0c = **13.1:1** ✅
  - #35c47c green on #0b0f0c = **8.6:1** ✅
  - white on #0b0f0c = 19.3:1 ✅
  - white on #006B3F forest green = **6.6:1** ✅
  - gold on #006B3F = **4.49:1** ⚠ just fails AA for body text, so use it for large text only
  - #CE1126 red on #0b0f0c = **3.4:1** ⚠ large text or accents only
  - white on red = 5.6:1 ✅
  - **#35c47c on white = 2.25:1 ❌** (on light backgrounds use #006B3F instead)

---
## 5. Copy (keeps clear of ad-policy trouble)
- Google Ads bans "hacking services" and products that give **unauthorized access**, along with wording or images that suggest cheating ("fool the system", "get away with anything"). So: **avoid "hack", "crack", "bypass", "break into", "exploit anyone"** in ads. Instead say: *defend, investigate, secure, real-world labs, job-ready, ethical, authorised, isolated lab*. https://support.google.com/adspolicy/answer/6016086
- Local context: Ghana's Cyber Security Authority says the national cyber-skills gap is **widening** (talent leaving the country; shortages in incident response, cloud and application security), and the CSA is working with GTEC and universities on curricula. https://www.graphic.com.gh/news/general-news/ghana-news-ghanas-cybersecurity-skills-gap-widening-csa-director-general.html · https://www.ghanaweb.com/GhanaHomePage/economy/artikel.php?ID=2003808

**Headlines / taglines**
1. **"Your terminal. Your mentor. Your cyber career."** ← main headline (rhythm of three)
2. "Learn cybersecurity by doing, with a mentor that never sleeps."
3. "Real labs. Real evidence. Job-ready skills."
4. "From first command to first job in cyber."
5. "Built in Ghana. Ready for the world's cyber jobs."
6. "The AI mentor that lives on your laptop, not in the cloud."
7. "Stuck? Your mentor's already watching the prompt."
8. "Defend, investigate, secure: 30 missions, one terminal."
9. "Africa's next defenders start at the prompt." (black-star nod)
10. Short tagline under the logo: **"Learn at the prompt."** or **"Guided by the star."**

**Feature blurbs (3–5 for the flyer)**
- **Real Linux terminal in your browser.** No installs. Every learner gets an isolated lab network.
- **An AI mentor that's 100 % private.** Runs on your own laptop (Ollama / LM Studio). It nudges you when you're stuck and adapts to your level.
- **30 hands-on missions, 6 career tracks.** Penetration testing, SOC monitoring, digital forensics, DevSecOps, threat intelligence, GRC.
- **Practise on real vulnerable targets, safely.** Investigate real evidence in a sandbox built for learning, kept away from anything live.
- **For classrooms too.** Instructors track progress across many learners.
- **Built in Ghana 🇬🇭** for African students and career switchers. Low-data friendly, and no paid cloud AI is needed. [O: only claim "low-data" if it is actually true]

**CTA options:** "Start Mission 1 free" · "Scan to join the next cohort" · "Book a class demo" (for instructors).

**Tone:** confident, warm, encouraging (like PortSwigger's friendly tone). No fear-mongering. Speak to "students and career switchers" directly ("you").
