/**
 * Builds the static HTML that crawlers and link previews read before any JavaScript runs.
 * Pure string functions (no DOM), used by the Vite build in vite.config.ts.
 */
import {
  LOGO_PATH,
  NAV_LABELS,
  NAV_PATHS,
  OG_IMAGE_PATH,
  ORG_NAME,
  SEO_PAGES,
  SITE_NAME,
  UI_TEXT,
  localizedPath,
  pageTitle,
  type SeoLanguage,
  type SeoPage
} from './pages';

const LANGS: SeoLanguage[] = ['en', 'rw'];
const OG_LOCALE: Record<SeoLanguage, string> = { en: 'en_GB', rw: 'rw_RW' };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** JSON inside <script> must not be able to close the tag. */
function jsonLd(data: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function absolute(siteUrl: string, path: string): string {
  return `${siteUrl.replace(/\/+$/, '')}${path}`;
}

function structuredData(page: SeoPage, lang: SeoLanguage, siteUrl: string): string {
  const copy = page[lang];
  const url = absolute(siteUrl, localizedPath(page.path, lang));
  const home = absolute(siteUrl, localizedPath('/', lang));
  const orgId = `${absolute(siteUrl, '/')}#organization`;
  const siteId = `${absolute(siteUrl, '/')}#website`;

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: ORG_NAME,
      alternateName: SITE_NAME,
      url: absolute(siteUrl, '/'),
      logo: absolute(siteUrl, LOGO_PATH),
      areaServed: { '@type': 'Country', name: 'Rwanda' }
    },
    {
      '@type': 'WebSite',
      '@id': siteId,
      name: SITE_NAME,
      alternateName: ORG_NAME,
      url: absolute(siteUrl, '/'),
      inLanguage: ['en', 'rw'],
      publisher: { '@id': orgId }
    },
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: pageTitle(copy),
      description: copy.description,
      inLanguage: lang,
      isPartOf: { '@id': siteId },
      about: { '@type': 'Thing', name: lang === 'rw' ? 'Ubuzima bwo mu mutwe' : 'Mental health' },
      primaryImageOfPage: absolute(siteUrl, OG_IMAGE_PATH)
    }
  ];

  if (page.path === '/') {
    graph.push({
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: home,
      applicationCategory: 'HealthApplication',
      operatingSystem: 'Any (web browser)',
      inLanguage: ['en', 'rw'],
      description: copy.description,
      publisher: { '@id': orgId }
    });
  } else {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: NAV_LABELS[lang]['/'], item: home },
        { '@type': 'ListItem', position: 2, name: copy.h1, item: url }
      ]
    });
  }

  if (copy.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      inLanguage: lang,
      mainEntity: copy.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a }
      }))
    });
  }

  return jsonLd({ '@context': 'https://schema.org', '@graph': graph });
}

export interface HeadOptions {
  siteUrl: string;
  googleVerification?: string;
  bingVerification?: string;
}

/** Every head tag that depends on the page and language. */
export function pageHead(page: SeoPage, lang: SeoLanguage, options: HeadOptions): string {
  const copy = page[lang];
  const title = pageTitle(copy);
  const url = absolute(options.siteUrl, localizedPath(page.path, lang));
  const image = absolute(options.siteUrl, OG_IMAGE_PATH);
  const other: SeoLanguage = lang === 'en' ? 'rw' : 'en';
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(copy.description)}" />`,
    copy.keywords.length ? `<meta name="keywords" content="${escapeHtml(copy.keywords.join(', '))}" />` : '',
    `<meta name="robots" content="${page.index ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow'}" />`
  ];

  if (page.index) {
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      ...LANGS.map(
        (code) =>
          `<link rel="alternate" hreflang="${code}" href="${absolute(options.siteUrl, localizedPath(page.path, code))}" />`
      ),
      `<link rel="alternate" hreflang="x-default" href="${absolute(options.siteUrl, localizedPath(page.path, 'en'))}" />`
    );
  }

  tags.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(copy.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(`${ORG_NAME} – ${UI_TEXT[lang].tagline}`)}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}" />`,
    `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(copy.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`
  );

  if (options.googleVerification) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(options.googleVerification)}" />`);
  }
  if (options.bingVerification) {
    tags.push(`<meta name="msvalidate.01" content="${escapeHtml(options.bingVerification)}" />`);
  }
  if (page.index) tags.push(structuredData(page, lang, options.siteUrl));
  return tags.filter(Boolean).join('\n    ');
}

const STYLE = {
  wrap: 'max-width:880px;margin:0 auto;padding:32px 20px;font-family:Quicksand,system-ui,sans-serif;color:#101820;line-height:1.6',
  nav: 'display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0 28px;font-size:14px',
  link: 'color:#1d4ed8;text-decoration:none',
  h1: 'font-size:32px;line-height:1.2;margin:0 0 16px;color:#0b1f3a',
  muted: 'color:#476985;font-size:14px'
};

function navLinks(lang: SeoLanguage): string {
  return NAV_PATHS.map(
    (path) => `<a href="${localizedPath(path, lang)}" style="${STYLE.link}">${escapeHtml(NAV_LABELS[lang][path])}</a>`
  ).join('\n          ');
}

/**
 * Readable content for the page. React replaces it as soon as the app starts,
 * so people see the full app and crawlers without JavaScript still see real text.
 */
export function pageBody(page: SeoPage, lang: SeoLanguage): string {
  const copy = page[lang];
  const other: SeoLanguage = lang === 'en' ? 'rw' : 'en';
  const parts = [
    `<div data-seo-static style="${STYLE.wrap}">`,
    `  <header>`,
    `    <a href="${localizedPath('/', lang)}" style="${STYLE.link};font-weight:700;font-size:20px">${SITE_NAME} · ${ORG_NAME}</a>`,
    `    <nav aria-label="${lang === 'rw' ? 'Ibice by’urubuga' : 'Main'}" style="${STYLE.nav}">`,
    `          ${navLinks(lang)}`,
    `      <a href="${localizedPath(page.path, other)}" hreflang="${other}" lang="${other}" style="${STYLE.link}">${UI_TEXT[lang].switchTo}</a>`,
    `    </nav>`,
    `  </header>`,
    `  <main>`,
    `    <h1 style="${STYLE.h1}">${escapeHtml(copy.h1)}</h1>`,
    ...copy.intro.map((text) => `    <p>${escapeHtml(text)}</p>`)
  ];
  if (copy.points?.length) {
    parts.push(`    <ul>`, ...copy.points.map((point) => `      <li>${escapeHtml(point)}</li>`), `    </ul>`);
  }
  if (copy.faq?.length) {
    parts.push(
      `    <h2>${lang === 'rw' ? 'Ibibazo bikunze kubazwa' : 'Frequently asked questions'}</h2>`,
      ...copy.faq.flatMap((item) => [`    <h3>${escapeHtml(item.q)}</h3>`, `    <p>${escapeHtml(item.a)}</p>`])
    );
  }
  parts.push(
    `    <p style="${STYLE.muted}"><strong>${escapeHtml(UI_TEXT[lang].emergency)}</strong></p>`,
    `    <p style="${STYLE.muted}">${escapeHtml(UI_TEXT[lang].loading)}</p>`,
    `  </main>`,
    `</div>`
  );
  return parts.join('\n      ');
}

/** For addresses without their own page (e.g. one community group): no canonical, the app sets it. */
export function shellHead(lang: SeoLanguage): string {
  const title = lang === 'rw' ? `${SITE_NAME} – Ubuzima bwo mu mutwe` : `${SITE_NAME} – Mental health support`;
  return `<title>${escapeHtml(title)}</title>`;
}

export function shellBody(lang: SeoLanguage): string {
  return [
    `<div data-seo-static style="${STYLE.wrap}">`,
    `  <nav style="${STYLE.nav}">`,
    `          ${navLinks(lang)}`,
    `  </nav>`,
    `  <p style="${STYLE.muted}">${escapeHtml(UI_TEXT[lang].loading)}</p>`,
    `</div>`
  ].join('\n      ');
}

export function renderHtml(template: string, lang: SeoLanguage, head: string, body: string): string {
  return template
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta name="description"[^>]*>/, '')
    .replace('<!--seo-head-->', head)
    .replace('<!--seo-body-->', body);
}

export function sitemapXml(siteUrl: string, lastmod: string): string {
  const urls = SEO_PAGES.filter((page) => page.index).flatMap((page) =>
    LANGS.map((lang) => {
      const alternates = [
        ...LANGS.map(
          (code) =>
            `    <xhtml:link rel="alternate" hreflang="${code}" href="${absolute(siteUrl, localizedPath(page.path, code))}" />`
        ),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${absolute(siteUrl, localizedPath(page.path, 'en'))}" />`
      ];
      return [
        '  <url>',
        `    <loc>${absolute(siteUrl, localizedPath(page.path, lang))}</loc>`,
        ...alternates,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${page.changefreq}</changefreq>`,
        `    <priority>${page.priority.toFixed(1)}</priority>`,
        '  </url>'
      ].join('\n');
    })
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    ''
  ].join('\n');
}

// Private pages are not blocked here: they carry a noindex tag, which crawlers must be able to read.
export function robotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${absolute(siteUrl, '/sitemap.xml')}`,
    ''
  ].join('\n');
}
