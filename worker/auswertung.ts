// Reichweitenmessung: reicht /api/a/… an PostHog (EU-Cloud) weiter, damit die Daten über die eigene Adresse laufen und
// Werbeblocker sie nicht verwerfen. Nach dem Rezept von PostHog für Cloudflare Workers
// (posthog.com/docs/advanced/proxy/cloudflare). Gespeichert und geloggt wird hier nichts.
//
//   /api/a/static/…, /api/a/array/…  → eu-assets.i.posthog.com  (Dateien; die Seite lädt heute keine davon)
//   alles andere unter /api/a/       → eu.i.posthog.com         (Ereignisse)

type Abrufen = (anfrage: Request) => Promise<Response>;

export const PFAD = '/api/a/';
const API = 'https://eu.i.posthog.com';
const DATEIEN = 'https://eu-assets.i.posthog.com';

/** Antwort ohne Set-Cookie: Unter der eigenen Adresse würde daraus ein Cookie von paketshopmanager.app. */
function ohneCookie(r: Response): Response {
  const antwort = new Response(r.body, r);
  antwort.headers.delete('Set-Cookie');
  return antwort;
}

/** `abrufen` ist fetch (in Tests eine Attrappe). */
export async function auswertung(request: Request, abrufen: Abrufen = (r) => fetch(r)): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const ziel = '/' + pathname.slice(PFAD.length) + search;
  const lesend = request.method === 'GET' || request.method === 'HEAD';
  try {
    if (/^\/(static|array)\//.test(ziel)) {
      if (!lesend) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      return ohneCookie(await abrufen(new Request(DATEIEN + ziel, { method: request.method })));
    }
    const kopf = new Headers(request.headers);
    kopf.delete('Cookie');
    // Nur PostHog-Schlüssel durchlassen (Bearer phc_, phs_, phx_), keine anderen Anmeldedaten.
    if (!/^Bearer ph[csx]_/.test(kopf.get('Authorization') ?? '')) kopf.delete('Authorization');
    // Die IP des Besuchers: PostHog bildet daraus den täglich wechselnden Hash. Ohne sie wären alle Besucher einer.
    // Immer überschreiben, damit niemand eine fremde Adresse mitschicken kann.
    kopf.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') ?? '');
    const antwort = await abrufen(
      new Request(API + ziel, {
        method: request.method,
        headers: kopf,
        body: lesend ? null : await request.arrayBuffer(),
        redirect: 'manual',
      }),
    );
    return ohneCookie(antwort);
  } catch {
    return new Response(null, { status: 502 });
  }
}
