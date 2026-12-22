import { useCallback, useEffect, useRef, useState } from 'react';

// The Web Speech API is not in TypeScript's DOM types yet; this is the part we use.
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Dictation into the message box. `onText` receives the text heard so far in this take
 * (interim words included), so the caller can show it as it is spoken.
 */
export function useDictation(locale: string, onText: (text: string) => void) {
  const supported = recognitionConstructor() !== null;
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionConstructor();
    if (!Ctor || recognitionRef.current) return;
    const recognition = new Ctor();
    recognition.lang = locale;
    recognition.continuous = true;
    recognition.interimResults = true;
    let finalText = '';
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      onTextRef.current((finalText + interim).trim());
    };
    recognition.onerror = (event) => {
      // Silence and a deliberate stop are not failures.
      if (event.error !== 'no-speech' && event.error !== 'aborted') setFailed(true);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    setFailed(false);
    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      setFailed(true);
    }
  }, [locale]);

  // Never leave the microphone on after leaving the page.
  useEffect(() => () => recognitionRef.current?.abort(), []);

  const clearFailed = useCallback(() => setFailed(false), []);

  return { supported, listening, failed, clearFailed, start, stop };
}

/** Reads text aloud with the device's own voices; nothing leaves the device. */
export function useSpeaker(locale: string) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [supported]);

  const speak = useCallback(
    (id: string, text: string) => {
      if (!supported || !text.trim()) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      const prefix = locale.split('-')[0].toLowerCase();
      const voice =
        synth.getVoices().find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
        synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.onend = () => setSpeakingId((current) => (current === id ? null : current));
      utterance.onerror = utterance.onend;
      setSpeakingId(id);
      synth.speak(utterance);
    },
    [locale, supported]
  );

  // iOS Safari only lets a page speak after speech has started during a tap. Calling this
  // from the tap that sends a message lets the reply, which arrives later, be read aloud.
  const unlocked = useRef(false);
  const unlock = useCallback(() => {
    if (!supported || unlocked.current) return;
    unlocked.current = true;
    const silent = new SpeechSynthesisUtterance('');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
  }, [supported]);

  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  return { supported, speakingId, speak, stop, unlock };
}
