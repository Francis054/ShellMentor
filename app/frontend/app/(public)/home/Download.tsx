/* The home page's Download section: learn online, or install the whole of
 * ShellMentor on your own computer with one command (Jenkins-style: the
 * installer prints an unlock code, the browser finishes the setup).
 * The section only shows where the site serves the installer (/download/VERSION). */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Film, installFilm } from './HowItWorks';

type Os = 'linux' | 'mac' | 'windows';

interface OsInfo {
  id: Os;
  label: string;
  file: string;
  kind: string;
  open: string;
  warn: string;
  how: string;
}

const OS: OsInfo[] = [
  {
    id: 'windows',
    label: 'Windows',
    file: 'ShellMentor-Setup.exe',
    kind: 'Windows 10/11 · .exe',
    open: 'Open ShellMentor-Setup.exe and click Install.',
    warn: 'If Windows says “Windows protected your PC”, click More info, then Run anyway.',
    how: 'Open PowerShell (not as administrator) and paste:',
  },
  {
    id: 'mac',
    label: 'macOS',
    file: 'ShellMentor-Setup-macOS.zip',
    kind: 'macOS · .zip',
    open: 'Open the zip, then double-click “Install ShellMentor”.',
    warn: 'If macOS can’t check it, Control-click it and choose Open, or click Open Anyway in System Settings › Privacy & Security.',
    how: 'Open Terminal and paste:',
  },
  {
    id: 'linux',
    label: 'Linux',
    file: 'ShellMentor-Setup-Linux.deb',
    kind: 'Ubuntu, Debian, Mint, Kali · .deb',
    open: 'Open the .deb to install it, then open “ShellMentor Setup” from your apps menu.',
    warn: 'Another Linux? Use the one-line command below.',
    how: 'Open a terminal and paste:',
  },
];

function detectOs(): Os {
  const ua = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac')) return 'mac';
  return 'linux';
}

export function command(os: Os, origin: string): string {
  return os === 'windows'
    ? `irm ${origin}/download/install.ps1 | iex`
    : `curl -fsSL ${origin}/download/install.sh | bash`;
}

/** The installer's version, or null where this site does not offer the download. */
export function useInstallerVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/download/VERSION', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => {
        const v = t.trim();
        if (live && /^[\w.-]{1,40}$/.test(v)) setVersion(v);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return version;
}

export default function Download({ version, signedIn }: { version: string; signedIn: boolean }) {
  const [os, setOs] = useState<Os>(detectOs);
  const [copied, setCopied] = useState(false);
  const cmd = command(os, window.location.origin);
  const current = OS.find((o) => o.id === os)!;
  const film = installFilm(os);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.getElementById('lp-dl-cmd');
      if (el) window.getSelection()?.selectAllChildren(el);
    }
  };

  return (
    <section className="lp-section lp-tinted" id="download" aria-labelledby="download-title">
      <div className="lp-wrap">
        <header className="lp-head lp-reveal">
          <div className="lp-eyebrow">Two ways to learn</div>
          <h2 id="download-title">Learn online, or run it all on your own computer</h2>
          <p className="lp-lead">
            Both have every path, mission and lesson. Online is the quickest start; the download is private, free to run and works
            without internet.
          </p>
        </header>

        <div className="lp-ways">
          <article className="lp-card lp-way lp-spot lp-reveal">
            <span className="lp-badge mint">Online</span>
            <h3>In your browser</h3>
            <ul>
              <li>Nothing to install: labs run on the ShellMentor server</li>
              <li>The built-in Guide answers questions and explains how to solve each step, with no AI model needed</li>
              <li>Have an API key from an AI provider? Add it for a full AI mentor</li>
            </ul>
            <div className="need">Needs: a modern browser</div>
            {signedIn ? (
              <Link className="lp-btn lp-btn-secondary" to="/">
                Open your dashboard →
              </Link>
            ) : (
              <Link className="lp-btn lp-btn-secondary" to="/signup">
                Create a free account →
              </Link>
            )}
          </article>

          <article className="lp-card lp-way lp-way-main lp-spot lp-reveal">
            <span className="lp-badge amber">★ Download · recommended</span>
            <h3>On your own computer</h3>
            <ul>
              <li>The whole platform runs on your laptop: labs, missions and progress</li>
              <li>A private AI mentor: the installer sets up Ollama (or uses your Ollama or LM Studio) and downloads a model sized to your memory</li>
              <li>Your questions and terminal never leave your machine</li>
            </ul>
            <div className="need">
              Needs: 64-bit Windows 10/11, macOS or Linux · 8 GB RAM (16 GB for a smarter model) · 20 GB free disk · the setup is under 1 MB
              and downloads 3–8 GB while it installs
            </div>
            <a className="lp-btn lp-btn-primary" href="#install">
              Get the installer ↓
            </a>
          </article>
        </div>

        <div className="lp-card lp-install lp-reveal" id="install">
          <div className="lp-install-head">
            <h3>Download ShellMentor Setup</h3>
            <div className="lp-os" role="tablist" aria-label="Your operating system">
              {OS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="tab"
                  id={`lp-os-${o.id}`}
                  aria-selected={os === o.id}
                  aria-controls="lp-os-panel"
                  className={os === o.id ? 'on' : undefined}
                  onClick={() => {
                    setOs(o.id);
                    setCopied(false);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div id="lp-os-panel" role="tabpanel" aria-labelledby={`lp-os-${os}`}>
            <div className="lp-get">
              <a className="lp-btn lp-btn-primary lp-btn-lg" href={`/download/${current.file}`} download>
                ↓ Download for {current.label}
              </a>
              <div className="lp-get-meta">
                <b>{current.file}</b>
                <span>
                  {current.kind} · under 1 MB. It downloads the rest while it installs.
                </span>
              </div>
            </div>
            <p className="lp-warn">{current.warn}</p>

            <details className="lp-cli">
              <summary>Prefer the terminal? Install with one command</summary>
              <p className="how">{current.how}</p>
              <div className="lp-cmd">
                <span className="p" aria-hidden="true">
                  {os === 'windows' ? 'PS>' : '$'}
                </span>
                <code id="lp-dl-cmd">{cmd}</code>
                <button
                  type="button"
                  className="lp-btn lp-btn-gold lp-btn-sm"
                  onClick={copy}
                  aria-label={`Copy the ${current.label} install command`}
                >
                  {copied ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
              <span className="lp-sr" role="status">
                {copied ? 'Command copied' : ''}
              </span>
            </details>
          </div>

          <ol className="lp-install-steps">
            <li>
              <b>Run it.</b> {current.open} It checks your computer and asks before installing anything: Docker, Ollama and the AI model
              if you don’t have them.
            </li>
            <li>
              <b>Wait 10–20 minutes</b> the first time, while it downloads and builds. Updates are much quicker.
            </li>
            <li>
              <b>Unlock it.</b> Your browser opens. Type the unlock code the installer shows, create your account and test your AI.
            </li>
          </ol>

          <div className="lp-install-foot">
            <span>
              Afterwards, the <code>shellmentor</code> command starts, stops, updates or removes it: <code>shellmentor open</code>,{' '}
              <code>shellmentor stop</code>, <code>shellmentor update</code>.
            </span>
            <span>
              Read before you run:{' '}
              <a href="/download/install.sh" target="_blank" rel="noreferrer">
                install.sh
              </a>{' '}
              ·{' '}
              <a href="/download/install.ps1" target="_blank" rel="noreferrer">
                install.ps1
              </a>{' '}
              ·{' '}
              <a href="/download/shellmentor-local.tar.gz">source bundle</a> ·{' '}
              <a href="/download/SHA256SUMS" target="_blank" rel="noreferrer">
                SHA-256 checksums
              </a>{' '}
              · version <span className="mono">{version}</span>
            </span>
          </div>
        </div>

        <div className="lp-install-film lp-reveal" id="install-video">
          <h3>Watch the install on {current.label}, step by step</h3>
          <p>82 seconds, from the download to your first sign-in. Pick another system in the tabs above to see its video.</p>
          <Film
            key={film.name}
            name={film.name}
            chapters={film.chapters}
            label={`How to install ShellMentor on ${current.label}, an 82-second video`}
          />
        </div>
      </div>
    </section>
  );
}
