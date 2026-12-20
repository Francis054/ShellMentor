/**
 * The explainer films on /welcome, with a chapter list that jumps through them.
 * Each film is rendered from frontend/video/<name>.html by video/render.mjs and
 * voiced from video/<name>.narration.json by video/voiceover.sh; the chapter
 * times here must follow that film's SCENES timeline. Films never autoplay
 * (data costs): the poster shows until the learner presses play or a chapter.
 */
import { useEffect, useRef, useState } from 'react';

export type Chapter = { at: number; title: string; text: string };

export const HOW_CHAPTERS: Chapter[] = [
  { at: 5, title: 'Create a free account', text: 'Sign up with email and learn in your browser.' },
  { at: 13, title: 'Choose a career path', text: 'Six paths built around real cyber jobs.' },
  { at: 21, title: 'Pick your AI mentor', text: 'Built-in Guide, your own API key, or a model on your laptop.' },
  { at: 30, title: 'Hack in a real terminal', text: 'Type real commands; the mentor reads them and hints.' },
  { at: 47, title: 'Grow your skills', text: 'Objectives, progress and your next mission.' },
  { at: 53.5, title: 'Install it (optional)', text: 'A small installer sets it all up on your computer.' },
];

export type InstallOs = 'windows' | 'mac' | 'linux';

const OPEN_IT: Record<InstallOs, string> = {
  windows: 'Windows asks once: More info, then Run anyway.',
  mac: 'Control-click Install ShellMentor, then Open.',
  linux: 'Install the .deb, then open ShellMentor Setup.',
};

/** The install film for each system: install.html?os=… rendered three times. */
export function installFilm(os: InstallOs): { name: string; chapters: Chapter[] } {
  return {
    name: os === 'windows' ? 'install' : `install-${os}`,
    chapters: [
      { at: 4.5, title: 'Download the installer', text: 'Your system is picked for you; under 1 MB.' },
      { at: 13, title: 'Open it', text: OPEN_IT[os] },
      { at: 26, title: 'Let the setup run', text: 'Docker, Ollama and a model. 10–20 minutes the first time.' },
      { at: 46, title: 'Note your unlock code', text: 'Shown at the end, and by shellmentor unlock-code.' },
      { at: 53, title: 'Allow the local certificate', text: 'Advanced, then continue to localhost.' },
      { at: 59, title: 'Unlock and create your account', text: 'Code, account, AI model: you are in.' },
      { at: 73, title: 'Look after it', text: 'shellmentor open, stop, update.' },
    ],
  };
}

/** Index of the chapter playing at time t, or -1 before the first one. */
export function chapterAt(chapters: Chapter[], t: number): number {
  let i = -1;
  chapters.forEach((c, n) => {
    if (t >= c.at) i = n;
  });
  return i;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Film({ name, chapters, label }: { name: string; chapters: Chapter[]; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(-1);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const onTime = () => setCurrent(chapterAt(chapters, v.currentTime));
    v.addEventListener('timeupdate', onTime);
    return () => v.removeEventListener('timeupdate', onTime);
  }, [chapters]);

  const jump = (at: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = at;
    void v.play().catch(() => {});
  };

  return (
    <div className="lp-how">
      <div className="lp-card lp-how-player">
        <video
          ref={video}
          controls
          playsInline
          preload="none"
          poster={`/video/${name}-poster.webp`}
          aria-label={label}
          aria-describedby={`${name}-chapters`}
        >
          <source src={`/video/${name}.mp4`} type="video/mp4" />
          <track kind="captions" src={`/video/${name}.en.vtt`} srcLang="en" label="English" />
          Your browser cannot play this video. The steps are listed next to it.
        </video>
      </div>
      <ol className="lp-how-chapters" id={`${name}-chapters`} aria-label="Chapters">
        {chapters.map((c, i) => (
          <li key={c.title}>
            <button
              type="button"
              className={i === current ? 'on' : undefined}
              aria-current={i === current ? 'step' : undefined}
              onClick={() => jump(c.at)}
            >
              <span className="lp-step-n">{i + 1}</span>
              <span>
                <strong>{c.title}</strong>
                <small>{c.text}</small>
              </span>
              <em>{clock(c.at)}</em>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function HowItWorks() {
  return <Film name="how-it-works" chapters={HOW_CHAPTERS} label="How ShellMentor works, a 70-second video" />;
}
