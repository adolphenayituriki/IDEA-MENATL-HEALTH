import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, rw, type TranslationKey } from '../i18n/translations';
import type { Language } from '../types';

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
  locale: string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function initialLanguage(): Language {
  const stored = window.localStorage.getItem('urumuri.language');
  if (stored === 'rw' || stored === 'en') return stored;
  return navigator.language.toLowerCase().startsWith('rw') ? 'rw' : 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    window.localStorage.setItem('urumuri.language', next);
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => (language === 'rw' ? rw[key] : en[key]),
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
