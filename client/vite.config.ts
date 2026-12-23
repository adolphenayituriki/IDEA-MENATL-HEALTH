import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { DEFAULT_SITE_URL, GOOGLE_SITE_VERIFICATION, SEO_PAGES, resolveSiteUrl, type SeoLanguage } from './src/seo/pages';
import { pageBody, pageHead, renderHtml, robotsTxt, shellBody, shellHead, sitemapXml } from './src/seo/staticHtml';
import { offlineHtml } from './src/pwa/offlinePage';
import { serviceWorkerSource } from './src/pwa/serviceWorker';

/** File for a page: "/" -> index.html, "/mood" -> mood.html, Kinyarwanda under rw/ ("/rw" -> rw.html). */
function outputFile(pagePath: string, lang: SeoLanguage): string {
  if (lang === 'en') return pagePath === '/' ? 'index.html' : `${pagePath.slice(1)}.html`;
  return pagePath === '/' ? 'rw.html' : `rw/${pagePath.slice(1)}.html`;
}

/**
 * After the build, write one static HTML file per page and language, with its own title,
 * description, canonical, hreflang, social tags, structured data and readable text,
 * plus sitemap.xml and robots.txt. The app still runs as one single-page app on top.
 */
function seoPages(mode: string): Plugin {
  let outDir = 'dist';
  return {
    name: 'urumuri-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const env = loadEnv(mode, process.cwd(), 'VITE_');
      const siteUrl = resolveSiteUrl(env.VITE_SITE_URL || process.env.VITE_SITE_URL, (bad) =>
        console.warn(`VITE_SITE_URL "${bad}" is not a full https address; using ${DEFAULT_SITE_URL} instead.`)
      );
      const options = {
        siteUrl,
        googleVerification:
          env.VITE_GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || GOOGLE_SITE_VERIFICATION,
        bingVerification: env.VITE_BING_SITE_VERIFICATION || process.env.VITE_BING_SITE_VERIFICATION
      };
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      const write = (file: string, content: string) => {
        const target = path.join(outDir, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content);
      };

      // Shells for addresses without their own page (one community group, unknown links).
      // Written first: index.html is then replaced by the home page.
      write('_app.html', renderHtml(template, 'en', shellHead('en'), shellBody('en')));
      write('rw/_app.html', renderHtml(template, 'rw', shellHead('rw'), shellBody('rw')));

      for (const page of SEO_PAGES) {
        for (const lang of ['en', 'rw'] as const) {
          write(outputFile(page.path, lang), renderHtml(template, lang, pageHead(page, lang, options), pageBody(page, lang)));
        }
      }

      write('sitemap.xml', sitemapXml(siteUrl, new Date().toISOString().slice(0, 10)));
      write('robots.txt', robotsTxt(siteUrl));
    }
  };
}

/**
 * Installable app with offline crisis help: writes offline.html and sw.js. The service worker
 * keeps the app shell, the home and crisis pages (both languages) and their code, so the crisis numbers
 * open with no connection once the site has been visited.
 */
function offlineSupport(): Plugin {
  let outDir = 'dist';
  let files: string[] = [];
  return {
    name: 'urumuri-offline',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle(_options, bundle) {
      const keep = new Set<string>();
      const visit = (fileName: string) => {
        const item = bundle[fileName];
        if (!item || keep.has(fileName)) return;
        keep.add(fileName);
        if (item.type === 'chunk') {
          item.imports.forEach(visit);
          item.viteMetadata?.importedCss.forEach((css) => keep.add(css));
        }
      };
      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && (item.isEntry || /pages[\\/](CrisisPage|HomePage)\.tsx$/.test(item.facadeModuleId ?? ''))) visit(item.fileName);
        if (item.type === 'asset' && item.fileName.endsWith('.woff2')) keep.add(item.fileName);
      }
      files = [...keep].sort().map((file) => `/${file}`);
    },
    closeBundle() {
      const precache = ['/', '/crisis', '/rw', '/rw/crisis', '/offline', '/site.webmanifest', '/icon-192.png', '/favicon-32.png', '/logo-nzigira.png', ...files];
      fs.writeFileSync(path.join(outDir, 'offline.html'), offlineHtml());
      // The version follows the files' contents too, so a replaced image (same name, new picture)
      // makes every phone fetch it again instead of showing the old one from its cache.
      const hash = crypto.createHash('sha256').update(precache.join('\n'));
      for (const entry of precache) {
        const file = path.join(outDir, entry === '/' ? 'index.html' : entry.replace(/^\//, ''));
        const candidates = [file, `${file}.html`];
        const found = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
        if (found) hash.update(fs.readFileSync(found));
      }
      const version = hash.digest('hex').slice(0, 12);
      fs.writeFileSync(path.join(outDir, 'sw.js'), serviceWorkerSource(version, precache));
    }
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), seoPages(mode), offlineSupport()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true
      }
    }
  }
}));
