import type { Language } from '../types';
import { localizedPath } from './pages';

export const LANGUAGE_STORAGE_KEY = 'urumuri.language';

/** Kinyarwanda pages live under /rw (e.g. /rw/mood), English pages at the root. */
export function addressLanguage(pathname = window.location.pathname): Language {
  return pathname === '/rw' || pathname.startsWith('/rw/') ? 'rw' : 'en';
}

function storedLanguage(): Language | null {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'rw' || stored === 'en' ? stored : null;
  } catch {
    return null;
  }
}

/** The same page in another language, keeping the query and hash. */
export function addressFor(language: Language): string {
  const { pathname, search, hash } = window.location;
  return `${localizedPath(pathname, language)}${search}${hash}`;
}

/**
 * On an English address, send people who chose Kinyarwanda before (or whose browser is in
 * Kinyarwanda and who never chose) to the Kinyarwanda address. Crawlers have no saved choice,
 * so each address always shows its own language to them.
 */
export function preferredLanguageRedirect(): string | null {
  if (addressLanguage() === 'rw') {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'rw');
    } catch {
      // Private mode: the address alone decides the language.
    }
    return null;
  }
  const stored = storedLanguage();
  const browserRw = !stored && navigator.language.toLowerCase().startsWith('rw');
  if (stored === 'rw' || browserRw) {
    const target = addressFor('rw');
    return target === `${window.location.pathname}${window.location.search}${window.location.hash}` ? null : target;
  }
  return null;
}
