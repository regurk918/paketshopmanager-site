// Reichweitenmessung: reicht die Ereignisse von posthog-js an PostHog (EU-Cloud) weiter, damit sie über die eigene
// Adresse laufen und Werbeblocker sie nicht verwerfen. Vorbild: posthog.com/docs/advanced/proxy/cloudflare, aber enger:
// nur die eine Adresse, die posthog-js mit der Konfiguration in src/scripts/auswertung.ts benutzt, nur von eigenen
// Seiten, nur die nötigen Kopfzeilen. Gespeichert und geloggt wird hier nichts.
//
//   POST /api/a/e/  → https://eu.i.posthog.com/e/
//
// Scripts und Einstellungen von PostHog (/static/…, /array/…, /flags/…) lädt die Seite nicht, deshalb gibt es sie hier
// auch nicht. npm run pruefen schickt die echten Anfragen des Browsers durch diese Funktion (Abschnitt 7g) und merkt,
// wenn eine neue Version von posthog-js etwas anderes braucht.
import { leseBytes } from './body.ts';

type Abrufen = (anfrage: Request) => Promise<Response>;

export const PFAD = '/api/a/';
const ENDPUNKTE = ['e/'];
/** Parameter, die posthog-js anhängt: Wiederholung nach einem Fehler, Ersatz-Kodierung ohne gzip. */
const PARAMETER: Record<string, RegExp> = { retry_count: /^\d{1,3}$/, compression: /^(base64|gzip-js)$/ };
/** Nur diese Kopfzeilen gehen weiter. Nie Cookie, Authorization oder Referer (die Adresse der Seite steht im Ereignis). */
const KOPFZEILEN = ['Content-Type', 'Content-Encoding', 'User-Agent', 'Accept', 'Origin'];
const ZIEL = 'https://eu.i.posthog.com/';
export const GRENZE = 1024 * 1024;

/** Jede Antwort ist JSON und darf nie als etwas anderes gelesen werden. Kopfzeilen von PostHog kommen nicht durch. */
function antwort(status: number, body: BodyInit | null = '{"ok":false}', kopf: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...kopf },
  });
}

/** Nur von der eigenen Seite. Browser schicken bei POST immer Origin mit, auch bei sendBeacon und beim Verlassen der
 *  Seite. Fehlt Origin doch einmal, zählt Sec-Fetch-Site (das kann kein Script setzen). */
function eigeneSeite(request: Request): boolean {
  const herkunft = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if (site !== null && site !== 'same-origin') return false;
  return herkunft === null ? site === 'same-origin' : herkunft === new URL(request.url).origin;
}

/** `abrufen` ist fetch (in Tests eine Attrappe). */
export async function auswertung(request: Request, abrufen: Abrufen = (r) => fetch(r)): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const endpunkt = pathname.slice(PFAD.length);
  if (!ENDPUNKTE.includes(endpunkt)) return antwort(404);
  if (request.method !== 'POST') return antwort(405, undefined, { Allow: 'POST' });
  if (!eigeneSeite(request)) return antwort(403);
  const ziel = new URL(endpunkt, ZIEL);
  for (const [name, muster] of Object.entries(PARAMETER)) {
    const wert = searchParams.get(name);
    if (wert !== null && muster.test(wert)) ziel.searchParams.set(name, wert);
  }
  const kopf = new Headers();
  for (const name of KOPFZEILEN) {
    const wert = request.headers.get(name);
    if (wert !== null) kopf.set(name, wert);
  }
  // Die IP des Besuchers, so wie PostHog es dokumentiert: PostHog bildet daraus den täglich wechselnden Hash (ohne sie
  // wären alle Besucher einer). Immer von Cloudflare, nie aus einer mitgeschickten Kopfzeile.
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) kopf.set('X-Forwarded-For', ip);
  try {
    const body = await leseBytes(request, GRENZE);
    if (body === null) return antwort(413);
    const r = await abrufen(new Request(ziel, { method: 'POST', headers: kopf, body, redirect: 'manual' }));
    // Weiterleitungen nie durchreichen (status 0: undurchsichtige Weiterleitung).
    if (r.status < 200 || (r.status >= 300 && r.status < 400)) return antwort(502);
    const pause = r.headers.get('Retry-After') ?? '';
    return antwort(r.status, r.body, /^\d{1,5}$/.test(pause) ? { 'Retry-After': pause } : {});
  } catch {
    return antwort(502);
  }
}
