// Ende-zu-Ende-Prüfung gegen den lokal gebauten Stand (astro preview).
// Kontaktiert nichts außer dem lokalen Server: Store-, psm.regurk.ie- und alle anderen Anfragen werden abgefangen.
//
//   SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npm run build
//   SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npx astro preview --port 4321
//   npm run pruefen            (optional: PRUEF_URL=http://127.0.0.1:4321/paketshopmanager-site  BILDER=1)
//
// BILDER=1 legt Screenshots in docs/screenshots/ ab (Sprachen in docs/screenshots/sprachen/).
// Alle Abschnitte laufen für Deutsch, Englisch, Türkisch, Arabisch (rechts-nach-links), Russisch, Armenisch und
// Vietnamesisch.
// Kontaktformular (AGENTS.md, Rezept 14): Die Prüfung liest KONTAKT.aktiv aus src/config/site.ts. Steht er auf false,
// wird ein Build mit KONTAKT_VORSCHAU=1 auch mit KONTAKT_VORSCHAU=1 geprüft (KONTAKT_VORSCHAU=1 npm run pruefen); sonst
// erwartet die Prüfung den Schalter aus (kein /kontakt/, keine Slide, keine Links, kein Turnstile).
import { chromium } from 'playwright';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { TABU } from '../src/integrations/inhalt-pruefung.mjs';

const BASIS = (process.env.PRUEF_URL || 'http://127.0.0.1:4321/paketshopmanager-site').replace(/\/$/, '');
const LOKAL = new URL(BASIS).origin;
const BASIS_PFAD = new URL(BASIS).pathname;
const BILDER = process.env.BILDER === '1';
const bildOrdner = resolve(import.meta.dirname, '../docs/screenshots');
const bild = (name) => join(bildOrdner, name);
const SPRACHEN = ['de', 'en', 'tr', 'ar', 'ru', 'hy', 'vi'];
const vor = (l) => (l === 'de' ? '' : '/' + l);
/** Sprache eines Pfads ohne Basis-Pfad: '/hy/regal/2/' → 'hy', '/schlange/' → 'de'. */
const PRAEFIX_MUSTER = new RegExp(`^\\/(${SPRACHEN.filter((l) => l !== 'de').join('|')})\\/`);
const spracheVon = (pfad) => pfad.match(PRAEFIX_MUSTER)?.[1] || 'de';
/** Armenische Buchstaben (ohne Satzzeichen); Zeichen, die die armenische Untermenge der Schrift enthält (wie in
 *  scripts/schrift-hy.py), und alles, was armenischer Text nicht enthalten darf (lateinisches ? !, höfliche Anrede). */
const ARMENISCH = /[Ա-Ֆա-և]/u;
const IN_HY_SCHRIFT = /[ -~ -ÿı‐–—‘-‚“-„•․…€−Ա-֏]/u;
const HY_FRAGE_AUSRUF = /[?!]/u;
const HY_HOEFLICH = /(?<![Ա-և])(?:դուք|ձեր[ըն]?|ձեզ[ա-և]*|եք|չեք)(?![Ա-և])/iu;
/** Texte, die trotz der beiden Muster erlaubt sind (heute keine). */
const HY_ERLAUBT = [];
/** Vietnamesisch: Texte mit vietnamesischen Buchstaben (ă đ ơ ư, Tonzeichen) und was darin nicht vorkommen darf: andere
 *  Anrede als „bạn“ (wie die Build-Regel in src/integrations/inhalt-pruefung.mjs). Dazu muss jeder Text NFC sein. */
const VIETNAMESISCH = /[ăâđêôơưĂÂĐÊÔƠƯ\u1EA0-\u1EF9àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/u;
const VI_ANREDE = /(?<!\p{L})(?:quý khách|quý vị|anh\s*(?:\/|,|hoặc|và)?\s*chị|chị|ông\s*(?:\/|,|hoặc|và)?\s*bà|ông|bà|các bạn|ngài)(?!\p{L})/iu;
/** Kontaktformular an? Wie der Build: Schalter KONTAKT.aktiv in src/config/site.ts oder KONTAKT_VORSCHAU=1 (dann beim
 *  Bauen und hier). */
const KONTAKT_IM_CODE = /aktiv:\s*\(true as boolean\)/.test(readFileSync(resolve(import.meta.dirname, '../src/config/site.ts'), 'utf8'));
const KONTAKT = KONTAKT_IM_CODE || /^(1|true|yes|ja)$/i.test((process.env.KONTAKT_VORSCHAU || '').trim());
/** Alle Seitentypen: Startseite, Reel-Landepfade, Regal-Seite, QR-Weiche, 404 (und das Kontaktformular, wenn an). */
const SEITEN_DE = ['/', '/schlange/', '/paketberg/', '/preis/', '/regal/2/', '/qr/', '/gibt-es-nicht/', ...(KONTAKT ? ['/kontakt/'] : [])];
/** Turnstile (Cloudflare): darf nur auf /kontakt/ vorkommen. */
const TURNSTILE = 'challenges.cloudflare.com/turnstile';
const SEITEN = SPRACHEN.flatMap((l) => SEITEN_DE.map((x) => vor(l) + x));
/** Rechtstexte: Deutsch, Englisch und das eine zweisprachige Impressum. */
const RECHT_SEITEN = ['/datenschutz/', '/agb/', '/support/', '/impressum/', '/en/privacy/', '/en/terms/', '/en/support/'];
// Oberflächentexte und Reel-Texte als Erwartung (Node lädt die TypeScript-Wörterbücher direkt).
const T = {
  de: (await import('../src/i18n/de.ts')).de,
  en: (await import('../src/i18n/en.ts')).en,
  tr: (await import('../src/i18n/tr.ts')).tr,
  ar: (await import('../src/i18n/ar.ts')).ar,
  ru: (await import('../src/i18n/ru.ts')).ru,
  hy: (await import('../src/i18n/hy.ts')).hy,
  vi: (await import('../src/i18n/vi.ts')).vi,
};
const inhalt = resolve(import.meta.dirname, '../src/content');
const feld = (text, name) => text.match(new RegExp(`^${name}:\\s*"?(.+?)"?\\s*$`, 'm'))?.[1];
const REELS = readdirSync(join(inhalt, 'reels/de')).map((ordner) => {
  const de = readFileSync(join(inhalt, 'reels/de', ordner, 'index.md'), 'utf8');
  const h1 = { de: feld(de, 'h1') };
  const alt = { de: feld(de, 'alt') };
  const transcript = { de: feld(de, 'transcript') };
  for (const l of SPRACHEN.filter((x) => x !== 'de')) {
    const datei = join(inhalt, 'reels', l, `${ordner}.md`);
    if (!existsSync(datei)) continue;
    const text = readFileSync(datei, 'utf8');
    h1[l] = feld(text, 'h1');
    alt[l] = feld(text, 'alt');
    transcript[l] = feld(text, 'transcript');
  }
  const imFeed = feld(de, 'in_feed') !== 'false' && feld(de, 'draft') !== 'true' && !!feld(de, 'video');
  return { ordner, ct: feld(de, 'ct'), h1, alt, transcript, datum: feld(de, 'date'), video: !!feld(de, 'video'), imFeed };
});
/** Die Regal-Einträge aus den deutschen Ordnern: Datum, Entwurf und Titel je Sprache. */
const REGAL = readdirSync(join(inhalt, 'regal/de')).map((ordner) => {
  const de = readFileSync(join(inhalt, 'regal/de', ordner, 'index.md'), 'utf8');
  const titel = { de: feld(de, 'title') };
  for (const l of SPRACHEN.filter((x) => x !== 'de')) {
    const datei = join(inhalt, 'regal', l, `${ordner}.md`);
    if (existsSync(datei)) titel[l] = feld(readFileSync(datei, 'utf8'), 'title');
  }
  const entwurf = /^draft:\s*true\b/m.test(de);
  return { ordner, datum: de.match(/^date:\s*(\d{4}-\d{2}-\d{2})/m)?.[1], titel, entwurf, imFeed: !entwurf && !feld(de, 'slot') };
});
/** Stand des Inhalts, wie ihn die Seite zeigen muss: das neueste veröffentlichte Element des Regals (samt Reels). */
const STAND = [...REGAL, ...REELS].filter((x) => x.imFeed).map((x) => x.datum).sort().at(-1);
if (BILDER) mkdirSync(join(bildOrdner, 'sprachen'), { recursive: true });
const AXE = readFileSync(resolve(import.meta.dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.24.77';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36';
const GOOGLEBOT =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const ergebnisse = [];
const storeAnfragen = [];
const fehlerKonsole = [];
let PRAEFIX = ''; // z. B. „[ar] “ in Schleifen über Sprachen
function pruefe(name, ok, info = '') {
  name = PRAEFIX + name;
  ergebnisse.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'OK  ' : 'FEHL'}  ${name}${info ? '  (' + info + ')' : ''}`);
}

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());

// sprachen: Sprachwünsche des Browsers (navigator.languages); gespeichert: Wert für localStorage „psm-sprache“
// (undefined = nicht anfassen). Standard ist ein deutscher Browser, damit nichts weiterleitet.
async function kontext({ ua = IPHONE, breite = 390, hoehe = 844, bewegung = 'no-preference', sprachen = ['de-DE', 'de'], gespeichert, js = true } = {}) {
  const mobil = breite < 600;
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    userAgent: ua ?? undefined, // null = Standard-Kennung des Browsers (Desktop, „HeadlessChrome“ – gilt als Crawler)
    isMobile: mobil,
    hasTouch: mobil,
    reducedMotion: bewegung,
    locale: sprachen[0],
    javaScriptEnabled: js,
  });
  await ctx.addInitScript(
    ({ sprachen, gespeichert }) => {
      Object.defineProperty(Navigator.prototype, 'languages', { get: () => sprachen, configurable: true });
      Object.defineProperty(Navigator.prototype, 'language', { get: () => sprachen[0], configurable: true });
      if (gespeichert !== undefined) {
        try {
          if (gespeichert === null) localStorage.removeItem('psm-sprache');
          else localStorage.setItem('psm-sprache', gespeichert);
        } catch {}
      }
    },
    { sprachen, gespeichert },
  );
  // Alles außer dem lokalen Server blockieren. Store-Navigationen bekommen 204 (Seite bleibt stehen,
  // genau wie ein blockierter Link im Instagram-Browser).
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith(LOKAL) || u.startsWith('data:') || u.startsWith('file:')) return r.continue();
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
    const erwartet404 = pfad.includes('/gibt-es-nicht/') && /status of 404/.test(m.text());
    // Auf /kontakt/ antwortet die Attrappe des Workers absichtlich mit Fehlern (Abschnitt 7f).
    const erwartetKontakt = pfad.endsWith('/kontakt/') && /status of (400|403|429|502)/.test(m.text());
    if (m.type() === 'error' && !erwartet404 && !erwartetKontakt && !/ERR_FAILED|ERR_BLOCKED|ERR_ABORTED|net::/.test(m.text())) fehlerKonsole.push(`${pfad}: ${m.text()}`);
  });
  await gehe(p, pfad);
  return p;
}

/** goto, das eine Weiterleitung im Kopf-Script (Sprachwahl, 404 der Sprache) abwartet. */
async function gehe(p, pfad, warten = 'networkidle') {
  try {
    await p.goto(BASIS + pfad, { waitUntil: warten });
  } catch (e) {
    if (!/interrupted by another navigation|ERR_ABORTED/.test(String(e))) throw e;
  }
  // Eine Weiterleitung des Kopf-Scripts kann nach dem ersten load kommen.
  await p.waitForTimeout(150);
  await p.waitForLoadState(warten);
}
const pfadVon = (p) => new URL(p.url()).pathname.replace(BASIS_PFAD, '') || '/';
/** Für Ganzseiten-Screenshots: Slides mit content-visibility: auto zählen beim Aufnehmen über den Bildschirm
 *  hinaus nicht als sichtbar und blieben leer. Nur für das Bild alles setzen lassen (Besucher scrollen ja). */
const ganzeSeiteSichtbar = (p) => p.addStyleTag({ content: 'main > section, .steckbrief { content-visibility: visible !important; }' });

async function durchscrollen(p, schritt = 450, pause = 110) {
  let y = 0;
  for (;;) {
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    if (y > h) break;
    // instant: Mit scroll-behavior: smooth wartet jeder Schritt sonst auf die Animation (16× langsamer).
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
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
  const offen = SPRACHEN.flatMap((l) => ['/', '/schlange/', '/paketberg/', '/preis/', '/qr/'].map((x) => BASIS + vor(l) + x));
  const jeSprache = Object.fromEntries(SPRACHEN.map((l) => [l, 0]));
  const sprachFehler = [];
  const kontaktFehler = [];
  const formularFehler = [];
  /** Je Seite: steht das Formular darauf, steht der Turnstile-Code im HTML, welche Scripts lädt sie. */
  const seitenFormular = [];
  const hyFehler = [];
  let hyTexte = 0;
  let hySeiten = 0;
  const viFehler = [];
  let viTexte = 0;
  let viSeiten = 0;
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
        dir: document.documentElement.dir,
        kanonisch: document.querySelector('link[rel=canonical]')?.href || '',
        hreflang: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang).sort().join(','),
        ogLocale: document.querySelector('meta[property="og:locale"]')?.content || '',
        fussRecht: [...document.querySelectorAll('.fuss-links a')].slice(0, 4).map((a) => a.href),
        mailtos: [...document.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href')),
        fussMail: document.querySelector('.fuss-links a[href^="mailto:"]')?.getAttribute('href') || '',
        alteAdresse: document.documentElement.outerHTML.includes('psm@regurk.ie'),
        // Kontaktformular: Links auf /kontakt/, Link im Footer, Turnstile im HTML (das Script selbst lädt erst bei Benutzung)
        kontaktLinks: [...document.querySelectorAll('a[href]')].map((a) => new URL(a.href).pathname).filter((x) => /\/kontakt\/$/.test(x)),
        fussKontakt: document.querySelector('.fuss-links a[data-kontakt-link]')?.getAttribute('href') || '',
        turnstile: document.documentElement.outerHTML.includes('challenges.cloudflare.com/turnstile'),
        formular: !!document.querySelector('[data-kontakt-form]'),
        scripts: [...document.querySelectorAll('script[src]')].map((x) => abs(x.getAttribute('src'))),
        // Alle Texte der Seite, die ein Mensch liest oder hört: Textknoten, Titel, Meta-Beschreibungen, Alt- und
        // ARIA-Texte, Platzhalter und die Texte, die das Script aus data-*-Attributen einsetzt.
        texte: [
          document.title,
          ...[...document.querySelectorAll('meta[name=description], meta[property^="og:"]')].map((m) => m.content),
          ...(() => {
            const raus = [];
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('script, style')) raus.push(n.textContent);
            return raus;
          })(),
          ...[...document.querySelectorAll('*')].flatMap((e) =>
            [...e.attributes].filter((a) => /^(alt|title|aria-label|placeholder|data-.*)$/.test(a.name)).map((a) => a.value),
          ),
        ],
      };
    });
    const pfad = u.replace(BASIS, '') || '/';
    const sprache = spracheVon(pfad);
    const istRecht = RECHT_SEITEN.includes(pfad);
    if (!istRecht) jeSprache[sprache]++;
    pruefe(`  noindex auf ${pfad}`, daten.robots === 'noindex, nofollow');
    pruefe(`  genau eine h1 auf ${pfad}`, daten.h1 === 1, String(daten.h1));
    // Armenisch: kein lateinisches „?“/„!“ in armenischem Text, keine höfliche Anrede (die Seite duzt).
    if (sprache === 'hy') {
      hySeiten++;
      for (const text of daten.texte.filter((x) => ARMENISCH.test(x) && !HY_ERLAUBT.includes(x.trim()))) {
        hyTexte++;
        const m = text.match(HY_FRAGE_AUSRUF) || text.match(HY_HOEFLICH);
        if (m) hyFehler.push(`${pfad}: „${m[0]}“ in „${text.trim().slice(0, 60)}“`);
      }
    }
    // Vietnamesisch: immer „bạn“, alle Texte in NFC (sonst fehlen der Überschriften-Schrift die kombinierenden Akzente).
    if (sprache === 'vi') {
      viSeiten++;
      for (const text of daten.texte.filter((x) => VIETNAMESISCH.test(x))) {
        viTexte++;
        const m = text.match(VI_ANREDE);
        if (m) viFehler.push(`${pfad}: „${m[0]}“ in „${text.trim().slice(0, 60)}“`);
        if (text !== text.normalize('NFC')) viFehler.push(`${pfad}: nicht NFC: „${text.trim().slice(0, 60)}“`);
      }
    }
    // Sprache, Richtung, canonical und hreflang je Seite
    const kanSprache = spracheVon(new URL(daten.kanonisch).pathname.replace(BASIS_PFAD, ''));
    if (daten.lang !== sprache) sprachFehler.push(`${pfad}: lang=${daten.lang}`);
    if (daten.dir !== (sprache === 'ar' ? 'rtl' : 'ltr')) sprachFehler.push(`${pfad}: dir=${daten.dir}`);
    if (kanSprache !== sprache) sprachFehler.push(`${pfad}: canonical ${daten.kanonisch}`);
    // Rechtstexte gibt es nur auf Deutsch und Englisch, das Impressum nur einmal (zweisprachig, ohne hreflang).
    const hreflangSoll = pfad === '/impressum/' ? '' : istRecht ? 'de,en,x-default' : [...SPRACHEN, 'x-default'].sort().join(',');
    if (daten.hreflang !== hreflangSoll) sprachFehler.push(`${pfad}: hreflang ${daten.hreflang}`);
    // Rechtslinks im Footer: deutsche Seiten → deutsche Fassungen, alle anderen → englische
    const soll = sprache === 'de' ? ['/impressum/', '/datenschutz/', '/agb/', '/support/'] : ['/impressum/', '/en/privacy/', '/en/terms/', '/en/support/'];
    const ist = daten.fussRecht.map((h) => new URL(h).pathname.replace(BASIS_PFAD, ''));
    if (ist.join() !== soll.join()) sprachFehler.push(`${pfad}: Footer-Rechtslinks ${ist.join(' ')}`);
    // Kontakt: Footer überall hallo@ (allgemein); support@ nur für technische Hilfe; die alte Adresse nirgends mehr.
    if (daten.fussMail !== 'mailto:hallo@paketshopmanager.app') kontaktFehler.push(`${pfad}: Footer ${daten.fussMail}`);
    if (daten.alteAdresse) kontaktFehler.push(`${pfad}: alte Adresse psm@regurk.ie`);
    // Kontaktformular: aus = kein Link auf /kontakt/; an = im Footer jeder Seite, in der Sprache der Seite
    // (auf englischen Rechtsseiten Englisch, auf deutschen Deutsch).
    seitenFormular.push({ pfad, formular: daten.formular, html: daten.turnstile, scripts: daten.scripts.map((x) => x.replace(/^https:\/\/regurk918\.github\.io/, LOKAL)) });
    if (!KONTAKT && daten.kontaktLinks.length) formularFehler.push(`${pfad}: Link auf ${daten.kontaktLinks[0]}`);
    if (KONTAKT && new URL(daten.fussKontakt || '/', LOKAL).pathname.replace(BASIS_PFAD, '') !== vor(pfad === '/impressum/' ? 'de' : sprache) + '/kontakt/') {
      formularFehler.push(`${pfad}: Footer-Kontaktlink „${daten.fussKontakt}“`);
    }
    if (!daten.ogLocale.startsWith(sprache)) sprachFehler.push(`${pfad}: og:locale ${daten.ogLocale}`);
    for (const l of daten.links) {
      const ohneAnker = l.split('#')[0];
      if (ohneAnker.startsWith(LOKAL + BASIS_PFAD) && !ohneAnker.includes('/_astro/')) {
        if (!gesehen.has(ohneAnker)) offen.push(ohneAnker);
      } else if (!ohneAnker.startsWith(LOKAL)) {
        extern.add(ohneAnker);
        // Deutsch: deutscher Store und deutsche Rechtstexte; sonst neutraler Store und englische Rechtstexte.
        const de = sprache === 'de';
        if (/apps\.apple\.com/.test(ohneAnker) && /apps\.apple\.com\/de\//.test(ohneAnker) !== de) sprachFehler.push(`${pfad}: ${ohneAnker}`);
        if (/play\.google\.com/.test(ohneAnker) && !ohneAnker.includes(`&hl=${sprache}&`)) sprachFehler.push(`${pfad}: ${ohneAnker}`);

      } else pruefe(`  Link ohne Basis-Pfad: ${l}`, false);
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
  // Formular auf /kontakt/ und als Slide 10 der Startseite und der Reel-Landepfade, in jeder Sprache. Der Code, der
  // Turnstile nachlädt, steht nur auf Seiten mit Formular (im HTML oder in einem ihrer Scripts); geladen wird das
  // Turnstile-Script erst bei Benutzung (Abschnitt 7f misst das an jeder Formular-Seite).
  const jsMitTurnstile = new Set();
  for (const r of [...ressourcen].filter((x) => x.startsWith(LOKAL) && x.endsWith('.js'))) {
    if ((await (await fetch(r)).text()).includes(TURNSTILE)) jsMitTurnstile.add(r);
  }
  const sollFormular = KONTAKT ? SPRACHEN.flatMap((l) => ['/', '/schlange/', '/paketberg/', '/preis/', '/kontakt/'].map((x) => vor(l) + x)) : [];
  const mitFormular = seitenFormular.filter((x) => x.formular).map((x) => x.pfad);
  pruefe(
    KONTAKT
      ? `Kontaktformular auf genau ${sollFormular.length} Seiten: /kontakt/, Startseite und Reel-Landepfade in jeder Sprache`
      : 'Schalter aus: Kontaktformular auf keiner Seite',
    mitFormular.sort().join() === sollFormular.sort().join(),
    mitFormular.join(' '),
  );
  const turnstileFalsch = seitenFormular.filter((x) => (x.html || x.scripts.some((s) => jsMitTurnstile.has(s))) !== x.formular).map((x) => x.pfad);
  pruefe(
    KONTAKT
      ? 'Turnstile-Code nur auf Seiten mit Kontaktformular (im HTML oder in ihren Scripts), auf allen anderen nicht'
      : 'Schalter aus: Turnstile auf keiner Seite und in keinem Script',
    turnstileFalsch.length === 0 && (KONTAKT || jsMitTurnstile.size === 0),
    turnstileFalsch.slice(0, 6).join(' '),
  );
  pruefe(
    KONTAKT
      ? `Kontaktformular: Footer jeder Seite verlinkt /kontakt/ in ihrer Sprache (${gesehen.size} Seiten)`
      : `Schalter aus: kein Link auf /kontakt/ (${gesehen.size} Seiten)`,
    formularFehler.length === 0,
    formularFehler.slice(0, 4).join(' ; '),
  );
  pruefe(`lang, dir, canonical, hreflang (${SPRACHEN.length} + x-default), og:locale, Store- und Rechtslinks passen zur Sprache (${gesehen.size} Seiten)`, sprachFehler.length === 0, sprachFehler.slice(0, 4).join(' ; '));
  pruefe(
    `Armenisch: kein lateinisches „?“ oder „!“ in armenischem Text, keine höfliche Anrede դուք/Ձեր/ձեզ/եք (${hySeiten} Seiten, ${hyTexte} Texte samt Alt-, ARIA- und Meta-Texten)`,
    hySeiten >= 8 && hyTexte > 100 && hyFehler.length === 0,
    hyFehler.slice(0, 4).join(' ; '),
  );
  pruefe(
    `Vietnamesisch: immer „bạn“ (kein quý khách, anh/chị, ông/bà, các bạn), alles in NFC (${viSeiten} Seiten, ${viTexte} Texte samt Alt-, ARIA- und Meta-Texten)`,
    viSeiten >= 8 && viTexte > 100 && viFehler.length === 0,
    viFehler.slice(0, 4).join(' ; '),
  );
  pruefe(`Jede Sprache gleich viele Seiten (${Object.entries(jeSprache).map(([l, n]) => l + ' ' + n).join(', ')})`, new Set(Object.values(jeSprache)).size === 1);
  pruefe(
    'Footer überall hallo@paketshopmanager.app; psm@regurk.ie auf keiner Seite (auch nicht in den Rechtstexten)',
    kontaktFehler.length === 0,
    kontaktFehler.slice(0, 4).join(' ; '),
  );
  const rechtGefunden = RECHT_SEITEN.filter((x) => gesehen.has(BASIS + x));
  pruefe(`Alle ${RECHT_SEITEN.length} Rechtsseiten über Links erreichbar`, rechtGefunden.length === RECHT_SEITEN.length, RECHT_SEITEN.filter((x) => !rechtGefunden.includes(x)).join(' '));
  const erlaubtExtern = [
    /^https:\/\/apps\.apple\.com\/(de\/)?app\/paketshop-manager\/id6777671866\?/,
    /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.paketshop\.manager&hl=(de|en|tr|ar|ru|hy|vi)&referrer=/,
    // Nur aus den Rechtstexten (Datenschutzerklärung 5.1, 13 und 14.2):
    /^https:\/\/(www\.apple\.com\/legal\/privacy\/|policies\.google\.com\/privacy|www\.dataprotection\.ie\/?|www\.cloudflare\.com\/turnstile-privacy-policy\/)$/,
    /^mailto:(hallo|support)@paketshopmanager\.app$/,
  ];
  const unbekannt = [...extern].filter((x) => !erlaubtExtern.some((m) => m.test(x)));
  pruefe(`Externe Links nur Stores, Datenschutz-Verweise, E-Mail – nichts mehr auf psm.regurk.ie (${extern.size} geprüft, nicht abgerufen)`, unbekannt.length === 0, unbekannt.join(' '));
  const robots = await (await fetch(BASIS + '/robots.txt')).text();
  pruefe('robots.txt sperrt alles (Vorschau)', /Disallow: \/\s*$/m.test(robots));
  const nf = await fetch(BASIS + '/gibt-es-nicht/');
  pruefe('Unbekannter Pfad liefert 404', nf.status === 404, String(nf.status));
  const nfEn = await fetch(BASIS + '/en/gibt-es-nicht/');
  pruefe('Unbekannter Pfad unter /en/ liefert 404', nfEn.status === 404, String(nfEn.status));
  const karte = await (await fetch(BASIS + '/sitemap.xml')).text();
  const urls = (karte.match(/<url>/g) || []).length;
  const alt = (karte.match(/<xhtml:link /g) || []).length;
  pruefe(
    `Sitemap: alle ${SPRACHEN.length} Sprachen, je ${SPRACHEN.length + 1} hreflang-Alternativen (${urls} Adressen)`,
    urls > 0 && urls % SPRACHEN.length === 0 && alt === urls * (SPRACHEN.length + 1) && SPRACHEN.every((l) => l === 'de' || karte.includes(BASIS_PFAD + '/' + l + '/')),
  );
  console.log(`      ${gesehen.size} Seiten gecrawlt`);
  await ctx.close();
}

// ── 1b. Inhalte: Entwürfe unsichtbar, Stand des Inhalts, lastmod, llms.txt ─────────────────────────────
{
  const entwuerfe = REGAL.filter((x) => x.entwurf);
  const sichtbar = REGAL.filter((x) => x.imFeed);
  const heute = new Date().toISOString().slice(0, 10);
  pruefe(`Kein veröffentlichter Beitrag trägt ein Datum in der Zukunft (neuester ${STAND})`, STAND <= heute, STAND);
  for (const l of SPRACHEN) {
    PRAEFIX = `[${l}] `;
    const seiten = [];
    for (const x of ['/', ...REELS.map((r) => `/${r.ordner}/`)]) seiten.push(await (await fetch(BASIS + vor(l) + x)).text());
    for (let n = 2; n < 40; n++) {
      const r = await fetch(BASIS + vor(l) + `/regal/${n}/`);
      if (r.status !== 200) break;
      seiten.push(await r.text());
    }
    const alles = seiten.join('\n').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const verraten = entwuerfe.filter((x) => alles.includes(x.ordner) || (x.titel[l] && alles.includes(x.titel[l])));
    pruefe(`${entwuerfe.length} Entwürfe auf keiner Seite (${seiten.length} Seiten: Start, Reel-Pfade, Regal)`, verraten.length === 0, verraten.map((x) => x.ordner).join(' '));
    const fehlen = sichtbar.filter((x) => !alles.includes(`id="regal-${x.ordner}"`) || !x.titel[l] || !alles.includes(x.titel[l]));
    pruefe(`Alle ${sichtbar.length} veröffentlichten Regal-Beiträge da, mit Titel in dieser Sprache`, fehlen.length === 0, fehlen.map((x) => x.ordner).join(' '));
    // Stand: ein sichtbarer Satz im Steckbrief der Startseite und jedes Reel-Pfads, dasselbe Datum im JSON-LD (FAQPage).
    const [vorDatum] = T[l].steckbrief.aktualisiert.split('{datum}');
    const falsch = seiten.slice(0, 1 + REELS.length).filter((html) => {
      const m = [...html.matchAll(/<p class="stand" data-stand>([^<]*)<time datetime="([^"]+)">([^<]+)<\/time>/g)];
      return m.length !== 1 || m[0][1].trim() !== vorDatum.trim() || m[0][2] !== STAND || !m[0][3].includes(STAND.slice(0, 4)) || !html.includes(`"dateModified":"${STAND}"`);
    });
    pruefe(`„${vorDatum.trim()}“ mit <time datetime="${STAND}"> und dateModified auf Startseite und Reel-Pfaden`, falsch.length === 0, `${falsch.length} falsch`);
  }
  PRAEFIX = '';
  const karte = await (await fetch(BASIS + '/sitemap.xml')).text();
  const bloecke = karte.match(/<url>[\s\S]*?<\/url>/g) || [];
  const ohne = bloecke.filter((b) => b.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] !== STAND);
  pruefe(`Sitemap: jede Adresse mit lastmod ${STAND} (neuester Beitrag im Regal, nicht die Bauzeit)`, bloecke.length > 0 && ohne.length === 0, `${bloecke.length} Adressen, ${ohne.length} ohne oder falsch`);

  // llms.txt: ausgeliefert, Aufbau nach llmstxt.org (H1, Zitat-Block, Abschnitte mit Links), kein verbotenes Wort, Fakten
  // wie auf der Seite, jeder Link und jeder Anker existiert.
  const antwort = await fetch(BASIS + '/llms.txt');
  const llms = await antwort.text();
  pruefe('llms.txt wird als Text ausgeliefert', antwort.status === 200 && /^text\/plain/.test(antwort.headers.get('content-type') || ''), `${antwort.status} ${antwort.headers.get('content-type')}`);
  pruefe('llms.txt: H1 „Paketshop Manager“, Kurzfassung als Zitat, Abschnitte', /^# Paketshop Manager\n\n> .+\n/.test(llms) && (llms.match(/^# /gm) || []).length === 1 && (llms.match(/^## /gm) || []).length >= 5);
  const verboten = TABU.map(({ muster }) => llms.match(muster)?.[0]).filter(Boolean);
  pruefe(`llms.txt ohne verbotenes Wort (${TABU.length} Regeln aus der Inhaltsprüfung)`, verboten.length === 0, verboten.join(' '));
  const site = readFileSync(resolve(import.meta.dirname, '../src/config/site.ts'), 'utf8');
  const fakten = [
    ...['monat', 'jahr'].map((k) => site.match(new RegExp(`  ${k}: '([^']+)'`))[1]),
    ...['monatZahl', 'jahrZahl'].map((k) => '€' + site.match(new RegExp(`${k}: '([^']+)'`))[1]),
    'iOS 16.4',
    ...['russischInDerApp', 'armenischInDerApp', 'vietnamesischInDerApp'].every((k) => site.includes(`${k}: true`))
      ? [Object.values(T.en.appSprachen.namen).join(', '), Object.values(T.de.appSprachen.namen).join(', ')]
      : ['(Schalter für eine App-Sprache aus: Sprachen in llms.txt anpassen)'],
  ];
  pruefe('llms.txt: Preise, iOS-Version und App-Sprachen wie auf der Seite', fakten.every((x) => llms.includes(x)), fakten.filter((x) => !llms.includes(x)).join(' ; '));
  const ziele = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1]);
  const tot = [];
  for (const z of ziele) {
    const { origin, pathname, hash } = new URL(z);
    const r = await fetch(BASIS + pathname);
    if (origin !== 'https://paketshopmanager.app' || r.status !== 200 || (hash && !(await r.text()).includes(`id="${hash.slice(1)}"`))) tot.push(z);
  }
  pruefe(`llms.txt: alle ${ziele.length} Links und Anker gibt es, die Startseite in ${SPRACHEN.length} Sprachen`, tot.length === 0 && SPRACHEN.every((l) => ziele.includes(`https://paketshopmanager.app${vor(l)}/`)), tot.join(' '));
}

// ── 2. Mini-Suche (alle Sprachen: gleiche lateinische Namen, übersetzte Orte und Texte) ──────────────
for (const l of SPRACHEN) {
  const ctx = await kontext();
  const p = await seite(ctx, vor(l) + '/');
  const feld = p.locator('.hero [data-demo] input');
  const faelle = [
    ['Mül', '12'],
    ['Leh', '13'],
    ['Wal', '14'],
    ['Yıl', '15'],
    ['Seb', '16'],
    ['Bec', '17'],
    ['mül', '12'],
    ['YIL', '15'],
    ['yil', '15'],
  ];
  const falsch = [];
  for (const [eingabe, nr] of faelle) {
    await feld.fill(eingabe);
    const nummern = await p.locator('.hero [data-demo-ergebnis] .treffer-nr').allTextContents();
    if (nummern.join() !== nr) falsch.push(`${eingabe}→${nummern.join()}`);
  }
  pruefe(`[${l}] Mini-Suche: 9 Eingaben (auch YIL/yil) treffen die richtige Nummer`, falsch.length === 0, falsch.join(' '));
  const ort = await p.locator('.hero [data-demo-ergebnis] .treffer-fach').first().textContent();
  pruefe(`[${l}] Lagerort in der Seitensprache („${ort}“)`, ort === T[l].demo.orte[3]);
  // Wie App 1.1.0: ab dem ersten Buchstaben zählen Wortanfänge (T: Thomas und Tom, nicht Peter; M: nicht Lehmann),
  // mitten im Namen erst ab 3 Buchstaben, dann nach den Wortanfängen (Ann: Anna vor Lehmann). [Eingabe, Treffer mit Markierung]
  const suchtTreffer = async (liste) => {
    const anders = [];
    for (const [eingabe, ...soll] of liste) {
      await feld.fill(eingabe);
      const ist = await p.locator('.hero [data-demo-ergebnis] .treffer').evaluateAll((e) =>
        e.map((x) => x.querySelector('.treffer-nr').textContent + ' ' + x.querySelector('.treffer-name').innerHTML.replace(/<mark>(.*?)<\/mark>/, '[$1]')),
      );
      if (ist.join() !== soll.join()) anders.push(`${eingabe}→${ist.join()}`);
    }
    return anders;
  };
  const vorn = await suchtTreffer([
    ['M', '12 Anna [M]üller'],
    ['t', '16 Sebastian [T]homas', '17 [T]om Becker'],
    ['A', '12 [A]nna Müller', '15 [A]ylin Yılmaz'],
    ['Mü', '12 Anna [Mü]ller'],
  ]);
  pruefe(`[${l}] Mini-Suche ab dem ersten Buchstaben: Wortanfänge von Vor- und Nachname, dort markiert`, vorn.length === 0, vorn.join(' '));
  const mitten = await suchtTreffer([['nn'], ['ma'], ['Ann', '12 [Ann]a Müller', '13 Peter Lehm[ann]'], ['omas', '16 Sebastian Th[omas]']]);
  pruefe(`[${l}] Mini-Suche mitten im Namen erst ab 3 Buchstaben, nach den Wortanfängen`, mitten.length === 0, mitten.join(' '));
  await feld.fill('');
  pruefe(`[${l}] Mini-Suche leer: kein Treffer, Platzhalter sichtbar`, (await p.locator('.hero [data-demo-ergebnis] .treffer').count()) === 0 && (await p.locator('.hero [data-leer]').isVisible()));
  await feld.fill('xyz');
  const kein = await p.locator('.hero .kein-treffer').textContent();
  pruefe(`[${l}] Mini-Suche ohne Treffer erklärt es`, kein === T[l].demo.keinTreffer.replace('{q}', 'xyz'), kein);
  await feld.fill('мюл');
  const schrift = await p.locator('.hero .kein-treffer').textContent();
  pruefe(`[${l}] Kyrillisch getippt: freundlicher Hinweis auf lateinische Buchstaben`, schrift === T[l].demo.andereSchrift, schrift);
  await feld.fill('Մյուլ');
  const schriftHy = await p.locator('.hero .kein-treffer').textContent();
  pruefe(`[${l}] Armenisch getippt: freundlicher Hinweis auf lateinische Buchstaben`, schriftHy === T[l].demo.andereSchrift, schriftHy);
  await feld.fill('');
  await p.locator('.hero [data-wert="Yıl"]').click();
  pruefe(`[${l}] Beispiel-Knopf „Yıl“ → 15`, (await p.locator('.hero [data-demo-ergebnis] .treffer-nr').textContent()) === '15');
  if (BILDER && l === 'de') await p.locator('.hero .demo').screenshot({ path: bild('mobil-mini-suche.png') });
  if (BILDER && l === 'ar') await p.locator('.hero .demo').screenshot({ path: bild('sprachen/mobil-ar-mini-suche.png') });
  const ereignisse = await p.evaluate(() => window.__ereignisse.map((e) => e.ereignis));
  pruefe(`[${l}] demo_used genau einmal gemeldet`, ereignisse.filter((e) => e === 'demo_used').length === 1);
  await ctx.close();
}

PRAEFIX = '';
// ── 2b. Slide 03 „Schluss mit Suchen“ und die getippte Hero-Überschrift (alle Sprachen) ─────────────
// Stoppuhr-Vergleich: Endbild bei reduzierter Bewegung (1:27 gegen 0:03, gefunden), Ablauf mit Bewegung (rechts bleibt
// bei 0:03 stehen, links läuft weiter), jeder Name passt aufs Etikett, nichts ragt heraus (360 px), Arabisch gespiegelt
// (Stapel rechts, Drehung und „Nein.“-Stempel zur anderen Seite), axe nur auf der Slide. Dazu „warum“ beim Preis und
// die Hero-Überschrift: Text und aria-label gleich der eingestellten h1, obwohl sie in Stücken animiert wird.
for (const l of SPRACHEN) {
  PRAEFIX = `[${l}] `;
  const n = T[l].nutzen;
  const d = n.duell;
  const rtl = l === 'ar';
  const ruhig = await kontext({ bewegung: 'reduce', breite: 360 });
  const p = await seite(ruhig, vor(l) + '/');
  await p.locator('#nutzen').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  const s = await p.evaluate(() => {
    const q = (x) => document.querySelector(x);
    const box = q('#nutzen .duell');
    const r = (e) => e.getBoundingClientRect();
    const b = r(box);
    const etikett = q('[data-name]');
    const namen = JSON.parse(box.dataset.namen);
    // Jeden Namen der Reihe nach aufs Etikett legen und messen (die Ellipse wäre nur Notbremse).
    const zuLang = namen.filter((x) => {
      etikett.textContent = x;
      return etikett.scrollWidth > etikett.clientWidth + 1;
    });
    etikett.textContent = namen[0];
    const raus = [...box.querySelectorAll('*')]
      .filter((e) => r(e).width > 0 && (r(e).left < b.left - 1 || r(e).right > b.right + 1))
      .map((e) => e.className);
    const ohne = r(q('.duell-ohne')), mit = r(q('.duell-mit')), bild = r(q('.duell-ohne .duell-bild')), nein = r(q('[data-nein]'));
    return {
      nr: q('#nutzen .fach-nr')?.textContent,
      titel: q('#nutzen-titel')?.textContent,
      reihenfolge: [...document.querySelectorAll('main > section .fach-nr')].map((e) => e.textContent).join(' '),
      karten: document.querySelectorAll('#nutzen .nutzen-karten li').length,
      kern: q('.nutzen-kern')?.textContent,
      label: box.getAttribute('aria-label'),
      laeuft: box.classList.contains('laeuft'),
      uhren: [q('[data-uhr="ohne"]').textContent, q('[data-uhr="mit"]').textContent],
      feld: q('[data-feld]').textContent,
      treffer: getComputedStyle(q('[data-treffer]')).visibility === 'visible' ? q('[data-treffer]').textContent : '',
      fertig: getComputedStyle(q('[data-fertig]')).visibility === 'visible' ? q('[data-fertig]').textContent : '',
      zuLang,
      raus,
      imBild: b.left >= 0 && b.right <= innerWidth,
      stapelRechts: ohne.left > mit.left,
      // Der Stempel sitzt oben am Ende der Zeile (inline-end), leicht gedreht: Mitte und Kante mit 6 px Spiel.
      neinRechts: nein.left + nein.width / 2 > bild.left + bild.width / 2 && Math.abs(nein.right - bild.right) < 6,
      neinLinks: nein.left + nein.width / 2 < bild.left + bild.width / 2 && Math.abs(nein.left - bild.left) < 6,
      warum: q('#preis .preis-warum')?.textContent,
      warumZiel: q('#preis .preis-warum a')?.getAttribute('href'),
    };
  });
  pruefe(
    `Slide 03 „${n.titel}“ da, Nummern ${KONTAKT ? '01–10' : '01–09'} der Reihe nach, 4 Karten, Kernsatz`,
    s.nr === '03' && s.titel === n.titel && s.reihenfolge === '01 02 03 04 05 06 07 08 09' + (KONTAKT ? ' 10' : '') && s.karten === 4 && s.kern === n.kern,
    `${s.nr} ${s.reihenfolge} ${s.karten}`,
  );
  const nachname = d.name.split(' ').pop();
  pruefe(
    `Stoppuhr-Vergleich, reduzierte Bewegung: Endbild ${s.uhren.join(' gegen ')}, „${s.feld}“ → ${d.name}, ${d.fach}, „${d.gefunden}“`,
    !s.laeuft && s.uhren.join() === '1:27,0:03' && s.feld === d.getippt && s.treffer === `3${d.name}${d.fach}` && s.fertig === d.gefunden && s.label === d.label,
    JSON.stringify([s.uhren, s.feld, s.treffer, s.fertig]),
  );
  pruefe(
    `Getippt „${d.getippt}“ = die ersten 3 Buchstaben von „${nachname}“, Ort wie in der Mini-Suche`,
    d.getippt.length === 3 && nachname.startsWith(d.getippt) && d.fach === T[l].demo.orte[0] && d.namen.length === T.de.nutzen.duell.namen.length,
  );
  pruefe(
    `Stoppuhr-Vergleich (360 px): alle ${d.namen.length} Namen passen aufs Etikett, nichts ragt heraus`,
    s.zuLang.length === 0 && s.raus.length === 0 && s.imBild,
    `${s.zuLang.join(' ')} ${s.raus.slice(0, 3).join(' ')}`,
  );
  pruefe(
    rtl ? 'Rechts nach links: Stapel rechts, App links, „Nein.“ links am Etikett' : 'Stapel links, App rechts, „Nein.“ rechts am Etikett',
    rtl ? s.stapelRechts && s.neinLinks : !s.stapelRechts && s.neinRechts,
  );
  pruefe(`Preis: „${T[l].preis.warumLink}“ führt zu Slide 03`, s.warum === `${T[l].preis.warum} ${T[l].preis.warumLink}` && s.warumZiel === '#nutzen', s.warum);
  await ganzeSeiteSichtbar(p);
  await p.addScriptTag({ content: AXE });
  const axe = await p.evaluate(async () => {
    const e = await window.axe.run('#nutzen', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
    return e.violations.map((v) => `${v.id} (${v.nodes.length})`);
  });
  pruefe('axe WCAG 2.2 AA ohne Verstoß: Slide 03, Endbild', axe.length === 0, axe.join(' ; '));
  await ruhig.close();

  // Mit Bewegung: Hero-Überschrift und Ablauf des Vergleichs
  const lebhaft = await kontext({ breite: 390 });
  const q = await seite(lebhaft, vor(l) + '/');
  const h1 = await q.evaluate(() => {
    const e = document.querySelector('#hero-titel');
    return { text: e.textContent, label: e.getAttribute('aria-label'), tippen: e.classList.contains('tippen'), zeichen: [...e.querySelectorAll('.tz')].map((z) => z.textContent) };
  });
  const sollZeichen = rtl ? [T[l].hero.markiert] : [...T[l].hero.markiert];
  pruefe(
    `Hero-Überschrift tippt sich ein (${rtl ? 'ganze Wörter' : 'Buchstabe für Buchstabe'}: ${h1.zeichen.join('|')}), Text und aria-label = „${T[l].hero.h1}“`,
    h1.tippen && h1.text === T[l].hero.h1 && h1.label === T[l].hero.h1 && h1.zeichen.join('|') === sollZeichen.join('|'),
    JSON.stringify(h1),
  );
  await q.locator('#nutzen .duell').scrollIntoViewIfNeeded();
  await q.waitForTimeout(400);
  const frueh = await q.evaluate(() => ({ laeuft: document.querySelector('.duell').classList.contains('laeuft'), treffer: getComputedStyle(document.querySelector('[data-treffer]')).visibility }));
  await q.waitForTimeout(2600);
  const spaet = await q.evaluate(() => {
    const box = document.querySelector('.duell');
    const m = getComputedStyle(box).transform.match(/matrix\(([^)]+)\)/);
    return {
      gefunden: box.classList.contains('gefunden'),
      uhren: [box.querySelector('[data-uhr="ohne"]').textContent, box.querySelector('[data-uhr="mit"]').textContent],
      feld: box.querySelector('[data-feld]').textContent,
      treffer: getComputedStyle(box.querySelector('[data-treffer]')).visibility,
      drehung: m ? Math.sign(Number(m[1].split(',')[1])) : 0,
    };
  });
  const sek = (x) => Number(x.split(':')[0]) * 60 + Number(x.split(':')[1]);
  pruefe(
    `Stoppuhr-Vergleich läuft im Bild: rechts nach „${spaet.feld}“ bei ${spaet.uhren[1]} gefunden, links weiter (${spaet.uhren[0]}), gedreht ${rtl ? 'gespiegelt' : 'nach links'}`,
    frueh.laeuft && frueh.treffer === 'hidden' && spaet.gefunden && spaet.uhren[1] === '0:03' && sek(spaet.uhren[0]) > 3 && spaet.feld === d.getippt && spaet.treffer === 'visible' && spaet.drehung === (rtl ? 1 : -1),
    JSON.stringify([frueh, spaet]),
  );
  // Nach dem Tippen (--ende ist gut 2 s, hier sind über 3 s vergangen): jeder Buchstabe und jedes Wort sichtbar, kein
  // Cursor mehr. Fing einen Rundungsfehler von Chrome ab, der auf /vi/ das „u“ von „bưu“ unsichtbar ließ.
  const h1Ende = await q.evaluate(() =>
    [...document.querySelectorAll('#hero-titel .tz, #hero-titel .tw')]
      .filter((e) => {
        const c = getComputedStyle(e);
        return c.visibility !== 'visible' || Number(c.opacity) < 1 || c.boxShadow !== 'none';
      })
      .map((e) => e.textContent),
  );
  pruefe('Hero-Überschrift nach dem Tippen ganz sichtbar, kein Cursor übrig', h1Ende.length === 0, h1Ende.join(' '));
  if (BILDER) await q.locator('#nutzen .duell').screenshot({ path: bild(l === 'de' ? 'mobil-stoppuhr-vergleich.png' : `sprachen/mobil-${l}-stoppuhr-vergleich.png`) });
  await lebhaft.close();
}
PRAEFIX = '';

// ── 3. Sticky-Leiste (Deutsch und Arabisch/rechts-nach-links) ────────────────────────────────────
for (const l of ['de', 'ar']) {
  PRAEFIX = `[${l}] `;
  const ctx = await kontext();
  const p = await seite(ctx, vor(l) + '/');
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
  if (BILDER) await p.screenshot({ path: bild(l === 'de' ? 'mobil-sticky-leiste.png' : 'sprachen/mobil-ar-sticky-leiste.png') });
  await p.locator('#download').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  pruefe('Leiste aus beim Schluss-CTA', !(await an()));
  // Fußzeile darf nicht von der Leiste verdeckt werden
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(300);
  const frei = await p.evaluate(() => {
    const imp = document.querySelector('.fuss-links a').getBoundingClientRect();
    const l = document.getElementById('download-leiste');
    const lr = l.getBoundingClientRect();
    return !l.classList.contains('is-an') || imp.bottom <= lr.top;
  });
  pruefe('Impressum im Footer bleibt sichtbar (nicht unter der Leiste)', frei);
  await ctx.close();
}

PRAEFIX = '';
// ── 4. Plan B im Instagram-Browser (Deutsch und Arabisch mit gespiegelter Skizze) ───────────────────
for (const l of ['de', 'ar']) {
  PRAEFIX = `[${l}] `;
  const ctx = await kontext({ ua: IPHONE_INSTAGRAM });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: LOKAL });
  const planBPfad = vor(l) + '/schlange/';
  const p = await seite(ctx, planBPfad + '?utm_source=instagram&utm_medium=story');
  pruefe('In-App-Browser erkannt (data-inapp)', (await p.evaluate(() => document.documentElement.dataset.inapp)) === '1');
  pruefe('Plan-B-Blatt anfangs zu', !(await p.locator('#plan-b').isVisible()));
  await p.locator('.hero a.knopf[data-store="ios"]').click();
  await p.waitForTimeout(1900);
  pruefe('Plan-B-Blatt erscheint nach 1,5 s, wenn der Store nicht aufgeht', await p.locator('#plan-b').isVisible());
  pruefe('Leiste tritt zurück, solange das Blatt offen ist', !(await p.evaluate(() => document.getElementById('download-leiste').classList.contains('is-an'))));
  if (BILDER) await p.screenshot({ path: bild(l === 'de' ? 'mobil-plan-b.png' : 'sprachen/mobil-ar-plan-b.png') });
  const gespiegelt = await p.evaluate(() => !!document.querySelector('.plan-b-skizze g')?.getAttribute('transform'));
  pruefe('Skizze nur rechts-nach-links gespiegelt', gespiegelt === (l === 'ar'));
  await p.locator('[data-kopieren]').click();
  await p.waitForTimeout(200);
  pruefe(`„Link kopieren“ meldet „${T[l].planB.kopiert}“`, (await p.locator('[data-kopieren]').textContent()) === T[l].planB.kopiert);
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
}
PRAEFIX = '';
{
  const normal = await kontext({ ua: IPHONE });
  const q = await seite(normal, '/');
  await q.locator('.hero a.knopf[data-store="ios"]').click();
  await q.waitForTimeout(1900);
  pruefe('Ohne In-App-Browser kein Plan-B-Blatt', !(await q.locator('#plan-b').isVisible()));
  await normal.close();
}

// ── 5. Das Regal: 2× automatisch, dann Knopf, dann Schlusskarte (alle Sprachen) ─────────────────────
for (const l of SPRACHEN) {
  PRAEFIX = `[${l}] `;
  const ctx = await kontext();
  const p = await seite(ctx, vor(l) + '/');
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
  // Jeder Tipp auf den Knopf lädt den nächsten Teil (/regal/<n>/). Tippen, bis der Knopf weg ist (höchstens 10×);
  // dann müssen alle Plätze aller Teile da sein (gezählt auf den Seiten /regal/<n>/ selbst).
  let soll = 6;
  for (let teil = 2; teil < 30; teil++) {
    const r = await fetch(BASIS + vor(l) + `/regal/${teil}/`);
    if (r.status !== 200) break;
    soll += ((await r.text()).match(/<li class="drop" id="regal-/g) || []).length;
  }
  let tipps = 0;
  while ((await p.locator('[data-regal-mehr]').count()) && tipps < 10) {
    const vorher = await anzahl();
    await p.locator('[data-regal-mehr]').click();
    await p.waitForFunction((v) => document.querySelectorAll('[data-regal-liste] > li').length > v, vorher, { timeout: 5000 });
    tipps++;
  }
  const n = await anzahl();
  pruefe('Knopf lädt den Rest (je Tipp ein Teil, bis alle Plätze da sind)', n > 18 && n === soll, `${n} von ${soll} Plätzen, ${tipps}× getippt`);
  pruefe('Danach Schlusskarte sichtbar, Knopf weg', (await p.locator('[data-regal-ende]').isVisible()) && (await p.locator('[data-regal-mehr]').count()) === 0);
  const meldung = await p.locator('[data-regal-live]').textContent();
  pruefe('Live-Meldung für Screenreader in der Seitensprache', meldung === T[l].regal.geladen.replace('{n}', meldung.match(/\d+/)?.[0]), meldung);
  const links = await p.evaluate(
    (basis) => [...document.querySelectorAll('[data-regal-liste] a[href]:not([data-store])')].map((a) => new URL(a.href).pathname.replace(basis, '')),
    BASIS_PFAD,
  );
  const fremd = links.filter((x) => spracheVon(x) !== l);
  const texteFremd = l === 'de' ? 0 : await p.evaluate(() => [...document.querySelectorAll('[data-regal-liste] .karte-art')].filter((e) => /^(Tipp|Kurz gefragt|Neu in der App)$/.test(e.textContent.trim())).length);
  pruefe('Alle nachgeladenen Beiträge in derselben Sprache (Links und Beschriftung)', fremd.length === 0 && texteFremd === 0, fremd.join(' '));
  const ids = await p.evaluate(() => [...document.querySelectorAll('[id]')].map((e) => e.id));
  pruefe('Keine doppelten IDs nach dem Nachladen', new Set(ids).size === ids.length);
  const ctaHref = await p.locator('[data-regal-liste] .karte-cta a[data-store="ios"]').last().getAttribute('href');
  pruefe('Nachgeladene CTA-Karten tragen die Kampagne', ctaHref.includes('ct=web'), ctaHref);
  // Footer erreichbar
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(300);
  pruefe('Footer mit Impressum am Ende erreichbar', await p.locator('.fuss-links a', { hasText: T[l].kopf.impressum }).isVisible());
  await ctx.close();
}

PRAEFIX = '';
// ── 6. Reduzierte Bewegung (Deutsch und Arabisch) ─────────────────────────────────────────────────
for (const l of ['de', 'ar']) {
  PRAEFIX = `[${l}] `;
  const ctx = await kontext({ bewegung: 'reduce' });
  const p = await seite(ctx, vor(l) + '/');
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

PRAEFIX = '';
// ── 7. Reel-Landepfade und Kampagnen (alle Sprachen: gleiche Botschaft, gleiche Kampagne) ───────────
{
  const ctx = await kontext();
  for (const l of SPRACHEN) {
    for (const { ordner, ct, h1 } of REELS) {
      if (!h1[l]) continue;
      const pfad = `${vor(l)}/${ordner}/`;
      const p = await seite(ctx, pfad);
      const text = (await p.locator('h1').textContent()).trim();
      // Animiert sich die Überschrift (h1_markiert), liest der Screenreader das aria-label: auch das muss stimmen.
      const label = (await p.locator('h1').getAttribute('aria-label')) ?? text;
      const href = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
      const kan = await p.locator('link[rel=canonical]').getAttribute('href');
      const og = await p.locator('meta[property="og:image"]').getAttribute('content');
      const titel = await p.title();
      pruefe(
        `${pfad}: Hero „${text}“, Title, ct=${ct}, canonical auf ${vor(l) || ''}/, eigenes OG-Bild`,
        text === h1[l] && label === h1[l] && titel === T[l].meta.titelMuster.replace('{h1}', h1[l]) && href.includes(`ct=${ct}&`) && kan.endsWith(BASIS_PFAD + vor(l) + '/') && og.endsWith(`/og/${l === 'de' ? '' : l + '/'}${ordner}.jpg`),
        `${titel} | ${href.split('?')[1]} | ${kan} | ${og}`,
      );
      if (BILDER && l === 'de') {
        await p.waitForTimeout(1200);
        await p.screenshot({ path: bild(`mobil-reel-${ordner}.png`) });
      }
      if (BILDER && l === 'tr' && ordner === 'schlange') {
        await p.waitForTimeout(1200);
        await p.screenshot({ path: bild('sprachen/mobil-tr-reel-schlange.png') });
      }
      if (BILDER && (l === 'ru' || l === 'hy' || l === 'vi') && ordner === 'schlange') {
        await p.waitForTimeout(1200);
        await p.screenshot({ path: bild(`sprachen/mobil-${l}-reel-schlange.png`) });
      }
      await p.close();
    }
  }
  // Clip im Hero jedes Reel-Pfads, in jeder Sprache mit eigenem Alt-Text und eigener Textfassung. Erst das Poster, das Video
  // selbst lädt erst, wenn es zu mindestens 60 % im Bild ist (oder auf Tipp).
  for (const l of SPRACHEN) {
    for (const r of REELS.filter((x) => x.video)) {
      const pfad = `${vor(l)}/${r.ordner}/`;
      const html = await (await fetch(BASIS + pfad)).text();
      const p = await ctx.newPage();
      await p.route('**/*.mp4', (x) => x.abort());
      await gehe(p, pfad);
      const c = await p.evaluate(() => {
        const f = document.querySelector('.hero [data-clip="hero"]');
        const v = f?.querySelector('video');
        return v && { alt: v.getAttribute('aria-label'), text: f.querySelector('figcaption').textContent.trim(), preload: v.preload, stumm: v.muted, poster: v.poster, src: v.querySelector('source').src, alteBuehne: !!document.querySelector('.hero .handy-rahmen img') };
      });
      const groesse = c ? (await (await fetch(c.src)).arrayBuffer()).byteLength : 0;
      const poster = c ? (await fetch(c.poster)).status : 0;
      pruefe(
        `${pfad}: Clip im Hero, Alt-Text und Textfassung in der Seitensprache, Poster da, Video ≤ 1,5 MB, preload=none`,
        c && c.alt === r.alt[l] && c.text === r.transcript[l] && c.preload === 'none' && c.stumm && poster === 200 && !c.alteBuehne && groesse > 100_000 && groesse <= 1.5 * 1024 * 1024 && html.includes('preload="none"'),
        c ? `${Math.round(groesse / 1024)} KB` : 'kein Clip',
      );
      await p.close();
    }
  }
  for (const r of REELS.filter((x) => x.video)) {
    const p = await seite(ctx, `/${r.ordner}/`);
    const v = p.locator('.hero [data-clip="hero"] video');
    await v.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const laeuft = await p.waitForFunction(() => { const v = document.querySelector('.hero [data-clip="hero"] video'); return !v.paused && v.currentTime > 0.2; }, null, { timeout: 8000 }).then(() => true, () => false);
    const dauer = await v.evaluate((e) => e.duration);
    const soll = Number(feld(readFileSync(join(inhalt, 'reels/de', r.ordner, 'index.md'), 'utf8'), 'duration_s'));
    pruefe(`/${r.ordner}/: Clip spielt, sobald er im Bild ist; Dauer wie angegeben (${soll} s)`, laeuft && Math.abs(dauer - soll) < 0.2, String(dauer));
    await p.close();
  }
  {
    // Startseite: beim Laden kein Video, im Regal nie zwei Clips hintereinander.
    const p = await ctx.newPage();
    const videos = [];
    p.on('request', (q) => q.url().endsWith('.mp4') && videos.push(q.url()));
    await gehe(p, '/');
    await p.waitForTimeout(500);
    const beimLaden = videos.length;
    const clip = p.locator('#regal [data-clip] video').first();
    const imTeil1 = (await clip.count()) > 0;
    if (imTeil1) {
      await clip.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await p.waitForTimeout(1500);
    }
    pruefe('Startseite lädt kein Video beim Öffnen, den Clip im Regal erst im Bild', beimLaden === 0 && (!imTeil1 || videos.length > 0), `${beimLaden} beim Öffnen, danach ${videos.length}`);
    await p.close();
    const reihe = [];
    for (let n = 1; n < 40; n++) {
      const r = await fetch(BASIS + (n === 1 ? '/' : `/regal/${n}/`));
      if (r.status !== 200) break;
      reihe.push(...(await r.text()).split('<li class="drop" id="regal-').slice(1).filter((x) => !x.startsWith('cta-')).map((x) => x.split('</li>')[0].includes('data-clip=')));
    }
    pruefe('Regal: alle Reels mit in_feed da, nie zwei Clips hintereinander', reihe.filter(Boolean).length === REELS.filter((x) => x.imFeed).length && !reihe.some((x, i) => x && reihe[i + 1]), reihe.map((x) => (x ? 'C' : '·')).join(''));
  }
  const faelle = [
    ['/schlange/?utm_source=instagram&utm_medium=story', 'schlange-ig', 'utm_campaign%3Dschlange', 'utm_source%3Dinstagram'],
    ['/paketberg/?utm_source=instagram&utm_medium=paid', 'paketberg-ig-paid', 'utm_campaign%3Dpaketberg', 'utm_medium%3Dpaid'],
    ['/?utm_source=instagram&utm_medium=bio', 'bio-ig', 'utm_campaign%3Dbio', 'utm_source%3Dinstagram'],
    ['/?utm_source=tiktok&utm_medium=bio', 'bio-tt', 'utm_campaign%3Dbio', 'utm_source%3Dtiktok'],
    ['/', 'web', 'utm_campaign%3Dweb', 'utm_source%3Dwebsite'],
    ['/tr/schlange/?utm_source=instagram&utm_medium=story', 'schlange-ig', 'utm_campaign%3Dschlange', 'utm_source%3Dinstagram'],
    ['/ar/paketberg/?utm_source=instagram&utm_medium=paid', 'paketberg-ig-paid', 'utm_campaign%3Dpaketberg', 'utm_medium%3Dpaid'],
    ['/en/?utm_source=tiktok&utm_medium=bio', 'bio-tt', 'utm_campaign%3Dbio', 'utm_source%3Dtiktok'],
    ['/hy/schlange/?utm_source=instagram&utm_medium=story', 'schlange-ig', 'utm_campaign%3Dschlange', 'utm_source%3Dinstagram'],
    ['/hy/?utm_source=tiktok&utm_medium=bio', 'bio-tt', 'utm_campaign%3Dbio', 'utm_source%3Dtiktok'],
    ['/vi/paketberg/?utm_source=instagram&utm_medium=paid', 'paketberg-ig-paid', 'utm_campaign%3Dpaketberg', 'utm_medium%3Dpaid'],
    ['/vi/?utm_source=instagram&utm_medium=bio', 'bio-ig', 'utm_campaign%3Dbio', 'utm_source%3Dinstagram'],
  ];
  for (const [pfad, ct, k1, k2] of faelle) {
    const p = await seite(ctx, pfad);
    const l = spracheVon(pfad);
    const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
    const adresse = await p.evaluate(() => location.search);
    const store = l === 'de' ? ios.startsWith('https://apps.apple.com/de/') : ios.startsWith('https://apps.apple.com/app/');
    pruefe(
      `${pfad} → ct=${ct}, Play-Referrer und hl=${l}, App Store ${l === 'de' ? '/de/' : 'ohne Land'}, Adresszeile sauber`,
      ios.includes(`ct=${ct}&`) && play.includes(k1) && play.includes(k2) && play.includes(`&hl=${l}&`) && store && adresse === '',
      `${ios.split('?')[1]} | ${adresse}`,
    );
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
  pruefe('/qr/ auf dem iPhone → App Store mit ct=flyer-qr', storeAnfragen.some((u) => u.includes('apps.apple.com/de/') && u.includes('ct=flyer-qr')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/tr/qr/?os=android&c=web', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/tr/qr/?os=android → Google Play mit hl=tr und Kampagne web', storeAnfragen.some((u) => u.includes('play.google.com') && u.includes('&hl=tr&') && u.includes('utm_campaign%3Dweb')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/ar/qr/', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/ar/qr/ auf dem iPhone → App Store ohne Länderkürzel, ct=flyer-qr', storeAnfragen.some((u) => u.startsWith('https://apps.apple.com/app/') && u.includes('ct=flyer-qr')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/hy/qr/?os=android&c=web', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/hy/qr/?os=android → Google Play mit hl=hy und Kampagne web', storeAnfragen.some((u) => u.includes('play.google.com') && u.includes('&hl=hy&') && u.includes('utm_campaign%3Dweb')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/hy/qr/', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/hy/qr/ auf dem iPhone → App Store ohne Länderkürzel, ct=flyer-qr', storeAnfragen.some((u) => u.startsWith('https://apps.apple.com/app/') && u.includes('ct=flyer-qr')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/vi/qr/?os=android&c=web', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/vi/qr/?os=android → Google Play mit hl=vi und Kampagne web', storeAnfragen.some((u) => u.includes('play.google.com') && u.includes('&hl=vi&') && u.includes('utm_campaign%3Dweb')), storeAnfragen.join(' '));
  storeAnfragen.length = 0;
  await p.goto(BASIS + '/vi/qr/', { waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(800);
  pruefe('/vi/qr/ auf dem iPhone → App Store ohne Länderkürzel, ct=flyer-qr', storeAnfragen.some((u) => u.startsWith('https://apps.apple.com/app/') && u.includes('ct=flyer-qr')), storeAnfragen.join(' '));
  await ctx.close();
}

// ── 7c. Automatische Sprachwahl nach Browsersprache und Sprachwahl im Kopf ──────────────────────────
{
  const fall = async (name, opts, pfad, erwartet, extra) => {
    const ctx = await kontext(opts);
    const p = await ctx.newPage();
    let navigationen = 0; // nur echte Seitenaufrufe, nicht history.replaceState
    p.on('request', (r) => r.isNavigationRequest() && r.frame() === p.mainFrame() && navigationen++);
    await gehe(p, pfad);
    const ist = pfadVon(p);
    const zusatz = extra ? await extra(p) : true;
    pruefe(`Sprachwahl: ${name}`, ist === erwartet && zusatz === true, `${ist}${zusatz === true ? '' : ' | ' + zusatz}`);
    await ctx.close();
    return navigationen;
  };
  const navs = await fall(
    'türkischer Browser auf /schlange/?utm…#preis → /tr/schlange/, Anker und Kampagne bleiben, sichtbar',
    { sprachen: ['tr-TR', 'tr', 'de'] },
    '/schlange/?utm_source=instagram&utm_medium=story#preis',
    '/tr/schlange/',
    async (p) => {
      const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
      const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
      const hash = await p.evaluate(() => location.hash);
      const sichtbar = await p.evaluate(() => document.documentElement.style.visibility !== 'hidden');
      return ios.includes('ct=schlange-ig&') && play.includes('&hl=tr&') && hash === '#preis' && sichtbar ? true : `${ios} ${hash} ${sichtbar}`;
    },
  );
  pruefe('Sprachwahl: genau eine Weiterleitung (keine Schleife)', navs === 2, String(navs));
  await fall('arabischer Browser auf / → /ar/ (rechts-nach-links)', { sprachen: ['ar-EG', 'ar'] }, '/', '/ar/', async (p) =>
    (await p.evaluate(() => document.documentElement.dir)) === 'rtl' || 'dir falsch',
  );
  await fall('Browser en-GB, de auf /regal/2/ → /en/regal/2/', { sprachen: ['en-GB', 'de'] }, '/regal/2/', '/en/regal/2/');
  await fall('russischer Browser auf /preis/?utm…#preis → /ru/preis/, Kampagne preis bleibt', { sprachen: ['ru-RU', 'ru', 'de'] }, '/preis/?utm_source=instagram&utm_medium=story#preis', '/ru/preis/', async (p) => {
    const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
    const hash = await p.evaluate(() => location.hash);
    return ios.includes('ct=preis-ig&') && ios.startsWith('https://apps.apple.com/app/') && play.includes('&hl=ru&') && hash === '#preis' ? true : `${ios} ${play} ${hash}`;
  });
  await fall('Browser uk, ru (Russisch an zweiter Stelle) → /ru/', { sprachen: ['uk-UA', 'ru'] }, '/', '/ru/');
  await fall('direkt auf /ru/ mit deutschem Browser: keine Weiterleitung', { sprachen: ['de-DE'] }, '/ru/', '/ru/');
  await fall('russischer Browser auf /datenschutz/: keine Weiterleitung (Rechtstexte)', { sprachen: ['ru-RU'] }, '/datenschutz/', '/datenschutz/');
  await fall('Googlebot mit russischer Sprache: keine Weiterleitung', { sprachen: ['ru-RU'], ua: GOOGLEBOT }, '/', '/');
  await fall('Browser de, tr bleibt auf Deutsch', { sprachen: ['de-DE', 'tr'] }, '/', '/');
  await fall('Browser fr, es (nicht angeboten) bleibt auf Deutsch', { sprachen: ['fr-FR', 'es'] }, '/', '/');
  await fall('gespeicherte Wahl „de“ schlägt türkischen Browser', { sprachen: ['tr-TR'], gespeichert: 'de' }, '/schlange/', '/schlange/');
  await fall('gespeicherte Wahl „en“ schlägt deutschen Browser', { sprachen: ['de-DE'], gespeichert: 'en' }, '/', '/en/');
  await fall('direkt auf /tr/ mit arabischem Browser: keine Weiterleitung', { sprachen: ['ar'] }, '/tr/', '/tr/');
  await fall('direkt auf /en/ mit gespeichertem „ar“: keine Weiterleitung', { sprachen: ['de'], gespeichert: 'ar' }, '/en/', '/en/');
  await fall('ohne JavaScript keine Weiterleitung', { sprachen: ['tr-TR'], js: false }, '/', '/');
  await fall('Googlebot mit türkischer Sprache: keine Weiterleitung', { sprachen: ['tr-TR'], ua: GOOGLEBOT }, '/schlange/', '/schlange/');
  await fall('QR-Weiche wird nie umgeleitet (Desktop, türkisch)', { sprachen: ['tr-TR'], ua: WINDOWS, breite: 1280 }, '/qr/', '/qr/');
  await fall('unbekannte Adresse unter /en/ → englische 404', { sprachen: ['de-DE'] }, '/en/gibt-es-nicht/', '/en/404/');
  await fall('unbekannte Adresse mit türkischem Browser → türkische 404', { sprachen: ['tr-TR'] }, '/gibt-es-nicht/', '/tr/404/');
  const html = await (await fetch(BASIS + '/tr/')).text();
  pruefe('Seiten unter /en|tr|ar|ru/ haben kein Weiterleitungs-Script', !html.split('</head>')[0].includes('psm-sprache'));
  // Armenisch (hy, hy-AM): dieselben Regeln wie für die anderen Sprachen
  await fall('armenischer Browser auf /paketberg/?utm…#preis → /hy/paketberg/, Kampagne paketberg bleibt', { sprachen: ['hy-AM', 'hy', 'ru'] }, '/paketberg/?utm_source=instagram&utm_medium=paid#preis', '/hy/paketberg/', async (p) => {
    const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
    const hash = await p.evaluate(() => location.hash);
    const lang = await p.evaluate(() => document.documentElement.lang);
    return ios.includes('ct=paketberg-ig-paid&') && ios.startsWith('https://apps.apple.com/app/') && play.includes('&hl=hy&') && hash === '#preis' && lang === 'hy' ? true : `${ios} ${play} ${hash} ${lang}`;
  });
  await fall('Browser fr, hy-AM (Armenisch an zweiter Stelle) → /hy/', { sprachen: ['fr-FR', 'hy-AM'] }, '/', '/hy/');
  await fall('Browser ru, hy (Russisch zuerst) → /ru/', { sprachen: ['ru-RU', 'hy-AM'] }, '/', '/ru/');
  await fall('Browser de, hy bleibt auf Deutsch', { sprachen: ['de-DE', 'hy'] }, '/', '/');
  await fall('direkt auf /hy/ mit deutschem Browser: keine Weiterleitung', { sprachen: ['de-DE'] }, '/hy/', '/hy/');
  await fall('direkt auf /hy/ mit russischem Browser: keine Weiterleitung', { sprachen: ['ru-RU'] }, '/hy/', '/hy/');
  await fall('gespeicherte Wahl „hy“ schlägt deutschen Browser', { sprachen: ['de-DE'], gespeichert: 'hy' }, '/regal/2/', '/hy/regal/2/');
  await fall('armenischer Browser auf /agb/: keine Weiterleitung (Rechtstexte)', { sprachen: ['hy-AM'] }, '/agb/', '/agb/');
  await fall('Googlebot mit armenischer Sprache: keine Weiterleitung', { sprachen: ['hy-AM'], ua: GOOGLEBOT }, '/', '/');
  await fall('unbekannte Adresse unter /hy/ → armenische 404', { sprachen: ['de-DE'] }, '/hy/gibt-es-nicht/', '/hy/404/');
  await fall('unbekannte Adresse mit armenischem Browser → armenische 404', { sprachen: ['hy-AM'] }, '/gibt-es-nicht/', '/hy/404/');
  const htmlHy = await (await fetch(BASIS + '/hy/')).text();
  pruefe('Seiten unter /hy/ haben kein Weiterleitungs-Script', !htmlHy.split('</head>')[0].includes('psm-sprache'));
  // Vietnamesisch (vi, vi-VN): dieselben Regeln
  await fall('vietnamesischer Browser auf /schlange/?utm…#preis → /vi/schlange/, Kampagne schlange bleibt', { sprachen: ['vi-VN', 'vi', 'de'] }, '/schlange/?utm_source=instagram&utm_medium=story#preis', '/vi/schlange/', async (p) => {
    const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
    const play = await p.locator('.hero a[data-store="android"]').first().getAttribute('href');
    const hash = await p.evaluate(() => location.hash);
    const lang = await p.evaluate(() => document.documentElement.lang);
    return ios.includes('ct=schlange-ig&') && ios.startsWith('https://apps.apple.com/app/') && play.includes('&hl=vi&') && hash === '#preis' && lang === 'vi' ? true : `${ios} ${play} ${hash} ${lang}`;
  });
  await fall('Browser fr, vi-VN (Vietnamesisch an zweiter Stelle) → /vi/', { sprachen: ['fr-FR', 'vi-VN'] }, '/', '/vi/');
  await fall('Browser de, vi bleibt auf Deutsch', { sprachen: ['de-DE', 'vi'] }, '/', '/');
  await fall('direkt auf /vi/ mit deutschem Browser: keine Weiterleitung', { sprachen: ['de-DE'] }, '/vi/', '/vi/');
  await fall('gespeicherte Wahl „vi“ schlägt deutschen Browser', { sprachen: ['de-DE'], gespeichert: 'vi' }, '/regal/2/', '/vi/regal/2/');
  await fall('vietnamesischer Browser auf /datenschutz/: keine Weiterleitung (Rechtstexte)', { sprachen: ['vi-VN'] }, '/datenschutz/', '/datenschutz/');
  await fall('Googlebot mit vietnamesischer Sprache: keine Weiterleitung', { sprachen: ['vi-VN'], ua: GOOGLEBOT }, '/', '/');
  await fall('unbekannte Adresse unter /vi/ → vietnamesische 404', { sprachen: ['de-DE'] }, '/vi/gibt-es-nicht/', '/vi/404/');
  await fall('unbekannte Adresse mit vietnamesischem Browser → vietnamesische 404', { sprachen: ['vi-VN'] }, '/gibt-es-nicht/', '/vi/404/');
  const htmlVi = await (await fetch(BASIS + '/vi/')).text();
  pruefe('Seiten unter /vi/ haben kein Weiterleitungs-Script', !htmlVi.split('</head>')[0].includes('psm-sprache'));
  // sprachZiel() steht als eingebettetes ES2015 mit eigener Liste in src/i18n/sprachwahl.ts: dieselben Sprachen wie SPRACHEN
  // in src/i18n/sprachen.ts (die Datei braucht import.meta.env, deshalb hier aus dem Quelltext gelesen) und wie diese Prüfung.
  const { sprachZiel } = await import('../src/i18n/sprachwahl.ts');
  const quelleSprachen = readFileSync(resolve(import.meta.dirname, '../src/i18n/sprachen.ts'), 'utf8').match(/export const SPRACHEN = \[([^\]]*)\]/)?.[1] || '';
  const imQuelltext = [...quelleSprachen.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  const angeboten = imQuelltext.filter((l) => sprachZiel([l + '-XX'], null) === l);
  pruefe(
    `sprachZiel() bietet genau die Sprachen von SPRACHEN an (${imQuelltext.join(', ')}), sonst Deutsch`,
    imQuelltext.join() === SPRACHEN.join() && angeboten.join() === SPRACHEN.join() && sprachZiel(['fr-FR', 'xx'], null) === 'de' && sprachZiel(['de'], 'hy') === 'hy' && sprachZiel(['vi-VN'], null) === 'vi',
    `${imQuelltext.join()} | ${angeboten.join()}`,
  );

  // Sprachwahl im Kopf: Tastatur, Escape, daneben tippen, Wahl merken, Kampagne mitnehmen.
  const ctx = await kontext({ sprachen: ['de-DE', 'de'] });
  const p = await seite(ctx, '/?utm_source=tiktok&utm_medium=bio');
  const wahl = p.locator('.kopf .sprachwahl');
  await wahl.locator('summary').focus();
  await p.keyboard.press('Enter');
  const offen = await wahl.evaluate((d) => d.open);
  const eintraege = await wahl.locator('.sprachwahl-liste a').evaluateAll((as) => as.map((a) => `${a.lang}:${a.textContent.trim()}${a.getAttribute('aria-current') ? '*' : ''}`));
  pruefe('Sprachwahl öffnet mit der Tastatur, sieben Sprachen in eigener Schrift', offen && eintraege.join() === 'de:Deutsch*,en:English,tr:Türkçe,ar:العربية,ru:Русский,hy:Հայերեն,vi:Tiếng Việt', eintraege.join());
  if (BILDER) {
    await p.waitForTimeout(500);
    await p.screenshot({ path: bild('sprachen/mobil-sprachwahl-offen.png') });
  }
  await p.keyboard.press('Escape');
  const zu = await wahl.evaluate((d) => !d.open && document.activeElement === d.querySelector('summary'));
  pruefe('Escape schließt die Sprachwahl, Fokus zurück auf den Knopf', zu);
  await wahl.locator('summary').click();
  await p.locator('.hero .fakten li').first().click();
  pruefe('Tippen daneben schließt die Sprachwahl', !(await wahl.evaluate((d) => d.open)));
  await wahl.locator('summary').click();
  await Promise.all([p.waitForURL(/\/tr\/$/), wahl.locator('a[lang="tr"]').click()]);
  await p.waitForLoadState('networkidle');
  const ios = await p.locator('.hero a[data-store="ios"]').first().getAttribute('href');
  const gemerkt = await p.evaluate(() => localStorage.getItem('psm-sprache'));
  pruefe('Wahl „Türkçe“ → /tr/, Kampagne bio-tt bleibt, Wahl gemerkt', pfadVon(p) === '/tr/' && ios.includes('ct=bio-tt&') && gemerkt === 'tr', `${pfadVon(p)} ${ios.split('?')[1]} ${gemerkt}`);
  await gehe(p, '/');
  pruefe('Gemerkte Wahl gilt beim nächsten Besuch einer deutschen Seite (→ /tr/)', pfadVon(p) === '/tr/', pfadVon(p));
  await Promise.all([p.waitForURL((u) => u.pathname === BASIS_PFAD + '/'), p.locator('.fuss-sprachen a[lang="de"]').click()]);
  await p.waitForTimeout(400);
  pruefe('Wahl „Deutsch“ im Footer → / und bleibt (gemerkt: de)', pfadVon(p) === '/' && (await p.evaluate(() => localStorage.getItem('psm-sprache'))) === 'de');
  await ctx.close();
}

// ── 7d. Rechtstexte: Wortlaut unverändert, Sprachwahl, keine Weiterleitung, alte Adressen ──────────────
{
  const QUELLE = {
    '/datenschutz/': 'de/privacy.html',
    '/agb/': 'de/terms.html',
    '/support/': 'de/support.html',
    '/impressum/': 'impressum.html',
    '/en/privacy/': 'en/privacy.html',
    '/en/terms/': 'en/terms.html',
    '/en/support/': 'en/support.html',
  };
  const ctx = await kontext({ ua: WINDOWS, breite: 1280, hoehe: 900 });
  const text = (t) => t.replace(/\s+/g, ' ').trim();
  for (const [pfad, datei] of Object.entries(QUELLE)) {
    // Sichtbarer Text der Quelle: alles im .container außer der alten Fußzeile
    const q = await ctx.newPage();
    await q.goto(new URL(`../src/recht/${datei}`, import.meta.url).href);
    const alt = text(await q.evaluate(() => {
      const c = document.querySelector('.container').cloneNode(true);
      c.querySelector('.footer')?.remove();
      document.body.replaceChildren(c);
      return c.innerText;
    }));
    await q.close();
    const p = await seite(ctx, pfad);
    const neu = text(await p.locator('.recht-text').innerText());
    let i = 0;
    while (i < alt.length && alt[i] === neu[i]) i++;
    pruefe(
      `Rechtstext ${pfad} wortgleich mit src/recht/${datei} (${alt.length} Zeichen)`,
      alt === neu,
      alt === neu ? '' : `erste Abweichung bei Zeichen ${i}: „…${alt.slice(Math.max(0, i - 30), i + 30)}…“ ≠ „…${neu.slice(Math.max(0, i - 30), i + 30)}…“`,
    );
    const robots = await p.locator('meta[name=robots]').getAttribute('content');
    pruefe(`${pfad}: noindex, Leseseite ohne Story- und Download-Leiste`, robots?.includes('noindex') && (await p.locator('.story-leiste, #download-leiste').count()) === 0);
    await p.close();
  }
  // Adressen nach Zweck: Support-Seiten technischer Support, Impressum/Datenschutz/AGB allgemeiner Kontakt
  const adressen = {};
  for (const pfad of Object.keys(QUELLE)) {
    const p = await seite(ctx, pfad);
    adressen[pfad] = [...new Set(await p.locator('.recht-text a[href^="mailto:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href').slice(7))))].join();
    await p.close();
  }
  const sollAdresse = (pfad) => (pfad.endsWith('/support/') ? 'support@paketshopmanager.app' : 'hallo@paketshopmanager.app');
  const falsch = Object.entries(adressen).filter(([pfad, a]) => a !== sollAdresse(pfad));
  pruefe(
    'Support-Seiten nennen support@, Impressum, Datenschutz und AGB nennen hallo@paketshopmanager.app',
    falsch.length === 0,
    falsch.map(([pfad, a]) => `${pfad}: ${a}`).join(' ; '),
  );
  const startFaq = await seite(ctx, '/');
  const kontaktFaq = await startFaq.locator('details[data-faq="15-kontakt"] a[href^="mailto:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href').slice(7)).join());
  pruefe('FAQ „Kontakt“ nennt beide: hallo@ für Fragen, support@ für Fehler', kontaktFaq === 'hallo@paketshopmanager.app,support@paketshopmanager.app', kontaktFaq);
  await startFaq.close();
  // Stand-Datum unverändert
  const dsgvo = await seite(ctx, '/datenschutz/');
  pruefe('Datenschutzerklärung zeigt „Stand: 20. Dezember 2026“', (await dsgvo.locator('.recht-text .meta').innerText()).includes('Stand: 20. Dezember 2026'));
  // Sprachwahl auf Rechtsseiten: Deutsch ↔ Englisch, Türkisch, Arabisch, Russisch, Armenisch und Vietnamesisch führen zur
  // englischen Fassung
  const ziele = await dsgvo.locator('.kopf .sprachwahl-liste a').evaluateAll(
    (as, basis) => as.map((a) => `${a.lang}>${new URL(a.href).pathname.replace(basis, '')}${a.hreflang === 'en' && a.lang !== 'en' ? '(en)' : ''}${a.querySelector('small') ? '+Hinweis' : ''}`),
    BASIS_PFAD,
  );
  pruefe(
    'Sprachwahl auf /datenschutz/: en, tr, ar, ru, hy, vi → /en/privacy/ (tr/ar/ru/hy/vi mit hreflang=en und Hinweis in ihrer Sprache)',
    ziele.join() === 'de>/datenschutz/,en>/en/privacy/,tr>/en/privacy/(en)+Hinweis,ar>/en/privacy/(en)+Hinweis,ru>/en/privacy/(en)+Hinweis,hy>/en/privacy/(en)+Hinweis,vi>/en/privacy/(en)+Hinweis',
    ziele.join(),
  );
  await dsgvo.close();
  const en = await seite(ctx, '/en/terms/');
  const hinweis = await en.locator('.recht-hinweis').evaluate((e) => [...e.querySelectorAll('p')].map((p) => p.lang).join());
  const zurueck = await en.locator('.kopf .sprachwahl-liste a[lang="de"]').getAttribute('href');
  pruefe('Englische Rechtsseite: Hinweis auf Türkisch, Arabisch, Russisch, Armenisch und Vietnamesisch, „Deutsch“ führt zu /agb/', hinweis === 'tr,ar,ru,hy,vi' && zurueck.endsWith('/agb/'), `${hinweis} ${zurueck}`);
  await en.close();
  await ctx.close();
  // Keine automatische Weiterleitung auf Rechtsseiten – schon gar nicht in eine Sprache ohne Rechtstext
  for (const [name, opts, pfad] of [
    ['türkischer Browser auf /datenschutz/', { sprachen: ['tr-TR'] }, '/datenschutz/'],
    ['englischer Browser auf /agb/', { sprachen: ['en-GB'] }, '/agb/'],
    ['gespeicherte Wahl „ar“ auf /impressum/', { sprachen: ['de-DE'], gespeichert: 'ar' }, '/impressum/'],
  ]) {
    const c = await kontext(opts);
    const p = await c.newPage();
    await gehe(p, pfad);
    pruefe(`Rechtsseite ohne Weiterleitung: ${name}`, pfadVon(p) === pfad, pfadVon(p));
    await c.close();
  }
  // Alte Adressen (psm.regurk.ie): jedes Ziel der Weiterleitungsliste gibt es
  const karte = JSON.parse(readFileSync(resolve(import.meta.dirname, '../redirects/psm-regurk-ie.json'), 'utf8'));
  const kaputt = [];
  for (const { alt, neu } of karte.eintraege) {
    const r = await fetch(neu.replace('https://paketshopmanager.app', BASIS));
    if (r.status !== 200) kaputt.push(`${alt} → ${neu} (${r.status})`);
  }
  const pflicht = ['/impressum.html', '/de/privacy.html', '/de/terms.html', '/de/support.html', '/en/privacy.html', '/en/terms.html', '/en/support.html', '/'];
  const fehlt = pflicht.filter((x) => !karte.eintraege.some((e) => e.alt === 'https://psm.regurk.ie' + x));
  pruefe(`Weiterleitungsliste psm.regurk.ie: ${karte.eintraege.length} Einträge, alle Ziele erreichbar, alle alten Adressen dabei`, kaputt.length === 0 && fehlt.length === 0, kaputt.concat(fehlt).join(' ; '));
  if (BILDER) {
    mkdirSync(join(bildOrdner, 'recht'), { recursive: true });
    const c = await kontext();
    for (const [pfad, name] of [
      ['/datenschutz/', 'mobil-datenschutz.png'],
      ['/en/terms/', 'mobil-en-terms.png'],
      ['/impressum/', 'mobil-impressum.png'],
    ]) {
      const p = await seite(c, pfad);
      await p.screenshot({ path: bild(`recht/${name}`) });
      await p.close();
    }
    const p = await seite(c, '/support/');
    await p.screenshot({ path: bild('recht/mobil-support-voll.jpg'), fullPage: true, type: 'jpeg', quality: 70 });
    await p.close();
    await c.close();
  }
}

// ── 7f. Kontaktformular: Schalter, Seite, Links, Formular (Turnstile und Worker als Attrappen) ──────────────
// Der Worker (worker/index.ts) hat eigene Tests (npm run test:worker). Hier zählt die Seite: Labels, Fehler und
// Erfolg in der Sprache der Seite, Fokus, gesperrter Knopf beim Senden, Turnstile erst bei Benutzung, ohne
// JavaScript nur die Adressen, axe, rechts-nach-links, 360 px.
{
  const KONTAKT_SEITEN = SPRACHEN.map((l) => vor(l) + '/kontakt/');
  if (!KONTAKT) {
    const status = await Promise.all(KONTAKT_SEITEN.map(async (x) => (await fetch(BASIS + x)).status));
    pruefe('Schalter aus: /kontakt/ gibt es in keiner Sprache (404)', status.every((x) => x === 404), status.join());
    const c = await kontext({ ua: WINDOWS, breite: 1280, hoehe: 900 });
    for (const pfad of ['/support/', '/en/support/']) {
      const p = await seite(c, pfad);
      pruefe(`Schalter aus: ${pfad} ohne Verweis aufs Kontaktformular`, (await p.locator('[data-kontakt-link], .recht-kontakt').count()) === 0);
      await p.close();
    }
    await c.close();
  } else {
    const TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
    /** Stellt sich wie api.js von Turnstile (render=explicit&onload=…): Widget mit 300 px Mindestbreite und 65 px Höhe
     *  wie size „flexible“, Token nach 50 ms, reset liefert einen neuen. */
    const attrappe = () => {
      const w = window;
      w.__ts = { render: 0, reset: 0, remove: 0, optionen: null };
      w.turnstile = {
        render(el, o) {
          w.__ts.render++;
          w.__ts.optionen = { sitekey: o.sitekey, action: o.action, language: o.language, size: o.size };
          const box = document.createElement('div');
          box.style.cssText = 'min-width:300px;width:100%;height:65px;border:1px solid #767676;background:#fafafa';
          const f = document.createElement('iframe');
          f.title = 'Cloudflare Turnstile (Attrappe)';
          f.style.cssText = 'border:0;width:100%;height:100%';
          box.append(f);
          el.append(box);
          w.__ts.cb = o.callback;
          setTimeout(() => o.callback('XXXX.DUMMY.TOKEN.XXXX'), 50);
          return 'w1';
        },
        reset() {
          w.__ts.reset++;
          setTimeout(() => w.__ts.cb('XXXX.DUMMY.TOKEN.XXXX'), 50);
        },
        remove() {
          w.__ts.remove++;
        },
      };
      const m = document.currentScript && document.currentScript.src.match(/onload=([\w$]+)/);
      if (m && typeof w[m[1]] === 'function') w[m[1]]();
    };
    /** Kontext mit Attrappen: Turnstile-Script und /api/kontakt (Antworten der Reihe nach aus `antworten`). */
    async function formularKontext(opts = {}) {
      const c = await kontext({ ua: IPHONE, breite: 360, hoehe: 780, ...opts });
      const log = { turnstile: 0, anfragen: [] };
      const antworten = [];
      await c.route(/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/, (r) => {
        log.turnstile++;
        r.fulfill({ status: 200, contentType: 'text/javascript', body: `(${attrappe.toString()})();` });
      });
      await c.route(/\/api\/kontakt$/, async (r) => {
        const q = r.request();
        log.anfragen.push({ methode: q.method(), url: q.url(), art: q.headers()['content-type'], body: q.postDataJSON() });
        const [status, body, pause = 0] = antworten.shift() || [200, { ok: true }];
        if (pause) await new Promise((x) => setTimeout(x, pause));
        r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      });
      return { c, log, antworten };
    }
    const axeKontakt = async (p) => {
      if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: AXE });
      return p.evaluate(async () => {
        const e = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return e.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
      });
    };
    const ueberlauf = (p) =>
      p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll('main *')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.falle');
          })
          .slice(0, 2)
          .map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
      ]);
    const aktiv = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName.toLowerCase() || '');

    for (const l of SPRACHEN) {
      PRAEFIX = `[${l}] `;
      const k = T[l].kontakt;
      const pfad = vor(l) + '/kontakt/';
      const { c, log, antworten } = await formularKontext();
      const p = await seite(c, pfad);
      const fehler = [];
      // Aufbau: Labels in der Sprache der Seite, Honigtopf unsichtbar und nicht erreichbar, Adressen ausgeblendet
      const aufbau = await p.evaluate(() => {
        const label = (id) => document.querySelector(`label[for="${id}"]`)?.textContent.replace(/\s+/g, ' ').trim();
        const falle = document.querySelector('#k-website');
        return {
          name: label('k-name'),
          email: label('k-email'),
          nachricht: label('k-nachricht'),
          falleVersteckt: !!falle.closest('[aria-hidden="true"]') && falle.tabIndex === -1 && falle.closest('.falle').getBoundingClientRect().width <= 1,
          formSichtbar: document.querySelector('[data-kontakt-form]').offsetHeight > 0,
          adressenSichtbar: document.querySelector('[data-kontakt-ersatz]').offsetHeight > 0,
          pflicht: ['k-email', 'k-nachricht'].every((id) => document.getElementById(id).required),
          datenschutz: document.querySelector('.kontakt-datenschutz').textContent,
          datenschutzLink: new URL(document.querySelector('.kontakt-datenschutz a').href).pathname,
          titel: document.title,
        };
      });
      if (aufbau.name !== `${k.name} (${k.freiwillig})` || aufbau.email !== k.email || aufbau.nachricht !== k.nachricht) {
        fehler.push(`Labels: ${aufbau.name} | ${aufbau.email} | ${aufbau.nachricht}`);
      }
      if (!aufbau.falleVersteckt) fehler.push('Honigtopf sichtbar oder erreichbar');
      if (!aufbau.formSichtbar || aufbau.adressenSichtbar) fehler.push('mit JavaScript: Formular sichtbar, Adressen ausgeblendet');
      if (!aufbau.pflicht) fehler.push('Pflichtfelder ohne required');
      if (!/Resend/.test(aufbau.datenschutz) || !/Cloudflare Turnstile/.test(aufbau.datenschutz)) fehler.push('Datenschutz-Hinweis ohne Resend/Turnstile');
      if (aufbau.datenschutzLink.replace(BASIS_PFAD, '') !== (l === 'de' ? '/datenschutz/' : '/en/privacy/')) fehler.push(`Datenschutz-Link ${aufbau.datenschutzLink}`);
      pruefe(`Kontaktformular ${pfad}: Labels, Pflichtfelder, Honigtopf versteckt, Datenschutz-Hinweis mit Link`, fehler.length === 0, fehler.join(' ; '));
      pruefe(`${pfad}: Turnstile lädt nicht beim Öffnen der Seite (erst bei Benutzung)`, log.turnstile === 0, String(log.turnstile));

      // Leer absenden: Fehler am Feld, Fokus aufs erste falsche Feld, keine Anfrage
      await p.locator('[data-knopf]').click();
      await p.waitForTimeout(200);
      const leer = await p.evaluate(() => ({
        email: document.getElementById('k-email-fehler').textContent,
        nachricht: document.getElementById('k-nachricht-fehler').textContent,
        invalid: [...document.querySelectorAll('[aria-invalid="true"]')].map((e) => e.id).join(),
      }));
      pruefe(
        `${pfad}: leer absenden → Fehler in der Sprache der Seite, Fokus auf E-Mail, nichts verschickt`,
        leer.email === k.fehler.emailLeer && leer.nachricht === k.fehler.nachrichtKurz && leer.invalid === 'k-email,k-nachricht' && (await aktiv(p)) === 'k-email' && log.anfragen.length === 0,
        `${leer.email} | ${leer.nachricht} | ${leer.invalid} | ${await aktiv(p)}`,
      );
      const axeFehler = await axeKontakt(p);
      pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}, Feldfehler`, axeFehler.length === 0, axeFehler.join(' ; '));
      await p.fill('#k-email', 'name@beispiel');
      await p.locator('[data-knopf]').click();
      pruefe(`${pfad}: unvollständige E-Mail-Adresse wird erkannt`, (await p.textContent('#k-email-fehler')) === k.fehler.emailFalsch);

      // Turnstile wurde durch die Benutzung geladen, mit den richtigen Optionen
      await p.waitForTimeout(150);
      const ts = await p.evaluate(() => window.__ts && { render: window.__ts.render, ...window.__ts.optionen });
      pruefe(
        `${pfad}: Turnstile nach der ersten Eingabe geladen (action „kontakt“, size „flexible“, Site-Key gesetzt)`,
        log.turnstile === 1 && ts?.render === 1 && ts.action === 'kontakt' && ts.size === 'flexible' && /^\S{10,}$/.test(ts.sitekey || ''),
        JSON.stringify(ts),
      );

      // Gültig ausfüllen, Server lehnt Turnstile ab (verzögert): Knopf gesperrt, dann Meldung, Fokus, neues Widget-Token
      await p.fill('#k-name', 'Ayşe Yılmaz');
      await p.fill('#k-email', 'ayse@example.org');
      await p.fill('#k-nachricht', 'Hallo, wie lege ich ein zweites Regal an?');
      antworten.push([403, { ok: false, fehler: 'captcha' }, 500]);
      await p.locator('[data-knopf]').click();
      await p.waitForTimeout(150);
      const waehrend = await p.evaluate(() => {
        const b = document.querySelector('[data-knopf]');
        return { gesperrt: b.disabled, text: b.textContent, busy: document.querySelector('[data-kontakt-form]').getAttribute('aria-busy') };
      });
      await p.waitForTimeout(700);
      const danach = await p.evaluate(() => ({
        meldung: document.querySelector('[data-meldung]').textContent,
        frei: !document.querySelector('[data-knopf]').disabled,
        reset: window.__ts.reset,
      }));
      pruefe(
        `${pfad}: beim Senden Knopf gesperrt („${k.sendet}“), Ablehnung durch Turnstile → Meldung mit Fokus, Knopf wieder frei, neue Prüfung`,
        waehrend.gesperrt && waehrend.text === k.sendet && waehrend.busy === 'true' && danach.meldung === k.fehler.captcha && danach.frei && danach.reset === 1 && (await aktiv(p)) === 'p',
        `${JSON.stringify(waehrend)} ${JSON.stringify(danach)} ${await aktiv(p)}`,
      );
      const axeMeldung = await axeKontakt(p);
      pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}, Meldung`, axeMeldung.length === 0, axeMeldung.join(' ; '));
      const breit = await ueberlauf(p);
      pruefe(`${pfad}: mit Widget und Meldung nicht breiter als das Handy (360 px)`, breit[0] <= 0 && breit.length === 1, breit.join(' '));

      if (l === 'de') {
        // Versand scheitert: Meldung nennt die Support-Adresse. Feldfehler vom Server landen am Feld.
        await p.waitForTimeout(150);
        antworten.push([502, { ok: false, fehler: 'versand' }]);
        await p.locator('[data-knopf]').click();
        await p.waitForTimeout(400);
        const versand = await p.textContent('[data-meldung]');
        pruefe('/kontakt/: Versand scheitert → Meldung mit support@paketshopmanager.app', versand === k.fehler.versand.replace('{email}', 'support@paketshopmanager.app'), versand);
        await p.waitForTimeout(150);
        antworten.push([400, { ok: false, fehler: 'ungueltig', felder: { email: 'falsch' } }]);
        await p.locator('[data-knopf]').click();
        await p.waitForTimeout(400);
        pruefe(
          '/kontakt/: Feldfehler vom Server → Meldung am Feld, Fokus dort',
          (await p.textContent('#k-email-fehler')) === k.fehler.emailFalsch && (await aktiv(p)) === 'k-email',
          await aktiv(p),
        );
        await p.waitForTimeout(150);
        antworten.push([429, { ok: false, fehler: 'zu_viele' }]);
        await p.locator('[data-knopf]').click();
        await p.waitForTimeout(400);
        pruefe('/kontakt/: zu viele Nachrichten (429) → eigene Meldung', (await p.textContent('[data-meldung]')) === k.fehler.zuViele);
        await p.waitForTimeout(150);
      }

      // Erfolg: Dank in der Sprache der Seite mit der Adresse, Fokus auf der Überschrift, Formular weg
      const vorher = log.anfragen.length;
      antworten.push([200, { ok: true }]);
      await p.locator('[data-knopf]').click();
      await p.waitForTimeout(400);
      const erfolg = await p.evaluate(() => ({
        form: !document.querySelector('[data-kontakt-form]').hidden,
        titel: document.querySelector('[data-danke] h2[data-danke-titel]').textContent,
        text: document.querySelector('[data-danke-text]').textContent,
        fokus: document.activeElement === document.querySelector('[data-danke] h2[data-danke-titel]'),
        remove: window.__ts.remove,
      }));
      pruefe(
        `${pfad}: Erfolg → „${k.danke}“ mit der Adresse, Fokus auf der Überschrift, Formular weg`,
        !erfolg.form && erfolg.titel === k.danke && erfolg.text === k.dankeText.replace('{email}', l === 'ar' ? '\u2066ayse@example.org\u2069' : 'ayse@example.org') && erfolg.fokus && erfolg.remove === 1,
        JSON.stringify(erfolg),
      );
      const a = log.anfragen.at(-1);
      const sollBody = {
        name: 'Ayşe Yılmaz',
        email: 'ayse@example.org',
        nachricht: 'Hallo, wie lege ich ein zweites Regal an?',
        sprache: l,
        seite: BASIS_PFAD + pfad,
        website: '',
        'cf-turnstile-response': TOKEN,
      };
      pruefe(
        `${pfad}: Anfrage an den Worker: POST JSON auf ${BASIS_PFAD}/api/kontakt mit Sprache, Seite, Token und leerem Honigtopf`,
        log.anfragen.length === vorher + 1 && a.methode === 'POST' && a.art === 'application/json' && new URL(a.url).pathname === BASIS_PFAD + '/api/kontakt' && JSON.stringify(a.body) === JSON.stringify(sollBody),
        JSON.stringify(a),
      );
      const axeErfolg = await axeKontakt(p);
      pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}, Erfolg`, axeErfolg.length === 0, axeErfolg.join(' ; '));
      if (BILDER) {
        mkdirSync(join(bildOrdner, 'kontakt'), { recursive: true });
        await p.screenshot({ path: bild(`kontakt/mobil-${l}-erfolg.png`) });
      }
      await p.close();
      if (BILDER) {
        const q = await seite(c, pfad);
        await q.fill('#k-email', 'x');
        await q.locator('[data-knopf]').click();
        await q.waitForTimeout(300);
        await q.screenshot({ path: bild(`kontakt/mobil-${l}-fehler.jpg`), fullPage: true, type: 'jpeg', quality: 70 });
        await q.close();
      }
      await c.close();
    }
    PRAEFIX = '';

    // Rechts nach links: Richtung der Seite, Labels rechts, E-Mail-Feld links-nach-rechts, aber rechtsbündig
    {
      const { c } = await formularKontext();
      const p = await seite(c, '/ar/kontakt/');
      const r = await p.evaluate(() => ({
        dir: document.documentElement.dir,
        label: getComputedStyle(document.querySelector('label[for="k-email"]')).direction,
        feld: document.getElementById('k-email').dir,
        ausrichtung: getComputedStyle(document.getElementById('k-email')).textAlign,
      }));
      pruefe('/ar/kontakt/: rechts nach links, E-Mail-Feld ltr und rechtsbündig', r.dir === 'rtl' && r.label === 'rtl' && r.feld === 'ltr' && r.ausrichtung === 'right', JSON.stringify(r));
      await c.close();
    }

    // Ohne JavaScript: nur die beiden Adressen, kein Formular
    for (const l of ['de', 'ar']) {
      const c = await kontext({ js: false });
      const p = await c.newPage();
      await p.goto(BASIS + vor(l) + '/kontakt/');
      const r = await p.evaluate(() => ({
        form: document.querySelector('[data-kontakt-form]').offsetHeight,
        text: document.querySelector('.kontakt-ersatz-ohne-js').offsetHeight > 0,
        mails: [...document.querySelectorAll('[data-kontakt-ersatz] a[href^="mailto:"]')].filter((a) => a.offsetHeight > 0).map((a) => a.getAttribute('href').slice(7)).join(),
      }));
      pruefe(
        `${vor(l)}/kontakt/ ohne JavaScript: kein Formular, dafür support@ und hallo@`,
        r.form === 0 && r.text && r.mails === 'support@paketshopmanager.app,hallo@paketshopmanager.app',
        JSON.stringify(r),
      );
      await c.close();
    }

    // Turnstile lädt nicht (blockiert): Adressen erscheinen zusätzlich
    {
      const c = await kontext({ ua: IPHONE, breite: 360 });
      const p = await seite(c, '/kontakt/');
      await p.focus('#k-name');
      await p.waitForTimeout(500);
      const r = await p.evaluate(() => ({
        ersatz: document.querySelector('[data-kontakt-ersatz]').offsetHeight > 0,
        text: document.querySelector('.kontakt-ersatz-ohne-pruefung').offsetHeight > 0,
        ohneJs: document.querySelector('.kontakt-ersatz-ohne-js').offsetHeight > 0,
      }));
      pruefe('/kontakt/: lädt Turnstile nicht, stehen die Adressen da (mit eigenem Hinweis)', r.ersatz && r.text && !r.ohneJs, JSON.stringify(r));
      await c.close();
    }

    // Support-Seiten verweisen aufs Formular (unter dem unveränderten Rechtstext)
    {
      const c = await kontext({ ua: WINDOWS, breite: 1280, hoehe: 900 });
      for (const [pfad, ziel] of [['/support/', '/kontakt/'], ['/en/support/', '/en/kontakt/']]) {
        const p = await seite(c, pfad);
        const href = await p.locator('.recht-kontakt a[data-kontakt-link]').getAttribute('href');
        const imText = await p.locator('.recht-text [data-kontakt-link]').count();
        pruefe(`${pfad} verweist auf ${ziel} (außerhalb des Rechtstexts)`, href === BASIS_PFAD + ziel && imText === 0, href);
        await p.close();
      }
      await c.close();
    }

    // Slide 10 „Schreib uns“ auf der Startseite und den Reel-Landepfaden: dasselbe Formular, letzte Slide in <main>
    // (nach dem Schluss-CTA, vor dem Steckbrief), Story-Leiste mit einem Segment je Slide, Turnstile erst bei
    // Benutzung (auch nicht beim Durchscrollen), eindeutige ids, axe, 360 px, rechts nach links.
    const axeAbschnitt = async (p) => {
      if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: AXE });
      return p.evaluate(async () => {
        const e = await window.axe.run({ include: [['#kontakt']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return e.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
      });
    };
    for (const l of SPRACHEN) {
      PRAEFIX = `[${l}] `;
      const k = T[l].kontakt;
      for (const seitenpfad of l === 'de' || l === 'ar' ? ['/', '/schlange/'] : ['/']) {
        const pfad = vor(l) + seitenpfad;
        const { c, log, antworten } = await formularKontext();
        const p = await seite(c, pfad);
        const fehler = [];
        await p.addStyleTag({ content: 'main > section, .steckbrief { content-visibility: visible !important; }' });
        await durchscrollen(p, 700, 60);
        await p.waitForTimeout(300);
        const aufbau = await p.evaluate(() => {
          const abschnitte = [...document.querySelectorAll('main > section')];
          const k = document.getElementById('kontakt');
          const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
          const segmente = [...document.querySelectorAll('.story-leiste > span')];
          return {
            letzte: abschnitte.at(-1) === k,
            davor: abschnitte.at(-2)?.id,
            danach: k?.parentElement?.nextElementSibling?.classList.contains('steckbrief') || document.querySelector('main + .steckbrief') !== null,
            farbe: k?.classList.contains('slide-flieder'),
            nr: k?.querySelector('.fach-nr')?.textContent,
            titel: k?.querySelector('h2')?.textContent.trim(),
            formulare: document.querySelectorAll('[data-kontakt-form]').length,
            label: document.querySelector('label[for="ks-email"]')?.textContent.trim(),
            doppelt: ids.filter((x, i) => ids.indexOf(x) !== i),
            abschnitte: abschnitte.length,
            segmente: segmente.length,
            sichtbar: segmente.filter((x) => !x.hidden).length,
            formSichtbar: k?.querySelector('[data-kontakt-form]').offsetHeight > 0,
            adressen: k?.querySelector('[data-kontakt-ersatz]').offsetHeight > 0,
            datenschutzLink: new URL(k?.querySelector('.kontakt-datenschutz a').href).pathname,
          };
        });
        if (!aufbau.letzte || aufbau.davor !== 'download' || !aufbau.danach) fehler.push(`Stelle: letzte ${aufbau.letzte}, davor ${aufbau.davor}, Steckbrief danach ${aufbau.danach}`);
        if (!aufbau.farbe || aufbau.nr !== '10' || aufbau.titel !== k.h1) fehler.push(`Kopf: ${aufbau.farbe} ${aufbau.nr} ${aufbau.titel}`);
        if (aufbau.formulare !== 1 || aufbau.label !== k.email) fehler.push(`Formular: ${aufbau.formulare} ${aufbau.label}`);
        if (aufbau.doppelt.length) fehler.push(`doppelte ids: ${aufbau.doppelt.join(' ')}`);
        if (aufbau.sichtbar !== aufbau.abschnitte || aufbau.segmente < aufbau.abschnitte) fehler.push(`Story-Leiste ${aufbau.sichtbar}/${aufbau.segmente} für ${aufbau.abschnitte} Slides`);
        if (!aufbau.formSichtbar || aufbau.adressen) fehler.push('mit JavaScript: Formular sichtbar, Adressen ausgeblendet');
        if (aufbau.datenschutzLink.replace(BASIS_PFAD, '') !== (l === 'de' ? '/datenschutz/' : '/en/privacy/')) fehler.push(`Datenschutz-Link ${aufbau.datenschutzLink}`);
        pruefe(
          `${pfad}: Slide 10 „${k.h1}“ als letzte Slide (nach dem Schluss-CTA, vor dem Steckbrief), Flieder, ids eindeutig, Story-Leiste ${aufbau.sichtbar} Segmente`,
          fehler.length === 0,
          fehler.join(' ; '),
        );
        pruefe(`${pfad}: Turnstile lädt nicht beim Öffnen und nicht beim Durchscrollen`, log.turnstile === 0, String(log.turnstile));
        const axeStart = await axeAbschnitt(p);
        pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}#kontakt`, axeStart.length === 0, axeStart.join(' ; '));

        // Benutzung: leer absenden → Feldfehler; Turnstile erst jetzt; axe mit Fehlern; nicht breiter als 360 px
        await p.locator('#kontakt [data-knopf]').click();
        await p.waitForTimeout(250);
        const leer = await p.evaluate(() => ({
          email: document.getElementById('ks-email-fehler').textContent,
          fokus: document.activeElement?.id,
          ts: window.__ts && window.__ts.render,
        }));
        pruefe(
          `${pfad}: leer absenden → Fehler in der Sprache der Seite, Fokus auf E-Mail; Turnstile jetzt geladen`,
          leer.email === k.fehler.emailLeer && leer.fokus === 'ks-email' && log.turnstile === 1 && leer.ts === 1 && log.anfragen.length === 0,
          JSON.stringify(leer),
        );
        const axeFehler = await axeAbschnitt(p);
        pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}#kontakt, Feldfehler`, axeFehler.length === 0, axeFehler.join(' ; '));
        // Die gedrehten Sticker anderer Slides dürfen über ihren Rand ragen (abgeschnitten); hier zählt Slide 10.
        const breit = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          ...[...document.querySelectorAll('#kontakt *')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.falle');
            })
            .slice(0, 2)
            .map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
        ]);
        pruefe(`${pfad}: Seite und Slide 10 mit Formular, Widget und Fehlern nicht breiter als das Handy (360 px)`, breit[0] <= 0 && breit.length === 1, breit.join(' '));
        if (l === 'ar') {
          const r = await p.evaluate(() => ({
            dir: document.documentElement.dir,
            label: getComputedStyle(document.querySelector('label[for="ks-email"]')).direction,
            feld: document.getElementById('ks-email').dir,
            ausrichtung: getComputedStyle(document.getElementById('ks-email')).textAlign,
          }));
          pruefe(`${pfad}#kontakt: rechts nach links, E-Mail-Feld ltr und rechtsbündig`, r.dir === 'rtl' && r.label === 'rtl' && r.feld === 'ltr' && r.ausrichtung === 'right', JSON.stringify(r));
        }

        // Absenden: Anfrage mit Seite und Sprache, Danke-Meldung als h3 mit Fokus
        await p.fill('#ks-email', 'ayse@example.org');
        await p.fill('#ks-nachricht', 'Hallo, wie lege ich ein zweites Regal an?');
        antworten.push([200, { ok: true }]);
        await p.locator('#kontakt [data-knopf]').click();
        await p.waitForTimeout(400);
        const erfolg = await p.evaluate(() => ({
          form: !document.querySelector('#kontakt [data-kontakt-form]').hidden,
          titel: document.querySelector('#kontakt [data-danke] h3[data-danke-titel]')?.textContent,
          fokus: document.activeElement === document.querySelector('#kontakt [data-danke-titel]'),
        }));
        const a = log.anfragen.at(-1);
        pruefe(
          `${pfad}: Absenden → Anfrage mit Sprache „${l}“ und Seite ${BASIS_PFAD + pfad}, Danke-Meldung (h3) mit Fokus`,
          !erfolg.form && erfolg.titel === k.danke && erfolg.fokus && a?.body.sprache === l && a?.body.seite === BASIS_PFAD + pfad && a?.body.name === '',
          JSON.stringify({ erfolg, a: a?.body }),
        );
        const axeErfolg = await axeAbschnitt(p);
        pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${pfad}#kontakt, Erfolg`, axeErfolg.length === 0, axeErfolg.join(' ; '));
        if (BILDER && seitenpfad === '/') {
          mkdirSync(join(bildOrdner, 'kontakt'), { recursive: true });
          await p.locator('#kontakt').screenshot({ path: bild(`kontakt/start-${l}-erfolg.png`) });
        }
        await c.close();
      }
    }
    PRAEFIX = '';

    // Startseite ohne JavaScript: in Slide 10 nur die beiden Adressen
    {
      const c = await kontext({ js: false });
      const p = await c.newPage();
      await p.goto(BASIS + '/');
      const r = await p.evaluate(() => ({
        form: document.querySelector('#kontakt [data-kontakt-form]').offsetHeight,
        mails: [...document.querySelectorAll('#kontakt [data-kontakt-ersatz] a[href^="mailto:"]')].filter((a) => a.offsetHeight > 0).map((a) => a.getAttribute('href').slice(7)).join(),
      }));
      pruefe('/ ohne JavaScript: Slide 10 ohne Formular, dafür support@ und hallo@', r.form === 0 && r.mails === 'support@paketshopmanager.app,hallo@paketshopmanager.app', JSON.stringify(r));
      await c.close();
    }

    // Budget (AGENTS.md, Abschnitt 8): Startseite samt Slide 10 ohne Videos ≤ 300 KB, nichts von außen beim Laden
    {
      const c = await kontext({ ua: IPHONE, breite: 390, hoehe: 844 });
      const fremd = [];
      c.on('request', (q) => {
        if (!q.url().startsWith(LOKAL)) fremd.push(q.url());
      });
      const p = await seite(c, '/');
      await p.addStyleTag({ content: 'main > section, .steckbrief { content-visibility: visible !important; }' });
      await durchscrollen(p, 600, 80);
      await p.waitForTimeout(400);
      const bytes = await p.evaluate(() =>
        [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
          .filter((e) => !/\.(mp4|webm)(\?|$)/.test(e.name))
          .reduce((s, e) => s + (e.encodedBodySize || 0), 0),
      );
      pruefe(`Startseite mit Slide 10, ganz durchgescrollt, ohne Videos: ${Math.round(bytes / 1024)} KB (≤ 300 KB), kein Fremd-Request`, bytes <= 300 * 1024 && fremd.length === 0, fremd.slice(0, 3).join(' '));
      await c.close();
    }
  }
}

// ── 7g. Reichweitenmessung (PostHog): nur live mit Schlüssel, ohne Cookies und Speicher, Widerspruch, Ereignisse ──
// Drei eigene Builds in .tmp/auswertung/. Ein kleiner Server spielt Website und Kontakt-Worker; jede Anfrage an /api/a/…
// geht durch die echte Worker-Funktion (worker/auswertung.ts), erst dahinter steht eine Attrappe für PostHog. Ein eigener
// Chrome löst nur den Namen dieses Servers auf, es kann also nichts nach außen gehen. Der Name ist absichtlich nicht
// localhost: Dort probiert posthog-js keine Cookies aus, auf der echten Domain schon. Er gilt als sicher (wie https),
// damit der Browser Sec-Fetch-* mitschickt. Die Browserkennung kommt als Startparameter: Beim Verlassen der Seite gilt die Kennung des Kontexts nicht mehr, und PostHog verwirft „HeadlessChrome“.
{
  const { auswertung } = await import('../worker/auswertung.ts');
  const wurzel = resolve(import.meta.dirname, '..');
  const ordner = join(wurzel, '.tmp/auswertung');
  rmSync(ordner, { recursive: true, force: true });
  const baue = (name, env) => {
    const sauber = { ...process.env, SITE_URL: 'https://paketshopmanager.app', BASE_PATH: '/', SITE_LAUNCHED: '', POSTHOG_PROJECT_KEY: '', ...env };
    execSync(`npx astro build --outDir ${JSON.stringify(join(ordner, name))}`, { cwd: wurzel, stdio: 'ignore', env: sauber });
    return join(ordner, name);
  };
  const DIST = {
    an: baue('an', { SITE_LAUNCHED: 'true', POSTHOG_PROJECT_KEY: 'phc_test' }),
    ohneSchluessel: baue('ohne-schluessel', { SITE_LAUNCHED: 'true' }),
    vorschau: baue('vorschau', { POSTHOG_PROJECT_KEY: 'phc_test' }),
  };
  let geheimAbgelehnt = false;
  try {
    baue('geheim', { SITE_LAUNCHED: 'true', POSTHOG_PROJECT_KEY: 'phx_test' });
  } catch {
    geheimAbgelehnt = true;
  }
  pruefe('Auswertung: Build lehnt einen persönlichen Schlüssel (phx_…) ab', geheimAbgelehnt);

  const ART = { html: 'text/html; charset=utf-8', js: 'text/javascript', svg: 'image/svg+xml', xml: 'application/xml', txt: 'text/plain' };
  let dist = DIST.an;
  /** Was bei PostHog angekommen wäre, und welche Dateien geladen wurden. */
  let ereignisse = [];
  let rohdaten = '';
  let geladen = [];
  /** Jede Anfrage an /api/a/… über alle Teile dieses Abschnitts: Antwort des Workers und Herkunft laut Browser. */
  const amWorker = [];
  /** Was Cloudflare am Live-Worker in request.cf mitgibt (Ausschnitt); Koordinaten und PLZ dürfen nie weiter. */
  const CF = { country: 'DE', region: 'Berlin', city: 'Berlin', latitude: '52.52', longitude: '13.40', postalCode: '10115', timezone: 'Europe/Berlin' };
  /** Wie die Anfragen bei PostHog ankämen (URL, Content-Type). */
  let weitergereicht = [];
  const merke = async (pfad, anfrage) => {
    weitergereicht.push({ url: anfrage.url, art: anfrage.headers.get('Content-Type') });
    let b = Buffer.from(await anfrage.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
    const text = b.toString('utf8');
    rohdaten += text;
    try {
      const j = JSON.parse(text);
      ereignisse.push(...(j.batch || [j]).map((e) => ({ pfad, name: e.event, ...e.properties })));
    } catch {
      ereignisse.push({ pfad, name: 'unlesbar' });
    }
    return Response.json({ status: 'Ok' });
  };
  const server = createServer((q, r) => {
    const { pathname } = new URL(q.url, 'http://x');
    const teile = [];
    q.on('data', (x) => teile.push(x));
    q.on('end', async () => {
      if (pathname.startsWith('/api/a/')) {
        const body = q.method === 'GET' || q.method === 'HEAD' ? {} : { body: Buffer.concat(teile) };
        const anfrage = new Request(HOST + q.url, { method: q.method, headers: q.headers, ...body });
        Object.defineProperty(anfrage, 'cf', { value: CF });
        const antwort = await auswertung(anfrage, (a) => merke(pathname, a));
        amWorker.push({ pfad: `${q.method} ${pathname}`, status: antwort.status, herkunft: q.headers.origin, site: q.headers['sec-fetch-site'], art: q.headers['sec-fetch-mode'] });
        r.writeHead(antwort.status, Object.fromEntries(antwort.headers));
        return r.end(Buffer.from(await antwort.arrayBuffer()));
      }
      if (pathname === '/api/kontakt') {
        r.setHeader('Content-Type', 'application/json');
        return r.end('{"ok":true}');
      }
      geladen.push(pathname);
      const datei = join(dist, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
      const da = existsSync(datei);
      r.statusCode = da ? 200 : 404;
      r.setHeader('Content-Type', ART[(da ? datei : '.html').split('.').pop()] || 'application/octet-stream');
      let inhalt = readFileSync(da ? datei : join(dist, '404.html'));
      // Für video_play einen Test-Clip einsetzen (gleicher Aufbau wie Clip.astro), unabhängig von den echten Clips.
      if (/[?&]testclip=1/.test(q.url)) inhalt = inhalt.toString().replace('</main>', '<figure class="clip" data-clip="test-clip"><video muted></video></figure></main>');
      r.end(inhalt);
    });
  });
  await new Promise((x) => server.listen(0, '127.0.0.1', x));
  const HOST = `http://paketshopmanager.test:${server.address().port}`;
  const chrome = {
    args: [`--user-agent=${WINDOWS}`, '--disable-blink-features=AutomationControlled', '--host-resolver-rules=MAP paketshopmanager.test 127.0.0.1, MAP * ~NOTFOUND', `--unsafely-treat-insecure-origin-as-secure=${HOST}`],
  };
  const eigener = await chromium.launch({ channel: 'chrome', ...chrome }).catch(() => chromium.launch(chrome));
  const fremd = [];
  /** Neuer Besucher (leerer Browser). Jeder Schreibzugriff auf Cookies, localStorage, sessionStorage und IndexedDB landet in `spur`. */
  async function besucher({ gpc = false } = {}) {
    const ctx = await eigener.newContext({ viewport: { width: 1280, height: 900 }, locale: 'de-DE' });
    const spur = [];
    await ctx.exposeBinding('__spur', (_q, x) => void spur.push(x));
    await ctx.addInitScript((gpc) => {
      if (gpc) Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true });
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        window.__spur(`${this === localStorage ? 'localStorage' : 'sessionStorage'}:${k}`);
        return setItem.call(this, k, v);
      };
      const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
      Object.defineProperty(Document.prototype, 'cookie', {
        configurable: true,
        get() {
          return cookie.get.call(this);
        },
        set(v) {
          window.__spur('cookie:' + String(v).split('=')[0]);
          cookie.set.call(this, v);
        },
      });
      const open = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (...a) {
        window.__spur('indexedDB:' + a[0]);
        return open.apply(this, a);
      };
    }, gpc);
    await ctx.route('**/*', (r) => {
      const u = r.request().url();
      if (u.startsWith(HOST) || u.startsWith('data:')) return r.continue();
      if (/^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(u)) return r.fulfill({ status: 204, body: '' });
      if (u.includes(TURNSTILE)) {
        const js = "window.turnstile={render:(e,o)=>(setTimeout(()=>o.callback('T'),10),'w'),reset(){},remove(){}};psmTurnstileBereit();";
        return r.fulfill({ status: 200, contentType: 'text/javascript', body: js });
      }
      fremd.push(u);
      return r.abort();
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => fehlerKonsole.push(`Auswertung: ${e.message}`));
    return { ctx, p, spur };
  }
  const neu = () => ((ereignisse = []), (geladen = []), (rohdaten = ''), (weitergereicht = []));
  /** Warten, bis `n` Ereignisse mit diesem Namen da sind (PostHog sammelt bis zu 3 Sekunden). */
  async function warteAuf(name, n = 1) {
    for (let i = 0; i < 60 && ereignisse.filter((e) => e.name === name).length < n; i++) await new Promise((x) => setTimeout(x, 100));
    return ereignisse.filter((e) => e.name === name);
  }
  const ruhe = () => new Promise((x) => setTimeout(x, 4500)); // länger als Nachladen (≤ 2 s) und Sammeln (3 s) bei PostHog
  const chunk = () => geladen.filter((x) => /\/auswertung\.[^/]+\.js$/.test(x));
  const speicher = (p) => p.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);

  // (a) und (b): Seitenaufruf kommt an, erst nach dem Laden, Kampagne bleibt, nichts wird gespeichert
  {
    const { ctx, p, spur } = await besucher();
    neu();
    await p.goto(`${HOST}/schlange/?utm_source=instagram&utm_medium=paid&utm_campaign=herbst&fbclid=GEHEIM&igsh=GEHEIM`);
    const [auf] = await warteAuf('$pageview');
    const zeit = await p.evaluate(() => ({
      load: performance.getEntriesByType('navigation')[0].loadEventStart,
      chunk: performance.getEntriesByType('resource').find((e) => /\/auswertung\.[^/]+\.js$/.test(e.name))?.startTime ?? -1,
    }));
    pruefe('Auswertung an: Seitenaufruf geht an die eigene Adresse /api/a/…', !!auf && auf.pfad.startsWith('/api/a/') && auf.token === 'phc_test', auf ? `${auf.pfad} ${auf.$pathname}` : 'kein $pageview');
    pruefe('Auswertung: PostHog lädt erst nach dem Laden der Seite', zeit.load > 0 && zeit.chunk >= zeit.load, `load ${Math.round(zeit.load)} ms, PostHog ${Math.round(zeit.chunk)} ms`);
    pruefe('Auswertung: cookieless an, keine eigene Besucher-Kennung, kein Profil', auf?.$cookieless_mode === true && auf.distinct_id === '$posthog_cookieless' && !auf.$device_id && !auf.$session_id && auf.$process_person_profile === false);
    pruefe('Auswertung: Kampagne (utm_*), Sprache und Seitenart am Ereignis', auf?.utm_source === 'instagram' && auf.utm_medium === 'paid' && auf.utm_campaign === 'herbst' && auf.lang === 'de' && auf.page_type === 'reel');
    await p.evaluate(() => scrollTo({ top: 2500, behavior: 'instant' }));
    await p.waitForTimeout(400);
    await p.locator('details[data-faq] summary').first().click();
    // Über einen Link weiter: Nur so steht die alte Adresse (mit fbclid) als verweisende Adresse am nächsten Aufruf.
    await Promise.all([p.waitForURL(/\/agb\/$/), p.locator('.fuss-links a[href="/agb/"]').click()]);
    const [ab] = await warteAuf('$pageleave');
    pruefe('Auswertung: Verweildauer und Scrolltiefe beim Verlassen der Seite', ab?.$prev_pageview_duration > 0 && ab.$prev_pageview_max_scroll_percentage > 0, ab ? `${ab.$prev_pageview_duration} s, ${Math.round(ab.$prev_pageview_max_scroll_percentage * 100)} %` : 'kein $pageleave');
    const ohneOrt = ereignisse.filter((e) => e.$geoip_country_code !== 'DE' || e.$geoip_country_name !== 'Germany' || e.$geoip_subdivision_1_name !== 'Berlin' || e.$geoip_city_name !== 'Berlin');
    pruefe(
      `Standort: jedes Ereignis bekommt im Worker Land, Region und Stadt aus request.cf, nie Koordinaten oder PLZ (${ereignisse.length} Ereignisse)`,
      ereignisse.length >= 3 && ohneOrt.length === 0 && !/52\.52|13\.40|10115|latitude|longitude|postal/.test(rohdaten),
      ohneOrt.map((e) => e.name).join(' '),
    );
    pruefe(
      'Standort: Der Worker liest jede Anfrage (fetch als JSON, Beacon als Base64) und schickt sie als JSON ohne compression weiter',
      weitergereicht.length > 0 && weitergereicht.every((x) => x.art === 'application/json' && !x.url.includes('compression')),
      [...new Set(weitergereicht.map((x) => `${x.art} ${new URL(x.url).search}`))].join(' ; '),
    );
    const klick = (await warteAuf('$autocapture'))[0];
    pruefe('Auswertung: Klicks werden erfasst (Autocapture)', /summary/.test(klick?.$elements_chain || ''));
    const zweite = (await warteAuf('$pageview', 2))[1];
    pruefe('Auswertung: Klick-Kennungen (fbclid, igsh) gehen nicht raus, auch nicht in der verweisenden Adresse', /fbclid=<masked>/.test(zweite?.$referrer || '') && !rohdaten.includes('GEHEIM'), zweite?.$referrer);
    const cookies = await ctx.cookies();
    const rest = await speicher(p);
    pruefe('Auswertung schreibt kein Cookie und keinen Speicher-Eintrag, auch nicht kurz zur Probe', spur.length === 0 && cookies.length === 0 && rest.length === 0, [...spur, ...cookies.map((c) => c.name), ...rest].join(' '));
    pruefe('Auswertung lädt nichts nach außer der eigenen Datei, keine Feature-Flags, keine Aufzeichnung', chunk().length > 0 && ereignisse.every((e) => e.pfad === '/api/a/e/') && !ereignisse.some((e) => /snapshot|feature_flag|heatmap|web_vitals|survey/.test(e.name)), [...new Set(ereignisse.map((e) => `${e.pfad} ${e.name}`))].join(' ; '));
    await ctx.close();
  }
  {
    const { ctx, p } = await besucher();
    const falsch = [];
    const arten = { '/': 'home', '/tr/preis/': 'reel', '/ar/regal/2/': 'shelf', '/vi/kontakt/': 'contact', '/datenschutz/': 'legal', '/en/terms/': 'legal', '/impressum/': 'legal', '/en/support/': 'support', '/hy/qr/': 'qr', '/gibt-es-nicht/': '404', '/ru/404/': '404' };
    for (const [pfad, art] of Object.entries(arten)) {
      neu();
      await p.goto(HOST + pfad);
      const [e] = await warteAuf('$pageview');
      if (e?.page_type !== art || e?.lang !== spracheVon(pfad) || e?.$pathname !== pfad) falsch.push(`${pfad}: ${e?.page_type} ${e?.lang}`);
    }
    pruefe(`Auswertung: Seitenart und Sprache auf ${Object.keys(arten).length} Seitentypen richtig`, falsch.length === 0, falsch.join(' ; '));
    await ctx.close();
  }

  // (f) Store-Klicks, Sprachwechsel, Kontaktformular
  {
    const { ctx, p, spur } = await besucher();
    neu();
    await p.goto(`${HOST}/tr/`);
    await warteAuf('$pageview');
    const ist = [];
    for (const [sel, soll] of [
      ['.hero a.knopf[data-store="ios"]', 'apple hero'],
      ['.hero a.knopf[data-store="android"]', 'google hero'],
      ['[data-platz="preis"] a.knopf[data-store="ios"]', 'apple price'],
      ['[data-platz="regal"] a.knopf[data-store="android"]', 'google shelf'],
      ['[data-platz="ende"] a[data-store="ios"]', 'apple closing'],
      ['#download-leiste a[data-store="android"]', 'google sticky_bar'],
    ]) {
      const vorher = ereignisse.filter((e) => e.name === 'store_click').length;
      await p.locator(sel).first().dispatchEvent('click'); // auch die auf dem Desktop ausgeblendete Leiste
      const e = (await warteAuf('store_click', vorher + 1))[vorher];
      if (`${e?.store} ${e?.position}` !== soll || e?.campaign !== 'web' || e?.lang !== 'tr' || e?.page_type !== 'home') ist.push(`${soll}: ${e?.store} ${e?.position} ${e?.campaign} ${e?.lang}`);
    }
    pruefe('store_click: App Store und Google Play an jeder Stelle (hero, price, shelf, closing, sticky_bar) mit Kampagne und Sprache', ist.length === 0, ist.join(' ; '));
    await p.locator('.kopf .sprachwahl summary').click();
    await Promise.all([p.waitForURL(/\/ru\/$/), p.locator('.kopf .sprachwahl a[lang="ru"]').click()]);
    const [w] = await warteAuf('language_switch');
    pruefe('language_switch: von tr nach ru', w?.from === 'tr' && w.to === 'ru', `${w?.from} ${w?.to}`);
    await p.goto(`${HOST}/en/kontakt/`);
    await warteAuf('$pageview', 3);
    await p.locator('#k-name').fill('Testname-XQ1');
    await p.locator('#k-email').fill('testadresse-xq2@example.org');
    await p.locator('#k-nachricht').fill('Testnachricht-XQ3 mit genug Zeichen');
    await p.waitForTimeout(200);
    await p.locator('[data-knopf]').click();
    const [k] = await warteAuf('contact_submitted');
    await p.locator('[data-danke-text]').click(); // die Danke-Meldung nennt die E-Mail-Adresse
    await p.goto(`${HOST}/en/`);
    await warteAuf('$pageview', 4);
    pruefe('contact_submitted nach erfolgreichem Senden, mit Sprache', k?.lang === 'en' && k.page_type === 'contact');
    pruefe('Nichts aus dem Kontaktformular geht an PostHog', !/XQ1|xq2|XQ3/i.test(rohdaten));
    pruefe('Nach Klicks, Sprachwechsel und Formular ist nur die gewählte Sprache gespeichert', [...new Set(spur)].join() === 'localStorage:psm-sprache' && (await ctx.cookies()).length === 0, [...new Set(spur)].join(' '));
    await ctx.close();
    // Jeder Store-Link jeder gebauten Seite hat Store und Stelle, sonst zählt er nicht.
    const ohne = [];
    let links = 0;
    const c = await kontext({ ua: WINDOWS, breite: 1280, hoehe: 900 });
    const q = await c.newPage();
    for (const datei of readdirSync(DIST.an, { recursive: true }).filter((x) => x.endsWith('.html'))) {
      const liste = await q.evaluate((html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return [...doc.querySelectorAll('a[href*="apps.apple.com"], a[href*="play.google.com"]')].map((a) => !!a.dataset.store && !!a.closest('[data-platz]'));
      }, readFileSync(join(DIST.an, datei), 'utf8'));
      links += liste.length;
      if (liste.includes(false)) ohne.push(datei);
    }
    await c.close();
    pruefe(`Alle ${links} Store-Links aller Seiten werden gezählt (data-store und data-platz)`, links > 100 && ohne.length === 0, ohne.slice(0, 4).join(' '));
  }

  // Die übrigen Ereignisse der Seite: FAQ, Mini-Suche (einmal, ohne Text), Video (einmal je Clip), Regal, Plan B, QR-Weiche
  {
    const { ctx, p } = await besucher();
    neu();
    await p.goto(`${HOST}/?testclip=1`);
    await warteAuf('$pageview');
    await p.locator('details[data-faq] summary').nth(1).click();
    const feld = p.locator('[data-demo] input').first();
    await feld.fill('MülXQ7');
    await feld.fill('BeckXQ8');
    for (let i = 0; i < 3; i++) await p.locator('[data-clip="test-clip"] video').dispatchEvent('play');
    await p.locator('[data-regal-mehr]').click();
    const [faq] = await warteAuf('faq_open');
    const demo = await warteAuf('demo_used');
    const video = await warteAuf('video_play');
    const [regal] = await warteAuf('feed_more');
    await ruhe();
    pruefe('faq_open mit der Kennung der Frage', faq?.question === '02-ohne-abo', faq?.question);
    pruefe('demo_used einmal je Seitenaufruf, ohne den getippten Text', ereignisse.filter((e) => e.name === 'demo_used').length === 1 && demo.length === 1 && !/XQ7|XQ8/.test(rohdaten));
    pruefe('video_play einmal je Clip, mit Kennung des Clips', ereignisse.filter((e) => e.name === 'video_play').length === 1 && video[0]?.clip === 'test-clip', video.map((e) => e.clip).join());
    pruefe('feed_more beim Nachladen des Regals (Knopf)', regal?.automatic === false);
    await ctx.close();
    const ig = await eigener.newContext({ userAgent: IPHONE_INSTAGRAM, viewport: { width: 390, height: 844 }, locale: 'de-DE' });
    await ig.route(/apps\.apple\.com|play\.google\.com/, (r) => r.fulfill({ status: 204, body: '' }));
    const q = await ig.newPage();
    neu();
    await q.goto(`${HOST}/`);
    await warteAuf('$pageview');
    await q.locator('.hero a.knopf[data-store="ios"]').click();
    const [blatt] = await warteAuf('fallback_shown');
    await q.locator('#plan-b [data-kopieren]').click();
    const [kopie] = await warteAuf('fallback_copy');
    pruefe('fallback_shown und fallback_copy im Instagram-Browser (Plan-B-Blatt)', blatt?.store === 'apple' && !!kopie);
    neu();
    const android = await eigener.newContext({ userAgent: ANDROID, locale: 'de-DE' });
    await android.route(/apps\.apple\.com|play\.google\.com/, (r) => r.fulfill({ status: 204, body: '' }));
    const w = await android.newPage();
    await w.goto(`${HOST}/qr/?c=flyer1`).catch(() => {});
    const [qr] = await warteAuf('store_click');
    pruefe('QR-Weiche: store_click mit position qr_redirect und Kampagne des Codes', qr?.position === 'qr_redirect' && qr.store === 'google' && qr.campaign === 'flyer1-qr' && qr.page_type === 'qr', `${qr?.position} ${qr?.campaign}`);
    await ig.close();
    await android.close();
  }

  // (c) Widerspruch über den Knopf und Global Privacy Control
  for (const [pfad, andere] of [['/datenschutz/', '/'], ['/en/privacy/', '/tr/schlange/']]) {
    const { ctx, p } = await besucher();
    neu();
    await p.goto(HOST + pfad);
    await warteAuf('$pageview');
    const knopf = p.locator('[data-auswertung-schalter]');
    const anText = await knopf.innerText();
    await knopf.click();
    const aus = { knopf: await knopf.innerText(), stand: await p.locator('[data-auswertung-stand]').innerText(), da: await p.evaluate(() => JSON.stringify({ ...localStorage })) };
    neu();
    await p.locator('.recht-text h1').click();
    await p.goto(HOST + andere);
    await p.locator('a[data-store]').first().dispatchEvent('click');
    await ruhe();
    pruefe(`Widerspruch auf ${pfad}: nur psm_keine_auswertung=1 gespeichert, Knopf und Meldung wechseln`, aus.da === '{"psm_keine_auswertung":"1"}' && aus.knopf !== anText && aus.stand.length > 10, JSON.stringify(aus));
    pruefe(`Nach dem Widerspruch auf ${pfad} geht nichts mehr raus (auch nicht beim Verlassen), PostHog lädt nicht`, ereignisse.length === 0 && chunk().length === 0, `${ereignisse.map((e) => e.name).join()} ${chunk().join()}`);
    await p.goto(HOST + pfad);
    await knopf.click();
    const wieder = { knopf: await knopf.innerText(), da: await speicher(p) };
    neu();
    await p.goto(HOST + andere);
    pruefe(`Widerspruch auf ${pfad} aufheben: Eintrag weg, Messung läuft wieder`, wieder.knopf === anText && wieder.da.length === 0 && (await warteAuf('$pageview')).length === 1, JSON.stringify(wieder));
    await ctx.close();
  }
  {
    const { ctx, p } = await besucher({ gpc: true });
    neu();
    await p.goto(`${HOST}/`);
    await p.locator('.hero a[data-store]').first().click();
    await ruhe();
    await p.goto(`${HOST}/agb/`);
    await p.waitForTimeout(500);
    pruefe('Global Privacy Control: nichts geht raus, PostHog lädt nicht', ereignisse.length === 0 && chunk().length === 0, ereignisse.map((e) => e.name).join());
    await ctx.close();
  }

  // (d) ohne Schlüssel oder ohne SITE_LAUNCHED: nichts im HTML, nichts geladen, nichts gesendet
  for (const [name, d] of [['live ohne Schlüssel', DIST.ohneSchluessel], ['Vorschau mit Schlüssel', DIST.vorschau]]) {
    dist = d;
    const { ctx, p, spur } = await besucher();
    neu();
    await p.goto(`${HOST}/?utm_source=instagram`);
    await p.locator('.hero a[data-store]').first().click();
    await ruhe();
    const html = readFileSync(join(d, 'index.html'), 'utf8');
    pruefe(`Auswertung aus (${name}): kein Schlüssel im HTML, PostHog lädt nicht, nichts geht raus`, !/<html[^>]*data-auswertung|phc_test/.test(html) && chunk().length === 0 && ereignisse.length === 0 && spur.length === 0, `${chunk().join()} ${ereignisse.length}`);
    await ctx.close();
  }
  dist = DIST.an;

  // (e) Abschnitt 15 in allen sieben Sprachen erreichbar: Den Rechtstext gibt es auf Deutsch und Englisch, die Links der
  // anderen Sprachen führen zur englischen Fassung. Die alte Aussage „keine Analyse-Tools“ steht nur noch bei der App.
  {
    const { ctx, p } = await besucher();
    const falsch = [];
    for (const l of SPRACHEN) {
      await p.goto(`${HOST}${vor(l)}/`);
      await p.goto(await p.locator('.fuss-links a').nth(1).evaluate((a) => a.href));
      const r = await p.evaluate(() => ({
        pfad: location.pathname,
        titel: [...document.querySelectorAll('.recht-text h2')].map((h) => h.textContent.trim()).pop(),
        text: document.querySelector('.recht-text').innerText,
        knopf: document.querySelector('[data-auswertung-schalter]')?.offsetHeight > 0,
      }));
      const soll = l === 'de' ? ['/datenschutz/', '15. Reichweitenmessung (PostHog)'] : ['/en/privacy/', '15. Audience measurement (PostHog)'];
      if (r.pfad !== soll[0] || r.titel !== soll[1] || !r.knopf) falsch.push(`${l}: ${r.pfad} „${r.titel}“ Knopf ${r.knopf}`);
      if (/Auch die Website setzt keine Cookies und nutzt keine|or use any analytics tools either|\[\[/.test(r.text)) falsch.push(`${l}: alte Aussage oder offener Platzhalter`);
      if (!r.text.includes('Frankfurt') || !r.text.includes('psm_keine_auswertung') || !/Land, Region, Stadt|country, region, city/.test(r.text) || !/Probier-Suche|try-it search/.test(r.text)) {
        falsch.push(`${l}: Abschnitt 15 unvollständig`);
      }
    }
    pruefe('Datenschutzerklärung: Abschnitt 15 mit Widerspruchs-Knopf aus allen sieben Sprachen erreichbar', falsch.length === 0, falsch.join(' ; '));
    await ctx.close();
    const ohneJs = await eigener.newContext({ javaScriptEnabled: false });
    const n = await ohneJs.newPage();
    await n.goto(`${HOST}/datenschutz/`);
    pruefe('Ohne JavaScript: kein wirkungsloser Widerspruchs-Knopf (dann misst auch nichts)', !(await n.locator('[data-auswertung-schalter]').isVisible()));
    await ohneJs.close();
  }
  {
    const abgelehnt = amWorker.filter((x) => x.status !== 200 || x.herkunft !== HOST || x.site !== 'same-origin');
    const arten = Object.entries(Object.groupBy(amWorker, (x) => x.art)).map(([art, x]) => `${art} ${x.length}`);
    pruefe(
      `Auswertung: Der Worker nimmt alle ${amWorker.length} echten Anfragen an (fetch und Beacon, auch beim Verlassen), jede mit Origin und Sec-Fetch-Site`,
      amWorker.some((x) => x.art === 'cors') && amWorker.some((x) => x.art === 'no-cors') && abgelehnt.length === 0,
      [...arten, ...new Set(abgelehnt.map((x) => JSON.stringify(x)))].slice(0, 5).join(' ; '),
    );
  }
  pruefe('Auswertung: keine Anfrage an fremde Server (auch nicht an posthog.com)', fremd.length === 0, fremd.slice(0, 3).join(' '));
  await eigener.close();
  await new Promise((x) => server.close(x));
}

// ── 7e. Sprachen der App: Hinweis „kommt bald“ auf /ru/, /hy/, /vi/, Sprachlisten, Schriften, Schalter in allen Stellungen ──
// Drei unabhängige Schalter in src/config/site.ts: APP.russischInDerApp, APP.armenischInDerApp und
// APP.vietnamesischInDerApp. Die Prüfung liest ihre Stellung aus der Datei. Diese Stellung hat der Build hinter astro
// preview; die sieben anderen baut die Prüfung je in einer Kopie (der echte Schalter bleibt unberührt). Alle acht
// Stellungen bekommen dieselben Prüfungen, egal welche eingestellt ist: Seiten (pruefeSeiten), alle Seiten des Builds
// (pruefeBuild) und der Wortlaut jedes Hinweises (pruefeHinweise).
{
  const { appSprachCodes, appSprachListen } = await import('../src/i18n/app-sprachen.ts');
  const klein = (x) => x.toLocaleLowerCase('und');
  /** Kommt der Name einer App-Sprache (Grund- oder Satzform) in der Seitensprache l in einer Liste vor? */
  const nennt = (liste, l, code) => [T[l].appSprachen.namen[code], T[l].appSprachen.namenSatz[code]].some((n) => klein(liste).includes(klein(n)));
  const listen = (html) =>
    [...html.matchAll(/data-app-sprachen[^>]*>([\s\S]*?)<\/(?:li|span|dd)>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  const inLanguage = (html) => html.match(/"inLanguage":\[([^\]]*)\]/)?.[1] || '';
  const hinweisZahl = (html, l) => (html.match(new RegExp(`data-app-hinweis="${l}"`, 'g')) || []).length;
  const SCHALTER = { ru: 'russischInDerApp', hy: 'armenischInDerApp', vi: 'vietnamesischInDerApp' };
  const NAME = { ru: 'Russisch', hy: 'Armenisch', vi: 'Vietnamesisch' };
  /** Die Sprachen mit Schalter. */
  const MIT_SCHALTER = Object.keys(SCHALTER);
  const schalterMuster = (h) => new RegExp(`${SCHALTER[h]}: (true|false) as boolean`);
  const siteDatei = resolve(import.meta.dirname, '../src/config/site.ts');
  const gelesen = Object.fromEntries(MIT_SCHALTER.map((h) => [h, readFileSync(siteDatei, 'utf8').match(schalterMuster(h))?.[1]]));
  pruefe(
    `Schalter in src/config/site.ts gelesen: ${MIT_SCHALTER.map((h) => `${SCHALTER[h]} = ${gelesen[h]}`).join(', ')}`,
    MIT_SCHALTER.every((h) => gelesen[h] === 'true' || gelesen[h] === 'false'),
  );
  const KONFIG = Object.fromEntries(MIT_SCHALTER.map((h) => [h, gelesen[h] === 'true']));
  // Alle 2³ Stellungen, z. B. „ru an, hy an, vi aus“.
  const STELLUNGEN = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((n) => Object.fromEntries(MIT_SCHALTER.map((h, i) => [h, !!(n & (1 << i))])))
    .map((st) => ({
      ...st,
      name: MIT_SCHALTER.map((h) => `${h} ${st[h] ? 'an' : 'aus'}`).join(', '),
      konfiguriert: MIT_SCHALTER.every((h) => st[h] === KONFIG[h]),
    }));
  const vorsatz = (st) => `Stellung „${st.name}“ (${st.konfiguriert ? 'eingestellt, Build hinter astro preview' : 'eigener Build'})`;

  // Die Listen selbst, für alle acht Stellungen in allen sieben Seitensprachen (ohne Build). Die beiden Stellungen ohne
  // Armenisch und Vietnamesisch müssen Wort für Wort die Listen ergeben, die vor Armenisch fest in den Sprachdateien standen.
  const VORHER = {
    de: [['Deutsch, Englisch, Türkisch, Arabisch', 'Deutsch, Englisch, Türkisch und Arabisch', 'Deutsch, Englisch, Türkisch oder Arabisch', '4 Sprachen'],
      ['Deutsch, Englisch, Türkisch, Arabisch, Russisch', 'Deutsch, Englisch, Türkisch, Arabisch und Russisch', 'Deutsch, Englisch, Türkisch, Arabisch oder Russisch', '5 Sprachen']],
    en: [['German, English, Turkish, Arabic', 'German, English, Turkish and Arabic', 'German, English, Turkish or Arabic', '4 languages'],
      ['German, English, Turkish, Arabic, Russian', 'German, English, Turkish, Arabic and Russian', 'German, English, Turkish, Arabic or Russian', '5 languages']],
    tr: [['Almanca, İngilizce, Türkçe, Arapça', 'Almanca, İngilizce, Türkçe ve Arapça', 'Almanca, İngilizce, Türkçe veya Arapça', '4 dil'],
      ['Almanca, İngilizce, Türkçe, Arapça, Rusça', 'Almanca, İngilizce, Türkçe, Arapça ve Rusça', 'Almanca, İngilizce, Türkçe, Arapça veya Rusça', '5 dil']],
    ar: [['الألمانية والإنجليزية والتركية والعربية', 'الألمانية والإنجليزية والتركية والعربية', 'الألمانية أو الإنجليزية أو التركية أو العربية', '4 لغات'],
      ['الألمانية والإنجليزية والتركية والعربية والروسية', 'الألمانية والإنجليزية والتركية والعربية والروسية', 'الألمانية أو الإنجليزية أو التركية أو العربية أو الروسية', '5 لغات']],
    ru: [['Немецкий, английский, турецкий, арабский', 'немецком, английском, турецком и арабском', 'немецкий, английский, турецкий или арабский', '4 языка'],
      ['Немецкий, английский, турецкий, арабский, русский', 'немецком, английском, турецком, арабском и русском', 'немецкий, английский, турецкий, арабский или русский', '5 языков']],
    hy: [['Գերմաներեն, անգլերեն, թուրքերեն, արաբերեն', 'գերմաներեն, անգլերեն, թուրքերեն և արաբերեն', 'գերմաներեն, անգլերեն, թուրքերեն կամ արաբերեն', '4 լեզու']],
  };
  for (const st of STELLUNGEN) {
    const codes = appSprachCodes(st);
    const falsch = [];
    for (const l of SPRACHEN) {
      const x = appSprachListen(T[l], codes);
      const soll = !st.hy && !st.vi && VORHER[l]?.[st.ru ? 1 : 0];
      if (soll && [x.sprachen, x.satz, x.oder, x.anzahl].join(' | ') !== soll.join(' | ')) falsch.push(`${l}: ${x.satz}`);
      for (const [art, liste] of [['sprachen', x.sprachen], ['satz', x.satz], ['oder', x.oder]]) {
        const stellen = codes.map((c) => klein(liste).indexOf(klein(T[l].appSprachen[art === 'satz' ? 'namenSatz' : 'namen'][c])));
        if (stellen.some((i, k) => i < 0 || (k > 0 && i <= stellen[k - 1]))) falsch.push(`${l} ${art}: Reihenfolge/fehlt in „${liste}“`);
        for (const aus of MIT_SCHALTER.filter((c) => !codes.includes(c))) if (nennt(liste, l, aus)) falsch.push(`${l} ${art}: ${aus} in „${liste}“`);
      }
      if (x.anzahl !== T[l].appSprachen.anzahl[codes.length] || !x.anzahl.includes(String(codes.length))) falsch.push(`${l}: Anzahl ${x.anzahl}`);
    }
    pruefe(
      `Sprachlisten der App, Stellung „${st.name}“ (${codes.join(', ')}): in allen ${SPRACHEN.length} Seitensprachen vollständig, in fester Reihenfolge, ohne ausgeschaltete Sprache${st.hy || st.vi ? '' : ', wortgleich mit den Listen vor Armenisch'}`,
      falsch.length === 0,
      falsch.slice(0, 3).join(' ; '),
    );
  }

  // Seiten einer Stellung, je Sprache: Startseite, Reel-Pfade, alle Regal-Teile und die QR-Weichen von /ru/, /hy/, /vi/.
  // Ausgeschaltete Sprache: Hinweis auf ihren Seiten (2× auf Start- und Reel-Seiten, vor dem ersten Store-Knopf; 1× im
  // Regal und auf der QR-Weiche), nirgends sonst, in keiner Sprachliste. Eingeschaltete Sprache: kein Hinweis, in jeder
  // Sprachliste. JSON-LD inLanguage genau die Sprachen der Stellung. lade(pfad) gibt das HTML oder null (Seite fehlt).
  const SEITEN_7E = ['/', '/schlange/', '/paketberg/', '/preis/', ...Array.from({ length: 19 }, (_, i) => `/regal/${i + 2}/`)];
  const pruefeSeiten = async (st, lade) => {
    const codes = appSprachCodes(st);
    const fehler = Object.fromEntries(MIT_SCHALTER.map((h) => [h, []]));
    for (const l of SPRACHEN) {
      let gesamt = 0;
      for (const pfad of SEITEN_7E) {
        const html = await lade(vor(l) + pfad);
        if (html === null) continue;
        const l_ = listen(html);
        gesamt += l_.length;
        if (pfad === '/' && l_.length < 4) for (const h of MIT_SCHALTER) fehler[h].push(`${vor(l)}/: nur ${l_.length} Sprachlisten`);
        if (pfad === '/' && !html.includes('"inLanguage":[')) for (const h of MIT_SCHALTER) fehler[h].push(`${vor(l)}/: JSON-LD ohne inLanguage`);
        for (const h of MIT_SCHALTER) {
          const hinweise = hinweisZahl(html, h);
          if (html.includes('"inLanguage":[') && inLanguage(html) !== codes.map((c) => `"${c}"`).join(',')) fehler[h].push(`${vor(l)}${pfad}: JSON-LD ${inLanguage(html)}`);
          if (st[h]) {
            const ohne = l_.find((x) => !nennt(x, l, h));
            if (ohne !== undefined) fehler[h].push(`${vor(l)}${pfad}: Liste ohne ${h} („${ohne}“)`);
            if (hinweise !== 0) fehler[h].push(`${vor(l)}${pfad}: ${hinweise} Hinweise (${h}) statt 0`);
            continue;
          }
          if (l_.some((x) => nennt(x, l, h))) fehler[h].push(`${vor(l)}${pfad}: ${h} in Liste`);
          const soll = l !== h ? 0 : pfad.startsWith('/regal/') ? 1 : 2;
          if (hinweise !== soll) fehler[h].push(`${vor(l)}${pfad}: ${hinweise} Hinweise (${h}) statt ${soll}`);
          if (l === h && !pfad.startsWith('/regal/') && html.indexOf(`data-app-hinweis="${h}"`) > html.indexOf('data-store=')) fehler[h].push(`${vor(l)}${pfad}: Hinweis erst nach dem Store-Knopf`);
        }
      }
      if (gesamt < 5) for (const h of MIT_SCHALTER) fehler[h].push(`${l}: nur ${gesamt} Sprachlisten (FAQ + Regal fehlen?)`);
    }
    for (const h of MIT_SCHALTER) {
      const qr = await lade(`/${h}/qr/`);
      const soll = st[h] ? 0 : 1;
      if (qr === null) fehler[h].push(`/${h}/qr/ fehlt`);
      else if (hinweisZahl(qr, h) !== soll) fehler[h].push(`/${h}/qr/: ${hinweisZahl(qr, h)} Hinweise statt ${soll}`);
    }
    for (const h of MIT_SCHALTER) {
      pruefe(
        st[h]
          ? `${vorsatz(st)}: ${NAME[h]} an – kein Hinweis auf /${h}/ und /${h}/qr/, ${NAME[h]} in jeder Sprachliste der App (${SPRACHEN.length} Sprachen, JSON-LD)`
          : `${vorsatz(st)}: ${NAME[h]} aus – Hinweis auf /${h}/ und /${h}/qr/ vor dem ersten Store-Knopf und beim Schluss, ${NAME[h]} in keiner Sprachliste der App (${SPRACHEN.length} Sprachen, JSON-LD)`,
        fehler[h].length === 0,
        fehler[h].slice(0, 4).join(' ; '),
      );
    }
  };

  // Alle HTML-Seiten eines Builds ({ rel, html }): Hinweise nur für ausgeschaltete Sprachen und nur auf deren Seiten,
  // Sprachlisten mit jeder eingeschalteten und ohne jede ausgeschaltete Sprache, JSON-LD genau die Sprachen der Stellung.
  const pruefeBuild = (st, dateien) => {
    const codes = appSprachCodes(st);
    const an = MIT_SCHALTER.filter((c) => st[c]);
    const aus = MIT_SCHALTER.filter((c) => !st[c]);
    const anFehler = [];
    let gelistet = 0;
    for (const { rel, html } of dateien) {
      const l = spracheVon(rel);
      for (const h of an) if (hinweisZahl(html, h)) anFehler.push(`${rel}: Hinweis (${h}) noch da`);
      for (const h of aus) if (l !== h && hinweisZahl(html, h)) anFehler.push(`${rel}: Hinweis (${h}) auf fremder Seite`);
      if (rel.match(/^\/(ru|hy|vi)\/index\.html$/) && aus.includes(l) && hinweisZahl(html, l) !== 2) anFehler.push(`${rel}: Hinweis fehlt`);
      const l_ = listen(html);
      gelistet += l_.length;
      for (const h of an) if (l_.some((x) => !nennt(x, l, h))) anFehler.push(`${rel}: Liste ohne ${h}`);
      for (const h of aus) if (l_.some((x) => nennt(x, l, h))) anFehler.push(`${rel}: Liste mit ${h}`);
      if (html.includes('"inLanguage":[') && inLanguage(html) !== codes.map((c) => `"${c}"`).join(',')) anFehler.push(`${rel}: JSON-LD ${inLanguage(html)}`);
    }
    if (gelistet < SPRACHEN.length * 5) anFehler.push(`nur ${gelistet} Sprachlisten`);
    pruefe(
      `${vorsatz(st)}: alle ${dateien.length} Seiten des Builds – ${[
        an.length ? `kein Hinweis für ${an.join(' und ')}, ${an.join(' und ')} in allen Sprachlisten` : '',
        aus.length ? `Hinweis für ${aus.join(' und ')} nur auf der eigenen Seite, ${aus.join(' und ')} in keiner Liste` : '',
      ].filter(Boolean).join('; ')}, JSON-LD inLanguage ${codes.join(',')}`,
      anFehler.length === 0,
      anFehler.slice(0, 4).join(' ; '),
    );
  };

  // Wortlaut der Hinweise. Stellung „alle aus“: Russisch unverändert (live und gegengelesen), Armenisch und Vietnamesisch
  // wie in hy.ts und vi.ts mit den 4 Sprachen. Sonst nennt der Hinweis jeder ausgeschalteten Sprache die Sprachen der
  // Stellung (mit den eingeschalteten anderen).
  const hinweisText = (html, l) =>
    ((html || '').match(new RegExp(`data-app-hinweis="${l}"[\\s\\S]*?<\\/p>`))?.[0] || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/^[^>]*>/, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const pruefeHinweise = async (st, lade) => {
    if (!st.ru && !st.hy && !st.vi) {
      const ruText = hinweisText(await lade('/ru/'), 'ru');
      pruefe(`${vorsatz(st)}: Hinweis auf /ru/ wortgleich wie vor Armenisch`, ruText === 'Русский язык в приложении скоро появится. А пока оно работает на немецком, английском, турецком и арабском.', ruText);
      const hyText = hinweisText(await lade('/hy/'), 'hy');
      const hySoll = T.hy.appSprachen.hinweis.replace('{satz}', 'գերմաներեն, անգլերեն, թուրքերեն և արաբերեն');
      pruefe(`${vorsatz(st)}: Hinweis auf /hy/: „${hyText}“`, hyText === hySoll && /^Հավելվածի հայերեն տարբերակը շուտով/.test(hyText), hySoll);
      const viText = hinweisText(await lade('/vi/'), 'vi');
      const viSoll = T.vi.appSprachen.hinweis.replace('{satz}', 'tiếng Đức, tiếng Anh, tiếng Thổ Nhĩ Kỳ và tiếng Ả Rập');
      pruefe(`${vorsatz(st)}: Hinweis auf /vi/: „${viText}“`, viText === viSoll && /^Tiếng Việt trong ứng dụng sắp ra mắt/.test(viText), viSoll);
      return;
    }
    for (const h of MIT_SCHALTER.filter((c) => !st[c])) {
      const text = hinweisText(await lade(`/${h}/`), h);
      const soll = T[h].appSprachen.hinweis.replace('{satz}', appSprachListen(T[h], appSprachCodes(st)).satz);
      pruefe(`${vorsatz(st)}: Hinweis auf /${h}/ nennt die Sprachen der Stellung: „${text}“`, text === soll, soll);
    }
  };

  const ladeHttp = async (pfad) => {
    const r = await fetch(BASIS + pfad);
    return r.status === 200 ? r.text() : null;
  };
  const ladeDatei = (dist) => async (pfad) => {
    const datei = join(dist, pfad, 'index.html');
    return existsSync(datei) ? readFileSync(datei, 'utf8') : null;
  };
  const htmlDateien = (dist) => {
    const raus = [];
    const sammeln = (d) =>
      readdirSync(d, { withFileTypes: true }).forEach((e) =>
        e.isDirectory() ? sammeln(join(d, e.name)) : e.name.endsWith('.html') && raus.push({ rel: join(d, e.name).replace(dist, ''), html: readFileSync(join(d, e.name), 'utf8') }),
      );
    sammeln(dist);
    return raus;
  };

  // Die eingestellte Stellung: Seiten über astro preview, alle Seiten aus dist/ (das astro preview ausliefert).
  {
    const st = STELLUNGEN.find((x) => x.konfiguriert);
    const dist = resolve(import.meta.dirname, '../dist');
    const anders = [];
    for (const l of SPRACHEN) {
      const datei = join(dist, vor(l), 'index.html');
      if (!existsSync(datei) || readFileSync(datei, 'utf8') !== (await ladeHttp(vor(l) + '/'))) anders.push(vor(l) + '/');
    }
    pruefe('dist/ ist der Stand hinter astro preview (Startseiten aller Sprachen gleich)', anders.length === 0, anders.join(' '));
    await pruefeSeiten(st, ladeHttp);
    pruefeBuild(st, htmlDateien(dist));
    await pruefeHinweise(st, ladeHttp);
  }

  // Armenische Seite: Rechtstexte englisch mit Hinweis „(անգլերենով)“, App-Bilder deutsch mit Hinweis
  {
    const html = await (await fetch(BASIS + '/hy/')).text();
    const daten = html.match(/<a[^>]*href="([^"]*)"[^>]*>Գաղտնիության քաղաքականություն \(անգլերենով\)<\/a>/)?.[1] || '';
    const faq = html.match(/<a href="([^"]*)">գաղտնիության քաղաքականությունում<\/a> \(անգլերենով\)/)?.[1] || '';
    const agb = html.match(/<a[^>]*href="([^"]*)"[^>]*>պայմանները՝ անգլերենով<\/a>/)?.[1] || '';
    const bilder = html.includes('(Նկարներում հավելվածը գերմաներեն է։)') && (html.match(/\(էկրանը գերմաներեն է\)/g) || []).length >= 3;
    pruefe(
      '/hy/: Datenschutz und AGB führen zu /en/privacy/ und /en/terms/ mit „(անգլերենով)“; Bildschirme als deutsch gekennzeichnet',
      daten.endsWith('/en/privacy/') && faq.endsWith('/en/privacy/') && agb.endsWith('/en/terms/') && bilder,
      `${daten} | ${faq} | ${agb} | ${bilder}`,
    );
  }

  // Vietnamesische Seite: Rechtstexte englisch mit Hinweis „(bằng tiếng Anh)“, App-Bilder deutsch mit Hinweis
  {
    const html = await (await fetch(BASIS + '/vi/')).text();
    const daten = html.match(/<a[^>]*href="([^"]*)"[^>]*>Đọc chính sách quyền riêng tư \(bằng tiếng Anh\)<\/a>/)?.[1] || '';
    const faq = html.match(/<a href="([^"]*)">chính sách quyền riêng tư<\/a> \(bằng tiếng Anh\)/)?.[1] || '';
    const agb = html.match(/<a[^>]*href="([^"]*)"[^>]*>điều khoản, bằng tiếng Anh<\/a>/)?.[1] || '';
    const bilder = html.includes('(Ảnh chụp màn hình là ứng dụng bằng tiếng Đức.)') && (html.match(/\(màn hình bằng tiếng Đức\)/g) || []).length >= 3;
    pruefe(
      '/vi/: Datenschutz und AGB führen zu /en/privacy/ und /en/terms/ mit „(bằng tiếng Anh)“; Bildschirme als deutsch gekennzeichnet',
      daten.endsWith('/en/privacy/') && faq.endsWith('/en/privacy/') && agb.endsWith('/en/terms/') && bilder,
      `${daten} | ${faq} | ${agb} | ${bilder}`,
    );
  }

  // Schriften auf /ru/: Fließtext in einer Schrift (kein Wechsel mitten im Satz), Überschriften ganz in Geologica
  const ctx = await kontext({ ua: null, breite: 390, hoehe: 844 });
  const p = await seite(ctx, '/ru/');
  await ganzeSeiteSichtbar(p);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const gemischt = [];
  for (const [sel, eigene] of [
    ['.hero-unter, .demo-label, .schein p, .schritt p, .faecher p, .faq summary, .steckbrief dd, .fuss p, .preiszeile', false],
    ['h1, h2, h3, .knopf span', true],
  ]) {
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: sel });
    for (const id of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: id });
      if (!fonts.length) continue; // kein eigener Text (nur Kind-Elemente)
      const namen = [...new Set(fonts.map((f) => (eigene ? String(f.isCustomFont) : f.familyName)))];
      if (eigene ? namen.join() !== 'true' : namen.length > 1) gemischt.push(`${sel.split(',')[0]}: ${fonts.map((f) => f.familyName).join('+')}`);
    }
  }
  pruefe('/ru/: Fließtext ohne Schriftwechsel mitten im Satz, Überschriften und Knöpfe ganz in der eigenen Schrift', gemischt.length === 0, gemischt.slice(0, 3).join(' ; '));
  const schriften = await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => e.name.split('/').pop().split('.')[0]));
  pruefe('/ru/ lädt nur die russische Überschriften-Schrift (kein Bricolage)', schriften.join() === 'geologica-800-ru', schriften.join());
  await ctx.close();

  // Schriften auf /hy/: JEDER Text mit armenischen Buchstaben (samt ։ ՞ ՜ ՝ « » und lateinischen Namen daneben) steht in
  // der eigenen Schrift (Noto Sans Armenian der Seite, nicht der gleichnamigen Systemschrift). Erlaubt ist die
  // Systemschrift nur für Zeichen außerhalb der Untermenge (✓ → ⋯ …). FAQ offen, ein Suchtreffer sichtbar.
  for (const pfad of ['/hy/', '/hy/regal/2/', '/hy/qr/', '/hy/404/']) {
    const c = await kontext({ ua: null, breite: 390, hoehe: 844 });
    const q = await seite(c, pfad);
    await ganzeSeiteSichtbar(q);
    if (pfad === '/hy/') await q.locator('.hero [data-demo] input').fill('Yıl');
    const anzahl = await q.evaluate(
      ([arm, inSchrift]) => {
        const ARM = new RegExp(arm, 'u');
        const DRIN = new RegExp(inSchrift, 'u');
        document.querySelectorAll('details').forEach((d) => (d.open = true));
        let n = 0;
        for (const e of document.querySelectorAll('body *')) {
          if (e.closest('script, style, [hidden], dialog:not([open])')) continue;
          const eigen = [...e.childNodes].filter((k) => k.nodeType === 3).map((k) => k.textContent).join('');
          if (!ARM.test(eigen)) continue;
          e.dataset.pruefHy = String([...eigen].filter((z) => !DRIN.test(z) && z.trim()).length);
          n++;
        }
        return n;
      },
      [ARMENISCH.source, IN_HY_SCHRIFT.source],
    );
    const s = await c.newCDPSession(q);
    await s.send('DOM.enable');
    await s.send('CSS.enable');
    const { root: w } = await s.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await s.send('DOM.querySelectorAll', { nodeId: w.nodeId, selector: '[data-pruef-hy]' });
    const fremd = [];
    let gemessen = 0;
    for (const id of nodeIds) {
      const { fonts } = await s.send('CSS.getPlatformFontsForNode', { nodeId: id });
      if (!fonts.length) continue; // nicht gezeichnet (z. B. Plan-B-Blatt zu)
      gemessen++;
      const { attributes } = await s.send('DOM.getAttributes', { nodeId: id });
      const erlaubt = Number(attributes[attributes.indexOf('data-pruef-hy') + 1]);
      const system = fonts.filter((f) => !f.isCustomFont || f.familyName !== 'Noto Sans Armenian').reduce((a, f) => a + f.glyphCount, 0);
      if (system > erlaubt) {
        const { outerHTML } = await s.send('DOM.getOuterHTML', { nodeId: id });
        fremd.push(`${outerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)}: ${fonts.map((f) => `${f.familyName}${f.isCustomFont ? '' : ' (System)'} ${f.glyphCount}`).join(' + ')}`);
      }
    }
    pruefe(`${pfad}: armenischer Text nie in einer Systemschrift (${gemessen} von ${anzahl} Elementen gezeichnet und gemessen)`, gemessen > (pfad === '/hy/' ? 150 : 10) && fremd.length === 0, fremd.slice(0, 3).join(' ; '));
    if (pfad === '/hy/') {
      const geladen = await q.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => e.name.split('/').pop().split('.')[0]).sort());
      pruefe('/hy/ lädt genau die drei armenischen Schnitte (400, 700, 800), kein Bricolage', geladen.join() === 'noto-sans-armenian-400,noto-sans-armenian-700,noto-sans-armenian-800', geladen.join());
    }
    await c.close();
  }
  // Schriften auf /vi/: Überschriften, Knöpfe und Zahlen ganz in der eigenen Bricolage-Datei (auch ă đ ơ ư und die
  // gestapelten Akzente, nie ein Buchstabe aus einer Systemschrift), Fließtext in einer Schrift. Mehr Zeilenhöhe für
  // mehrzeilige Überschriften, damit die Akzente nicht in die Zeile darüber ragen. Seite ganz gesetzt, FAQ offen.
  for (const pfad of ['/vi/', '/vi/regal/2/', '/vi/404/']) {
    const c = await kontext({ ua: null, breite: 390, hoehe: 844 });
    const q = await seite(c, pfad);
    await ganzeSeiteSichtbar(q);
    await q.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    const s = await c.newCDPSession(q);
    await s.send('DOM.enable');
    await s.send('CSS.enable');
    const { root: w } = await s.send('DOM.getDocument', { depth: -1 });
    const falsch = [];
    let gemessen = 0;
    for (const [sel, eigene] of [
      ['h1, h2, h3, .knopf span, .uebergang, .preis-gratis', true],
      ['.hero-unter, .schein p, .schritt p, .faecher p, .faq summary, .steckbrief dd, .fuss p, .karte p', false],
    ]) {
      const { nodeIds } = await s.send('DOM.querySelectorAll', { nodeId: w.nodeId, selector: sel });
      for (const id of nodeIds) {
        const { fonts } = await s.send('CSS.getPlatformFontsForNode', { nodeId: id });
        if (!fonts.length) continue;
        gemessen++;
        const namen = [...new Set(fonts.map((f) => (eigene ? String(f.isCustomFont) : f.familyName)))];
        if (eigene ? namen.join() !== 'true' : namen.length > 1) {
          const { outerHTML } = await s.send('DOM.getOuterHTML', { nodeId: id });
          // Fließtext: Zeichen, die der Systemschrift fehlen (→ ✓ ⋯), darf eine zweite Systemschrift setzen, Buchstaben nie.
          const zeichen = (outerHTML.replace(/<[^>]+>/g, '').match(/[→←✓⋯]/g) || []).length;
          const neben = fonts.map((f) => f.glyphCount).sort((x, y) => y - x).slice(1).reduce((x, y) => x + y, 0);
          if (!eigene && neben <= zeichen) continue;
          falsch.push(`${outerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30)}: ${fonts.map((f) => `${f.familyName}${f.isCustomFont ? '' : ' (System)'} ${f.glyphCount}`).join(' + ')}`);
        }
      }
    }
    pruefe(`${pfad}: Überschriften und Knöpfe samt Akzenten ganz in Bricolage, Fließtext ohne Schriftwechsel (${gemessen} Elemente gemessen)`, gemessen > (pfad === '/vi/' ? 60 : 5) && falsch.length === 0, falsch.slice(0, 3).join(' ; '));
    if (pfad === '/vi/') {
      const eng = await q.evaluate(() =>
        [...document.querySelectorAll('h1, h2, .uebergang, .preis-gratis')]
          .map((e) => [e, getComputedStyle(e)])
          .filter(([, cs]) => parseFloat(cs.lineHeight) / parseFloat(cs.fontSize) < 1.1)
          .map(([e, cs]) => `${e.tagName.toLowerCase()} ${(parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)).toFixed(2)}`),
      );
      pruefe('/vi/: Überschriften mit mindestens 1,1 Zeilenhöhe (Platz für gestapelte Akzente wie Ở ẫ ỗ)', eng.length === 0, eng.slice(0, 3).join(' ; '));
      const geladen = await q.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => e.name.split('/').pop().split('.')[0]).sort());
      pruefe('/vi/ lädt nur die vietnamesische Bricolage-Datei (nicht zusätzlich bricolage-800)', geladen.join() === 'bricolage-800-vi', geladen.join());
    }
    await c.close();
  }

  // Die anderen Sprachen laden die armenische und die vietnamesische Schrift nie (auch nicht wegen „Հայերեն“ oder
  // „Tiếng Việt“ in der Sprachwahl)
  {
    const c = await kontext({ ua: null, breite: 390, hoehe: 844 });
    const laden = [];
    for (const l of SPRACHEN.filter((x) => x !== 'hy' && x !== 'vi')) {
      const q = await seite(c, vor(l) + '/');
      await q.locator('.kopf .sprachwahl summary').click();
      await q.waitForTimeout(200);
      const geladen = await q.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => e.name.split('/').pop().split('.')[0]));
      if (geladen.some((x) => (l !== 'hy' && x.startsWith('noto-sans-armenian')) || (l !== 'vi' && x.startsWith('bricolage-800-vi')))) laden.push(`${l}: ${geladen.join()}`);
      await q.close();
    }
    pruefe('Deutsch, Englisch, Türkisch, Arabisch, Russisch laden weder die armenische noch die vietnamesische Schrift (Sprachwahl offen)', laden.length === 0, laden.join(' ; '));
    await c.close();
  }

  // Die anderen sieben Stellungen: eigener Build je Stellung in einer Kopie (der echte Schalter bleibt, wie er ist),
  // jeweils mit allen drei Schaltern auf den Werten der Stellung. Dieselben Prüfungen wie für die eingestellte Stellung.
  const kopie = resolve(import.meta.dirname, '../.tmp/schalter-an');
  const wurzel = resolve(import.meta.dirname, '..');
  rmSync(kopie, { recursive: true, force: true });
  mkdirSync(kopie, { recursive: true });
  for (const eintrag of readdirSync(wurzel)) {
    if (['node_modules', 'dist', '.tmp', '.git', '.astro', '.wrangler'].includes(eintrag)) continue;
    cpSync(join(wurzel, eintrag), join(kopie, eintrag), { recursive: true });
  }
  symlinkSync(join(wurzel, 'node_modules'), join(kopie, 'node_modules'));
  const site = join(kopie, 'src/config/site.ts');
  const alt = readFileSync(site, 'utf8');
  for (const st of STELLUNGEN.filter((x) => !x.konfiguriert)) {
    let neu = alt;
    for (const h of MIT_SCHALTER) neu = neu.replace(schalterMuster(h), `${SCHALTER[h]}: ${st[h]} as boolean`);
    writeFileSync(site, neu);
    const gesetzt = MIT_SCHALTER.every((h) => neu.match(schalterMuster(h))?.[1] === String(st[h]));
    pruefe(`${vorsatz(st)}: Schalter in der Kopie von site.ts gesetzt (${MIT_SCHALTER.map((h) => `${SCHALTER[h]} = ${st[h]}`).join(', ')})`, gesetzt);
    if (!gesetzt) continue;
    execSync('npx astro build', { cwd: kopie, stdio: 'ignore', env: { ...process.env, SITE_URL: 'http://localhost', BASE_PATH: '/', SITE_LAUNCHED: '' } });
    const dist = join(kopie, 'dist');
    await pruefeSeiten(st, ladeDatei(dist));
    pruefeBuild(st, htmlDateien(dist));
    await pruefeHinweise(st, ladeDatei(dist));
  }
  writeFileSync(site, alt);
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
  await ganzeSeiteSichtbar(p);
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
  // Erster Bildschirm je Sprache, die ganze arabische Seite
  const s = await kontext();
  for (const l of SPRACHEN) {
    const r = await seite(s, vor(l) + '/');
    await r.waitForTimeout(1300);
    await r.screenshot({ path: bild(`sprachen/mobil-erster-bildschirm-${l}.png`) });
    if (l === 'ar' || l === 'tr' || l === 'ru' || l === 'hy' || l === 'vi') {
      await durchscrollen(r);
      await r.waitForTimeout(800);
      await r.evaluate(() => scrollTo(0, 0));
      await r.waitForTimeout(500);
      await ganzeSeiteSichtbar(r);
      await r.screenshot({ path: bild(`sprachen/mobil-${l}-voll.jpg`), fullPage: true, type: 'jpeg', quality: 70 });
    }
    await r.close();
  }
  await s.close();
}

// ── 9b. Kein seitliches Überlaufen (Handy 360 und 390 px, vor und nach dem Durchscrollen, alle Sprachen) ──
/** Arbeitet eine Liste in Gruppen zu n gleichzeitig ab (spart bei 70 Seiten mehrere Minuten). */
async function gleichzeitig(liste, n, arbeit) {
  for (let i = 0; i < liste.length; i += n) await Promise.all(liste.slice(i, i + n).map(arbeit));
}
for (const breite of [360, 390]) {
  // Desktop-Kennung, damit die QR-Weiche nicht in den Store springt; Breite und Touch wie ein Handy.
  const ctx = await kontext({ ua: null, breite });
  await gleichzeitig(SEITEN.concat(RECHT_SEITEN), 4, async (pfad) => {
    const p = await seite(ctx, pfad);
    const breiter = async () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const vorher = await breiter();
    await durchscrollen(p, 900, 30);
    const nachher = await breiter();
    // Zusätzlich: kein Element ragt über den rechten oder linken Rand (Überlauf, den overflow-x: clip verstecken würde).
    const raus = await p.evaluate(() =>
      [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a, main button, main td, .kopf *, .fuss a')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ablauf, .handy-rahmen, .demo, .stapel, .preiskarte, .uebergang');
        })
        .slice(0, 3)
        .map((e) => `${e.tagName.toLowerCase()}.${e.className}: ${e.textContent.trim().slice(0, 30)}`),
    );
    pruefe(`${pfad} nicht breiter als das Handy (${breite} px)`, vorher <= 0 && nachher <= 0 && raus.length === 0 && (await p.evaluate(() => innerWidth)) === breite, `${vorher}/${nachher} px zu breit ${raus.join(' ; ')}`);
    await p.close();
  });
  await ctx.close();
}

// ── 10. Barrierefreiheit: axe-core (WCAG 2.2 A/AA inkl. Kontrast) in mehreren Zuständen + Fokusrahmen ──
{
  const regeln = { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } };
  const pruefAxe = async (p, zustand) => {
    // Alle Slides setzen lassen, damit axe auch Inhalte prüft, die content-visibility gerade überspringt.
    await ganzeSeiteSichtbar(p);
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(async (o) => {
      const e = await window.axe.run(document, o);
      return e.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    }, regeln);
    pruefe(`axe WCAG 2.2 AA ohne Verstoß: ${zustand}`, r.length === 0, r.join(' ; '));
  };
  for (const [breite, hoehe, ua, name, l] of [
    [390, 844, IPHONE, 'mobil', 'de'],
    [1440, 900, null, 'desktop', 'de'],
    [390, 844, IPHONE, 'mobil, arabisch (RTL)', 'ar'],
    [1440, 900, null, 'desktop, arabisch (RTL)', 'ar'],
    [390, 844, IPHONE, 'mobil, armenisch', 'hy'],
    [390, 844, IPHONE, 'mobil, vietnamesisch', 'vi'],
  ]) {
    const ctx = await kontext({ ua, breite, hoehe });
    const p = await seite(ctx, vor(l) + '/');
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
      const ziele = ['.hero a.knopf', '.hero [data-demo] input', '.hero [data-wert]', '.faq summary', '.fuss a', '#preis a.knopf', '.sprachwahl summary', '.fuss-sprachen a'];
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
    // Sprachwahl offen: axe und Fokusrahmen der Einträge
    await p.evaluate(() => scrollTo(0, 0));
    await p.locator('.kopf .sprachwahl summary').click();
    await p.waitForTimeout(400);
    await pruefAxe(p, `${name}, Sprachwahl offen`);
    await ctx.close();
  }
  // Jede weitere Seite in jeder Sprache einmal ganz (Handy, nach dem Durchscrollen)
  const alle = await kontext({ ua: null, breite: 390, hoehe: 844 });
  await gleichzeitig(SEITEN.concat(RECHT_SEITEN).filter((x) => x !== '/' && x !== '/ar/' && x !== '/hy/' && x !== '/vi/'), 3, async (pfad) => {
    const p = await seite(alle, pfad);
    await durchscrollen(p, 900, 40);
    await p.waitForTimeout(700);
    await pruefAxe(p, `${pfad}, ganze Seite`);
    await p.close();
  });
  await alle.close();
  for (const l of ['de', 'ar']) {
    const ig = await kontext({ ua: IPHONE_INSTAGRAM });
    const p = await seite(ig, vor(l) + '/');
    await p.locator('.hero a.knopf[data-store="ios"]').click();
    await p.waitForTimeout(1900);
    await pruefAxe(p, `Plan-B-Blatt offen (${l})`);
    await ig.close();
  }
}

pruefe('Keine JavaScript-Fehler in der Konsole', fehlerKonsole.length === 0, fehlerKonsole.slice(0, 3).join(' | '));
await browser.close();
const fehl = ergebnisse.filter((e) => !e.ok);
console.log(`\n${ergebnisse.length - fehl.length}/${ergebnisse.length} Prüfungen bestanden.`);
process.exit(fehl.length ? 1 : 0);
