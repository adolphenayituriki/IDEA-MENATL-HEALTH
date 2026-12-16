import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_SITE_URL, findSeoPage, localizedPath, pageTitle, SEO_PAGES, SITE_NAME, type SeoLanguage } from './pages';

const SITE_URL = (import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
const OG_LOCALE: Record<SeoLanguage, string> = { en: 'en_GB', rw: 'rw_RW' };

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function upsertLink(rel: string, href: string | null, hreflang?: string) {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
  let element = document.head.querySelector<HTMLLinkElement>(selector);
  if (!href) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('link');
    element.rel = rel;
    if (hreflang) element.hreflang = hreflang;
    document.head.appendChild(element);
  }
  element.href = href;
}

/**
 * Keeps the page title, description, canonical address, language alternates and social tags
 * in step with the page and language, matching the static HTML written at build time.
 */
export function useSeo() {
  const { pathname } = useLocation();
  const { language } = useLanguage();

  useEffect(() => {
    const page = findSeoPage(pathname);
    // A single community group shares the community copy but keeps its own address.
    const groupPage = !page && pathname.startsWith('/community/') ? SEO_PAGES.find((item) => item.path === '/community') : undefined;
    const known = page ?? groupPage;
    const copy = known?.[language];
    const indexable = Boolean(known?.index);
    const address = (lang: SeoLanguage) => `${SITE_URL}${localizedPath(pathname, lang)}`;

    document.title = copy ? pageTitle(copy) : language === 'rw' ? `Ntibibonetse | ${SITE_NAME}` : `Page not found | ${SITE_NAME}`;
    upsertMeta('name', 'description', copy?.description ?? '');
    upsertMeta('name', 'keywords', copy?.keywords.join(', ') ?? '');
    upsertMeta('name', 'robots', indexable ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow');

    upsertLink('canonical', indexable ? address(language) : null);
    upsertLink('alternate', indexable ? address('en') : null, 'en');
    upsertLink('alternate', indexable ? address('rw') : null, 'rw');
    upsertLink('alternate', indexable ? address('en') : null, 'x-default');

    upsertMeta('property', 'og:title', document.title);
    upsertMeta('property', 'og:description', copy?.description ?? '');
    upsertMeta('property', 'og:url', address(language));
    upsertMeta('property', 'og:locale', OG_LOCALE[language]);
    upsertMeta('name', 'twitter:title', document.title);
    upsertMeta('name', 'twitter:description', copy?.description ?? '');
  }, [pathname, language]);
}
