// Sitemap der indexierbaren Seiten in allen Sprachen, je mit hreflang-Alternativen (xhtml:link).
// Reel-Pfade fehlen absichtlich (canonical zeigt auf die Startseite derselben Sprache), QR-Weiche, 404 und
// Rechtstexte (immer noindex) auch. lastmod ist das Datum des neuesten Regal-Beitrags in dieser Sprache (regalStand),
// nicht die Bauzeit: Ein Build ohne neuen Inhalt ändert die Sitemap nicht.
import type { APIRoute } from 'astro';
import { alleSeiten, sprachfassungen } from '../lib/seiten';
import { isoTag, regalStand } from '../lib/regal';
import { absolut } from '../lib/pfad';
import { pfadIn } from '../i18n/sprachen';

export const GET: APIRoute = async ({ site }) => {
  const seiten = (await alleSeiten()).filter((s) => s.art === 'start' || s.art === 'regal');
  const eintraege = await Promise.all(
    seiten.map(async (s) => {
      const fassungen = await sprachfassungen(s.pfad, s.sprache);
      const alt = fassungen
        .map((f) => `    <xhtml:link rel="alternate" hreflang="${f.sprache}" href="${absolut(f.pfad, site)}"/>`)
        .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${absolut(s.pfad, site)}"/>`)
        .join('\n');
      const stand = await regalStand(s.sprache);
      const lastmod = stand ? `    <lastmod>${isoTag(stand)}</lastmod>\n` : '';
      return `  <url>\n    <loc>${absolut(pfadIn(s.sprache, s.pfad), site)}</loc>\n${lastmod}${alt}\n  </url>`;
    }),
  );
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    eintraege.join('\n') +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
