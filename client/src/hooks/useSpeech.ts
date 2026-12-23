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

// Asked once per visit: is Nzigira's own Kinyarwanda voice switched on?
let kinyarwandaVoice: Promise<boolean> | null = null;
function kinyarwandaVoiceAvailable(): Promise<boolean> {
  if (!kinyarwandaVoice) {
    kinyarwandaVoice = fetch('/api/speech/status', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : { kinyarwanda: false }))
      .then((body: { kinyarwanda?: boolean }) => body.kinyarwanda === true)
      .catch(() => false);
  }
  return kinyarwandaVoice;
}

// A tiny silent WAV, played during a tap so iOS lets the page play the reply's audio later.
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
const AUDIO_CACHE_SIZE = 20;

/**
 * Reads text aloud. English uses the device's own voices (nothing leaves the device). Phones have
 * no Kinyarwanda voice, so Kinyarwanda uses Nzigira's own voice on our server when it is switched
 * on (the reply is already written there; it is not stored or sent anywhere else), and falls back
 * to the device's voices otherwise.
 */
export function useSpeaker(locale: string) {
  const deviceVoices = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const kinyarwanda = locale.toLowerCase().startsWith('rw');
  const [serverVoice, setServerVoice] = useState(false);
  const supported = deviceVoices || (kinyarwanda && serverVoice);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef(new Map<string, string>());
  const requestRef = useRef(0);

  useEffect(() => {
    if (!kinyarwanda) return;
    let active = true;
    void kinyarwandaVoiceAvailable().then((available) => {
      if (active) setServerVoice(available);
    });
    return () => {
      active = false;
    };
  }, [kinyarwanda]);

  const audio = useCallback(() => {
    if (!audioRef.current && typeof Audio !== 'undefined') audioRef.current = new Audio();
    return audioRef.current;
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    audioRef.current?.pause();
    if (deviceVoices) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [deviceVoices]);

  const speakDevice = useCallback(
    (id: string, text: string) => {
      if (!deviceVoices) {
        setSpeakingId((current) => (current === id ? null : current));
        return;
      }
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
    [locale, deviceVoices]
  );

  const speak = useCallback(
    (id: string, text: string) => {
      if (!supported || !text.trim()) return;
      if (!(kinyarwanda && serverVoice)) {
        speakDevice(id, text);
        return;
      }
      if (deviceVoices) window.speechSynthesis.cancel();
      const player = audio();
      if (!player) return;
      player.pause();
      const request = ++requestRef.current;
      setSpeakingId(id);
      const finished = () => setSpeakingId((current) => (current === id ? null : current));
      const play = (url: string) => {
        if (request !== requestRef.current) return;
        player.src = url;
        player.onended = finished;
        player.onerror = finished;
        void player.play().catch(finished);
      };
      const cached = cacheRef.current.get(id);
      if (cached) {
        play(cached);
        return;
      }
      fetch('/api/speech/rw', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 1500) })
      })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.blob();
        })
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          const cache = cacheRef.current;
          cache.set(id, url);
          if (cache.size > AUDIO_CACHE_SIZE) {
            const [oldestId, oldestUrl] = cache.entries().next().value as [string, string];
            cache.delete(oldestId);
            URL.revokeObjectURL(oldestUrl);
          }
          play(url);
        })
        // The server voice is busy or off: the device's voice is better than silence.
        .catch(() => {
          if (request === requestRef.current) speakDevice(id, text);
        });
    },
    [audio, deviceVoices, kinyarwanda, serverVoice, speakDevice, supported]
  );

  // iOS Safari only lets a page speak after speech has started during a tap. Calling this
  // from the tap that sends a message lets the reply, which arrives later, be read aloud.
  const unlocked = useRef(false);
  const unlock = useCallback(() => {
    if (!supported || unlocked.current) return;
    unlocked.current = true;
    if (kinyarwanda && serverVoice) {
      const player = audio();
      if (player) {
        player.src = SILENT_WAV;
        void player.play().catch(() => undefined);
      }
    }
    if (deviceVoices) {
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    }
  }, [audio, deviceVoices, kinyarwanda, serverVoice, supported]);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      audioRef.current?.pause();
      if (deviceVoices) window.speechSynthesis.cancel();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [deviceVoices]);

  return { supported, speakingId, speak, stop, unlock };
}
