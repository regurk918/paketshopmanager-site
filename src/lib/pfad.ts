// Jeder interne Link läuft hier durch, damit die Seite unter /paketshopmanager-site/ und an der
// Domain-Wurzel gleich funktioniert. Nie „/irgendwas“ direkt in ein href schreiben.

const BASIS = import.meta.env.BASE_URL.replace(/\/+$/, ''); // '' oder '/paketshopmanager-site'

/** Interner Pfad mit Basis, z. B. url('/regal/2/') → '/paketshopmanager-site/regal/2/'. */
export function url(pfad = '/'): string {
  const p = pfad.startsWith('/') || pfad.startsWith('#') ? pfad : '/' + pfad;
  if (p.startsWith('#')) return BASIS + '/' + p;
  return BASIS + p;
}

/** Absolute URL (für canonical, og:url, QR-Codes, JSON-LD). */
export function absolut(pfad: string, site: URL | undefined): string {
  if (!site) throw new Error('site fehlt in astro.config.mjs (SITE_URL setzen).');
  return new URL(url(pfad), site).href;
}
