import { useId } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { Language } from '../types';

/** Round national flags, drawn inline so they stay sharp and need no extra download. */
export function Flag({ code, className = 'h-5 w-5' }: { code: Language; className?: string }) {
  const id = useId().replace(/:/g, '');
  if (code === 'rw') {
    return (
      <svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" className={`${className} shrink-0 rounded-full ring-1 ring-black/10`} aria-hidden="true">
        <rect width="30" height="20" fill="#20603D" />
        <rect width="30" height="15" fill="#FAD201" />
        <rect width="30" height="10" fill="#00A1DE" />
        <g transform="translate(22.5 5)" fill="#E5BE01">
          {Array.from({ length: 12 }).map((_, i) => (
            <path key={i} d="M0 -4.2 L0.55 -2.3 L-0.55 -2.3 Z" transform={`rotate(${i * 30})`} />
          ))}
          <circle r="2" stroke="#00A1DE" strokeWidth="0.35" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" className={`${className} shrink-0 rounded-full ring-1 ring-black/10`} aria-hidden="true">
      <defs>
        <clipPath id={`${id}-t`}>
          <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
        </clipPath>
      </defs>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}-t)`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

const OPTIONS: Array<{ value: Language; short: string; label: string }> = [
  { value: 'en', short: 'EN', label: 'English' },
  { value: 'rw', short: 'RW', label: 'Kinyarwanda' }
];

/**
 * Two-way switch: a white knob slides behind the active language.
 * `compact` shows flags only (small phones); `wide` shows full names (mobile menu).
 */
export function LanguageToggle({ variant = 'default' }: { variant?: 'default' | 'compact' | 'wide' }) {
  const { t, language, setLanguage } = useLanguage();
  const active = language === 'rw' ? 1 : 0;

  return (
    <div
      role="radiogroup"
      aria-label={t('languageSection')}
      className={`relative grid grid-cols-2 items-center rounded-full border border-blue-100 bg-blue-50/80 p-1 shadow-inner shadow-blue-900/5 ${
        variant === 'wide' ? 'h-11 w-full max-w-xs' : variant === 'compact' ? 'h-11 w-[84px] max-[359px]:w-[76px]' : 'h-10 w-[128px]'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-white shadow-md shadow-blue-900/15 ring-1 ring-blue-100 transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${active * 100}%)` }}
      />
      {OPTIONS.map((option) => {
        const selected = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            lang={option.value}
            title={option.label}
            aria-label={option.label}
            onClick={() => {
              if (!selected) setLanguage(option.value);
            }}
            className={`relative z-10 flex h-full items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors focus-ring ${
              selected ? 'text-navy-900' : 'text-dusk hover:text-navy-900'
            }`}
          >
            <Flag code={option.value} className={variant === 'wide' ? 'h-5 w-5' : 'h-[18px] w-[18px]'} />
            {variant !== 'compact' && <span>{variant === 'wide' ? option.label : option.short}</span>}
          </button>
        );
      })}
    </div>
  );
}
