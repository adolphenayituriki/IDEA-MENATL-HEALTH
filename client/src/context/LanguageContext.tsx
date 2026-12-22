import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, rw, type TranslationKey } from '../i18n/translations';
import type { Language } from '../types';
import { addressFor, addressLanguage, LANGUAGE_STORAGE_KEY } from '../seo/languageUrl';

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
  locale: string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // The address decides the language (/rw/... is Kinyarwanda), so every page has one URL per language.
  const [language, setLanguageState] = useState<Language>(() => addressLanguage());

  const setLanguage = (next: Language) => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Private mode: switching still works through the address.
    }
    if (next === addressLanguage()) {
      setLanguageState(next);
      return;
    }
    // Move to the same page in the other language (the router's base path changes with it).
    window.location.assign(addressFor(next));
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      // Never show an empty label: fall back to English, then to the key itself.
      t: (key) => (language === 'rw' ? rw[key] : undefined) || en[key] || key,
      locale: language === 'rw' ? 'rw-RW' : 'en-GB'
    }),
    [language]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
