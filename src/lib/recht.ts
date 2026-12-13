// Rechtstexte als Seiten der Landingpage. Quelle sind die unveränderten HTML-Dateien in src/recht/
// (siehe LIESMICH.md dort). Übernommen wird nur der Inhalt zwischen <div class="container"> und
// <div class="footer">; am sichtbaren Text ändert sich nichts. npm run pruefen vergleicht das.

const QUELLEN = import.meta.glob<string>('/src/recht/**/*.html', { query: '?raw', import: 'default', eager: true });

export type Dokument = 'datenschutz' | 'agb' | 'support' | 'impressum';
export type RechtsSprache = 'de' | 'en';

/** Neue Adressen (ohne Basis, ohne Sprachpräfix – Englisch liegt unter /en/). */
export const RECHT_PFADE: Record<RechtsSprache, Record<Exclude<Dokument, 'impressum'>, string>> = {
  de: { datenschutz: '/datenschutz/', agb: '/agb/', support: '/support/' },
  en: { datenschutz: '/privacy/', agb: '/terms/', support: '/support/' },
};
export const IMPRESSUM_PFAD = '/impressum/';

const DATEI: Record<Exclude<Dokument, 'impressum'>, string> = { datenschutz: 'privacy', agb: 'terms', support: 'support' };

function quelle(dok: Dokument, sprache: RechtsSprache): { datei: string; html: string } {
  const datei = dok === 'impressum' ? '/src/recht/impressum.html' : `/src/recht/${sprache}/${DATEI[dok]}.html`;
  const html = QUELLEN[datei];
  if (!html) throw new Error(`Rechtstext fehlt: ${datei}`);
  return { datei, html };
}

/**
 * Inhalt eines Rechtstexts, fertig zum Einsetzen. `link` macht aus einem Seitenpfad (z. B. '/en/privacy/')
 * die Adresse mit Basis.
 */
export function rechtsInhalt(dok: Dokument, sprache: RechtsSprache, link: (pfad: string) => string) {
  const { datei, html } = quelle(dok, sprache);
  const start = html.indexOf('<div class="container">');
  const ende = html.lastIndexOf('<div class="footer">');
  if (start < 0 || ende < start) {
    throw new Error(`${datei}: <div class="container"> oder <div class="footer"> fehlt – Aufbau wie in den bisherigen Dateien lassen.`);
  }
  let inhalt = html.slice(start + '<div class="container">'.length, ende).trim();

  // Links der alten Dateien auf die neuen Seiten
  const vor = sprache === 'de' ? '' : '/en';
  const ziele: Record<string, string> = {
    'privacy.html': link(vor + RECHT_PFADE[sprache].datenschutz),
    'terms.html': link(vor + RECHT_PFADE[sprache].agb),
    'support.html': link(vor + RECHT_PFADE[sprache].support),
    '../impressum.html': link(IMPRESSUM_PFAD),
    'impressum.html': link(IMPRESSUM_PFAD),
    'index.html': link('/'),
  };
  inhalt = inhalt.replace(/href="([^"#:]+\.html)"/g, (_m, ziel: string) => {
    if (!(ziel in ziele)) throw new Error(`${datei}: unbekanntes Linkziel „${ziel}“.`);
    return `href="${ziele[ziel]}"`;
  });
  // Externe Links in neuem Tab: ohne Zugriff auf diese Seite
  inhalt = inhalt.replace(/target="_blank"(?! rel=)/g, 'target="_blank" rel="noopener"');
  // Der einzige Inline-Stil der Quellen wird zur Klasse; jeden anderen ablehnen (CSP, einheitliches Design)
  inhalt = inhalt.replace(/<p style="font-size: 14px; color: #666;">/g, '<p class="klein">');
  if (/\sstyle="/.test(inhalt)) throw new Error(`${datei}: Inline-Stil gefunden. Bitte eine Klasse verwenden (siehe src/recht/LIESMICH.md).`);
  if (/<script|<iframe|<link |<style/i.test(inhalt)) throw new Error(`${datei}: Scripts, Frames und Stile gehören nicht in einen Rechtstext.`);

  const titel = (inhalt.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, '').trim();
  if (!titel) throw new Error(`${datei}: <h1> fehlt.`);
  return { titel, html: inhalt, datei };
}
