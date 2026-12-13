// Ende-zu-Ende-Prüfung gegen den lokal gebauten Stand (astro preview).
// Kontaktiert nichts außer dem lokalen Server: Store-, psm.regurk.ie- und alle anderen Anfragen werden abgefangen.
//
//   SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npm run build
//   SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npx astro preview --port 4321
//   npm run pruefen            (optional: PRUEF_URL=http://127.0.0.1:4321/paketshopmanager-site  BILDER=1)
//
// BILDER=1 legt Screenshots in docs/screenshots/ ab.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASIS = (process.env.PRUEF_URL || 'http://127.0.0.1:4321/paketshopmanager-site').replace(/\/$/, '');
const LOKAL = new URL(BASIS).origin;
const BASIS_PFAD = new URL(BASIS).pathname;
const BILDER = process.env.BILDER === '1';
const bildOrdner = resolve(import.meta.dirname, '../docs/screenshots');
const bild = (name) => join(bildOrdner, name);
/** Alle Seitentypen: Startseite, Reel-Landepfade, Regal-Seite, QR-Weiche, 404. */
const SEITEN = ['/', '/schlange/', '/paketberg/', '/preis/', '/regal/2/', '/qr/', '/gibt-es-nicht/'];
if (BILDER) mkdirSync(bildOrdner, { recursive: true });
const AXE = readFileSync(resolve(import.meta.dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.24.77';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36';

const ergebnisse = [];
const storeAnfragen = [];
const fehlerKonsole = [];
function pruefe(name, ok, info = '') {
  ergebnisse.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'OK  ' : 'FEHL'}  ${name}${info ? '  (' + info + ')' : ''}`);
}

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());

async function kontext({ ua = IPHONE, breite = 390, hoehe = 844, bewegung = 'no-preference' } = {}) {
  const mobil = breite < 600;
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    userAgent: ua ?? undefined, // null = Standard-Kennung des Browsers (Desktop)
    isMobile: mobil,
    hasTouch: mobil,
    reducedMotion: bewegung,
    locale: 'de-DE',
  });
  // Alles außer dem lokalen Server blockieren. Store-Navigationen bekommen 204 (Seite bleibt stehen,
  // genau wie ein blockierter Link im Instagram-Browser).
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith(LOKAL) || u.startsWith('data:')) return r.continue();
    if (/apps\.apple\.com|play\.google\.com/.test(u)) {
      storeAnfragen.push(u);
      return r.fulfill({ status: 204, body: '' });
    }
    return r.abort();
  });
  await ctx.addInitScript(() => {
    window.__ereignisse = [];
    addEventListener('psm:track', (e) => window.__ereignisse.push(e.detail));
  });
  return ctx;
}

async function seite(ctx, pfad) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fehlerKonsole.push(`${pfad}: ${e.message}`));
  p.on('console', (m) => {
    // Die absichtlich aufgerufene unbekannte Seite meldet ihren eigenen 404 – das ist gewollt.
    const erwartet404 = pfad === '/gibt-es-nicht/' && /status of 404/.test(m.text());
    if (m.type() === 'error' && !erwartet404 && !/ERR_FAILED|ERR_BLOCKED|net::/.test(m.text())) fehlerKonsole.push(`${pfad}: ${m.text()}`);
  });
  await p.goto(BASIS + pfad, { waitUntil: 'networkidle' });
  return p;
}

async function durchscrollen(p, schritt = 450, pause = 110) {
  let y = 0;
  for (;;) {
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    if (y > h) break;
    await p.evaluate((y) => scrollTo(0, y), y);
    await p.waitForTimeout(pause);
    y += schritt;
  }
}

// ── 1. Alle Seiten, Links und Bilder ───────────────────────────────────────────────────────────
{
  // Desktop-Kennung: Die QR-Weiche leitet Handys sofort in den Store, der Crawler soll die Seite sehen.
  const ctx = await kontext({ ua: null, breite: 1280, hoehe: 900 });
  const p = await ctx.newPage();
  // Reel-Pfade und QR-Weiche sind nicht von der Startseite verlinkt, deshalb mit aufnehmen.
  const offen = ['/', '/schlange/', '/paketberg/', '/preis/', '/qr/'].map((x) => BASIS + x);
  const gesehen = new Set();
  const ressourcen = new Set();
  const extern = new Set();
  while (offen.length) {
    const u = offen.shift();
    if (gesehen.has(u)) continue;
    gesehen.add(u);
    const r = await p.goto(u, { waitUntil: 'domcontentloaded' });
    pruefe(`Seite ${u.replace(BASIS, '') || '/'} lädt`, r && r.status() === 200, String(r?.status()));
    const daten = await p.evaluate(() => {
      const abs = (x) => new URL(x, location.href).href;
      const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
      const res = [];
      document.querySelectorAll('img[src], script[src], source[src], video[poster]').forEach((e) =>
        res.push(e.getAttribute('src') || e.getAttribute('poster')),
      );
      document.querySelectorAll('img[srcset], source[srcset]').forEach((e) =>
        e.getAttribute('srcset').split(',').forEach((s) => res.push(s.trim().split(/\s+/)[0])),
      );
      document.querySelectorAll('link[href]').forEach((l) => res.push(l.getAttribute('href')));
      document.querySelectorAll('meta[property="og:image"], meta[property="og:url"]').forEach((m) => res.push(m.content));
      return {
        links: links.map((h) => (h.startsWith('mailto:') ? h : abs(h))),
        res: res.filter(Boolean).map(abs),
        robots: document.querySelector('meta[name=robots]')?.content || '',
        h1: document.querySelectorAll('h1').length,
        lang: document.documentElement.lang,
      };
    });
    pruefe(`  noindex auf ${u.replace(BASIS, '') || '/'}`, daten.robots === 'noindex, nofollow');
    pruefe(`  genau eine h1 auf ${u.replace(BASIS, '') || '/'}`, daten.h1 === 1, String(daten.h1));
    for (const l of daten.links) {
      const ohneAnker = l.split('#')[0];
      if (ohneAnker.startsWith(LOKAL + BASIS_PFAD) && !ohneAnker.includes('/_astro/')) {
        if (!gesehen.has(ohneAnker)) offen.push(ohneAnker);
      } else if (!ohneAnker.startsWith(LOKAL)) extern.add(ohneAnker);
      else pruefe(`  Link ohne Basis-Pfad: ${l}`, false);
    }
    // Absolute URLs der Vorschau-Domain (og:image, canonical) auf den lokalen Server abbilden.
    for (const x of daten.res) ressourcen.add(x.replace(/^https:\/\/regurk918\.github\.io/, LOKAL));
  }
  let kaputt = 0;
  for (const r of ressourcen) {
    if (!r.startsWith(LOKAL)) {
      pruefe(`Ressource nicht lokal: ${r}`, false);
      continue;
    }
    const antwort = await fetch(r);
    if (antwort.status !== 200) {
      kaputt++;
      pruefe(`Ressource ${r.replace(LOKAL, '')}`, false, String(antwort.status));
    }
  }
  pruefe(`Alle ${ressourcen.size} Bilder/Scripts/Schriften/Icons erreichbar`, kaputt === 0);
  const erlaubtExtern = [
    /^https:\/\/apps\.apple\.com\/de\/app\/paketshop-manager\/id6777671866\?/,
    /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.paketshop\.manager&referrer=/,
    /^https:\/\/psm\.regurk\.ie\/(impressum\.html|de\/privacy\.html|de\/terms\.html|de\/support\.html)$/,
    /^mailto:psm@regurk\.ie$/,
  ];
  const unbekannt = [...extern].filter((x) => !erlaubtExtern.some((m) => m.test(x)));
  pruefe(`Externe Links nur Stores, Rechtstexte, E-Mail (${extern.size} geprüft, nicht abgerufen)`, unbekannt.length === 0, unbekannt.join(' '));
  const robots = await (await fetch(BASIS + '/robots.txt')).text();
  pruefe('robots.txt sperrt alles (Vorschau)', /Disallow: \/\s*$/m.test(robots));
  const nf = await fetch(BASIS + '/gibt-es-nicht/');
  pruefe('Unbekannter Pfad liefert 404', nf.status === 404, String(nf.status));
  console.log(`      ${gesehen.size} Seiten gecrawlt`);
  await ctx.close();
}

// ── 2. Mini-Suche ──────────────────────────────────────────────────────────────────────────────
{
  const ctx = await kontext();
  const p = await seite(ctx, '/');
  const feld = p.locator('.hero [data-demo] input');
  const faelle = [
    ['Mül', '12'],
    ['Leh', '13'],
    ['Wal', '14'],
    ['Yıl', '15'],
    ['Seb', '16'],
    ['Bec', '17'],
    ['mül', '12'],
  ];
  for (const [eingabe, nr] of faelle) {
    await feld.fill(eingabe);
    const nummern = await p.locator('.hero [data-demo-ergebnis] .treffer-nr').allTextContents();
    pruefe(`Mini-Suche „${eingabe}“ → ${nr}`, nummern.join() === nr, nummern.join());
  }
  await feld.fill('Mü');
  pruefe('Mini-Suche unter 3 Buchstaben zeigt keinen Treffer', (await p.locator('.hero [data-demo-ergebnis] .treffer').count()) === 0 && (await p.locator('.hero [data-leer]').isVisible()));
  await feld.fill('xyz');
  const kein = await p.locator('.hero .kein-treffer').textContent();
  pruefe('Mini-Suche ohne Treffer erklärt es', kein?.includes('Kein Paket für „xyz“'), kein);
  await feld.fill('');
  await p.locator('.hero [data-wert="Yıl"]').click();
  pruefe('Beispiel-Knopf „Yıl“ → 15', (await p.locator('.hero [data-demo-ergebnis] .treffer-nr').textContent()) === '15');
  if (BILDER) await p.locator('.hero .demo').screenshot({ path: bild('mobil-mini-suche.png') });
  const ereignisse = await p.evaluate(() => window.__ereignisse.map((e) => e.ereignis));
  pruefe('demo_used genau einmal gemeldet', ereignisse.filter((e) => e === 'demo_used').length === 1);
  await ctx.close();
}

// ── 3. Sticky-Leiste ───────────────────────────────────────────────────────────────────────────
{
  const ctx = await kontext();
  const p = await seite(ctx, '/');
  const an = () => p.evaluate(() => document.getElementById('download-leiste').classList.contains('is-an'));
  pruefe('Leiste aus, solange der Hero-Knopf sichtbar ist', !(await an()));
  await p.locator('#problem-titel').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  pruefe('Leiste an, sobald der Hero-Knopf weg ist', await an());
  const laden = await p.locator('#download-leiste .leiste-ios').isVisible();
  pruefe('Leiste zeigt auf dem iPhone „Laden / App Store“', laden);
  await p.locator('#preis [data-cta="preis"]').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  pruefe('Leiste aus, solange der Preis-Knopf sichtbar ist', !(await an()));
  await p.locator('#faq-titel').scrollIntoViewIfNeeded();
  await p.evaluate(() => scrollBy(0, 300));
  await p.waitForTimeout(400);
  pruefe('Leiste wieder an zwischen Preis und Schluss', await an());
  if (BILDER) await p.screenshot({ path: bild('mobil-sticky-leiste.png') });
  await p.locator('#download').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  pruefe('Leiste aus beim Schluss-CTA', !(await an()));
  // Fußzeile darf nicht von der Leiste verdeckt werden
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(300);
  const frei = await p.evaluate(() => {
    const imp = [...document.querySelectorAll('.fuss a')].find((a) => a.textContent === 'Impressum').getBoundingClientRect();
    const l = document.getElementById('download-leiste');
    const lr = l.getBoundingClientRect();
    return !l.classList.contains('is-an') || imp.bottom <= lr.top;
  });
  pruefe('Impressum im Footer bleibt sichtbar (nicht unter der Leiste)', frei);
  await ctx.close();
}

// ── 4. Plan B im Instagram-Browser ──────────────────────────────────────────────────────────────
{
  const ctx = await kontext({ ua: IPHONE_INSTAGRAM });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: LOKAL });
  const planBPfad = '/schlange/';
  const p = await seite(ctx, planBPfad + '?utm_source=instagram&utm_medium=story');
  pruefe('In-App-Browser erkannt (data-inapp)', (await p.evaluate(() => document.documentElement.dataset.inapp)) === '1');
  pruefe('Plan-B-Blatt anfangs zu', !(await p.locator('#plan-b').isVisible()));
  await p.locator('.hero a.knopf[data-store="ios"]').click();
  await p.waitForTimeout(1900);
  pruefe('Plan-B-Blatt erscheint nach 1,5 s, wenn der Store nicht aufgeht', await p.locator('#plan-b').isVisible());
  pruefe('Leiste tritt zurück, solange das Blatt offen ist', !(await p.evaluate(() => document.getElementById('download-leiste').classList.contains('is-an'))));
  if (BILDER) await p.screenshot({ path: bild('mobil-plan-b.png') });
  await p.locator('[data-kopieren]').click();
  await p.waitForTimeout(200);
  pruefe('„Link kopieren“ meldet „Kopiert ✓“', (await p.locator('[data-kopieren]').textContent()) === 'Kopiert ✓');
  const kopiert = await p.evaluate(() => navigator.clipboard.readText());
  pruefe('Kopierter Link führt auf diese Seite, mit Kampagne', kopiert.includes(BASIS_PFAD + planBPfad) && kopiert.includes('utm_source=instagram'), kopiert);
  const fokusImBlatt = await p.evaluate(() => document.getElementById('plan-b').contains(document.activeElement));
  pruefe('Fokus bleibt im Blatt', fokusImBlatt);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  pruefe('Escape schließt das Blatt', !(await p.locator('#plan-b').isVisible()));
  const ev = await p.evaluate(() => window.__ereignisse.map((e) => e.ereignis));
  pruefe('Ereignisse store_click, fallback_shown, fallback_copy', ['store_click', 'fallback_shown', 'fallback_copy'].every((e) => ev.includes(e)), ev.join(','));
  await ctx.close();

  const normal = await kontext({ ua: IPHONE });
  const q = await seite(normal, '/');
  await q.locator('.hero a.knopf[data-store="ios"]').click();
  await q.waitForTimeout(1900);
  pruefe('Ohne In-App-Browser kein Plan-B-Blatt', !(await q.locator('#plan-b').isVisible()));
  await normal.close();
}

// ── 5. Das Regal: 2× automatisch, dann Knopf, dann Schlusskarte ──────────────────────────────────
{
  const ctx = await kontext();
  const p = await seite(ctx, '/');
  const anzahl = () => p.locator('[data-regal-liste] > li').count();
  pruefe('Regal startet mit 6 Plätzen im HTML', (await anzahl()) === 6);
  await p.locator('[data-regal-mehr]').scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelectorAll('[data-regal-liste] > li').length >= 12, null, { timeout: 5000 });
  pruefe('1. automatisches Nachladen → 12', (await anzahl()) === 12);
  await p.locator('[data-regal-mehr]').scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelectorAll('[data-regal-liste] > li').length >= 18, null, { timeout: 5000 });
  pruefe('2. automatisches Nachladen → 18', (await anzahl()) === 18);
  await p.locator('[data-regal-mehr]').scrollIntoViewIfNeeded();
  await p.evaluate(() => scrollBy(0, 400));
  await p.waitForTimeout(1500);
  pruefe('Kein 3. automatisches Nachladen', (await anzahl()) === 18);
  pruefe('Knopf „Mehr aus dem Regal“ sichtbar', await p.locator('[data-regal-mehr]').isVisible());
  pruefe('Schlusskarte noch versteckt', !(await p.locator('[data-regal-ende]').isVisible()));
  await p.locator('[data-regal-mehr]').click();
  await p.waitForFunction(() => !document.querySelector('[data-regal-mehr]'), null, { timeout: 5000 });
  const n = await anzahl();
  pruefe('Knopf lädt den Rest', n > 18, String(n));
  pruefe('Danach Schlusskarte sichtbar, Knopf weg', (await p.locator('[data-regal-ende]').isVisible()) && (await p.locator('[data-regal-mehr]').count()) === 0);
  pruefe('Live-Meldung für Screenreader', /weitere Beiträge geladen/.test(await p.locator('[data-regal-live]').textContent()));
  const ids = await p.evaluate(() => [...document.querySelectorAll('[id]')].map((e) => e.id));
  pruefe('Keine doppelten IDs nach dem Nachladen', new Set(ids).size === ids.length);
  const ctaHref = await p.locator('[data-regal-liste] .karte-cta a[data-store="ios"]').last().getAttribute('href');
  pruefe('Nachgeladene CTA-Karten tragen die Kampagne', ctaHref.includes('ct=web'), ctaHref);
  // Footer erreichbar
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(300);
  pruefe('Footer mit Impressum am Ende erreichbar', await p.locator('.fuss a', { hasText: 'Impressum' }).isVisible());
  await ctx.close();
}

// ── 6. Reduzierte Bewegung ──────────────────────────────────────────────────────────────────────
{
  const ctx = await kontext({ bewegung: 'reduce' });
  const p = await seite(ctx, '/');
  pruefe('Keine Reveal-Klasse bei reduzierter Bewegung', !(await p.evaluate(() => document.documentElement.classList.contains('reveal'))));
  await durchscrollen(p, 700, 40);
  const unsichtbar = await p.evaluate(() => [...document.querySelectorAll('.drop')].filter((e) => getComputedStyle(e).opacity !== '1').length);
  pruefe('Alle Elemente sofort sichtbar', unsichtbar === 0, `${unsichtbar} unsichtbar`);
  const animationen = await p.evaluate(() => document.getAnimations().length);
  pruefe('Keine laufenden Animationen', animationen === 0, String(animationen));
  const gedreht = await p.evaluate(() => [...document.querySelectorAll('.schein')].filter((e) => getComputedStyle(e).transform !== 'none').length);
  pruefe('Paketberg ohne Drehung (ordentliches Raster)', gedreht === 0);
  await p.waitForTimeout(800);
  pruefe('Regal lädt nicht von selbst nach', (await p.locator('[data-regal-liste] > li').count()) === 6);
  await p.locator('[data-regal-mehr]').click();
  await p.waitForFunction(() => document.querySelectorAll('[data-regal-liste] > li').length > 6, null, { timeout: 5000 });
  pruefe('Regal lädt per Knopf', (await p.locator('[data-regal-liste] > li').count()) === 12);
  await ctx.close();
}

// ── 7. Reel-Landepfade und Kampagnen (nur für die Startseite) ─────────────────────────────────────
{
  const reels = [
    ['/schlange/', 'Die Schlange wird kürzer.', 'schlange'],
    ['/paketberg/', 'Aus dem Paketberg wird ein Regal mit Nummern.', 'paketberg'],
    ['/preis/', '1,99 € im Monat. Keine 7 Cent am Tag.', 'preis'],
  ];
  const ctx = await kontext();
  for (const [pfad, h1, ct] of reels) {
    const p = await seite(ctx, pfad);
    const text = (await p.locator('h1').textContent()).trim();
    pruefe(`${pfad} zeigt eigenen Hero`, text === h1, text);
    pruefe(`${pfad} Title nach Muster`, (await p.title()) === `${h1} – Paketshop Manager`);
    const href = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    pruefe(`${pfad} App-Store-Link mit ct=${ct}`, href.includes(`ct=${ct}&`), href);
    const kan = await p.locator('link[rel=canonical]').getAttribute('href');
    pruefe(`${pfad} canonical zeigt auf /`, kan.endsWith(BASIS_PFAD + '/'), kan);
    const og = await p.locator('meta[property="og:image"]').getAttribute('content');
    pruefe(`${pfad} eigenes OG-Bild`, og.endsWith(`/og/${ct}.jpg`), og);
    if (BILDER) {
      await p.waitForTimeout(1200);
      await p.screenshot({ path: bild(`mobil-reel-${ct}.png`) });
    }
    await p.close();
  }
  const faelle = [
    ['/schlange/?utm_source=instagram&utm_medium=story', 'schlange-ig', 'utm_campaign%3Dschlange', 'utm_source%3Dinstagram'],
    ['/paketberg/?utm_source=instagram&utm_medium=paid', 'paketberg-ig-paid', 'utm_campaign%3Dpaketberg', 'utm_medium%3Dpaid'],
    ['/?utm_source=instagram&utm_medium=bio', 'bio-ig', 'utm_campaign%3Dbio', 'utm_source%3Dinstagram'],
    ['/?utm_source=tiktok&utm_medium=bio', 'bio-tt', 'utm_campaign%3Dbio', 'utm_source%3Dtiktok'],
    ['/', 'web', 'utm_campaign%3Dweb', 'utm_source%3Dwebsite'],
  ];
  for (const [pfad, ct, k1, k2] of faelle) {
    const p = await seite(ctx, pfad);
    const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
    const adresse = await p.evaluate(() => location.search);
    pruefe(`${pfad} → ct=${ct}, Play-Referrer passt, Adresszeile sauber`, ios.includes(`ct=${ct}&`) && play.includes(k1) && play.includes(k2) && adresse === '', `${ios.split('?')[1]} | ${adresse}`);
    await p.close();
  }
  await ctx.close();
}

// ── 7b. QR-Weiche ──────────────────────────────────────────────────────────────────────────────
{
  const ctx = await kontext({ ua: IPHONE });
  const p = await ctx.newPage();
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/qr/?os=android&c=web', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/qr/?os=android → Google Play mit Kampagne web', storeAnfragen.some((u) => u.includes('play.google.com') && u.includes('utm_campaign%3Dweb') && u.includes('utm_medium%3Dqr')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/qr/', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/qr/ auf dem iPhone → App Store mit ct=flyer-qr', storeAnfragen.some((u) => u.includes('apps.apple.com') && u.includes('ct=flyer-qr')), storeAnfragen.join(' '));
  await ctx.close();
}

// ── 8. Geräteerkennung ──────────────────────────────────────────────────────────────────────────
{
  const a = await kontext({ ua: ANDROID });
  const p = await seite(a, '/');
  pruefe('Android: Google-Play-Knopf sichtbar', await p.locator('.hero a.knopf[data-store="android"]').isVisible());
  pruefe('Android: App-Store-Knopf versteckt', !(await p.locator('.hero a.knopf[data-store="ios"]').isVisible()));
  pruefe('Android: Zweitlink „iPhone? Hier zum App Store.“', await p.locator('.hero .cta-alt-ios').isVisible());
  if (BILDER) {
    await p.waitForTimeout(1200);
    await p.screenshot({ path: bild('mobil-android-erster-bildschirm.png') });
  }
  await a.close();
  const d = await kontext({ ua: null, breite: 1440, hoehe: 900 });
  const q = await seite(d, '/');
  pruefe('Desktop: beide Store-Knöpfe gleichwertig', (await q.locator('.hero a.knopf[data-store="ios"]').isVisible()) && (await q.locator('.hero a.knopf[data-store="android"]').isVisible()));
  pruefe('Desktop: Knopf „App laden“ im Kopf', await q.locator('.kopf-laden').isVisible());
  await q.locator('#download').scrollIntoViewIfNeeded();
  pruefe('Desktop: QR-Codes im Schluss-CTA', await q.locator('.qr').isVisible());
  if (BILDER) {
    await q.evaluate(() => scrollTo(0, 0));
    await q.waitForTimeout(1600);
    await q.screenshot({ path: bild('desktop-erster-bildschirm.png') });
  }
  await d.close();
  // Ohne JavaScript: beide Knöpfe, nichts versteckt
  const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, userAgent: IPHONE });
  await nojs.route('**/*', (r) => (r.request().url().startsWith(LOKAL) ? r.continue() : r.abort()));
  const n = await nojs.newPage();
  await n.goto(BASIS + '/', { waitUntil: 'networkidle' });
  pruefe('Ohne JS: beide Store-Knöpfe sichtbar', (await n.locator('.hero a.knopf[data-store="ios"]').isVisible()) && (await n.locator('.hero a.knopf[data-store="android"]').isVisible()));
  pruefe('Ohne JS: Regal-Link führt auf /regal/2/', (await n.locator('[data-regal-mehr]').getAttribute('href')) === BASIS_PFAD + '/regal/2/');
  pruefe('Ohne JS: Problem-Karten sichtbar', (await n.locator('.schein').first().evaluate((e) => getComputedStyle(e).opacity)) === '1');
  await nojs.close();
}

// ── 9. Screenshots: Startseite (erster Bildschirm + ganze Seite), Teal-Slides, weitere Seiten ──────
if (BILDER) {
  const ctx = await kontext();
  const p = await seite(ctx, '/');
  await p.waitForTimeout(1200); // Einstiegs-Animation von Handy und Sticker abwarten
  await p.screenshot({ path: bild('mobil-erster-bildschirm.png') });
  await durchscrollen(p);
  await p.waitForTimeout(800);
  // Nahaufnahmen der Teal-Slides ohne die festen Leisten davor
  await p.addStyleTag({ content: '.leiste,.story-leiste{visibility:hidden!important}', });
  for (const [sel, name] of [
    ['#problem', 'mobil-slide-teal-problem.png'],
    ['#preis', 'mobil-slide-teal-preis.png'],
  ]) {
    await p.locator(sel).scrollIntoViewIfNeeded();
    await p.waitForTimeout(700);
    await p.locator(sel).screenshot({ path: bild(name) });
  }
  await p.evaluate(() => document.querySelector('style:last-of-type')?.remove());
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(500);
  await p.screenshot({ path: bild('mobil-start-voll.jpg'), fullPage: true, type: 'jpeg', quality: 72 });
  for (const [pfad, name] of [
    ['/regal/2/', 'mobil-regal-2.png'],
    ['/gibt-es-nicht/', 'mobil-404.png'],
  ]) {
    const r = await seite(ctx, pfad);
    await r.waitForTimeout(900);
    await r.screenshot({ path: bild(name) });
    await r.close();
  }
  await ctx.close();
  const d = await kontext({ ua: null, breite: 390, hoehe: 844 });
  const q = await seite(d, '/qr/');
  await q.screenshot({ path: bild('mobil-qr.png') });
  await d.close();
}

// ── 9b. Kein seitliches Überlaufen (Handy 360 und 390 px, vor und nach dem Durchscrollen) ─────────
for (const breite of [360, 390]) {
  // Desktop-Kennung, damit die QR-Weiche nicht in den Store springt; Breite und Touch wie ein Handy.
  const ctx = await kontext({ ua: null, breite });
  for (const pfad of SEITEN) {
    const p = await seite(ctx, pfad);
    const breiter = async () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const vorher = await breiter();
    await durchscrollen(p, 600, 40);
    const nachher = await breiter();
    pruefe(`${pfad} nicht breiter als das Handy (${breite} px)`, vorher <= 0 && nachher <= 0 && (await p.evaluate(() => innerWidth)) === breite, `${vorher}/${nachher} px zu breit`);
    await p.close();
  }
  await ctx.close();
}

// ── 10. Barrierefreiheit: axe-core (WCAG 2.2 A/AA inkl. Kontrast) in mehreren Zuständen + Fokusrahmen ──
{
  const regeln = { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } };
  const pruefAxe = async (p, zustand) => {
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(async (o) => {
      const e = await window.axe.run(document, o);
      return e.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    }, regeln);
    pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${zustand}`, r.length === 0, r.join(' ; '));
  };
  for (const [breite, hoehe, ua, name] of [
    [390, 844, IPHONE, 'mobil'],
    [1440, 900, null, 'desktop'],
  ]) {
    const ctx = await kontext({ ua, breite, hoehe });
    const p = await seite(ctx, '/');
    await durchscrollen(p, 700, 60);
    await p.waitForTimeout(900);
    await pruefAxe(p, `${name}, ganze Seite`);
    await p.evaluate(() => scrollTo(0, 0));
    const feld = p.locator('.hero [data-demo] input');
    await feld.fill('Bec');
    await p.waitForTimeout(500);
    await pruefAxe(p, `${name}, Suchtreffer`);
    await feld.fill('xyz');
    await p.waitForTimeout(300);
    await pruefAxe(p, `${name}, kein Treffer`);
    // Fokusrahmen: Kontrast zur Fläche dahinter mindestens 3:1
    const fokus = await p.evaluate(() => {
      const lum = (c) => {
        const m = c.match(/[\d.]+/g).map(Number);
        const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
      };
      const flaeche = (el) => {
        for (let e = el.parentElement; e; e = e.parentElement) {
          const b = getComputedStyle(e).backgroundColor;
          const m = b.match(/[\d.]+/g);
          if (m && (m.length < 4 || +m[3] > 0.5)) return b;
        }
        return getComputedStyle(document.documentElement).backgroundColor || 'rgb(255,255,255)';
      };
      const ziele = ['.hero a.knopf', '.hero [data-demo] input', '.hero [data-wert]', '.faq summary', '.fuss a', '#preis a.knopf'];
      return ziele.map((sel) => {
        const el = [...document.querySelectorAll(sel)].find((x) => x.offsetParent !== null);
        if (!el) return `${sel}: fehlt`;
        el.focus({ focusVisible: true });
        const cs = getComputedStyle(el);
        // Fokus zählt als Rahmen (outline), als Schatten-Ring oder als Randfarbe (Eingabefelder).
        const schatten = cs.boxShadow !== 'none' ? cs.boxShadow.match(/rgba?\([^)]+\)/)?.[0] : null;
        const ring =
          cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2
            ? cs.outlineColor
            : el.tagName === 'INPUT'
              ? schatten || cs.borderColor
              : null;
        const hinter = flaeche(el);
        if (!ring) return `${sel}: kein Fokusrahmen`;
        const [a, b] = [lum(ring), lum(hinter)].sort((x, y) => y - x);
        const k = (a + 0.05) / (b + 0.05);
        return k >= 3 ? null : `${sel}: ${k.toFixed(2)}:1 (${ring} auf ${hinter})`;
      }).filter(Boolean);
    });
    pruefe(`Fokusrahmen mit mindestens 3:1 (${name})`, fokus.length === 0, fokus.join(' ; '));
    await ctx.close();
  }
  // Jede weitere Seite einmal ganz (Handy, nach dem Durchscrollen)
  const alle = await kontext({ ua: null, breite: 390, hoehe: 844 });
  for (const pfad of SEITEN.filter((x) => x !== '/')) {
    const p = await seite(alle, pfad);
    await durchscrollen(p, 700, 60);
    await p.waitForTimeout(700);
    await pruefAxe(p, `${pfad}, ganze Seite`);
    await p.close();
  }
  await alle.close();
  const ig = await kontext({ ua: IPHONE_INSTAGRAM });
  const p = await seite(ig, '/');
  await p.locator('.hero a.knopf[data-store="ios"]').click();
  await p.waitForTimeout(1900);
  await pruefAxe(p, 'Plan-B-Blatt offen');
  await ig.close();
}

pruefe('Keine JavaScript-Fehler in der Konsole', fehlerKonsole.length === 0, fehlerKonsole.slice(0, 3).join(' | '));
await browser.close();
const fehl = ergebnisse.filter((e) => !e.ok);
console.log(`\n${ergebnisse.length - fehl.length}/${ergebnisse.length} Prüfungen bestanden.`);
process.exit(fehl.length ? 1 : 0);
