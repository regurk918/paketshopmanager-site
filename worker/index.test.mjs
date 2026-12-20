// Tests für den Worker (node:test, ohne Netz): npm run test:worker. Erst das Kontaktformular, am Ende die Weiterleitung
// der Reichweitenmessung (/api/a/…, PostHog ist dort eine Attrappe).
// Turnstile und Resend sind Attrappen, die sich wie die offiziellen Test-Secrets von Turnstile verhalten
// (1x… besteht mit Host „example.com“ ohne action, 2x… scheitert). Mit TURNSTILE_LIVE=1 prüft ein zusätzlicher Test
// die beiden Test-Secrets gegen den echten siteverify-Endpunkt von Cloudflare (schickt keine Mail).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.ts';
import { kontakt, mail, resendAdresse, ABSENDER, EMPFAENGER, TURNSTILE_AKTION } from './kontakt.ts';
import { auswertung, GRENZE, ortsangaben } from './auswertung.ts';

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

// ── Reichweitenmessung: POST /api/a/e/ → PostHog (worker/auswertung.ts) ─────────────────────────────
const EIGENE = 'https://paketshopmanager.app';
/** Attrappe für PostHog: merkt sich die weitergereichten Anfragen. */
function posthog(antwort = () => Response.json({ status: 'Ok' })) {
  const anfragen = [];
  return { anfragen, abrufen: async (r) => (anfragen.push({ r, body: new Uint8Array(await r.clone().arrayBuffer()) }), antwort()) };
}
/** Ein Ereignis, wie es posthog-js von der eigenen Seite schickt. */
const ereignis = ({ pfad = 'e/', methode = 'POST', kopf = {}, ohne = [], body = 'x' } = {}) => {
  const h = new Headers({ Origin: EIGENE, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'text/plain', 'CF-Connecting-IP': '203.0.113.7', ...kopf });
  for (const x of ohne) h.delete(x);
  return new Request(`${EIGENE}/api/a/${pfad}`, { method: methode, headers: h, ...(methode === 'POST' ? { body, duplex: 'half' } : {}) });
};

test('Auswertung: Ereignis geht mit Body (binär) und IP des Besuchers an eu.i.posthog.com/e/', async () => {
  const p = posthog();
  const body = new Uint8Array([0x1f, 0x8b, 0, 255, 128, 10, 13]); // wie gzip: darf nicht als Text gelesen werden
  const r = await auswertung(ereignis({ body, kopf: { 'User-Agent': 'Testbrowser/1', 'X-Forwarded-For': '198.51.100.1' } }), p.abrufen);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: 'Ok' });
  assert.equal(p.anfragen.length, 1);
  const [{ r: q, body: gesendet }] = p.anfragen;
  assert.equal(q.url, 'https://eu.i.posthog.com/e/');
  assert.equal(q.method, 'POST');
  assert.equal(q.redirect, 'manual');
  assert.deepEqual([...gesendet], [...body]);
  assert.equal(q.headers.get('X-Forwarded-For'), '203.0.113.7', 'die mitgeschickte fremde IP zählt nicht');
});

test('Auswertung: nur die nötigen Kopfzeilen gehen weiter, nie Cookie, Authorization oder Referer', async () => {
  const p = posthog();
  await auswertung(
    ereignis({
      kopf: {
        'Content-Encoding': 'gzip',
        'User-Agent': 'Testbrowser/1',
        Accept: '*/*',
        'Accept-Language': 'de-DE',
        Cookie: 'a=b',
        Authorization: 'Bearer phc_test',
        Referer: `${EIGENE}/kontakt/?geheim=1`,
        'X-Irgendwas': 'x',
        'CF-IPCountry': 'DE',
      },
    }),
    p.abrufen,
  );
  const h = p.anfragen[0].r.headers;
  for (const weg of ['Cookie', 'Authorization', 'Referer']) assert.equal(h.get(weg), null, weg);
  assert.deepEqual(Object.fromEntries(h), {
    accept: '*/*',
    'content-encoding': 'gzip',
    'content-type': 'text/plain',
    origin: EIGENE,
    'user-agent': 'Testbrowser/1',
    'x-forwarded-for': '203.0.113.7',
  });
  const ohneIp = posthog();
  await auswertung(ereignis({ ohne: ['CF-Connecting-IP'], kopf: { 'X-Forwarded-For': '198.51.100.1' } }), ohneIp.abrufen);
  assert.equal(ohneIp.anfragen[0].r.headers.get('X-Forwarded-For'), null);
});

test('Auswertung: nur /api/a/e/, alles andere 404 ohne Anfrage an PostHog', async () => {
  const p = posthog();
  const pfade = ['', 'e', 'e/x', 'E/', 'i/v0/e/', 'batch/', 's/', 'flags/', 'decide/', 'static/array.js', 'array/phc_test/config', 'api/projects/', '/boese.example/e/', 'https://boese.example/e/', '@boese.example/e/', '%65/', 'x/..%2fe/'];
  for (const pfad of pfade) for (const methode of ['GET', 'POST']) assert.equal((await auswertung(ereignis({ pfad, methode }), p.abrufen)).status, 404, `${methode} ${pfad}`);
  for (const methode of ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']) {
    const r = await auswertung(ereignis({ methode }), p.abrufen);
    assert.equal(r.status, 405, methode);
    assert.equal(r.headers.get('Allow'), 'POST');
  }
  assert.equal(p.anfragen.length, 0);
});

test('Auswertung: nur bekannte Parameter (retry_count, compression) mit gültigen Werten gehen weiter', async () => {
  for (const [frage, soll] of [
    ['?retry_count=1', '?retry_count=1'],
    ['?compression=base64&retry_count=12', '?retry_count=12&compression=base64'],
    ['?ip=1&token=x&retry_count=1%26a%3Db&compression=../x', ''],
  ]) {
    const p = posthog();
    await auswertung(ereignis({ pfad: 'e/' + frage }), p.abrufen);
    assert.equal(p.anfragen[0].r.url, 'https://eu.i.posthog.com/e/' + soll);
  }
});

test('Auswertung: nur von der eigenen Seite (Origin, ersatzweise Sec-Fetch-Site), sonst 403', async () => {
  const faelle = [
    [{}, 200],
    [{ ohne: ['Sec-Fetch-Site'] }, 200], // ältere Browser ohne Sec-Fetch-*
    [{ ohne: ['Origin'] }, 200], // Origin fehlt, der Browser bestätigt aber die eigene Seite
    [{ ohne: ['Origin', 'Sec-Fetch-Site'] }, 403],
    [{ kopf: { Origin: 'https://boese.example' } }, 403],
    [{ kopf: { Origin: 'http://paketshopmanager.app' } }, 403],
    [{ kopf: { Origin: 'https://paketshopmanager.app.boese.example' } }, 403],
    [{ kopf: { Origin: 'null' } }, 403],
    [{ kopf: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
    [{ kopf: { 'Sec-Fetch-Site': 'same-site' }, ohne: ['Origin'] }, 403],
    [{ kopf: { 'Sec-Fetch-Site': 'none' }, ohne: ['Origin'] }, 403],
  ];
  for (const [o, soll] of faelle) {
    const p = posthog();
    assert.equal((await auswertung(ereignis(o), p.abrufen)).status, soll, JSON.stringify(o));
    assert.equal(p.anfragen.length, soll === 200 ? 1 : 0);
  }
});

test('Auswertung: höchstens 1 MB, sonst 413; ohne Content-Length wird beim Lesen abgebrochen', async () => {
  const p = posthog();
  assert.equal((await auswertung(ereignis({ body: new Uint8Array(GRENZE) }), p.abrufen)).status, 200);
  assert.equal(p.anfragen[0].body.byteLength, GRENZE);
  assert.equal((await auswertung(ereignis({ body: new Uint8Array(GRENZE + 1) }), p.abrufen)).status, 413);
  assert.equal((await auswertung(ereignis({ kopf: { 'Content-Length': String(GRENZE + 1) } }), p.abrufen)).status, 413);
  // Endloser Strom ohne Längenangabe: Es wird nur wenig mehr als die Grenze gelesen.
  let gelesen = 0;
  let abgebrochen = false;
  const endlos = new ReadableStream({
    pull(c) {
      gelesen += 64 * 1024;
      c.enqueue(new Uint8Array(64 * 1024));
    },
    cancel() {
      abgebrochen = true;
    },
  });
  assert.equal((await auswertung(ereignis({ body: endlos }), p.abrufen)).status, 413);
  assert.ok(abgebrochen && gelesen <= GRENZE + 4 * 64 * 1024, String(gelesen));
  assert.equal(p.anfragen.length, 1);
});

test('Auswertung: Antwort ist immer JSON mit nosniff; Kopfzeilen von PostHog kommen nicht durch', async () => {
  const p = posthog(() => new Response('<script>1</script>', { headers: { 'Content-Type': 'text/html', 'Set-Cookie': '__cf_bm=x; path=/', Location: 'https://boese.example/', 'X-Irgendwas': 'x' } }));
  const r = await auswertung(ereignis(), p.abrufen);
  assert.deepEqual(Object.fromEntries(r.headers), { 'cache-control': 'no-store', 'content-type': 'application/json', 'x-content-type-options': 'nosniff' });
  for (const o of [{ pfad: 'x/' }, { methode: 'GET' }, { kopf: { Origin: 'null' } }]) {
    const f = await auswertung(ereignis(o), p.abrufen);
    assert.equal(f.headers.get('Content-Type'), 'application/json');
    assert.equal(f.headers.get('X-Content-Type-Options'), 'nosniff');
  }
});

test('Auswertung: Weiterleitung oder kein Netz: 502; Fehler von PostHog kommen mit Retry-After durch', async () => {
  for (const status of [301, 302, 303, 307, 308]) {
    const p = posthog(() => new Response(null, { status, headers: { Location: 'https://boese.example/' } }));
    const r = await auswertung(ereignis(), p.abrufen);
    assert.equal(r.status, 502, String(status));
    assert.equal(r.headers.get('Location'), null);
  }
  assert.equal((await auswertung(ereignis(), () => Promise.reject(new Error('netz')))).status, 502);
  const voll = await auswertung(ereignis(), posthog(() => new Response('zu viel', { status: 429, headers: { 'Retry-After': '30' } })).abrufen);
  assert.equal(voll.status, 429);
  assert.equal(voll.headers.get('Retry-After'), '30');
});

// Standort aus Cloudflares request.cf (so sieht es dort aus; lat/long/postalCode dürfen nie weiter)
const CF = { country: 'DE', region: 'Berlin', regionCode: 'BE', city: 'Berlin', latitude: '52.52', longitude: '13.40', postalCode: '10115', timezone: 'Europe/Berlin', asn: 3320, colo: 'TXL' };
const ORT = { $geoip_country_code: 'DE', $geoip_country_name: 'Germany', $geoip_subdivision_1_name: 'Berlin', $geoip_city_name: 'Berlin' };
const mitCf = (anfrage, cf = CF) => (cf !== null && Object.defineProperty(anfrage, 'cf', { value: cf }), anfrage);
const json = (x) => JSON.stringify(x);
const b64 = (x) => Buffer.from(json(x), 'utf8').toString('base64');
/** Was bei PostHog ankäme: URL, Content-Type und der gelesene Inhalt. */
async function weiter(o, cf) {
  const p = posthog();
  const r = await auswertung(mitCf(ereignis(o), cf), p.abrufen);
  const q = p.anfragen[0];
  const roh = Buffer.from(q.body);
  let inhalt = null;
  try {
    inhalt = JSON.parse(roh.toString('utf8'));
  } catch {}
  return { status: r.status, url: q.r.url, art: q.r.headers.get('Content-Type'), roh, inhalt };
}
const STAPEL = {
  api_key: 'phc_test',
  batch: [
    { event: '$pageview', properties: { $pathname: '/', $geoip_latitude: 1, $geoip_city_name: 'Gefälscht' } },
    { event: 'store_click', properties: { store: 'apple', titel: 'Müller ş ✓ 📦' } },
  ],
  sent_at: '2026-12-20T12:00:00.000Z',
};

test('Standort: Stapel (JSON) bekommt Land, Region, Stadt aus request.cf, nie Koordinaten, PLZ oder fremde $geoip_*', async () => {
  const w = await weiter({ body: json(STAPEL), kopf: { 'Content-Type': 'application/json' } });
  assert.equal(w.status, 200);
  assert.equal(w.art, 'application/json');
  assert.equal(w.inhalt.batch.length, 2);
  assert.deepEqual(w.inhalt.batch[0].properties, { $pathname: '/', ...ORT });
  assert.deepEqual(w.inhalt.batch[1].properties, { store: 'apple', titel: 'Müller ş ✓ 📦', ...ORT });
  assert.equal(w.inhalt.api_key, 'phc_test');
  assert.equal(w.inhalt.sent_at, STAPEL.sent_at);
  assert.doesNotMatch(w.roh.toString(), /52\.52|13\.40|10115|latitude|longitude|postal|3320|TXL|203\.0\.113\.7/);
});

test('Standort: einzelnes Ereignis und Liste werden genauso ergänzt', async () => {
  const einzeln = await weiter({ body: json({ event: 'x', properties: { a: 1 } }) });
  assert.deepEqual(einzeln.inhalt, { event: 'x', properties: { a: 1, ...ORT } });
  const ohneEigenschaften = await weiter({ body: json({ event: 'x' }) });
  assert.deepEqual(ohneEigenschaften.inhalt.properties, ORT);
  const liste = await weiter({ body: json([{ event: 'a', properties: {} }, { event: 'b', properties: {} }]) });
  assert.deepEqual(liste.inhalt.map((e) => e.properties), [ORT, ORT]);
});

test('Standort: Beacon mit Base64 (roh und als data=…) wird gelesen und als JSON ohne compression weitergeschickt', async () => {
  const roh = await weiter({ pfad: 'e/?compression=base64&retry_count=2', body: b64(STAPEL) });
  assert.equal(roh.url, 'https://eu.i.posthog.com/e/?retry_count=2');
  assert.equal(roh.art, 'application/json');
  assert.deepEqual(roh.inhalt.batch[1].properties, { store: 'apple', titel: 'Müller ş ✓ 📦', ...ORT });
  const form = await weiter({ pfad: 'e/?compression=base64', kopf: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(b64(STAPEL)) });
  assert.equal(form.url, 'https://eu.i.posthog.com/e/');
  assert.deepEqual(form.inhalt.batch[0].properties.$geoip_city_name, 'Berlin');
});

test('Standort: ohne request.cf oder ohne Ortsangaben keine $geoip_*, das Ereignis geht trotzdem weiter', async () => {
  for (const cf of [null, {}, { country: 'XX' }, { country: 'T1', city: '' }, { country: 'Deutschland', region: 7, city: null }]) {
    const w = await weiter({ body: json(STAPEL) }, cf);
    assert.equal(w.status, 200, json(cf));
    assert.deepEqual(w.inhalt.batch[0].properties, { $pathname: '/' }, json(cf));
  }
  assert.deepEqual(ortsangaben({ country: 'tr', city: 'İstanbul' }), { $geoip_country_code: 'TR', $geoip_country_name: 'Türkiye', $geoip_city_name: 'İstanbul' });
  assert.deepEqual(ortsangaben({ region: 'x'.repeat(101) }), {});
});

test('Standort: kaputter, fremder oder gzip-Inhalt geht unverändert weiter (ohne Standort, nichts geht verloren)', async () => {
  const gzip = (await import('node:zlib')).gzipSync(json(STAPEL));
  const faelle = [
    [{ body: '{kaputt' }, '{kaputt'],
    [{ body: json({ kein: 'ereignis' }) }, json({ kein: 'ereignis' })],
    [{ body: json('text') }, json('text')],
    [{ body: '' }, ''],
    [{ pfad: 'e/?compression=base64', body: '%%%kein-base64' }, '%%%kein-base64'],
    [{ pfad: 'e/?compression=base64', body: Buffer.from('nicht json').toString('base64') }, Buffer.from('nicht json').toString('base64')],
    [{ pfad: 'e/?compression=gzip-js', body: gzip }, gzip],
    [{ body: gzip }, gzip],
    [{ body: json(STAPEL), kopf: { 'Content-Encoding': 'gzip' } }, json(STAPEL)],
  ];
  for (const [o, soll] of faelle) {
    const w = await weiter(o);
    assert.equal(w.status, 200);
    assert.deepEqual(w.roh, Buffer.from(soll), String(o.body).slice(0, 20));
    assert.equal(w.art, o.kopf?.['Content-Type'] ?? 'text/plain');
  }
  const komprimiert = await weiter({ pfad: 'e/?compression=gzip-js', body: gzip });
  assert.equal(komprimiert.url, 'https://eu.i.posthog.com/e/?compression=gzip-js', 'Parameter bleibt, wenn der Inhalt unverändert bleibt');
});

test('Standort: die Grenze von 1 MB gilt weiter für den Inhalt, der ankommt', async () => {
  const p = posthog();
  const gross = json({ event: 'x', properties: { f: 'y'.repeat(GRENZE) } });
  assert.equal((await auswertung(mitCf(ereignis({ body: gross })), p.abrufen)).status, 413);
  assert.equal(p.anfragen.length, 0);
});

test('Routen: /api/a/ geht zur Auswertung, /api/a und /api/andere bleiben 404, /api/kontakt bleibt das Formular', async () => {
  const echt = globalThis.fetch;
  const p = posthog();
  globalThis.fetch = p.abrufen;
  try {
    assert.equal((await worker.fetch(ereignis(), ENV)).status, 200);
    assert.equal(p.anfragen.length, 1);
    for (const pfad of ['/api/a', '/api/andere', '/api/ab/e/', '/api/a/static/x.js']) assert.equal((await worker.fetch(new Request(EIGENE + pfad), ENV)).status, 404, pfad);
    assert.equal((await worker.fetch(new Request(`${EIGENE}/api/kontakt`), ENV)).status, 405);
    assert.equal(p.anfragen.length, 1);
  } finally {
    globalThis.fetch = echt;
  }
});
