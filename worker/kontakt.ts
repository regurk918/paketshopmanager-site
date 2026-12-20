// Kontaktformular: die Logik des Workers (Einstieg: worker/index.ts). wrangler.jsonc schickt nur /api/* zum Worker
// (assets.run_worker_first); jede andere Anfrage bleibt eine kostenlose Anfrage an die statischen Dateien. Ob die Seite
// /kontakt/ überhaupt gebaut wird, steuert KONTAKT.aktiv in src/config/site.ts (AGENTS.md, Rezept 14).
//
// POST /api/kontakt (JSON oder application/x-www-form-urlencoded):
//   name (freiwillig, ≤ 100), email (Pflicht), nachricht (10–3000 Zeichen), sprache, seite,
//   website (Honigtopf, muss leer bleiben), cf-turnstile-response (Token des Turnstile-Widgets)
// Ablauf: Herkunft → Secrets da? → Ratenlimit (falls gebunden) → Format/Größe → Honigtopf → Felder → Turnstile → Resend.
// Gespeichert wird nichts, geloggt nur Fehlercodes ohne persönliche Daten. Keine Antwort-Mail an den Absender
// (sonst könnte jeder über das Formular Mails an beliebige Adressen schicken).
//
// Geheimnisse (nie im Repo, als Worker-Secrets gesetzt): RESEND_API_KEY, TURNSTILE_SECRET_KEY.
// Fehlt eins, antwortet der Endpunkt mit 503 – so bleibt er auf jedem Worker aus, der nicht eingerichtet ist.

import { auswertung, PFAD as AUSWERTUNG_PFAD } from './auswertung.ts';

export interface Env {
  RESEND_API_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** Nur für lokale Tests: andere Resend-Adresse, z. B. http://127.0.0.1:8789/emails. Gilt nur für localhost. */
  RESEND_API_URL?: string;
  /** Optionales Ratenlimit (Workers Rate Limiting, Bindung „ratelimits“ in der Wrangler-Konfiguration). */
  KONTAKT_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Die statischen Dateien (assets.binding), falls der Worker doch für eine andere Adresse aufgerufen wird. */
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

type Abrufen = (eingabe: string, init?: RequestInit) => Promise<Response>;

/** Hostnamen, auf denen das echte Turnstile-Widget laufen darf (wie im Cloudflare-Dashboard eingetragen). */
export const ERLAUBTE_HOSTS = [
  'paketshopmanager.app',
  'paketshopmanager-vorschau.regurk.workers.dev',
  'paketshopmanager-vorschau-110.regurk.workers.dev',
];
/** Offizielle Test-Secrets von Turnstile (developers.cloudflare.com/turnstile/troubleshooting/testing/). Mit ihnen
 *  meldet siteverify immer den Host „example.com“ und keine action; das wird nur dann akzeptiert. */
const TEST_SECRETS = ['1x0000000000000000000000000000000AA', '2x0000000000000000000000000000000AA', '3x0000000000000000000000000000000AA'];
const TEST_HOST = 'example.com';
export const TURNSTILE_AKTION = 'kontakt';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND = 'https://api.resend.com/emails';
export const ABSENDER = '"Paketshop Manager App / Regurk Limited" <support@paketshopmanager.app>';
export const EMPFAENGER = 'support@paketshopmanager.app';
const SPRACHEN = ['de', 'en', 'tr', 'ar', 'ru', 'hy', 'vi'];
export const GRENZEN = { bytes: 16 * 1024, name: 100, email: 254, nachrichtMin: 10, nachrichtMax: 3000, token: 2048 } as const;

export type Fehler =
  | 'methode'
  | 'herkunft'
  | 'nicht_eingerichtet'
  | 'zu_viele'
  | 'format'
  | 'zu_gross'
  | 'ungueltig'
  | 'captcha'
  | 'pruefdienst'
  | 'versand'
  | 'unbekannt';

function json(status: number, daten: object, kopf: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(daten), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...kopf,
    },
  });
}
const fehler = (status: number, code: Fehler, mehr: object = {}, kopf: Record<string, string> = {}) =>
  json(status, { ok: false, fehler: code, ...mehr }, kopf);

/** Steuerzeichen raus (Zeilenumbrüche und Tabs nur, wo erlaubt), Zeilenenden vereinheitlichen. */
function sauber(text: string, mehrzeilig: boolean): string {
  const t = text.replace(/\r\n?/g, '\n');
  return (mehrzeilig ? t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '') : t.replace(/[\u0000-\u001f\u007f]/g, ' ')).trim();
}
const zeichen = (s: string) => [...s].length;
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)+$/;

export type Felder = { name: string; email: string; nachricht: string; sprache: string; seite: string; website: string; token: string };

/** Felder prüfen. Ergebnis: bereinigte Felder oder je Feld ein Fehlercode. */
export function pruefeFelder(roh: Record<string, unknown>): { ok: true; felder: Felder } | { ok: false; felder: Record<string, string> } {
  const text = (k: string) => (typeof roh[k] === 'string' ? (roh[k] as string) : '');
  const name = sauber(text('name'), false);
  const email = sauber(text('email'), false);
  const nachricht = sauber(text('nachricht'), true);
  const sprache = SPRACHEN.includes(text('sprache')) ? text('sprache') : 'de';
  const seiteRoh = text('seite');
  const seite = /^\/[A-Za-z0-9/_.-]{0,200}$/.test(seiteRoh) ? seiteRoh : '';
  const falsch: Record<string, string> = {};
  if (zeichen(name) > GRENZEN.name) falsch.name = 'zu_lang';
  if (!email) falsch.email = 'leer';
  else if (email.length > GRENZEN.email || !EMAIL.test(email)) falsch.email = 'falsch';
  if (zeichen(nachricht) < GRENZEN.nachrichtMin) falsch.nachricht = 'zu_kurz';
  else if (zeichen(nachricht) > GRENZEN.nachrichtMax) falsch.nachricht = 'zu_lang';
  if (Object.keys(falsch).length) return { ok: false, felder: falsch };
  return { ok: true, felder: { name, email, nachricht, sprache, seite, website: text('website'), token: text('cf-turnstile-response') } };
}

/** Body lesen, höchstens GRENZEN.bytes. null = zu groß. */
async function leseBody(request: Request): Promise<string | null> {
  const laenge = Number(request.headers.get('Content-Length') || '0');
  if (laenge > GRENZEN.bytes) return null;
  if (!request.body) return '';
  const leser = request.body.getReader();
  const teile: Uint8Array[] = [];
  let summe = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    summe += value.byteLength;
    if (summe > GRENZEN.bytes) {
      await leser.cancel();
      return null;
    }
    teile.push(value);
  }
  const alles = new Uint8Array(summe);
  let pos = 0;
  for (const t of teile) {
    alles.set(t, pos);
    pos += t.byteLength;
  }
  return new TextDecoder().decode(alles);
}

/** Resend-Adresse: die echte, außer lokal (RESEND_API_URL zeigt auf localhost/127.0.0.1). */
export function resendAdresse(env: Env): string {
  if (!env.RESEND_API_URL) return RESEND;
  try {
    const u = new URL(env.RESEND_API_URL);
    if ((u.hostname === '127.0.0.1' || u.hostname === 'localhost') && (u.protocol === 'http:' || u.protocol === 'https:')) return u.href;
  } catch {
    /* ungültig: echte Adresse */
  }
  return RESEND;
}

async function sha256(text: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Turnstile serverseitig prüfen. Ergebnis: 'ok', 'captcha' (abgelehnt) oder 'pruefdienst' (nicht erreichbar). */
async function pruefeTurnstile(token: string, env: Env, ip: string | null, abrufen: Abrufen): Promise<'ok' | 'captcha' | 'pruefdienst'> {
  const secret = env.TURNSTILE_SECRET_KEY as string;
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set('remoteip', ip);
  let daten: { success?: boolean; hostname?: string; action?: string };
  try {
    const r = await abrufen(SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!r.ok) return 'pruefdienst';
    daten = (await r.json()) as typeof daten;
  } catch {
    return 'pruefdienst';
  }
  if (daten.success !== true) return 'captcha';
  const test = TEST_SECRETS.includes(secret);
  const hostOk = ERLAUBTE_HOSTS.includes(daten.hostname ?? '') || (test && daten.hostname === TEST_HOST);
  const aktionOk = daten.action === TURNSTILE_AKTION || (test && !daten.action);
  return hostOk && aktionOk ? 'ok' : 'captcha';
}

/** Die E-Mail an uns: nur Text (nichts landet in HTML), Antwort geht per Reply-To an den Absender. */
export function mail(f: Felder, host: string) {
  const betreff = [...f.nachricht.replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
  const text = [
    `Neue Nachricht über das Kontaktformular auf ${host}`,
    '',
    `Name: ${f.name || '(ohne Angabe)'}`,
    `E-Mail: ${f.email}`,
    `Sprache: ${f.sprache}`,
    `Seite: ${host}${f.seite || '/'}`,
    '',
    'Nachricht:',
    f.nachricht,
    '',
    '--',
    'Antworten: einfach auf diese E-Mail antworten (Reply-To ist die Adresse oben).',
  ].join('\n');
  return { from: ABSENDER, to: [EMPFAENGER], reply_to: f.email, subject: `Kontaktformular: ${betreff}`, text };
}

/** POST /api/kontakt. `abrufen` ist fetch (in Tests eine Attrappe). */
export async function kontakt(request: Request, env: Env, abrufen: Abrufen = (e, i) => fetch(e, i)): Promise<Response> {
  if (request.method !== 'POST') return fehler(405, 'methode', {}, { Allow: 'POST' });
  const adresse = new URL(request.url);
  // Nur von der eigenen Seite: Browser schicken bei POST immer Origin mit.
  if (request.headers.get('Origin') !== adresse.origin) return fehler(403, 'herkunft');
  if (!env.RESEND_API_KEY || !env.TURNSTILE_SECRET_KEY) {
    console.error('kontakt: nicht eingerichtet (Secrets fehlen)');
    return fehler(503, 'nicht_eingerichtet');
  }
  const ip = request.headers.get('CF-Connecting-IP');
  if (env.KONTAKT_LIMIT) {
    const { success } = await env.KONTAKT_LIMIT.limit({ key: ip || 'ohne-ip' });
    if (!success) return fehler(429, 'zu_viele', {}, { 'Retry-After': '60' });
  }
  const art = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (art !== 'application/json' && art !== 'application/x-www-form-urlencoded') return fehler(415, 'format');
  const body = await leseBody(request);
  if (body === null) return fehler(413, 'zu_gross');
  let roh: Record<string, unknown>;
  try {
    roh = art === 'application/json' ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  } catch {
    return fehler(400, 'format');
  }
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return fehler(400, 'format');
  // Honigtopf: Menschen sehen das Feld nicht. Wer es füllt, bekommt „ok“, aber es geht nichts raus.
  if (typeof roh.website === 'string' && roh.website.trim() !== '') return json(200, { ok: true });
  const geprueft = pruefeFelder(roh);
  if (!geprueft.ok) return fehler(400, 'ungueltig', { felder: geprueft.felder });
  const f = geprueft.felder;
  if (!f.token || f.token.length > GRENZEN.token) return fehler(403, 'captcha');
  const turnstile = await pruefeTurnstile(f.token, env, ip, abrufen);
  if (turnstile === 'pruefdienst') {
    console.error('kontakt: siteverify nicht erreichbar');
    return fehler(502, 'pruefdienst');
  }
  if (turnstile !== 'ok') return fehler(403, 'captcha');
  try {
    const r = await abrufen(resendAdresse(env), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        // Gleicher Token = gleiche Mail: Resend verschickt eine Wiederholung nicht doppelt.
        'Idempotency-Key': `kontakt-${(await sha256(f.token)).slice(0, 40)}`,
      },
      body: JSON.stringify(mail(f, adresse.host)),
    });
    if (!r.ok) {
      console.error('kontakt: resend status', r.status);
      return fehler(502, 'versand');
    }
  } catch {
    console.error('kontakt: resend nicht erreichbar');
    return fehler(502, 'versand');
  }
  return json(200, { ok: true });
}

/** Alle Anfragen, die beim Worker ankommen (laut run_worker_first nur /api/*). */
export async function bearbeite(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/kontakt' || pathname === '/api/kontakt/') return kontakt(request, env);
  if (pathname.startsWith(AUSWERTUNG_PFAD)) return auswertung(request);
  if (pathname.startsWith('/api/')) return fehler(404, 'unbekannt');
  // Alles andere gehört den statischen Dateien (eigentlich kommt es gar nicht hier an).
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response('Not Found', { status: 404 });
}
