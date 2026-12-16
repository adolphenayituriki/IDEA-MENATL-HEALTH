import { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

const LINE_KEYS = ['loaderLine1', 'loaderLine2', 'loaderLine3', 'loaderLine4'] as const;
const LINE_MS = 2400;

/** The Urumuri companion: a friendly face whose mouth moves as if it is speaking. */
export function CompanionFace({ className = 'h-24 w-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="companion-shirt" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1d74d8" />
          <stop offset="1" stopColor="#0b3f86" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="#e8f1fd" />
      <g className="avatar-bob">
        <path d="M22 118c4-20 19-30 38-30s34 10 38 30Z" fill="url(#companion-shirt)" />
        <rect x="52" y="76" width="16" height="16" rx="7" fill="#e6b08a" />
        <circle cx="60" cy="54" r="26" fill="#f3c9a6" />
        <path
          d="M34 52c0-18 11-30 26-30s26 12 26 30c-3-6-7-10-14-10-5 0-8-4-12-4-7 0-12 4-19 4-4 0-7 4-7 10Z"
          fill="#122436"
        />
        <circle cx="44" cy="62" r="4" fill="#f59e8b" opacity="0.35" />
        <circle cx="76" cy="62" r="4" fill="#f59e8b" opacity="0.35" />
        <g className="avatar-blink">
          <ellipse cx="50" cy="54" rx="2.3" ry="3" fill="#122436" />
          <ellipse cx="70" cy="54" rx="2.3" ry="3" fill="#122436" />
        </g>
        <ellipse className="loader-mouth" cx="60" cy="66" rx="5" ry="3.2" fill="#a24f3b" />
      </g>
    </svg>
  );
}

function SoundBars({ tall = false }: { tall?: boolean }) {
  return (
    <span className={`loader-bars flex items-end gap-[3px] ${tall ? 'h-4' : 'h-3'}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((bar) => (
        <span key={bar} className="block h-full w-[3px] rounded-full bg-blue-500" />
      ))}
    </span>
  );
}

function useRotatingLine(active: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setIndex((value) => (value + 1) % LINE_KEYS.length), LINE_MS);
    return () => window.clearInterval(id);
  }, [active]);
  return LINE_KEYS[index];
}

/** Full loader: logo, speaking companion, rotating calm lines and a progress bar. */
export function BrandLoader({ label, fullscreen = false }: { label?: string; fullscreen?: boolean }) {
  const { t } = useLanguage();
  const lineKey = useRotatingLine(true);

  return (
    <div
      className={`flex flex-col items-center justify-center gap-5 px-6 text-center ${
        fullscreen ? 'min-h-[70dvh] py-16' : 'panel py-14'
      }`}
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{label || t('loading')}</span>
      <img src="/icon-192.png" alt="" className="h-14 w-14 rounded-2xl object-contain shadow-md shadow-blue-900/15" draggable={false} />

      <div className="relative flex flex-col items-center" aria-hidden="true">
        <div className="relative">
          <span className="loader-halo absolute -inset-3 rounded-full bg-blue-200/50" />
          <span className="loader-halo loader-halo-late absolute -inset-3 rounded-full bg-blue-100/60" />
          <CompanionFace className="relative h-28 w-28 drop-shadow-md" />
        </div>
        <div className="relative mt-4 max-w-xs rounded-2xl border border-blue-100 bg-white px-4 py-2.5 shadow-sm shadow-blue-900/10">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-blue-100 bg-white" />
          <span className="flex items-center gap-2.5">
            <SoundBars />
            <span key={lineKey} className="loader-line text-sm font-medium text-navy-900">
              {t(lineKey)}
            </span>
          </span>
        </div>
      </div>

      <span className="block h-1 w-44 overflow-hidden rounded-full bg-blue-100" aria-hidden="true">
        <span className="block h-full w-1/2 animate-loading-bar rounded-full bg-gradient-to-r from-blue-500 to-navy-700" />
      </span>
    </div>
  );
}

/** How long the opening loader stays, counted from the start of the page load. */
export const INTRO_MIN_MS = 3500;

/**
 * Opening loader on every full page load. It picks up where the static HTML splash left off
 * and stays at least INTRO_MIN_MS, then fades out. Skip ends it at once.
 */
export function IntroSplash() {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show');

  useEffect(() => {
    const wait = Math.max(0, INTRO_MIN_MS - performance.now());
    const fadeTimer = window.setTimeout(() => setPhase('fade'), wait);
    return () => window.clearTimeout(fadeTimer);
  }, []);

  useEffect(() => {
    if (phase !== 'fade') return;
    const goneTimer = window.setTimeout(() => setPhase('gone'), 450);
    return () => window.clearTimeout(goneTimer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'gone') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPhase('fade');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  if (phase === 'gone') return null;

  return (
    <div
      className={`fixed inset-0 z-[70] flex flex-col bg-gradient-to-b from-[#f5f9ff] to-white transition-opacity duration-[450ms] ${
        phase === 'fade' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-1 items-center justify-center">
        <BrandLoader fullscreen label={t('loading')} />
      </div>
      <div className="flex justify-center pb-8">
        <button
          type="button"
          onClick={() => setPhase('fade')}
          className="rounded-full px-4 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 focus-ring"
        >
          {t('loaderSkip')}
        </button>
      </div>
    </div>
  );
}

/** Compact inline loader for buttons, lists and panels. */
export function BrandSpinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-blue-700" role="status" aria-live="polite">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="loader-halo absolute inset-0 rounded-full bg-blue-200/60" />
        <CompanionFace className="relative h-9 w-9" />
      </span>
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
      <SoundBars />
    </div>
  );
}
