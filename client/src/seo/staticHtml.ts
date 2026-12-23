/**
 * Builds the static HTML that crawlers and link previews read before any JavaScript runs.
 * Pure string functions (no DOM), used by the Vite build in vite.config.ts.
 */
import {
  ICON_PATH,
  LOGO_PATH,
  LOGO_SIZE,
  NAV_LABELS,
  NAV_PATHS,
  OG_IMAGE_PATH,
  ORG_DESCRIPTION,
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
      description: ORG_DESCRIPTION,
      url: absolute(siteUrl, '/'),
      logo: {
        '@type': 'ImageObject',
        '@id': `${absolute(siteUrl, '/')}#logo`,
        url: absolute(siteUrl, LOGO_PATH),
        contentUrl: absolute(siteUrl, LOGO_PATH),
        width: LOGO_SIZE.width,
        height: LOGO_SIZE.height,
        caption: ORG_NAME
      },
      image: [absolute(siteUrl, LOGO_PATH), absolute(siteUrl, ICON_PATH), absolute(siteUrl, OG_IMAGE_PATH)],
      slogan: UI_TEXT.en.tagline,
      address: { '@type': 'PostalAddress', addressLocality: 'Kigali', addressCountry: 'RW' },
      areaServed: { '@type': 'Country', name: 'Rwanda' },
      knowsLanguage: ['rw', 'en'],
      knowsAbout: ['Mental health', 'Youth mental health', 'Stress', 'Anxiety', 'Depression', 'Trauma', 'Suicide prevention']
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
      primaryImageOfPage: { '@type': 'ImageObject', url: absolute(siteUrl, OG_IMAGE_PATH), width: 1200, height: 630 }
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
      image: absolute(siteUrl, ICON_PATH),
      publisher: { '@id': orgId }
    });
  } else {
    const crumbs = [{ name: NAV_LABELS[lang]['/'], item: home }];
    if (page.kind === 'guide') crumbs.push({ name: NAV_LABELS[lang]['/learn'], item: absolute(siteUrl, localizedPath('/learn', lang)) });
    crumbs.push({ name: copy.h1, item: url });
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, ...crumb }))
    });
  }

  if (page.kind === 'guide') {
    graph.push({
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: copy.h1,
      description: copy.description,
      inLanguage: lang,
      url,
      mainEntityOfPage: { '@id': `${url}#webpage` },
      image: absolute(siteUrl, OG_IMAGE_PATH),
      author: { '@id': orgId },
      publisher: { '@id': orgId },
      audience: { '@type': 'PeopleAudience', suggestedMinAge: 13, geographicArea: { '@type': 'Country', name: 'Rwanda' } },
      isBasedOn: (page.sources ?? []).map((source) => source.url)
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
  const imageAlt = escapeHtml(`${ORG_NAME} logo – ${UI_TEXT[lang].tagline}`);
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
    `<meta property="og:type" content="${page.kind === 'guide' ? 'article' : 'website'}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(copy.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:secure_url" content="${image}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${imageAlt}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}" />`,
    `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(copy.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${imageAlt}" />`
  );

  // One tag per code (comma-separated), so several Search Console properties can stay verified.
  for (const code of (options.googleVerification ?? '').split(',').map((value) => value.trim()).filter(Boolean)) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(code)}" />`);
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

/** The transparent wordmark, shown on the first-paint splash without a box. */
const LOGO_SMALL_PATH = '/logo-nzigira.png';

/**
 * First-paint splash shown before the app's JavaScript runs: logo plus the speaking companion.
 * It sits inside #root, so React removes it on mount. If the script never runs it fades away
 * after a few seconds and leaves the readable page underneath.
 */
export function splash(lang: SeoLanguage): string {
  const css = [
    '#us-splash{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:linear-gradient(180deg,#f5f9ff,#ffffff);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b2a4d;animation:us-out .5s ease 7s forwards}',
    '#us-splash img{width:auto;height:60px;max-width:72vw;object-fit:contain}',
    '#us-splash .us-face{position:relative;width:112px;height:112px}',
    '#us-splash .us-face:before{content:"";position:absolute;inset:-10px;border-radius:50%;background:rgba(29,116,216,.18);animation:us-halo 2.2s ease-out infinite}',
    '#us-splash svg{position:relative;width:112px;height:112px}',
    '#us-splash .us-mouth{transform-box:fill-box;transform-origin:center;animation:us-talk .9s ease-in-out infinite}',
    '#us-splash .us-eyes{transform-box:fill-box;transform-origin:center;animation:us-blink 4.2s infinite}',
    '#us-splash p{margin:0;font-size:15px;font-weight:600;display:flex;align-items:center;gap:10px}',
    '#us-splash .us-bars{display:inline-flex;align-items:flex-end;gap:3px;height:12px}',
    '#us-splash .us-bars i{display:block;width:3px;height:100%;border-radius:3px;background:#1d74d8;transform-origin:bottom;animation:us-bar .8s ease-in-out infinite}',
    '#us-splash .us-bars i:nth-child(2){animation-delay:.14s}#us-splash .us-bars i:nth-child(3){animation-delay:.28s}#us-splash .us-bars i:nth-child(4){animation-delay:.42s}',
    '@keyframes us-talk{0%,100%{transform:scale(1,.35)}20%{transform:scale(.9,1)}40%{transform:scale(1.1,.55)}60%{transform:scale(.85,.95)}80%{transform:scale(1,.45)}}',
    '@keyframes us-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}',
    '@keyframes us-halo{0%{transform:scale(.85);opacity:.9}100%{transform:scale(1.35);opacity:0}}',
    '@keyframes us-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}',
    '@keyframes us-out{to{opacity:0;visibility:hidden}}',
    '@media (prefers-reduced-motion:reduce){#us-splash *,#us-splash .us-face:before{animation:none!important}}'
  ].join('');
  const face = [
    '<svg viewBox="0 0 120 120" aria-hidden="true">',
    '<circle cx="60" cy="60" r="56" fill="#e8f1fd"/>',
    '<path d="M22 118c4-20 19-30 38-30s34 10 38 30Z" fill="#1d74d8"/>',
    '<rect x="52" y="76" width="16" height="16" rx="7" fill="#e6b08a"/>',
    '<circle cx="60" cy="54" r="26" fill="#f3c9a6"/>',
    '<path d="M34 52c0-18 11-30 26-30s26 12 26 30c-3-6-7-10-14-10-5 0-8-4-12-4-7 0-12 4-19 4-4 0-7 4-7 10Z" fill="#122436"/>',
    '<g class="us-eyes"><ellipse cx="50" cy="54" rx="2.3" ry="3" fill="#122436"/><ellipse cx="70" cy="54" rx="2.3" ry="3" fill="#122436"/></g>',
    '<ellipse class="us-mouth" cx="60" cy="66" rx="5" ry="3.2" fill="#a24f3b"/>',
    '</svg>'
  ].join('');
  return [
    `<div id="us-splash" aria-hidden="true">`,
    `<style>${css}</style>`,
    `<img src="${LOGO_SMALL_PATH}" alt="" />`,
    `<div class="us-face">${face}</div>`,
    `<p><span class="us-bars"><i></i><i></i><i></i><i></i></span>${escapeHtml(UI_TEXT[lang].loading)}</p>`,
    `</div>`
  ].join('');
}

/**
 * Readable content for the page. React replaces it as soon as the app starts,
 * so people see the full app and crawlers without JavaScript still see real text.
 */
export function pageBody(page: SeoPage, lang: SeoLanguage): string {
  const copy = page[lang];
  const other: SeoLanguage = lang === 'en' ? 'rw' : 'en';
  const parts = [
    splash(lang),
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
  if (page.path === '/learn' || page.path === '/') {
    // Real links from the guide list, so crawlers find every guide from here.
    parts.push(
      `    <ul>`,
      ...SEO_PAGES.filter((item) => item.kind === 'guide').map(
        (item) => `      <li><a href="${localizedPath(item.path, lang)}" style="${STYLE.link}">${escapeHtml(item[lang].h1)}</a></li>`
      ),
      `    </ul>`
    );
  }
  for (const section of copy.sections ?? []) {
    parts.push(`    <h2>${escapeHtml(section.heading)}</h2>`);
    if (section.text) parts.push(`    <p>${escapeHtml(section.text)}</p>`);
    if (section.items?.length) parts.push(`    <ul>`, ...section.items.map((item) => `      <li>${escapeHtml(item)}</li>`), `    </ul>`);
  }
  if (copy.faq?.length) {
    parts.push(
      `    <h2>${lang === 'rw' ? 'Ibibazo bikunze kubazwa' : 'Frequently asked questions'}</h2>`,
      ...copy.faq.flatMap((item) => [`    <h3>${escapeHtml(item.q)}</h3>`, `    <p>${escapeHtml(item.a)}</p>`])
    );
  }
  if (page.sources?.length) {
    parts.push(
      `    <p style="${STYLE.muted}">${lang === 'rw' ? 'Aho amakuru avuye' : 'Sources'}: ${page.sources
        .map((source) => `<a href="${escapeHtml(source.url)}" rel="noopener" style="${STYLE.link}">${escapeHtml(source.name)}</a>`)
        .join(' · ')}</p>`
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
    splash(lang),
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
