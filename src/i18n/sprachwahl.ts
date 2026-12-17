// Die eine Funktion, die entscheidet, in welcher Sprache ein Besucher eine DEUTSCHE Seite sehen soll.
// Läuft heute im Browser (Kopf-Script der deutschen Seiten, Quelltext wird dort eingebettet) und kann
// später unverändert in einer Edge-Funktion laufen, dann mit den Sprachen aus dem Accept-Language-Header.
//
//   wuensche     Sprachwünsche in Reihenfolge, z. B. navigator.languages = ['tr-TR', 'tr', 'de']
//   gespeichert  Ausdrücklich gewählte Sprache (Sprachwahl auf der Seite), sonst null
//   Ergebnis     'de' (bleiben) oder 'en' | 'tr' | 'ar' | 'ru' | 'hy' | 'vi' (dorthin weiterleiten)
//
// Regeln: Eine gespeicherte Wahl gewinnt immer. Sonst zählt der erste Wunsch, dessen Hauptsprache
// die Seite anbietet (de-AT → de, ar-EG → ar, hy-AM → hy, vi-VN → vi). Nichts Passendes (z. B. nur Französisch) → Deutsch.
// Nur ES2015-Syntax und keine Abhängigkeiten, weil der Quelltext 1:1 eingebettet wird – deshalb steht die
// Liste hier noch einmal statt aus SPRACHEN (src/i18n/sprachen.ts); npm run pruefen vergleicht beide.
export function sprachZiel(wuensche: readonly string[], gespeichert: string | null): string {
  var angebot = ['de', 'en', 'tr', 'ar', 'ru', 'hy', 'vi'];
  if (gespeichert && angebot.indexOf(gespeichert) >= 0) return gespeichert;
  for (var i = 0; i < wuensche.length; i++) {
    var haupt = String(wuensche[i] || '')
      .toLowerCase()
      .split(/[-_]/)[0];
    if (angebot.indexOf(haupt) >= 0) return haupt;
  }
  return 'de';
}

/** Für die Edge-Funktion: 'tr-TR,tr;q=0.9,de;q=0.8' → ['tr-TR', 'tr', 'de'] (nach q sortiert). */
export function acceptLanguage(kopf: string): string[] {
  return kopf
    .split(',')
    .map((teil, i) => {
      const [tag, ...param] = teil.trim().split(';');
      const q = param.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { tag, q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((x) => x.tag && x.tag !== '*' && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .map((x) => x.tag);
}

/** Besucher, die nie weitergeleitet werden: Suchmaschinen, Link-Vorschauen, Messwerkzeuge, Headless-Browser. */
export const BOT_MUSTER =
  /bot\b|bot\/|crawl|spider|slurp|mediapartners|google-inspectiontool|googleother|lighthouse|pagespeed|facebookexternalhit|whatsapp|telegram|twitterbot|linkedinbot|embedly|pinterest|bingpreview|yandex|baidu|duckduck|applebot|petalbot|headlesschrome/i;
