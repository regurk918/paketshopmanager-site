// Sitemap der indexierbaren Seiten. Reel-Pfade fehlen absichtlich (canonical zeigt auf /).
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sprachSeiten } from '../lib/sprachen';
import { regalPlaetze, teil } from '../lib/regal';
import { absolut } from '../lib/pfad';

export const GET: APIRoute = async ({ site }) => {
  const { anzahlTeile } = teil(await regalPlaetze(), 1);
  const sprachen = await sprachSeiten();
  const pfade = [
    '/',
    ...Array.from({ length: Math.max(0, anzahlTeile - 1) }, (_, i) => `/regal/${i + 2}/`),
    ...sprachen.map((s) => `/${s.data.lang}/`),
  ];
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    pfade.map((p) => `  <url><loc>${absolut(p, site)}</loc></url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
