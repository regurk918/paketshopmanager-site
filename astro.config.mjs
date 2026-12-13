// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import inhaltPruefung from './src/integrations/inhalt-pruefung.mjs';

/*
 * Drei Schalter, alle per Umgebungsvariable (siehe README):
 *   SITE_URL       Herkunft ohne Pfad, z. B. https://regurk918.github.io oder https://paketshopmanager.app
 *   BASE_PATH      Unterpfad, z. B. /paketshopmanager-site  (für die Domain-Wurzel: leer oder /)
 *   SITE_LAUNCHED  true = Seite darf in Suchmaschinen. Alles andere = Vorschau (noindex, robots.txt sperrt alles).
 */
const siteUrl = (process.env.SITE_URL || 'http://localhost:4321').trim().replace(/\/+$/, '');
const rawBase = (process.env.BASE_PATH || '').trim();
const basePath = rawBase === '' || rawBase === '/' ? '/' : '/' + rawBase.replace(/^\/+|\/+$/g, '');
const launched = /^(1|true|yes|ja)$/i.test((process.env.SITE_LAUNCHED || '').trim());

/** Interne Links in Markdown-Inhalten (z. B. „/datenschutz/“) bekommen den Basis-Pfad, damit sie auch in der
 *  Vorschau unter /paketshopmanager-site/ stimmen. Astro 7 rendert Markdown mit Sätteri; das ist dessen Plugin-Form. */
const basisFuerLinks = {
  name: 'basis-fuer-links',
  /** @param {any} knoten @param {any} ctx */
  link(knoten, ctx) {
    const basis = basePath === '/' ? '' : basePath;
    if (basis && knoten.url.startsWith('/') && !knoten.url.startsWith('//')) ctx.setProperty(knoten, 'url', basis + knoten.url);
  },
};

export default defineConfig({
  site: siteUrl,
  base: basePath,
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // Das CSS ist klein; inline spart auf dem Handy einen blockierenden Request.
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  integrations: [inhaltPruefung()],
  markdown: { processor: satteri({ mdastPlugins: [basisFuerLinks] }) },
  vite: {
    define: {
      __SITE_LAUNCHED__: JSON.stringify(launched),
    },
    build: {
      // Nur die 3-KB-Ziffernschrift wird ins CSS eingebettet. Die übrigen Schriften bleiben eigene
      // Dateien, damit die türkische Zusatzschrift nur lädt, wenn eine Seite sie braucht.
      assetsInlineLimit: (filePath) => {
        if (filePath.endsWith('.woff2')) return filePath.includes('marker-digits');
        return undefined;
      },
    },
  },
});
