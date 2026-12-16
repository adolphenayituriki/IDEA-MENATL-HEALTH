/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public address of the site, used in canonical links (default: the Vercel address). */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
