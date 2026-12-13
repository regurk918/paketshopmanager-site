// robots.txt: In der Vorschau sperrt sie alles. Mit SITE_LAUNCHED=true erlaubt sie alles und nennt die Sitemap.
// Achtung: Unter einem Unterpfad (github.io/paketshopmanager-site/) lesen Suchmaschinen diese Datei nicht,
// dort schützt nur das noindex-Meta-Tag. An der Domain-Wurzel wirkt sie.
import type { APIRoute } from 'astro';
import { LAUNCHED } from '../config/site';
import { absolut } from '../lib/pfad';

export const GET: APIRoute = ({ site }) => {
  const text = LAUNCHED
    ? `User-agent: *\nAllow: /\n\nSitemap: ${absolut('/sitemap.xml', site)}\n`
    : `# Vorschau: Diese Seite soll noch nicht in Suchmaschinen.\nUser-agent: *\nDisallow: /\n`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
