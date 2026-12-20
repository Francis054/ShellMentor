/* The public home page, in the app's own BV Crystalline style (Ghana palette,
 * light and dark themes from the app's CSS variables). The layout borrows the
 * shape of the big hands-on training platforms: a glass topbar, a bold hero,
 * one path per audience, the platform's pillars, the career paths, a numbers
 * band, then how the AI mentor and the download work. Each section says what
 * it is in one line, then the specifics. Signed-in visitors get "Open your
 * dashboard" instead of sign-in. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLoaderData } from 'react-router';
import LogoMark from '@/src/components/LogoMark';
import {
  BulbIcon,
  CheckIcon,
  DownloadIcon,
  KeyIcon,
  MODULE_ICONS,
  MoonIcon,
  NyansapoIcon,
  ProgressIcon,
  SparkIcon,
  SunIcon,
  TerminalIcon,
} from '@/src/components/icons';
import { currentMode, toggleMode } from '@/src/theme/themeMode';
import type { landingLoader } from '../../loaders/auth';
import Download, { useInstallerVersion } from './Download';
import HowItWorks from './HowItWorks';
import { useCountUp, usePointerEffects, useScrollState } from './motion';
import './landing.css';

type Tint = 'red' | 'amber' | 'mint' | 'indigo' | 'purple' | 'slate';

interface Track {
  id: string;
  verb: string;
  title: string;
  tint: Tint;
  accent: string;
  what: string;
  doing: string;
  tools: string[];
  roles: string;
}

/* The order is the defence loop: test it, watch it, investigate, build it
 * better, see what's coming, and decide what matters. */
const TRACKS: Track[] = [
  {
    id: 'pentest',
    verb: 'Attack',
    title: 'Penetration testing',
    tint: 'red',
    accent: 'var(--color-gh-red)',
    what: 'Find the weaknesses before criminals do.',
    doing: 'Scan a web shop, map its API, inject SQL, guess weak passwords and crack a leaked hash.',
    tools: ['nmap', 'curl', 'gobuster', 'sqlmap', 'hydra', 'john'],
    roles: 'Penetration Tester · Red Teamer · Bug Bounty Hunter',
  },
  {
    id: 'soc',
    verb: 'Detect',
    title: 'SOC monitoring',
    tint: 'amber',
    accent: 'var(--color-gh-gold)',
    what: 'Spot the attack hiding in thousands of normal log lines.',
    doing: 'Catch an SSH brute force at a MoMo operator, a password spray at a hospital and a malware beacon.',
    tools: ['grep', 'awk', 'jq', 'sort | uniq -c', 'less'],
    roles: 'SOC Analyst · Incident Responder · Detection Engineer',
  },
  {
    id: 'forensics',
    verb: 'Investigate',
    title: 'Digital forensics',
    tint: 'mint',
    accent: 'var(--color-gh-green)',
    what: 'Rebuild exactly what happened, from evidence that holds up.',
    doing: 'Recover a deleted file from a USB image, trace DNS exfiltration and read the GPS in fraud photos.',
    tools: ['fls', 'icat', 'tshark', 'exiftool', 'sqlite3', 'xxd'],
    roles: 'DFIR Analyst · Forensic Examiner · Incident Investigator',
  },
  {
    id: 'devsecops',
    verb: 'Build',
    title: 'DevSecOps',
    tint: 'indigo',
    accent: 'var(--color-gh-blue)',
    what: 'Stop security flaws before the software ships.',
    doing: 'Find a leaked key in git history, review Python for injection and audit Dockerfiles.',
    tools: ['gitleaks', 'bandit', 'git log', 'jq', 'grep'],
    roles: 'DevSecOps Engineer · AppSec Engineer · Cloud Security Engineer',
  },
  {
    id: 'intel',
    verb: 'Anticipate',
    title: 'Threat intelligence',
    tint: 'purple',
    accent: '#8e44ad',
    what: 'Know who is attacking, how, and what they will do next.',
    doing: 'Pull indicators from a threat report, write YARA rules and map attacks to MITRE ATT&CK.',
    tools: ['yara', 'jq', 'grep -oE', 'sha256sum', 'python3'],
    roles: 'Threat Intelligence Analyst · Threat Hunter',
  },
  {
    id: 'grc',
    verb: 'Govern',
    title: 'Governance, risk & compliance',
    tint: 'slate',
    accent: 'var(--color-gh-black)',
    what: 'Turn security into decisions: which risks matter, who owns them.',
    doing: 'Score a risk register, review ex-staff accounts, rate vendors and check servers against a baseline.',
    tools: ['awk', 'csv', 'openssl', 'NIST CSF 2.0'],
    roles: 'GRC Analyst · IT Auditor · Risk & Compliance Officer',
  },
];

interface Audience {
  id: string;
  tab: string;
  title: string;
  lead: string;
  points: string[];
  cta: string;
  to: string;
}

const AUDIENCES: Audience[] = [
  {
    id: 'students',
    tab: 'Students',
    title: 'Turn the lecture into skills employers can see',
    lead: 'Practise what your course teaches on real tools, at your own pace.',
    points: [
      'A skills check sets your level; the mentor writes your plan',
      'Missions from beginner to advanced in all six paths',
      'Points and progress you can show',
    ],
    cta: 'Start as a student',
    to: '/signup',
  },
  {
    id: 'switchers',
    tab: 'Career switchers',
    title: 'Find your role in cyber before you commit to it',
    lead: 'Try all six jobs over a few evenings and see which one fits.',
    points: [
      'No experience needed: every path starts from zero',
      'Plain-language lessons explain each idea and its jargon',
      'Real tasks from the job, not just videos and quizzes',
    ],
    cta: 'Try the six jobs',
    to: '/signup',
  },
  {
    id: 'instructors',
    tab: 'Instructors',
    title: 'Give every learner a lab and a mentor',
    lead: 'Run a hands-on class without building or babysitting the labs.',
    points: [
      'Each learner gets a private, isolated Linux lab',
      'Follow the whole class’s progress in one view',
      'Publish practice scenarios and choose the class’s AI model',
    ],
    cta: 'Set up your class',
    to: '/signup',
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Do I need experience to start?',
    a: 'No. A short skills check at sign-up sets your level, and every path starts with a beginner mission and short lessons that explain the ideas first.',
  },
  {
    q: 'Is it free?',
    a: 'Learning online with the built-in Guide is free, and the downloaded version is free to run on your own computer. You only pay an AI provider if you choose to add your own API key.',
  },
  {
    q: 'What computer do I need?',
    a: 'Online: any laptop with a modern browser. Download: 64-bit Windows 10/11, macOS or Linux, 8 GB of RAM (16 GB for a smarter AI model) and about 20 GB of free disk.',
  },
  {
    q: 'Will the AI just give me the answers?',
    a: 'No. It is a coach: hints first, explanations of your output, and the full answer only when you ask. It never runs commands for you, and mission answers are checked by the server, never shown to the AI.',
  },
  {
    q: 'What does the installer change on my computer?',
    a: 'It asks before each change: Docker if you don’t have it, Ollama (or your LM Studio), an AI model sized to your memory, then ShellMentor at https://localhost:8443. The shellmentor uninstall command removes it again.',
  },
  {
    q: 'Is it safe and legal to practise attacks here?',
    a: 'Yes. Each lab is its own closed network with no internet access, and the targets are training applications built to be attacked. You never touch anyone else’s systems.',
  },
];

const PILLARS = [
  {
    icon: <NyansapoIcon />,
    k: 'Learn',
    h: '24 short lessons',
    p: 'Each path opens with four lessons: the idea, the jargon and why it matters, then a quick quiz.',
  },
  {
    icon: <TerminalIcon />,
    k: 'Practise',
    h: '30 missions in a real terminal',
    p: 'Your own Linux lab with the real tools, and evidence from fictional Ghanaian companies.',
  },
  {
    icon: <SparkIcon />,
    k: 'Get guided',
    h: 'An AI mentor beside you',
    p: 'It reads your terminal, explains output, and gives a hint before it gives an answer.',
  },
  {
    icon: <ProgressIcon />,
    k: 'Prove it',
    h: 'A plan and your progress',
    p: 'A skills check sets your level, the mentor writes your plan, and the server checks every answer.',
  },
];

const SAFE: [string, string][] = [
  ['Closed network', 'Each lab runs on its own network with no route to the internet.'],
  ['Training targets', 'OWASP Juice Shop, DVWA and planted evidence, never real systems.'],
  ['Locked-down workbench', 'A non-root user on a read-only system, with memory and CPU limits.'],
  ['Fresh every time', 'Labs last 60 minutes, then disappear. Start again whenever you like.'],
];

function useReveal() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const pending = () => {
      const list = el.querySelectorAll<HTMLElement>('.lp-reveal:not(.is-in)');
      // cards in one grid come in one after another
      list.forEach((e) => {
        const sibs = e.parentElement ? [...e.parentElement.children].filter((c) => c.classList.contains('lp-reveal')) : [];
        e.style.setProperty('--d', `${Math.min(sibs.indexOf(e), 5) * 90}ms`);
      });
      return list;
    };
    if (!('IntersectionObserver' in window)) {
      pending().forEach((e) => e.classList.add('is-in'));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    );
    pending().forEach((e) => io.observe(e));
    // sections that render later (Download waits for /download/VERSION) reveal too
    const mo = new MutationObserver(() => pending().forEach((e) => io.observe(e)));
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return root;
}

function Count({ to }: { to: number }) {
  const { ref, value } = useCountUp(to);
  return (
    <strong ref={ref}>
      <span aria-hidden="true">{value}</span>
      <span className="lp-sr">{to}</span>
    </strong>
  );
}

const NAV = [
  ['how', 'How it works'],
  ['platform', 'Platform'],
  ['tracks', 'Career paths'],
  ['mentor', 'AI mentor'],
  ['download', 'Download'],
  ['faq', 'FAQ'],
] as const;

function SectionHead({ eyebrow, id, title, lead }: { eyebrow: string; id: string; title: ReactNode; lead?: string }) {
  return (
    <header className="lp-head lp-reveal">
      <div className="lp-eyebrow">{eyebrow}</div>
      <h2 id={id}>{title}</h2>
      {lead && <p className="lp-lead">{lead}</p>}
    </header>
  );
}

export default function Landing() {
  const { signedIn } = useLoaderData<typeof landingLoader>();
  const root = useReveal();
  const version = useInstallerVersion();
  const [dark, setDark] = useState(() => currentMode() === 'dark');
  const [audience, setAudience] = useState(AUDIENCES[0].id);
  const aud = AUDIENCES.find((a) => a.id === audience)!;
  const { active, farDown } = useScrollState(
    root,
    NAV.map(([id]) => id),
  );
  usePointerEffects(root);

  useEffect(() => {
    document.title = 'ShellMentor · Learn cybersecurity by doing it';
  }, []);

  return (
    <div className="lp" ref={root}>
      <a className="lp-skip" href="#main">
        Skip to content
      </a>

      {/* ---------- topbar ---------- */}
      <header className="lp-top">
        <div className="lp-flag" aria-hidden="true" />
        <div className="lp-progress" aria-hidden="true" />
        <nav className="lp-wrap lp-nav" aria-label="Main">
          <Link to="/welcome" className="lp-brand" aria-label="ShellMentor home">
            <LogoMark size={36} />
            <span className="lp-brand-name">
              ShellMentor
              <small>Cyber careers · Ghana</small>
            </span>
          </Link>
          <ul className="lp-links">
            {NAV.filter(([id]) => id !== 'download' || version).map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className={active === id ? 'on' : undefined} aria-current={active === id ? 'location' : undefined}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <div className="lp-nav-cta">
            <button
              type="button"
              className="lp-icon-btn"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={dark}
              onClick={() => setDark(toggleMode() === 'dark')}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </button>
            {signedIn ? (
              <Link className="lp-btn lp-btn-primary" to="/">
                Dashboard →
              </Link>
            ) : (
              <>
                <Link className="lp-btn lp-btn-secondary lp-hide-sm" to="/login">
                  Sign in
                </Link>
                <Link className="lp-btn lp-btn-primary" to="/signup">
                  Create account
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <main id="main">
        {/* ---------- hero ---------- */}
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-blob one" aria-hidden="true" />
          <div className="lp-blob two" aria-hidden="true" />
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-text">
              <div className="lp-eyebrow">Hands-on cybersecurity careers · Built in Ghana</div>
              <h1 id="hero-title">
                Learn cyber the way it is done: <span className="lp-hl">in a real terminal.</span>
              </h1>
              <p className="lp-hero-lead">
                Six career paths, thirty real missions and an AI mentor that guides you when you get stuck. Learn online, or install the
                whole platform on your own laptop.
              </p>
              <div className="lp-hero-cta">
                {signedIn ? (
                  <Link className="lp-btn lp-btn-primary lp-btn-lg" to="/">
                    Open your dashboard →
                  </Link>
                ) : (
                  <Link className="lp-btn lp-btn-primary lp-btn-lg" to="/signup">
                    Start learning free →
                  </Link>
                )}
                {version ? (
                  <a className="lp-btn lp-btn-secondary lp-btn-lg" href="#download">
                    <DownloadIcon /> Download for your computer
                  </a>
                ) : (
                  <a className="lp-btn lp-btn-secondary lp-btn-lg" href="#how">
                    See how it works
                  </a>
                )}
              </div>
              <ul className="lp-checks" aria-label="Highlights">
                <li>
                  <CheckIcon /> Free to start
                </li>
                <li>
                  <CheckIcon /> No experience needed
                </li>
                <li>
                  <CheckIcon /> Works offline once installed
                </li>
              </ul>
            </div>
            <div className="lp-hero-art">
              <figure className="lp-frame">
                <div className="lp-frame-bar" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <span>
                    your lab · bash <b className="lp-caret" />
                  </span>
                </div>
                <img
                  src="/brand/hero-terminal.webp"
                  width={1600}
                  height={687}
                  alt="A learner's terminal: nmap finds the web servers on the lab network, then curl and jq read products from the shop's API."
                />
              </figure>
              <figure className="lp-frame lp-frame-coach">
                <img
                  src="/brand/hero-coach.webp"
                  width={820}
                  height={748}
                  alt="The AI coach panel suggesting the learner's next command, with Hint, Explain output and Next step buttons."
                />
              </figure>
              <div className="lp-float">
                <span className="lp-live" aria-hidden="true" />
                Mentor reading your terminal
              </div>
            </div>
          </div>
        </section>

        {/* ---------- numbers ---------- */}
        <section className="lp-numbers" aria-label="ShellMentor in numbers">
          <div className="lp-wrap lp-numbers-grid">
            <div>
              <Count to={6} />
              <span>career paths, attack to governance</span>
            </div>
            <div>
              <Count to={30} />
              <span>hands-on missions with real evidence</span>
            </div>
            <div>
              <Count to={24} />
              <span>short lessons that explain the ideas</span>
            </div>
            <div>
              <Count to={1} />
              <span>private Linux lab per learner</span>
            </div>
          </div>
        </section>

        {/* ---------- how it works (film) ---------- */}
        <section className="lp-section lp-tinted" id="how" aria-labelledby="how-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="How it works"
              id="how-title"
              title="See it in 70 seconds"
              lead="From sign-up to your first finding: pick a step to jump straight to it."
            />
            <HowItWorks />
          </div>
        </section>

        {/* ---------- audiences ---------- */}
        <section className="lp-section" aria-labelledby="who-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="Who it is for"
              id="who-title"
              title="One platform, wherever you are starting from"
              lead="Pick your starting point. The missions are the same; the path through them is yours."
            />
            <div className="lp-aud lp-reveal">
              <div className="lp-tabs" role="tablist" aria-label="Who you are">
                {AUDIENCES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="tab"
                    id={`lp-aud-${a.id}`}
                    aria-selected={audience === a.id}
                    aria-controls="lp-aud-panel"
                    className={audience === a.id ? 'on' : undefined}
                    onClick={() => setAudience(a.id)}
                  >
                    {a.tab}
                  </button>
                ))}
              </div>
              <div key={aud.id} className="lp-aud-panel lp-card" id="lp-aud-panel" role="tabpanel" aria-labelledby={`lp-aud-${aud.id}`}>
                <div>
                  <h3>{aud.title}</h3>
                  <p>{aud.lead}</p>
                  {!signedIn && (
                    <Link className="lp-btn lp-btn-primary" to={aud.to}>
                      {aud.cta} →
                    </Link>
                  )}
                </div>
                <ul className="lp-ticks">
                  {aud.points.map((p) => (
                    <li key={p}>
                      <CheckIcon /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- platform pillars ---------- */}
        <section className="lp-section lp-tinted" id="platform" aria-labelledby="platform-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="The platform"
              id="platform-title"
              title="Learn it, practise it, get guided, prove it"
              lead="Four parts that work together, so every idea you read becomes something you have done."
            />
            <div className="lp-pillars">
              {PILLARS.map((x) => (
                <article key={x.k} className="lp-card lp-pillar lp-spot lp-reveal">
                  <div className="lp-pillar-icon" aria-hidden="true">
                    {x.icon}
                  </div>
                  <div className="lp-eyebrow">{x.k}</div>
                  <h3>{x.h}</h3>
                  <p>{x.p}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- career paths ---------- */}
        <section className="lp-section" id="tracks" aria-labelledby="tracks-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="Six career paths"
              id="tracks-title"
              title="Security is a loop of six jobs. Try every one."
              lead="Attackers find the gaps, defenders detect them, investigators explain them, builders close them, analysts see the next one coming, and leaders decide what matters."
            />
            <div className="lp-tracks">
              {TRACKS.map((t, i) => {
                const Icon = MODULE_ICONS[t.id];
                return (
                  <article
                    key={t.id}
                    id={`track-${t.id}`}
                    className="lp-card lp-track lp-spot lp-reveal"
                    style={{ ['--accent' as string]: t.accent }}
                  >
                    <div className="lp-track-top">
                      <span className="lp-track-icon" aria-hidden="true">
                        {Icon ? <Icon /> : null}
                      </span>
                      <span className={`lp-badge ${t.tint}`}>
                        {String(i + 1).padStart(2, '0')} · {t.verb}
                      </span>
                    </div>
                    <h3>{t.title}</h3>
                    <p className="lp-track-what">{t.what}</p>
                    <dl>
                      <dt>You will</dt>
                      <dd>{t.doing}</dd>
                      <dt>Tools you type</dt>
                      <dd className="lp-tools">
                        {t.tools.map((tool) => (
                          <code key={tool}>{tool}</code>
                        ))}
                      </dd>
                      <dt>Leads to</dt>
                      <dd className="lp-roles">{t.roles}</dd>
                    </dl>
                    <div className="lp-track-foot">5 missions · 4 lessons</div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------- a mission ---------- */}
        <section className="lp-section lp-tinted" id="mission" aria-labelledby="mission-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="How a mission works"
              id="mission-title"
              title="Not videos. Not multiple choice. Real work."
              lead="Every mission follows the same three steps a professional would."
            />
            <ol className="lp-walk">
              <li className="lp-walk-row lp-reveal">
                <div className="lp-walk-text">
                  <span className="lp-step-n">01</span>
                  <h3>Read the brief and the evidence</h3>
                  <p>“Night shift at KwikPay: who broke in?” You get the story, the logs and the questions an analyst must answer.</p>
                </div>
                <img
                  className="lp-shot"
                  src="/brand/soc-missions.webp"
                  width={1500}
                  height={983}
                  loading="lazy"
                  alt="The SOC monitoring page listing five hands-on missions with level, time and progress."
                />
              </li>
              <li className="lp-walk-row lp-reveal">
                <div className="lp-walk-text">
                  <span className="lp-step-n">02</span>
                  <h3>Work it in your own terminal</h3>
                  <p>One click starts a private Linux lab with the tools installed. You type every command, exactly as on the job.</p>
                </div>
                <img
                  className="lp-shot"
                  src="/brand/mission-terminal.webp"
                  width={1500}
                  height={767}
                  loading="lazy"
                  alt="The mission terminal: a grep, awk, sort and uniq pipeline counts failed logins per IP address in auth.log."
                />
              </li>
              <li className="lp-walk-row lp-reveal">
                <div className="lp-walk-text">
                  <span className="lp-step-n">03</span>
                  <h3>Answer, with a mentor beside you</h3>
                  <p>The server checks your answers instantly. Stuck? The mentor has read your screen and offers a nudge, not the answer.</p>
                </div>
                <img
                  className="lp-shot"
                  src="/brand/mission-objectives-coach.webp"
                  width={1500}
                  height={1050}
                  loading="lazy"
                  alt="Mission objectives with the first answer solved, next to the AI coach giving a hint about the attacker's IP address."
                />
              </li>
            </ol>
          </div>
        </section>

        {/* ---------- AI mentor ---------- */}
        <section className="lp-section" id="mentor" aria-labelledby="mentor-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="Your AI mentor"
              id="mentor-title"
              title="A mentor that teaches, three ways to run it"
              lead="It explains your terminal, hints before answering, and talks at your level. You choose what powers it."
            />
            <div className="lp-modes">
              <article className="lp-card lp-mode lp-spot lp-reveal">
                <div className="lp-mode-icon" aria-hidden="true">
                  <BulbIcon />
                </div>
                <span className="lp-badge mint">Online · free</span>
                <h3>Built-in Guide</h3>
                <p>Ready the moment you sign up, with no AI model at all.</p>
                <ul className="lp-ticks">
                  <li>
                    <CheckIcon /> Answers from ShellMentor’s own lessons
                  </li>
                  <li>
                    <CheckIcon /> Step-by-step hints for every mission
                  </li>
                  <li>
                    <CheckIcon /> Nothing to set up or pay for
                  </li>
                </ul>
              </article>
              <article className="lp-card lp-mode lp-spot lp-reveal">
                <div className="lp-mode-icon" aria-hidden="true">
                  <KeyIcon />
                </div>
                <span className="lp-badge indigo">Online · your key</span>
                <h3>Your own API key</h3>
                <p>A full AI conversation, using an account you already have.</p>
                <ul className="lp-ticks">
                  <li>
                    <CheckIcon /> OpenAI, Claude, Gemini, Groq, Mistral, OpenRouter
                  </li>
                  <li>
                    <CheckIcon /> Stored encrypted, never shown again
                  </li>
                  <li>
                    <CheckIcon /> You pay the provider only for what you use
                  </li>
                </ul>
              </article>
              <article className="lp-card lp-mode lp-mode-main lp-spot lp-reveal">
                <div className="lp-mode-icon" aria-hidden="true">
                  <DownloadIcon />
                </div>
                <span className="lp-badge amber">Download · private</span>
                <h3>A model on your laptop</h3>
                <p>The installer sets up Ollama or LM Studio and a model sized to your memory.</p>
                <ul className="lp-ticks">
                  <li>
                    <CheckIcon /> Your questions never leave your computer
                  </li>
                  <li>
                    <CheckIcon /> Free to run, works offline
                  </li>
                  <li>
                    <CheckIcon /> Use the models you already have
                  </li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        {version && <Download version={version} signedIn={signedIn} />}

        {/* ---------- safe by design ---------- */}
        <section className="lp-section" aria-labelledby="safe-title">
          <div className="lp-wrap">
            <SectionHead
              eyebrow="Safe by design"
              id="safe-title"
              title="Practise real attacks without real risk"
              lead="Everything you attack is built to be attacked, and nothing you do leaves your lab."
            />
            <div className="lp-safe">
              {SAFE.map(([h, p]) => (
                <div key={h} className="lp-card lp-safe-item lp-reveal">
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className="lp-section lp-tinted" id="faq" aria-labelledby="faq-title">
          <div className="lp-wrap lp-faq-grid">
            <SectionHead eyebrow="Questions" id="faq-title" title="Good to know" lead="Short answers to what people ask first." />
            <div className="lp-faq">
              {FAQ.map((f) => (
                <details key={f.q} className="lp-card lp-reveal">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- final call ---------- */}
        <section className="lp-section" aria-labelledby="final-title">
          <div className="lp-wrap">
            <div className="lp-final lp-reveal">
              <div>
                <div className="lp-eyebrow">Your first mission is waiting</div>
                <h2 id="final-title">Type your first command today.</h2>
                <p>Create a free account, take the skills check, and start the beginner mission in any path.</p>
              </div>
              <div className="lp-final-cta">
                {signedIn ? (
                  <Link className="lp-btn lp-btn-gold lp-btn-lg" to="/">
                    Open your dashboard →
                  </Link>
                ) : (
                  <>
                    <Link className="lp-btn lp-btn-gold lp-btn-lg" to="/signup">
                      Create your free account →
                    </Link>
                    <Link className="lp-btn lp-btn-onbrand lp-btn-lg" to="/login">
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div className="lp-brand">
            <LogoMark size={30} />
            <span className="lp-brand-name">
              ShellMentor
              <small>Hands-on cybersecurity careers · built in Ghana</small>
            </span>
          </div>
          <nav aria-label="Footer">
            <a href="#platform">Platform</a>
            <a href="#tracks">Career paths</a>
            <a href="#mentor">AI mentor</a>
            {version && <a href="#download">Download</a>}
            <a href="#faq">FAQ</a>
            <Link to="/login">Sign in</Link>
          </nav>
        </div>
      </footer>

      <a href="#main" className={`lp-totop${farDown ? ' show' : ''}`} aria-label="Back to top" tabIndex={farDown ? 0 : -1}>
        ↑
      </a>
    </div>
  );
}
