// Erzeugt die Vorschaubilder fürs Teilen (WhatsApp, Instagram …) und die Icons im Story-Design.
//   public/og/<name>.jpg          1200 × 630, Deutsch: Startseite + ein Bild pro Reel-Ordner (H1 aus index.md)
//   public/og/<sprache>/<name>.jpg dasselbe auf Englisch, Türkisch, Arabisch, Russisch, Armenisch,
//                                 Vietnamesisch (H1 aus src/i18n und reels/<sprache>/)
//   public/favicon-32.png, apple-touch-icon.png (180), icon-192.png, icon-512.png   aus public/favicon.svg
// Aufruf: npm run og   (braucht Google Chrome oder einen Playwright-Browser; läuft nicht im CI)
import { chromium } from 'playwright';
import { readdirSync, readFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const wurzel = resolve(import.meta.dirname, '..');
const datei = (...p) => pathToFileURL(join(wurzel, ...p)).href;
const tmpOrdner = join(wurzel, '.tmp');
mkdirSync(tmpOrdner, { recursive: true });
mkdirSync(join(wurzel, 'public/og'), { recursive: true });

const feld = (text, name) => text.match(new RegExp(`^${name}:\\s*"?(.+?)"?\\s*$`, 'm'))?.[1];
// Texte je Sprache aus src/i18n/<sprache>.ts (Node lädt TypeScript direkt).
const TEXTE = {
  de: (await import('../src/i18n/de.ts')).de,
  en: (await import('../src/i18n/en.ts')).en,
  tr: (await import('../src/i18n/tr.ts')).tr,
  ar: (await import('../src/i18n/ar.ts')).ar,
  ru: (await import('../src/i18n/ru.ts')).ru,
  hy: (await import('../src/i18n/hy.ts')).hy,
  vi: (await import('../src/i18n/vi.ts')).vi,
};
const bilder = [];
const reelOrdner = join(wurzel, 'src/content/reels');
for (const [sprache, t] of Object.entries(TEXTE)) {
  const ziel = sprache === 'de' ? 'og' : `og/${sprache}`;
  bilder.push({ sprache, datei: `${ziel}/start.jpg`, h1: t.hero.h1, markiert: t.hero.markiert });
  for (const ordner of readdirSync(join(reelOrdner, 'de'))) {
    let text;
    try {
      text = readFileSync(sprache === 'de' ? join(reelOrdner, 'de', ordner, 'index.md') : join(reelOrdner, sprache, `${ordner}.md`), 'utf8');
    } catch {
      continue; // nicht übersetzt → kein Bild (die Seite gibt es dann auch nicht)
    }
    const h1 = feld(text, 'h1');
    if (h1) bilder.push({ sprache, datei: `${ziel}/${ordner}.jpg`, h1, markiert: feld(text, 'h1_markiert') });
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mitMarke = (h1, m) => (m && h1.includes(m) ? esc(h1).replace(esc(m), `<mark>${esc(m)}</mark>`) : esc(h1));
const logo = readFileSync(join(wurzel, 'public/favicon.svg'), 'utf8');

const html = ({ sprache, h1, markiert }) => {
  const rtl = sprache === 'ar';
  // Geologica (Russisch) und Noto Sans Armenian (Armenisch, lange Wörter) laufen breiter als Bricolage:
  // dort schon ab 24 Zeichen die kleinere Größe.
  const lang = h1.length > (sprache === 'ru' || sprache === 'hy' ? 24 : 32);
  const hy = sprache === 'hy';
  const vi = sprache === 'vi';
  // Schrift und Zeilenhöhe der Überschrift: Bricolage/Cairo (S), Geologica (R), Noto Sans Armenian (H, tiefe Unterlängen),
  // Bricolage mit vietnamesischen Zeichen (V, gestapelte Akzente brauchen mehr Zeilenhöhe).
  const schrift = sprache === 'ru' ? 'R' : hy ? 'H' : vi ? 'V' : 'S';
  const zeile = rtl ? 1.3 : sprache === 'ru' ? 1 : hy ? 1.1 : vi ? 1.14 : 0.95;
  return `<!doctype html><html lang="${sprache}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
@font-face{font-family:S;src:url(${datei('src/assets/fonts/bricolage-800.woff2')}) format('woff2');font-weight:800;unicode-range:U+0000-00FF,U+0131,U+2009,U+2013-2014,U+2018-201E,U+2026,U+202F,U+20AC,U+2212}
@font-face{font-family:S;src:url(${datei('src/assets/fonts/bricolage-800-tr.woff2')}) format('woff2');font-weight:800;unicode-range:U+0130,U+011E-011F,U+015E-015F}
@font-face{font-family:S;src:url(${datei('src/assets/fonts/cairo-800-arabisch.woff2')}) format('woff2');font-weight:800;unicode-range:U+0600-06FF}
@font-face{font-family:R;src:url(${datei('src/assets/fonts/geologica-800-ru.woff2')}) format('woff2');font-weight:800}
@font-face{font-family:V;src:url(${datei('src/assets/fonts/bricolage-800-vi.woff2')}) format('woff2');font-weight:800}
@font-face{font-family:H;src:url(${datei('src/assets/fonts/noto-sans-armenian-800.woff2')}) format('woff2');font-weight:800}
@font-face{font-family:HT;src:url(${datei('src/assets/fonts/noto-sans-armenian-400.woff2')}) format('woff2');font-weight:400}
@font-face{font-family:HT;src:url(${datei('src/assets/fonts/noto-sans-armenian-700.woff2')}) format('woff2');font-weight:700}
*{box-sizing:border-box}
body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:${hy ? 'HT,' : ''}system-ui,sans-serif;color:#fff;position:relative;
  background:radial-gradient(700px 520px at ${rtl ? '0%' : '100%'} 0%,rgba(255,126,182,.5),transparent 60%),#5b2be0}
.marke{position:absolute;${rtl ? "right" : "left"}:72px;top:58px;display:flex;align-items:center;gap:16px;font-size:30px}
.marke svg{width:56px;height:56px}.marke b{font-weight:800}
h1{position:absolute;inset-inline-start:72px;top:${rtl ? 140 : 150}px;width:${lang ? 650 : 600}px;margin:0;font:800 ${lang ? 70 : 88}px/${zeile} ${schrift};letter-spacing:${rtl ? 'normal' : '-.025em'};overflow-wrap:break-word${hy || vi ? ';isolation:isolate' : ''}}
mark{background:#2dd4bf;color:#1b1036;border-radius:.18em;padding:0 .06em${hy || vi ? ';position:relative;z-index:-1' : ''}}
.preis{position:absolute;inset-inline-start:72px;bottom:64px;margin:0;background:#fff;color:#1b1036;border-radius:999px;padding:14px 26px;font-size:28px;transform:rotate(${rtl ? 2 : -2}deg)}
.preis b{color:#5b2be0}
.handy{position:absolute;inset-inline-end:96px;top:70px;width:300px;padding:10px;border-radius:44px;background:#1b1036;transform:rotate(${rtl ? -7 : 7}deg)}
.handy img{display:block;width:100%;border-radius:35px}
</style></head><body>
<div class="marke" dir="ltr">${logo.replace('<svg ', '<svg aria-hidden="true" ')}<span>Paketshop <b>Manager</b></span></div>
<h1>${mitMarke(h1, markiert)}</h1>
<p class="preis">${TEXTE[sprache].meta.ogPreis}</p>
<div class="handy"><img src="${datei('src/assets/screens/suche-muel.jpg')}" alt=""></div>
</body></html>`;
};

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const seite = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const laden = async (inhalt) => {
  // Über eine Datei laden, damit Schriften und Bilder per file:// erreichbar sind.
  const tmp = join(tmpOrdner, 'og-vorlage.html');
  writeFileSync(tmp, inhalt);
  await seite.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await seite.evaluate(() => document.fonts.ready);
};

for (const b of bilder) {
  await laden(html(b));
  const ziel = join(wurzel, 'public', b.datei);
  mkdirSync(join(ziel, '..'), { recursive: true });
  await seite.screenshot({ path: ziel, type: 'jpeg', quality: 84 });
  console.log(`${ziel}  ${Math.round(statSync(ziel).size / 1024)} KB`);
}

// Icons aus dem SVG-Favicon
for (const [name, groesse] of [
  ['favicon-32.png', 32],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await seite.setViewportSize({ width: groesse, height: groesse });
  await laden(`<!doctype html><style>html,body{margin:0;background:transparent}img{display:block;width:${groesse}px;height:${groesse}px}</style><img src="${datei('public/favicon.svg')}">`);
  const ziel = join(wurzel, 'public', name);
  await seite.screenshot({ path: ziel, omitBackground: true });
  console.log(`${ziel}  ${Math.round(statSync(ziel).size / 1024)} KB`);
}
await browser.close();
