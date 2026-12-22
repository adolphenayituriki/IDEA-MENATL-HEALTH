import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

/** Pages that show the conversations listen for this, so they reload as soon as something arrives. */
export const NEW_MESSAGE_EVENT = 'urumuri:new-message';

const CHECK_MS = 60_000;

/**
 * How many conversations are waiting for this person: for counsellors, people waiting for a reply;
 * for everyone else, counsellor replies they have not answered. Only a number comes from the
 * server, never message text. Checked every minute while the tab is visible, and on demand.
 */
export function useUnreadMessages(enabled: boolean) {
  const [state, setState] = useState<{ role: 'staff' | 'user'; count: number }>({ role: 'user', count: 0 });
  // True when the number went up since the last check: something new arrived.
  const [fresh, setFresh] = useState(false);
  const last = useRef<number | null>(null);

  const check = useCallback(async () => {
    try {
      const result = await api.counseling.unread();
      if (last.current !== null && result.count > last.current) {
        setFresh(true);
        window.dispatchEvent(new Event(NEW_MESSAGE_EVENT));
      }
      last.current = result.count;
      setState(result);
    } catch {
      // Offline or locked: keep the last number; the next check tries again.
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      last.current = null;
      setState({ role: 'user', count: 0 });
      setFresh(false);
      return;
    }
    void check();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void check();
    }, CHECK_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, check]);

  // Stable, so the toast's auto-close timer is not restarted on every render.
  const dismiss = useCallback(() => setFresh(false), []);
  return { ...state, fresh, dismiss, refresh: check };
}

/** Puts "(2) " in front of the tab title while something is waiting, even after a page sets a new title. */
export function useTitleCount(count: number) {
  useEffect(() => {
    const strip = (title: string) => title.replace(/^\(\d+\)\s/, '');
    const apply = () => {
      const base = strip(document.title);
      const next = count > 0 ? `(${count}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    const titleElement = document.querySelector('title');
    if (!titleElement) return;
    // Pages set their own title when they open; add the number back each time.
    const observer = new MutationObserver(apply);
    observer.observe(titleElement, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      document.title = strip(document.title);
    };
  }, [count]);
}
