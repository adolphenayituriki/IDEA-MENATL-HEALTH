import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { DEFAULT_SITE_URL, GOOGLE_SITE_VERIFICATION, SEO_PAGES, type SeoLanguage } from './src/seo/pages';
import { pageBody, pageHead, renderHtml, robotsTxt, shellBody, shellHead, sitemapXml } from './src/seo/staticHtml';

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
      const siteUrl = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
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

export default defineConfig(({ mode }) => ({
  plugins: [react(), seoPages(mode)],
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
