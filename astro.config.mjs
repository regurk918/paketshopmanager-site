// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import inhaltPruefung from './src/integrations/inhalt-pruefung.mjs';

/*
 * Drei Schalter, alle per Umgebungsvariable (siehe README):
 *   SITE_URL       Herkunft ohne Pfad, z. B. https://regurk918.github.io oder https://paketshopmanager.app
 *   BASE_PATH      Unterpfad, z. B. /paketshopmanager-site  (für die Domain-Wurzel: leer oder /)
 *   SITE_LAUNCHED  true = Seite darf in Suchmaschinen. Alles andere = Vorschau (noindex, robots.txt sperrt alles).
 * Dazu für das Kontaktformular (AGENTS.md, Rezept 14):
 *   KONTAKT_VORSCHAU    1 = Kontaktformular einbauen (nur für die Vorschau-Worker), unabhängig von KONTAKT.aktiv
 *   TURNSTILE_SITE_KEY  nur lokale Tests: anderer Turnstile-Site-Key, z. B. der Test-Key 1x00000000000000000000AA
 * Und für die Reichweitenmessung (AGENTS.md, Rezept 6):
 *   POSTHOG_PROJECT_KEY  öffentlicher Projekt-Schlüssel phc_…; wirkt nur zusammen mit SITE_LAUNCHED=true
 */
const siteUrl = (process.env.SITE_URL || 'http://localhost:4321').trim().replace(/\/+$/, '');
const rawBase = (process.env.BASE_PATH || '').trim();
const basePath = rawBase === '' || rawBase === '/' ? '/' : '/' + rawBase.replace(/^\/+|\/+$/g, '');
const launched = /^(1|true|yes|ja)$/i.test((process.env.SITE_LAUNCHED || '').trim());
// Kontaktformular für die Vorschau-Worker einschalten, ohne den Schalter KONTAKT.aktiv anzufassen (AGENTS.md, Rezept 14).
const kontaktVorschau = /^(1|true|yes|ja)$/i.test((process.env.KONTAKT_VORSCHAU || '').trim());
// Nur für lokale Tests: anderer Turnstile-Site-Key (z. B. der Test-Key 1x00000000000000000000AA). Leer = echter Key.
const turnstileSiteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();

// Öffentlicher PostHog-Schlüssel (phc_…). Er landet im HTML: Ein persönlicher Schlüssel (phx_…) darf hier nie hinein.
const posthogKey = (process.env.POSTHOG_PROJECT_KEY || '').trim();
if (posthogKey && !/^phc_[A-Za-z0-9_-]+$/.test(posthogKey)) {
  throw new Error('POSTHOG_PROJECT_KEY muss der öffentliche Projekt-Schlüssel sein (beginnt mit phc_). Der Wert wird hier nicht angezeigt.');
}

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
      __KONTAKT_VORSCHAU__: JSON.stringify(kontaktVorschau),
      __TURNSTILE_SITE_KEY__: JSON.stringify(turnstileSiteKey),
      __POSTHOG_PROJECT_KEY__: JSON.stringify(posthogKey),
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
