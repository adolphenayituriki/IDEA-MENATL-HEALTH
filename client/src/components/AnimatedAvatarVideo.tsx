import { useEffect, useId, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

type AnimatedAvatarVideoProps = {
  step: string;
  title: string;
  description: string;
  accent: string;
};

type SpeechState = 'idle' | 'playing' | 'paused';

function Avatar({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 120 140" className="h-[86px] w-[74px] shrink-0 sm:h-24 sm:w-20" aria-hidden="true">
      <circle cx="60" cy="70" r="48" fill={accent} opacity="0.12" />
      <g className="avatar-bob">
        <ellipse cx="60" cy="126" rx="36" ry="16" fill={accent} opacity="0.9" />
        <rect x="51" y="88" width="18" height="20" rx="8" fill="#e6b08a" />
        <circle cx="60" cy="60" r="30" fill="#f3c9a6" />
        <path
          d="M30 56c0-20 13-34 30-34s30 14 30 34c-3-7-8-11-16-11-6 0-9-5-14-5-8 0-14 5-22 5-5 0-8 4-8 11Z"
          fill="#122436"
        />
        <g className="avatar-blink">
          <ellipse cx="49" cy="59" rx="2.4" ry="3.2" fill="#122436" />
          <ellipse cx="71" cy="59" rx="2.4" ry="3.2" fill="#122436" />
        </g>
        <path
          d="M54 71q6 5 12 0"
          className="avatar-talk"
          stroke="#b5654c"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <g className="avatar-wave">
          <path d="M88 92c8-3 13-9 15-17" stroke="#f3c9a6" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="104" cy="73" r="4" fill="#f3c9a6" />
        </g>
        <path
          d="M42 100c5-6 11-9 18-9s13 3 18 9"
          stroke="#ffffff"
          strokeWidth="3"
          opacity="0.45"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function AnimatedAvatarVideo({ step, title, description, accent }: AnimatedAvatarVideoProps) {
  const { t, language, locale } = useLanguage();
  const [speechState, setSpeechState] = useState<SpeechState>('idle');
  const titleId = useId();
  const narrationId = useId();
  const utteranceIdRef = useRef(0);
  const isPlaying = speechState === 'playing';

  useEffect(() => {
    const stopOtherNarrations = (event: Event) => {
      const startedBy = (event as CustomEvent<string>).detail;
      if (startedBy !== narrationId) setSpeechState('idle');
    };

    window.addEventListener('urumuri:narration-start', stopOtherNarrations);
    return () => {
      window.removeEventListener('urumuri:narration-start', stopOtherNarrations);
    };
  }, [narrationId]);

  useEffect(() => {
    return () => {
      utteranceIdRef.current += 1;
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    utteranceIdRef.current += 1;
    window.speechSynthesis?.cancel();
    setSpeechState('idle');
  }, [description, language, title]);

  const toggleNarration = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;

    if (speechState === 'playing') {
      synth.pause();
      setSpeechState('paused');
      return;
    }

    if (speechState === 'paused' && synth.paused) {
      synth.resume();
      setSpeechState('playing');
      return;
    }

    window.dispatchEvent(new CustomEvent('urumuri:narration-start', { detail: narrationId }));
    synth.cancel();
    utteranceIdRef.current += 1;
    const currentUtteranceId = utteranceIdRef.current;
    const utterance = new SpeechSynthesisUtterance(`${title}. ${description}`);
    utterance.lang = locale;
    utterance.rate = 0.92;
    utterance.pitch = 1.02;

    const voices = synth.getVoices();
    const matchingVoice =
      voices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((voice) => voice.lang.toLowerCase().startsWith(language));

    if (matchingVoice) utterance.voice = matchingVoice;

    utterance.onend = () => {
      if (utteranceIdRef.current === currentUtteranceId) setSpeechState('idle');
    };
    utterance.onerror = () => {
      if (utteranceIdRef.current === currentUtteranceId) setSpeechState('idle');
    };

    synth.speak(utterance);
    setSpeechState('playing');
  };

  return (
    <div
      className="avatar-video relative aspect-[16/10] overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm"
      data-playing={isPlaying}
      role="group"
      aria-labelledby={titleId}
    >
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(135deg, ${accent}1a, #ffffff 48%, ${accent}26)` }}
      />
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ backgroundColor: accent }} />
      <div className="absolute -bottom-10 -left-8 h-24 w-24 rounded-full opacity-10 blur-2xl" style={{ backgroundColor: accent }} />

      <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-semibold text-blue-700 shadow-sm backdrop-blur">
        <Volume2 className="h-3 w-3" />
        {t('avatarExplainer')}
        <span className="text-blue-300">·</span>
        {step}
      </div>

      <button
        type="button"
        className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-blue-700 shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        onClick={toggleNarration}
        aria-label={isPlaying ? t('pauseAvatar') : t('playAvatar')}
        title={isPlaying ? t('pauseAvatar') : t('playAvatar')}
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
      </button>

      <div className="absolute inset-x-3 bottom-7 top-9 z-10 flex items-center gap-2">
        <Avatar accent={accent} />
        <div className="relative min-w-0 flex-1 rounded-xl border border-white/80 bg-white/90 px-3 py-2 shadow-sm backdrop-blur">
          <span className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-white/80 bg-white/90" />
          <p id={titleId} className="truncate text-[10px] font-semibold text-blue-700">
            {title}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-blue-500">{description}</p>
          <span className="avatar-equalizer mt-1.5 flex h-2 items-end gap-0.5" aria-hidden="true">
            {[0, 1, 2, 3].map((bar) => (
              <span
                key={bar}
                className="w-0.5 rounded-full"
                style={{ height: `${5 + (bar % 3) * 3}px`, backgroundColor: accent }}
              />
            ))}
          </span>
        </div>
      </div>

      <div className="absolute inset-x-3 bottom-2.5 z-10 flex items-center gap-2">
        <span className="text-[9px] font-semibold text-blue-500">{t('narrationLabel')}</span>
        <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/80">
          <span className="avatar-progress absolute inset-0 origin-left rounded-full" style={{ backgroundColor: accent }} />
        </span>
      </div>
    </div>
  );
}
