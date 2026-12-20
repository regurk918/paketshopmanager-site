// Feste Fakten der Seite an einer Stelle. Nur Fakten aus dem Konzept, nichts erfinden.
import { url } from '../lib/pfad';
import type { Sprache } from '../i18n/sprachen';
import { IMPRESSUM_PFAD, RECHT_PFADE } from '../lib/recht';

/** Vorschau oder Start: kommt aus der Umgebungsvariable SITE_LAUNCHED (astro.config.mjs). */
export const LAUNCHED: boolean = __SITE_LAUNCHED__;

export const APP = {
  name: 'Paketshop Manager',
  anbieter: 'REGURK LIMITED',
  ort: 'Dublin',
  /** Allgemeiner Kontakt: Footer, FAQ „Kontakt“, JSON-LD und die Rechtstexte in src/recht/ (Impressum, Datenschutz, AGB). */
  kontakt: 'hallo@paketshopmanager.app',
  /** Technischer Support: nur wo es um Hilfe mit der App geht – die Support-Seiten in src/recht/ (Kontaktkasten,
   *  „Ein Bug? Eine Idee?“) und der Fehler-Teil der FAQ „Kontakt“. Die HTML-Quellen in src/recht/ und die FAQ-Dateien
   *  nennen die Adressen als Text; ändert sich eine, dort mit ändern (npm run pruefen prüft die Zuordnung). */
  support: 'support@paketshopmanager.app',
  /** SCHALTER: Spricht die App Russisch? Ja, seit App-Version 1.1.0 (1.0.2 konnte Deutsch, Englisch, Türkisch,
   *  Arabisch). true: Russisch steht in allen Sprachlisten der App (Hero, Funktionen, Steckbrief, FAQ, Regal, JSON-LD,
   *  Hinweise auf /hy/ und /vi/), /ru/ zeigt keinen Hinweis. false (nur für eine App-Version ohne Russisch): /ru/ zeigt den
   *  Hinweis „Russische Version kommt bald“, und Russisch steht in keiner Sprachliste der App (alle sieben Seitensprachen). */
  russischInDerApp: true as boolean,
  /** SCHALTER: Spricht die App Armenisch? Ja, seit App-Version 1.1.0. Genau wie russischInDerApp, unabhängig davon:
   *  true: Armenisch steht in allen Sprachlisten der App, /hy/ zeigt keinen Hinweis. false: /hy/ zeigt den Hinweis
   *  „Armenisch kommt bald“ (er nennt die Sprachen der App, mit Russisch, wenn russischInDerApp true ist), und
   *  Armenisch steht in keiner Sprachliste der App. Nach jeder Änderung bauen, npm run pruefen (prüft alle acht
   *  Stellungen der drei Schalter). Die Listen baut src/i18n/app-sprachen.ts. */
  armenischInDerApp: true as boolean,
  /** SCHALTER: Spricht die App Vietnamesisch? Die App-Übersetzung ist fertig und kommt mit App-Version 1.1.0
   *  (Builds 60/20); bis 1.1.0 in den Stores ist, bleibt der Schalter auf false. Genau wie die beiden anderen
   *  Schalter, unabhängig von ihnen: false: /vi/ zeigt vor dem ersten Download-Knopf, beim Schluss-CTA und auf
   *  /vi/qr/ den Hinweis „Tiếng Việt trong ứng dụng sắp ra mắt …“ (er nennt die Sprachen der App nach den
   *  anderen Schaltern), und Vietnamesisch steht in keiner Sprachliste der App, in keiner Seitensprache. true (nach
   *  dem App-Release): kein Hinweis, Vietnamesisch steht überall in den Listen („7 Sprachen“). Danach bauen,
   *  npm run pruefen (prüft alle acht Stellungen der drei Schalter). */
  vietnamesischInDerApp: true as boolean,
  appStoreId: '6777671866',
  playId: 'com.paketshop.manager',
} as const;

/** Kontaktformular auf /kontakt/ und als Slide 10 der Startseite und der Reel-Landepfade (alle sieben Sprachen),
 *  verschickt über den Worker in worker/index.ts per Resend, geschützt durch Cloudflare Turnstile. AGENTS.md, Rezept 14. */
export const KONTAKT = {
  /** SCHALTER: true seit 17.12.2026 (Datenschutztext vom Anwalt freigegeben, Abschnitt 14 der Datenschutzerklärung).
   *  false = keine Seite /kontakt/, keine Slide auf der Startseite, keine Links darauf (Footer, Support-Seiten), das
   *  Turnstile-Script wird nie geladen. Ein Build mit KONTAKT_VORSCHAU=1 schaltet das Formular auch bei false ein.
   *  npm run pruefen liest die Stellung aus dieser Zeile. */
  aktiv: (true as boolean) || __KONTAKT_VORSCHAU__,
  /** Öffentlicher Site-Key des Turnstile-Widgets (nicht geheim; Hostnamen: paketshopmanager.app und die beiden
   *  Vorschau-Worker). Lokal kann TURNSTILE_SITE_KEY ihn ersetzen (Test-Key 1x00000000000000000000AA). */
  turnstileSiteKey: __TURNSTILE_SITE_KEY__ || '0x4AAAAAAG0qSXpXGly3SigC',
  /** Endpunkt des Workers (wrangler.jsonc: run_worker_first ["/api/*"]). */
  endpunkt: '/api/kontakt',
  /** Grenzen wie im Worker (worker/kontakt.ts, GRENZEN). */
  nameMax: 100,
  nachrichtMin: 10,
  nachrichtMax: 3000,
} as const;

/** Reichweitenmessung mit PostHog (EU-Cloud), ohne Cookies und ohne Speicher im Browser (AGENTS.md, Rezept 6;
 *  Datenschutzerklärung, Abschnitt 15). Die Seite lädt die Messung nur, wenn `aktiv` true ist: Dann stehen Schlüssel und
 *  Pfad als data-Attribute am <html> (Basis.astro), und src/scripts/track.ts lädt src/scripts/auswertung.ts nach. */
export const AUSWERTUNG = {
  /** Kein Schalter zum Umlegen: true nur im Live-Build (SITE_LAUNCHED=true) mit Schlüssel (POSTHOG_PROJECT_KEY).
   *  Vorschau-Builds und astro dev messen nie. */
  aktiv: LAUNCHED && import.meta.env.PROD && __POSTHOG_PROJECT_KEY__ !== '',
  /** Öffentlicher Projekt-Schlüssel (phc_…, nicht geheim), kommt beim Bauen aus POSTHOG_PROJECT_KEY. */
  schluessel: __POSTHOG_PROJECT_KEY__,
  /** Eigene Adresse, die der Worker an PostHog weiterreicht (worker/auswertung.ts; wrangler.jsonc: run_worker_first). */
  pfad: '/api/a',
} as const;

/** Rechtstexte sind Seiten dieser Website (Quelle: src/recht/). Es gibt sie auf Deutsch und Englisch;
 *  das Impressum ist eine einzige zweisprachige Seite. Deutsche Seiten verlinken die deutschen Fassungen,
 *  alle anderen die englischen. Adressen mit Basis-Pfad, fertig für href. */
export function recht(sprache: Sprache) {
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
export const RESERVIERTE_PFADE = ['regal', 'qr', '404', 'tr', 'ar', 'en', 'ru', 'hy', 'vi', 'de', '_astro', 'og', 'datenschutz', 'agb', 'support', 'impressum', 'privacy', 'terms', 'kontakt', 'api'];
