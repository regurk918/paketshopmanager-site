// Erzeugt die Vorschaubilder fürs Teilen (WhatsApp, Instagram …): public/og/<name>.jpg, 1200 × 630, JPEG.
// Eins für die Startseite und eins pro Reel-Ordner (H1 aus src/content/reels/<name>/index.md).
// Aufruf: npm run og   (braucht Google Chrome oder einen Playwright-Browser; läuft nicht im CI)
import { chromium } from 'playwright';
import { readdirSync, readFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const wurzel = resolve(import.meta.dirname, '..');
const schrift = (f) => pathToFileURL(join(wurzel, 'src/assets/fonts', f)).href;
const icon = pathToFileURL(join(wurzel, 'src/assets/brand/app-icon-512.png')).href;
mkdirSync(join(wurzel, 'public/og'), { recursive: true });

const bilder = [{ name: 'start', h1: '3 Buchstaben tippen. Paket gefunden.', nr: '17' }];
const reelOrdner = join(wurzel, 'src/content/reels');
for (const ordner of readdirSync(reelOrdner)) {
  const datei = join(reelOrdner, ordner, 'index.md');
  try {
    statSync(datei);
  } catch {
    continue;
  }
  const h1 = readFileSync(datei, 'utf8').match(/^h1:\s*"?(.+?)"?\s*$/m)?.[1];
  if (h1) bilder.push({ name: ordner, h1, nr: ordner === 'preis' ? '30' : '17' });
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = ({ h1, nr }) =>
  // Lange Überschriften kleiner setzen, damit die Preiszeile frei bleibt.
   `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
@font-face{font-family:E;src:url(${schrift('archivo-display.woff2')}) format('woff2');font-weight:800}
@font-face{font-family:M;src:url(${schrift('marker-digits.woff2')}) format('woff2')}
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fff;color:#1a1a2e;font-family:system-ui,sans-serif;position:relative;overflow:hidden}
.marke{position:absolute;left:72px;top:56px;display:flex;align-items:center;gap:16px;font-size:30px}
.marke img{width:56px;height:56px;border-radius:13px;box-shadow:0 0 0 1px #d5d9de}.marke b{font-weight:800}
h1{position:absolute;left:72px;top:150px;width:640px;margin:0;font:800 ${h1.length > 32 ? 68 : 84}px/1.02 E;letter-spacing:-.005em}
.preis{position:absolute;left:72px;bottom:72px;font-size:30px;color:#1a1a2e}.preis b{color:#0f766e}
.regal{position:absolute;right:72px;top:70px;width:360px;height:430px;border:14px solid #14b8a6;border-radius:8px;background:#f0fdfa;display:grid;grid-template-rows:1fr 1fr}
.fach{border-bottom:14px solid #14b8a6;display:flex;align-items:flex-end;justify-content:center;padding:0 28px}.fach:last-child{border-bottom:0}
.paket{width:100%;height:82%;background:#e7d3b5;border-radius:4px;box-shadow:inset 0 -10px 0 rgba(120,85,40,.16),inset 0 0 0 2px rgba(120,85,40,.28);display:grid;place-items:center;position:relative}
.paket:before{content:'';position:absolute;inset:0 auto 0 50%;width:15%;transform:translateX(-50%);background:rgba(255,255,255,.3)}
.paket span{position:relative;font:150px/1 M;transform:rotate(-4deg)}
.klein{width:58%;height:70%}.klein span{font-size:84px}
.brett{position:absolute;left:0;right:0;bottom:0;height:18px;background:#14b8a6}
</style></head><body>
<div class="marke"><img src="${icon}" alt=""><span>Paketshop <b>Manager</b></span></div>
<h1>${esc(h1)}</h1>
<p class="preis"><b>30 Tage gratis</b>, danach 1,99 €/Monat</p>
<div class="regal"><div class="fach"><div class="paket klein"><span>12</span></div></div><div class="fach"><div class="paket"><span>${nr}</span></div></div></div>
<div class="brett"></div>
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const seite = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const b of bilder) {
  // Über eine Datei laden, damit Schriften und Icon per file:// erreichbar sind.
  const tmp = join(wurzel, 'node_modules/.cache/og-vorlage.html');
  mkdirSync(join(wurzel, 'node_modules/.cache'), { recursive: true });
  writeFileSync(tmp, html(b));
  await seite.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await seite.evaluate(() => document.fonts.ready);
  const ziel = join(wurzel, 'public/og', `${b.name}.jpg`);
  await seite.screenshot({ path: ziel, type: 'jpeg', quality: 84 });
  console.log(`${ziel}  ${Math.round(statSync(ziel).size / 1024)} KB`);
}
await browser.close();
