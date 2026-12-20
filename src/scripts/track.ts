// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ANALYTICS: hier und nur hier kommt die Messung hin (AGENTS.md, Rezept 6).
//
//  Werkzeug: PostHog, EU-Cloud, ohne Cookies und ohne Speicher im Browser (Datenschutzerklärung, Abschnitt 15).
//  Diese Datei ist klein und lädt überall mit. PostHog selbst steckt in auswertung.ts und wird erst nachgeladen, wenn
//  die Seite fertig ist, und nur wenn
//    - der Build messen darf: data-auswertung am <html> (AUSWERTUNG.aktiv in src/config/site.ts, nur live), und
//    - niemand widersprochen hat: kein Eintrag „psm_keine_auswertung“, kein Global Privacy Control im Browser.
//
//  Regeln: kein Cookie, kein weiterer localStorage-Eintrag (nur der Widerspruch selbst), keine Aufzeichnung der
//  Sitzung, nie Inhalte aus Formularen oder der Mini-Suche, nur Kennungen. Welche Ereignisse wie bei PostHog heißen,
//  steht in auswertung.ts (uebersetze). Dann braucht die Seite keinen Cookie-Banner. Was gemessen wird, muss in
//  Abschnitt 15 der Datenschutzerklärung (src/recht/) stehen: neue Daten erst dort ergänzen lassen.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export type Ereignis =
  | 'pageview' // zählt PostHog selbst ($pageview)
  | 'store_click' // store, platz, kampagne
  | 'contact_submitted' // Kontaktformular erfolgreich verschickt (nie Inhalte)
  | 'fallback_shown' // Plan-B-Blatt erschienen
  | 'fallback_copy' // „Link kopieren“ benutzt
  | 'demo_used' // Mini-Suche benutzt (ab dem ersten Buchstaben)
  | 'video_play'
  | 'lang_open' // lang (gewählte Sprache), von (Sprache der Seite)
  | 'feed_more' // Regal nachgeladen (auto oder Knopf)
  | 'faq_open'; // welche Frage

export type Daten = Record<string, string | number | boolean | undefined>;

/** localStorage-Eintrag des Widerspruchs („1“ = nicht messen), gesetzt vom Knopf in der Datenschutzerklärung. */
const WIDERSPRUCH = 'psm_keine_auswertung';

export function widersprochen(): boolean {
  try {
    return localStorage.getItem(WIDERSPRUCH) === '1';
  } catch {
    return false;
  }
}

export function setzeWiderspruch(an: boolean): void {
  try {
    if (an) localStorage.setItem(WIDERSPRUCH, '1');
    else localStorage.removeItem(WIDERSPRUCH);
  } catch {
    /* Speicher gesperrt: Der Knopf zeigt weiter den echten Stand (widersprochen()). */
  }
}

/** Gilt für jedes einzelne Ereignis, nicht nur beim Laden: Ein Widerspruch wirkt sofort. */
export const darfMessen = () => !widersprochen() && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl !== true;

const d = document.documentElement.dataset;
const schluessel = d.auswertung;
// Jetzt merken: main.ts nimmt utm_* gleich aus der Adresszeile, PostHog lädt erst danach.
const utm = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => /^utm_(source|medium|campaign|content|term)$/.test(k)));

let senden: ((ereignis: Ereignis, daten: Daten) => void) | undefined;
const warteschlange: [Ereignis, Daten][] = [];
let angefragt = false;

function laden() {
  if (angefragt || !schluessel || !darfMessen()) return;
  angefragt = true;
  import('./auswertung')
    .then(({ starte }) => {
      const direkt = starte({ schluessel, pfad: d.auswertungPfad || '', seitenart: d.seitenart || '', utm });
      // Ein Fehler in der Messung darf nie das Formular oder einen Store-Klick stören.
      senden = (e, x) => {
        try {
          direkt(e, x);
        } catch {
          /* dann fehlt nur dieses Ereignis */
        }
      };
      for (const [e, x] of warteschlange.splice(0)) senden(e, x);
    })
    .catch(() => {
      /* nicht ladbar (Netz, Werbeblocker): Die Seite funktioniert ohne Messung genauso. */
    });
}

if (schluessel) {
  // Nach dem Laden der Seite und in einer ruhigen Phase, damit die Messung nichts bremst.
  const spaeter = () => ('requestIdleCallback' in window ? requestIdleCallback(laden, { timeout: 2000 }) : setTimeout(laden, 200));
  if (document.readyState === 'complete') spaeter();
  else addEventListener('load', spaeter, { once: true });
}

export function track(ereignis: Ereignis, daten: Daten = {}): void {
  // Meldung auf der Seite selbst, damit Tests das Ereignis sehen können (verlässt den Browser nicht).
  window.dispatchEvent(new CustomEvent('psm:track', { detail: { ereignis, ...daten } }));
  if (!schluessel) return;
  if (senden) return senden(ereignis, daten);
  warteschlange.push([ereignis, daten]);
  // Führt der Klick von der Seite weg, nicht auf die ruhige Phase warten.
  if (ereignis === 'store_click' || ereignis === 'lang_open') laden();
}
