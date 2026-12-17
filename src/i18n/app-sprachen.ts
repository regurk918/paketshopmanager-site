// Welche Sprachen die APP spricht (nicht die Website) und wie die Liste in jeder Seitensprache lautet.
// Deutsch, Englisch, Türkisch und Arabisch kann die App immer; Russisch, Armenisch und Vietnamesisch kommen je mit
// einem eigenen Schalter in src/config/site.ts (APP.russischInDerApp, APP.armenischInDerApp,
// APP.vietnamesischInDerApp), unabhängig voneinander.
//
// Jede Sprachdatei (src/i18n/<sprache>.ts) liefert unter appSprachen nur Bausteine: die Namen der sieben
// Sprachen, die Verbindungswörter und die Anzahl. Die Listen baut appSprachListen() daraus – für jede
// Kombination der Schalter, ohne dass irgendwo eine fertige Liste von Hand steht.
// Keine Abhängigkeiten (auch nicht von astro), damit scripts/pruefen.mjs dieselben Listen erwarten kann.
import type { Texte } from './de';

export type AppSprache = 'de' | 'en' | 'tr' | 'ar' | 'ru' | 'hy' | 'vi';

/** Die Sprachen der App in fester Reihenfolge, je nach Schaltern. */
export function appSprachCodes(schalter: { ru: boolean; hy: boolean; vi: boolean }): AppSprache[] {
  return [
    'de',
    'en',
    'tr',
    'ar',
    ...(schalter.ru ? (['ru'] as const) : []),
    ...(schalter.hy ? (['hy'] as const) : []),
    ...(schalter.vi ? (['vi'] as const) : []),
  ];
}

/** „A, B und C“: alle Namen mit [zwischen, vor dem letzten] verbinden. */
function verbinde(namen: string[], [zwischen, letzter]: readonly [string, string]): string {
  if (namen.length < 2) return namen.join('');
  return namen.slice(0, -1).join(zwischen) + letzter + namen[namen.length - 1];
}

/**
 * Die Sprachlisten in einer Seitensprache:
 *   sprachen  Aufzählung am Anfang eines Satzes oder Stickers („Deutsch, Englisch, Türkisch, Arabisch“; erster
 *             Buchstabe groß, auch wenn die Sprache Sprachnamen kleinschreibt)
 *   satz      im Satz mit „und“ („… auf Deutsch, Englisch, Türkisch und Arabisch“); nimmt namenSatz (Russisch: Präpositiv)
 *   oder      im Satz mit „oder“
 *   anzahl    „4 Sprachen“
 */
export function appSprachListen(t: Texte, codes: readonly AppSprache[]) {
  const a = t.appSprachen;
  const liste = verbinde(codes.map((c) => a.namen[c]), a.verbinden.liste);
  return {
    sprachen: liste.charAt(0).toUpperCase() + liste.slice(1),
    satz: verbinde(codes.map((c) => a.namenSatz[c]), a.verbinden.satz),
    oder: verbinde(codes.map((c) => a.namen[c]), a.verbinden.oder),
    anzahl: a.anzahl[codes.length as 4 | 5 | 6 | 7],
  };
}
