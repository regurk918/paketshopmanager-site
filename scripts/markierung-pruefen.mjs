// npm run markierung [BASIS-URL] [Sprachen] [Breiten]: prüft die grüne Markierung der Hero-Überschrift an den Bildpunkten,
// in jeder Sprache und auf Handy- bis Desktop-Breiten (gegen astro preview). Fehlt eine Sprache auf dem Stand, wird sie übersprungen.
// Misst je Sprache und Breite an den Bildpunkten der Hero-Überschrift: Der grüne Kasten (#2dd4bf) wird gesucht;
// weiße Schrift innerhalb des Kastens = Überlappung mit einer anderen Zeile oder dem Nachbarwort;
// dunkle Markierungsschrift außerhalb des Kastens = Buchstabe ragt heraus.
import { chromium } from 'playwright';
import sharp from 'sharp';
const B = (process.argv[2] || 'http://127.0.0.1:4321/paketshopmanager-site/').replace(/\/?$/, '/'), langs = (process.argv[3] || 'de,en,tr,ar,ru,hy,vi').split(','), breiten = (process.argv[4] || '320,360,375,390,412,430,768,1280').split(',').map(Number);
const b = await chromium.launch({ channel: 'chrome' });
let fehler = 0;
for (const l of langs) for (const w of breiten) {
  const c = await b.newContext({ deviceScaleFactor: 2, reducedMotion: 'reduce', viewport: { width: w, height: 900 } }); const p = await c.newPage(); const u = B + (l === 'de' ? '' : l + '/');
  const antwort = await p.goto(u); if (!antwort || antwort.status() >= 400) { await c.close(); continue; } await p.evaluate(() => document.fonts.ready); await p.reload(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  const buf = await p.locator('#hero-titel').screenshot();
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
  const teal = ([r, g, b]) => Math.abs(r - 45) < 12 && Math.abs(g - 212) < 12 && Math.abs(b - 191) < 12;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (teal(px(x, y))) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  let weiss = 0, raus = 0; const k = 6; // Rand (abgerundete Ecken) beim Zählen auslassen
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const [r, g, bl] = px(x, y);
    const innen = x > x0 + k && x < x1 - k && y > y0 + 2 && y < y1 - 2;
    if (innen && r > 230 && g > 230 && bl > 230) weiss++;
    const nah = x > x0 - 40 && x < x1 + 40 && y > y0 - 40 && y < y1 + 40, drin = x >= x0 && x <= x1 && y >= y0 && y <= y1;
    if (nah && !drin && r < 50 && g < 40 && bl < 80) raus++;
  }
  // Luft zwischen Kasten und weißer Schrift direkt darüber/darunter (in CSS-Pixeln)
  let luftOben = 99, luftUnten = 99;
  for (let x = x0 + k; x < x1 - k; x++) {
    for (let y = y0 - 1, d = 1; y >= 0 && d < 99; y--, d++) { const [r, g, bl] = px(x, y); if (r > 230 && g > 230 && bl > 230) { luftOben = Math.min(luftOben, d); break; } }
    for (let y = y1 + 1, d = 1; y < info.height && d < 99; y++, d++) { const [r, g, bl] = px(x, y); if (r > 230 && g > 230 && bl > 230) { luftUnten = Math.min(luftUnten, d); break; } }
  }
  const ok = x1 > 0 && weiss === 0 && raus === 0 && luftOben >= 6 && luftUnten >= 6;
  if (!ok) fehler++;

  console.log(`${ok ? 'ok  ' : 'FEHL'} ${l} ${w}px  weiß-im-Kasten ${weiss}  ragt-raus ${raus}  Luft oben ${luftOben / 2}px unten ${luftUnten / 2}px`);
  await c.close();
}
await b.close(); console.log(fehler ? `${fehler} Fälle mit Problemen` : 'alles frei'); process.exit(fehler ? 1 : 0);
