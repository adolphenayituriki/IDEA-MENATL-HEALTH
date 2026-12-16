import { useEffect, useState, useSyncExternalStore } from 'react';

/** Chrome/Edge/Samsung Internet event that lets the page show its own "Install" button. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Register the service worker (production only) and start listening for the install prompt. */
export function setupPwa(): void {
  if (typeof window === 'undefined') return;
  // The browser offers installation before React is ready: keep the event for later.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // No offline support in this browser session; the site still works online.
      });
    });
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/**
 * What install help to show: a real button where the browser supports it, the
 * "Share → Add to Home Screen" hint on iPhone, nothing once installed.
 */
export function useInstallApp(): { mode: 'prompt' | 'ios' | 'none'; install: () => Promise<void> } {
  const prompt = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => deferredPrompt,
    () => null
  );
  const standalone = typeof window !== 'undefined' && isStandalone();
  const mode = standalone ? 'none' : prompt ? 'prompt' : typeof window !== 'undefined' && isIos() ? 'ios' : 'none';
  return {
    mode,
    install: async () => {
      if (!deferredPrompt) return;
      const event = deferredPrompt;
      await event.prompt();
      await event.userChoice.catch(() => undefined);
      deferredPrompt = null;
      notify();
    }
  };
}

/** True while the phone has no connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}
