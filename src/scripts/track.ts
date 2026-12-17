// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ANALYTICS – hier und nur hier kommt die Messung hin.
//
//  Stand: kein Tool gewählt (Konzept Abschnitt 2: Umami Cloud Hobby oder GoatCounter, cookielos).
//  Bis dahin tut diese Funktion nichts und schickt nichts weg.
//
//  Später ungefähr so (eigener Mini-Beacon, nur Pfad, Ereignis, Kampagne):
//    navigator.sendBeacon(ENDPUNKT, JSON.stringify({ pfad: location.pathname, ereignis, ...daten }));
//
//  Regeln (Konzept Abschnitt 2 und 9): kein Cookie, kein localStorage, keine Bildschirm- oder
//  Gerätedaten, keine Fingerabdrücke. Dann braucht die Seite keinen Cookie-Banner.
//  Vor dem Einbau den Website-Abschnitt der Datenschutzerklärung (src/recht/) ergänzen lassen.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export type Ereignis =
  | 'pageview'
  | 'store_click' // store, platz, kampagne
  | 'fallback_shown' // Plan-B-Blatt erschienen
  | 'fallback_copy' // „Link kopieren“ benutzt
  | 'demo_used' // Mini-Suche mit mindestens 3 Buchstaben
  | 'video_play'
  | 'lang_open' // tr / ar
  | 'feed_more' // Regal nachgeladen (auto oder Knopf)
  | 'faq_open' // welche Frage
  | 'rechner'; // Rechner „Rechne selbst“ benutzt

export type Daten = Record<string, string | number | boolean | undefined>;

export function track(ereignis: Ereignis, daten: Daten = {}): void {
  // Kein Versand. Das Ereignis wird nur lokal gemeldet, damit Tests es sehen können.
  window.dispatchEvent(new CustomEvent('psm:track', { detail: { ereignis, ...daten } }));
}
