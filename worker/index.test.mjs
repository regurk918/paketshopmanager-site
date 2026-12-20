// Tests für den Worker (node:test, ohne Netz): npm run test:worker. Erst das Kontaktformular, am Ende die Weiterleitung
// der Reichweitenmessung (/api/a/…, PostHog ist dort eine Attrappe).
// Turnstile und Resend sind Attrappen, die sich wie die offiziellen Test-Secrets von Turnstile verhalten
// (1x… besteht mit Host „example.com“ ohne action, 2x… scheitert). Mit TURNSTILE_LIVE=1 prüft ein zusätzlicher Test
// die beiden Test-Secrets gegen den echten siteverify-Endpunkt von Cloudflare (schickt keine Mail).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.ts';
import { kontakt, mail, resendAdresse, ABSENDER, EMPFAENGER, TURNSTILE_AKTION } from './kontakt.ts';
import { auswertung } from './auswertung.ts';

const HERKUNFT = 'https://paketshopmanager.app';
const PASS = '1x0000000000000000000000000000000AA';
const FAIL = '2x0000000000000000000000000000000AA';
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const ENV = { RESEND_API_KEY: 're_test_attrappe', TURNSTILE_SECRET_KEY: PASS };
const GUT = {
  name: 'Ayşe Yılmaz',
  email: 'ayse@example.org',
  nachricht: 'Hallo, wie lege ich ein zweites Regal an?',
  sprache: 'tr',
  seite: '/tr/kontakt/',
  website: '',
  'cf-turnstile-response': DUMMY_TOKEN,
};

/** Attrappe für fetch: siteverify wie Turnstile mit Test-Secrets (oder wie angegeben), Resend mit 200. */
function attrappe({ verify, resend = () => new Response(JSON.stringify({ id: 'test-id' }), { status: 200 }) } = {}) {
  const aufrufe = [];
  const abrufen = async (url, init = {}) => {
    aufrufe.push({ url, init });
    if (url.includes('/turnstile/v0/siteverify')) {
      const f = new URLSearchParams(init.body);
      if (verify) return verify(f);
      const ok = f.get('secret') === PASS && f.get('response') === DUMMY_TOKEN;
      return Response.json(ok ? { success: true, hostname: 'example.com', 'error-codes': [] } : { success: false, 'error-codes': ['invalid-input-response'] });
    }
    return resend(url, init);
  };
  return { abrufen, aufrufe, mails: () => aufrufe.filter((a) => !a.url.includes('siteverify')) };
}

function anfrage(felder = GUT, { herkunft = HERKUNFT, art = 'application/json', methode = 'POST', body, kopf = {} } = {}) {
  const inhalt = body ?? (art === 'application/json' ? JSON.stringify(felder) : new URLSearchParams(felder).toString());
  return new Request('https://paketshopmanager.app/api/kontakt', {
    method: methode,
    headers: { 'Content-Type': art, ...(herkunft ? { Origin: herkunft } : {}), 'CF-Connecting-IP': '203.0.113.7', ...kopf },
    body: methode === 'POST' ? inhalt : undefined,
  });
}
const lies = async (r) => ({ status: r.status, ...(await r.json()) });

test('gültige Nachricht (JSON): Turnstile mit Test-Secret, eine Mail an Resend mit richtiger Form', async () => {
  const a = attrappe();
  const r = await lies(await kontakt(anfrage(), ENV, a.abrufen));
  assert.deepEqual(r, { status: 200, ok: true });
  const verify = a.aufrufe.find((x) => x.url.includes('siteverify'));
  assert.equal(verify.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  const f = new URLSearchParams(verify.init.body);
  assert.equal(f.get('secret'), PASS);
  assert.equal(f.get('response'), DUMMY_TOKEN);
  assert.equal(f.get('remoteip'), '203.0.113.7');
  const [m] = a.mails();
  assert.equal(a.mails().length, 1);
  assert.equal(m.url, 'https://api.resend.com/emails');
  assert.equal(m.init.method, 'POST');
  assert.equal(m.init.headers.Authorization, 'Bearer re_test_attrappe');
  assert.equal(m.init.headers['Content-Type'], 'application/json');
  assert.match(m.init.headers['Idempotency-Key'], /^kontakt-[0-9a-f]{40}$/);
  const b = JSON.parse(m.init.body);
  assert.deepEqual(Object.keys(b).sort(), ['from', 'reply_to', 'subject', 'text', 'to']);
  assert.equal(b.from, '"Paketshop Manager App / Regurk Limited" <support@paketshopmanager.app>');
  assert.equal(b.from, ABSENDER);
  assert.deepEqual(b.to, [EMPFAENGER]);
  assert.equal(b.reply_to, 'ayse@example.org');
  assert.equal(b.subject, 'Kontaktformular: Hallo, wie lege ich ein zweites Regal an?');
  assert.match(b.text, /^Name: Ayşe Yılmaz$/m);
  assert.match(b.text, /^E-Mail: ayse@example\.org$/m);
  assert.match(b.text, /^Sprache: tr$/m);
  assert.match(b.text, /^Seite: paketshopmanager\.app\/tr\/kontakt\/$/m);
  assert.ok(b.text.includes('Nachricht:\nHallo, wie lege ich ein zweites Regal an?'));
  assert.equal(b.html, undefined, 'nur Text, kein HTML');
});

test('form-encoded wird genauso angenommen', async () => {
  const a = attrappe();
  const r = await lies(await kontakt(anfrage(GUT, { art: 'application/x-www-form-urlencoded' }), ENV, a.abrufen));
  assert.equal(r.status, 200);
  assert.equal(a.mails().length, 1);
});

test('Betreff: erste 60 Zeichen der Nachricht, Zeilenumbrüche zu Leerzeichen', () => {
  const lang = 'Zeile eins\nZeile zwei ' + 'x'.repeat(100);
  const m = mail({ ...GUT, nachricht: lang, token: '' }, 'paketshopmanager.app');
  assert.equal(m.subject, 'Kontaktformular: ' + ('Zeile eins Zeile zwei ' + 'x'.repeat(100)).slice(0, 60));
  assert.equal([...m.subject].length, 'Kontaktformular: '.length + 60);
  const ohneName = mail({ ...GUT, name: '', token: '' }, 'paketshopmanager.app');
  assert.match(ohneName.text, /^Name: \(ohne Angabe\)$/m);
});

test('Turnstile scheitert (Test-Secret 2x…): 403 captcha, keine Mail', async () => {
  const a = attrappe();
  const r = await lies(await kontakt(anfrage(), { ...ENV, TURNSTILE_SECRET_KEY: FAIL }, a.abrufen));
  assert.deepEqual(r, { status: 403, ok: false, fehler: 'captcha' });
  assert.equal(a.mails().length, 0);
});

test('Turnstile: fehlender oder zu langer Token: 403 ohne Abfrage bei Cloudflare', async () => {
  for (const token of ['', 'x'.repeat(2049)]) {
    const a = attrappe();
    const r = await lies(await kontakt(anfrage({ ...GUT, 'cf-turnstile-response': token }), ENV, a.abrufen));
    assert.equal(r.status, 403);
    assert.equal(r.fehler, 'captcha');
    assert.equal(a.aufrufe.length, 0);
  }
});

test('Turnstile mit echtem Secret: Host muss erlaubt sein, action muss „kontakt“ sein', async () => {
  const echt = { ...ENV, TURNSTILE_SECRET_KEY: '0x4AAAAAAA-kein-echtes-secret' };
  const faelle = [
    [{ success: true, hostname: 'paketshopmanager.app', action: TURNSTILE_AKTION }, 200],
    [{ success: true, hostname: 'paketshopmanager-vorschau.regurk.workers.dev', action: TURNSTILE_AKTION }, 200],
    [{ success: true, hostname: 'paketshopmanager-vorschau-110.regurk.workers.dev', action: TURNSTILE_AKTION }, 200],
    [{ success: true, hostname: 'example.com' }, 403], // Test-Host nur mit Test-Secret
    [{ success: true, hostname: 'boese.example', action: TURNSTILE_AKTION }, 403],
    [{ success: true, hostname: 'paketshopmanager.app', action: 'login' }, 403],
    [{ success: true, hostname: 'paketshopmanager.app' }, 403],
    [{ success: false, 'error-codes': ['timeout-or-duplicate'] }, 403],
  ];
  for (const [antwort, soll] of faelle) {
    const a = attrappe({ verify: () => Response.json(antwort) });
    const r = await kontakt(anfrage(), echt, a.abrufen);
    assert.equal(r.status, soll, JSON.stringify(antwort));
    assert.equal(a.mails().length, soll === 200 ? 1 : 0);
  }
});

test('siteverify nicht erreichbar: 502 pruefdienst', async () => {
  for (const verify of [() => new Response('kaputt', { status: 500 }), () => Promise.reject(new Error('netz'))]) {
    const a = attrappe({ verify });
    const r = await lies(await kontakt(anfrage(), ENV, a.abrufen));
    assert.deepEqual(r, { status: 502, ok: false, fehler: 'pruefdienst' });
  }
});

test('Resend lehnt ab oder ist nicht erreichbar: 502 versand', async () => {
  for (const resend of [() => new Response('{}', { status: 422 }), () => Promise.reject(new Error('netz'))]) {
    const a = attrappe({ resend });
    const r = await lies(await kontakt(anfrage(), ENV, a.abrufen));
    assert.deepEqual(r, { status: 502, ok: false, fehler: 'versand' });
  }
});

test('Honigtopf gefüllt: 200 ok, aber weder Turnstile noch Mail', async () => {
  const a = attrappe();
  const r = await lies(await kontakt(anfrage({ ...GUT, website: 'https://spam.example' }), ENV, a.abrufen));
  assert.deepEqual(r, { status: 200, ok: true });
  assert.equal(a.aufrufe.length, 0);
});

test('Feldprüfung: Pflichtfelder, Längen, E-Mail-Form', async () => {
  const faelle = [
    [{ email: '' }, { email: 'leer' }],
    [{ email: 'kein-at.example.org' }, { email: 'falsch' }],
    [{ email: 'a@b' }, { email: 'falsch' }],
    [{ email: 'a b@example.org' }, { email: 'falsch' }],
    [{ email: 'x@example.org\nBcc: y@example.org' }, { email: 'falsch' }],
    [{ email: 'x'.repeat(250) + '@example.org' }, { email: 'falsch' }],
    [{ nachricht: 'zu kurz' }, { nachricht: 'zu_kurz' }],
    [{ nachricht: '         x         ' }, { nachricht: 'zu_kurz' }],
    [{ nachricht: 'x'.repeat(3001) }, { nachricht: 'zu_lang' }],
    [{ name: 'n'.repeat(101) }, { name: 'zu_lang' }],
    [{ name: 'n'.repeat(101), email: '', nachricht: '' }, { name: 'zu_lang', email: 'leer', nachricht: 'zu_kurz' }],
  ];
  for (const [aenderung, felder] of faelle) {
    const a = attrappe();
    const r = await lies(await kontakt(anfrage({ ...GUT, ...aenderung }), ENV, a.abrufen));
    assert.equal(r.status, 400, JSON.stringify(aenderung));
    assert.equal(r.fehler, 'ungueltig');
    assert.deepEqual(r.felder, felder);
    assert.equal(a.aufrufe.length, 0, 'bei Feldfehlern keine Abfrage bei Cloudflare');
  }
  // Grenzen selbst sind erlaubt; Zeichen zählen wie Menschen (Emoji = 1), nicht UTF-16-Einheiten
  for (const aenderung of [{ nachricht: 'x'.repeat(3000) }, { nachricht: '📦'.repeat(10) }, { name: 'n'.repeat(100) }, { name: '' }]) {
    const a = attrappe();
    assert.equal((await kontakt(anfrage({ ...GUT, ...aenderung }), ENV, a.abrufen)).status, 200, JSON.stringify(aenderung).slice(0, 60));
  }
});

test('Alle sieben Sprachen der Website werden übernommen', async () => {
  for (const sprache of ['de', 'en', 'tr', 'ar', 'ru', 'hy', 'vi']) {
    const a = attrappe();
    await kontakt(anfrage({ ...GUT, sprache, seite: `/${sprache}/kontakt/` }), ENV, a.abrufen);
    assert.match(JSON.parse(a.mails()[0].init.body).text, new RegExp(`^Sprache: ${sprache}$`, 'm'), sprache);
  }
});

test('Unbekannte Sprache und fremde Seitenpfade werden nicht übernommen', async () => {
  const a = attrappe();
  await kontakt(anfrage({ ...GUT, sprache: 'xx', seite: 'https://boese.example/' }), ENV, a.abrufen);
  const b = JSON.parse(a.mails()[0].init.body);
  assert.match(b.text, /^Sprache: de$/m);
  assert.match(b.text, /^Seite: paketshopmanager\.app\/$/m);
});

test('Herkunft: ohne Origin oder von fremder Seite 403, nichts wird abgefragt', async () => {
  for (const herkunft of [null, 'https://boese.example', 'http://paketshopmanager.app', 'https://paketshopmanager.app.boese.example']) {
    const a = attrappe();
    const r = await lies(await kontakt(anfrage(GUT, { herkunft }), ENV, a.abrufen));
    assert.deepEqual(r, { status: 403, ok: false, fehler: 'herkunft' }, String(herkunft));
    assert.equal(a.aufrufe.length, 0);
  }
});

test('Methode, Format, Größe', async () => {
  const a = attrappe();
  const get = await kontakt(anfrage(GUT, { methode: 'GET' }), ENV, a.abrufen);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('Allow'), 'POST');
  assert.equal((await lies(await kontakt(anfrage(GUT, { art: 'text/plain', body: 'hallo' }), ENV, a.abrufen))).fehler, 'format');
  assert.equal((await kontakt(anfrage(GUT, { body: '{kaputt' }), ENV, a.abrufen)).status, 400);
  assert.equal((await kontakt(anfrage(GUT, { body: '[1,2]' }), ENV, a.abrufen)).status, 400);
  const gross = JSON.stringify({ ...GUT, nachricht: 'x'.repeat(17 * 1024) });
  const r = await lies(await kontakt(anfrage(GUT, { body: gross }), ENV, a.abrufen));
  assert.deepEqual(r, { status: 413, ok: false, fehler: 'zu_gross' });
  assert.equal(a.aufrufe.length, 0);
});

test('Ohne Secrets: 503, der Endpunkt bleibt aus', async () => {
  for (const env of [{}, { RESEND_API_KEY: 'x' }, { TURNSTILE_SECRET_KEY: PASS }]) {
    const a = attrappe();
    const r = await lies(await kontakt(anfrage(), env, a.abrufen));
    assert.deepEqual(r, { status: 503, ok: false, fehler: 'nicht_eingerichtet' });
    assert.equal(a.aufrufe.length, 0);
  }
});

test('Ratenlimit (falls gebunden): Schlüssel ist die IP, bei Überschreitung 429 mit Retry-After', async () => {
  const schluessel = [];
  const env = { ...ENV, KONTAKT_LIMIT: { limit: async ({ key }) => (schluessel.push(key), { success: false }) } };
  const a = attrappe();
  const r = await kontakt(anfrage(), env, a.abrufen);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('Retry-After'), '60');
  assert.deepEqual(schluessel, ['203.0.113.7']);
  assert.equal(a.aufrufe.length, 0);
});

test('Antworten werden nie zwischengespeichert', async () => {
  const r = await kontakt(anfrage(), ENV, attrappe().abrufen);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.match(r.headers.get('Content-Type'), /^application\/json/);
});

test('RESEND_API_URL gilt nur für localhost (lokale Attrappe), sonst immer die echte Adresse', () => {
  assert.equal(resendAdresse({}), 'https://api.resend.com/emails');
  assert.equal(resendAdresse({ RESEND_API_URL: 'http://127.0.0.1:8789/emails' }), 'http://127.0.0.1:8789/emails');
  assert.equal(resendAdresse({ RESEND_API_URL: 'http://localhost:8789/emails' }), 'http://localhost:8789/emails');
  assert.equal(resendAdresse({ RESEND_API_URL: 'https://boese.example/emails' }), 'https://api.resend.com/emails');
  assert.equal(resendAdresse({ RESEND_API_URL: 'kaputt' }), 'https://api.resend.com/emails');
});

test('Routen: nur /api/kontakt, andere /api/* 404, alles andere an die statischen Dateien', async () => {
  const r = await worker.fetch(new Request('https://paketshopmanager.app/api/gibt-es-nicht'), ENV);
  assert.equal(r.status, 404);
  const assets = { fetch: async () => new Response('statisch', { status: 200 }) };
  const s = await worker.fetch(new Request('https://paketshopmanager.app/kontakt/'), { ...ENV, ASSETS: assets });
  assert.equal(await s.text(), 'statisch');
  const k = await worker.fetch(new Request('https://paketshopmanager.app/api/kontakt'), ENV);
  assert.equal(k.status, 405);
});

test('echter siteverify mit den Test-Secrets (nur mit TURNSTILE_LIVE=1)', { skip: process.env.TURNSTILE_LIVE !== '1' }, async () => {
  const keineMail = async (url, init) => {
    if (url.includes('siteverify')) return fetch(url, init);
    return new Response(JSON.stringify({ id: 'attrappe' }), { status: 200 });
  };
  const ok = await kontakt(anfrage(), ENV, keineMail);
  assert.equal(ok.status, 200, 'Test-Secret 1x… besteht (Host example.com)');
  const nein = await kontakt(anfrage(), { ...ENV, TURNSTILE_SECRET_KEY: FAIL }, keineMail);
  assert.equal(nein.status, 403, 'Test-Secret 2x… scheitert');
});

// ── Reichweitenmessung: /api/a/… → PostHog (worker/auswertung.ts) ──────────────────────────────────
const EIGENE = 'https://paketshopmanager.app';
/** Attrappe für PostHog: merkt sich die weitergereichten Anfragen. */
function posthog(antwort = () => Response.json({ status: 'Ok' })) {
  const anfragen = [];
  return { anfragen, abrufen: async (r) => (anfragen.push({ r, body: new Uint8Array(await r.clone().arrayBuffer()) }), antwort()) };
}

test('Auswertung: Ereignis geht mit Methode, Body (binär), Parametern und IP des Besuchers an eu.i.posthog.com', async () => {
  const p = posthog();
  const body = new Uint8Array([0x1f, 0x8b, 0, 255, 128, 10, 13]); // wie gzip: darf nicht als Text gelesen werden
  const r = await auswertung(
    new Request(`${EIGENE}/api/a/e/?compression=gzip-js&ip=0`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', 'User-Agent': 'Testbrowser/1', 'CF-Connecting-IP': '203.0.113.7', 'X-Forwarded-For': '198.51.100.1' },
      body,
    }),
    p.abrufen,
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: 'Ok' });
  const [{ r: q, body: gesendet }] = p.anfragen;
  assert.equal(p.anfragen.length, 1);
  assert.equal(q.url, 'https://eu.i.posthog.com/e/?compression=gzip-js&ip=0');
  assert.equal(q.method, 'POST');
  assert.deepEqual([...gesendet], [...body]);
  assert.equal(q.headers.get('X-Forwarded-For'), '203.0.113.7', 'die mitgeschickte fremde IP zählt nicht');
  assert.equal(q.headers.get('User-Agent'), 'Testbrowser/1');
  assert.equal(q.headers.get('Content-Type'), 'text/plain');
});

test('Auswertung: Cookies und fremde Anmeldedaten gehen nicht zu PostHog, Set-Cookie kommt nicht zurück', async () => {
  for (const [anmeldung, soll] of [['Basic Z2VoZWlt', null], ['Bearer geheim', null], ['Bearer phc_test', 'Bearer phc_test']]) {
    const p = posthog(() => new Response('ok', { headers: { 'Set-Cookie': '__cf_bm=x; path=/', 'X-Antwort': 'bleibt' } }));
    const r = await auswertung(new Request(`${EIGENE}/api/a/e/`, { method: 'POST', headers: { Cookie: 'a=b', Authorization: anmeldung }, body: 'x' }), p.abrufen);
    assert.equal(p.anfragen[0].r.headers.get('Cookie'), null);
    assert.equal(p.anfragen[0].r.headers.get('Authorization'), soll);
    assert.equal(r.headers.get('Set-Cookie'), null);
    assert.equal(r.headers.get('X-Antwort'), 'bleibt');
  }
});

test('Auswertung: /api/a/static/ und /array/ kommen von eu-assets, ohne Kopfzeilen des Besuchers', async () => {
  for (const pfad of ['static/array.js?v=1', 'array/phc_test/config']) {
    const p = posthog(() => new Response('datei'));
    const r = await auswertung(new Request(`${EIGENE}/api/a/${pfad}`, { headers: { Cookie: 'a=b', 'CF-Connecting-IP': '203.0.113.7' } }), p.abrufen);
    assert.equal(await r.text(), 'datei');
    assert.equal(p.anfragen[0].r.url, `https://eu-assets.i.posthog.com/${pfad}`);
    assert.equal(p.anfragen[0].r.headers.get('Cookie'), null);
  }
  const p = posthog();
  assert.equal((await auswertung(new Request(`${EIGENE}/api/a/static/x`, { method: 'POST', body: 'x' }), p.abrufen)).status, 405);
  assert.equal(p.anfragen.length, 0);
});

test('Auswertung: Ziel ist immer PostHog, auch bei Pfaden mit fremder Adresse oder ../', async () => {
  for (const pfad of ['/boese.example/x', 'https://boese.example/x', '@boese.example/x', '../../x', '%2e%2e/x', '..%2f..%2fx']) {
    const url = `${EIGENE}/api/a/${pfad}`;
    if (!new URL(url).pathname.startsWith('/api/a/')) continue; // landet gar nicht bei der Auswertung
    const p = posthog();
    await auswertung(new Request(url), p.abrufen);
    assert.equal(new URL(p.anfragen[0].r.url).origin, 'https://eu.i.posthog.com', pfad);
  }
});

test('Auswertung: PostHog nicht erreichbar: 502 ohne Inhalt; Fehler von PostHog kommen durch', async () => {
  const weg = await auswertung(new Request(`${EIGENE}/api/a/e/`, { method: 'POST', body: 'x' }), () => Promise.reject(new Error('netz')));
  assert.equal(weg.status, 502);
  assert.equal(await weg.text(), '');
  const p = posthog(() => new Response('zu viel', { status: 429 }));
  assert.equal((await auswertung(new Request(`${EIGENE}/api/a/e/`, { method: 'POST', body: 'x' }), p.abrufen)).status, 429);
});

test('Routen: /api/a/ geht zur Auswertung, /api/a und /api/andere bleiben 404, /api/kontakt bleibt das Formular', async () => {
  const echt = globalThis.fetch;
  const p = posthog();
  globalThis.fetch = p.abrufen;
  try {
    assert.equal((await worker.fetch(new Request(`${EIGENE}/api/a/e/`, { method: 'POST', body: 'x' }), ENV)).status, 200);
    assert.equal(p.anfragen.length, 1);
    for (const pfad of ['/api/a', '/api/andere', '/api/ab/e/']) assert.equal((await worker.fetch(new Request(EIGENE + pfad), ENV)).status, 404, pfad);
    assert.equal((await worker.fetch(new Request(`${EIGENE}/api/kontakt`), ENV)).status, 405);
    assert.equal(p.anfragen.length, 1);
  } finally {
    globalThis.fetch = echt;
  }
});
