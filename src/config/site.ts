// Feste Fakten der Seite an einer Stelle. Nur Fakten aus dem Konzept, nichts erfinden.
import { url } from '../lib/pfad';
import { IMPRESSUM_PFAD, RECHT_PFADE } from '../lib/recht';

/** Vorschau oder Start: kommt aus der Umgebungsvariable SITE_LAUNCHED (astro.config.mjs). */
export const LAUNCHED: boolean = __SITE_LAUNCHED__;

export const APP = {
  name: 'Paketshop Manager',
  anbieter: 'REGURK LIMITED',
  ort: 'Dublin',
  /** Kontakt für Support, Fehler und Vorschläge (Footer, FAQ, Support-Seiten, JSON-LD). Datenschutz, AGB und
   *  Impressum nennen weiter ihre eigene, veröffentlichte Adresse (src/recht/). */
  email: 'support@paketshopmanager.app',
  appStoreId: '6777671866',
  playId: 'com.paketshop.manager',
} as const;

/** Rechtstexte sind Seiten dieser Website (Quelle: src/recht/). Es gibt sie auf Deutsch und Englisch;
 *  das Impressum ist eine einzige zweisprachige Seite. Deutsche Seiten verlinken die deutschen Fassungen,
 *  alle anderen die englischen. Adressen mit Basis-Pfad, fertig für href. */
export function recht(sprache: 'de' | 'en' | 'tr' | 'ar') {
  const s = sprache === 'de' ? 'de' : 'en';
  const p = RECHT_PFADE[s];
  const vor = s === 'de' ? '' : '/en';
  return {
    sprache: s,
    impressum: url(IMPRESSUM_PFAD),
    datenschutz: url(vor + p.datenschutz),
    agb: url(vor + p.agb),
    support: url(vor + p.support),
  } as const;
}

export const PREIS = {
  monat: '1,99 €',
  jahr: '19,99 €',
  jahrProMonat: '1,67 €',
  testTage: 30,
  monatZahl: '1.99',
  jahrZahl: '19.99',
} as const;

// Alle Texte der Oberfläche stehen in src/i18n/<sprache>.ts.

/** Pfade, die kein Reel-Ordner belegen darf. */
export const RESERVIERTE_PFADE = ['regal', 'qr', '404', 'tr', 'ar', 'en', 'de', '_astro', 'og', 'datenschutz', 'agb', 'support', 'impressum', 'privacy', 'terms'];
