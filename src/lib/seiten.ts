// Welche Seiten gibt es in welcher Sprache? Eine Quelle für Routen, Sprachwahl, hreflang, Sitemap
// und die automatische Sprachwahl im Kopf-Script.
import { getCollection, type CollectionEntry } from 'astro:content';
import { SPRACHEN, pfadIn, seitenPfad, spracheAusPfad, type Sprache } from '../i18n/sprachen';
import { regalPlaetze, teil } from './regal';
import { IMPRESSUM_PFAD, RECHT_PFADE, type Dokument } from './recht';
import { KONTAKT } from '../config/site';

export type Seite =
  | { art: 'start'; sprache: Sprache; pfad: string }
  | { art: 'reel'; sprache: Sprache; pfad: string; reel: CollectionEntry<'reels'>; text: CollectionEntry<'reelText'> | null }
  | { art: 'regal'; sprache: Sprache; pfad: string; n: number }
  | { art: 'qr'; sprache: Sprache; pfad: string }
  | { art: '404'; sprache: Sprache; pfad: string }
  /** Kontaktformular: nur wenn KONTAKT.aktiv (src/config/site.ts), dann in allen Sprachen. */
  | { art: 'kontakt'; sprache: Sprache; pfad: string }
  /** Rechtstexte: nur Deutsch und Englisch, mit eigenen Adressen je Sprache (/datenschutz/ ↔ /en/privacy/). */
  | { art: 'recht'; sprache: 'de' | 'en'; pfad: string; dok: Dokument };

/** Seiten derselben Gruppe sind dieselbe Seite in verschiedenen Sprachen. Meist ist das der Pfad. */
const gruppe = (s: Seite) => (s.art === 'recht' ? `recht:${s.dok}` : s.pfad);

let zwischenspeicher: Promise<Seite[]> | null = null;

/** Alle Seiten aller Sprachen. `pfad` ist der Seitenpfad ohne Sprachpräfix, z. B. '/schlange/'. */
export function alleSeiten(): Promise<Seite[]> {
  zwischenspeicher ??= (async () => {
    const reels = await getCollection('reels', (r) => !r.data.draft);
    const reelTexte = new Map((await getCollection('reelText')).map((e) => [e.id, e]));
    const seiten: Seite[] = [];
    for (const sprache of SPRACHEN) {
      seiten.push({ art: 'start', sprache, pfad: '/' });
      for (const reel of reels) {
        const text = sprache === 'de' ? null : (reelTexte.get(`${sprache}/${reel.id}`) ?? null);
        if (sprache !== 'de' && !text) continue;
        seiten.push({ art: 'reel', sprache, pfad: `/${reel.id}/`, reel, text });
      }
      const { anzahlTeile } = teil(await regalPlaetze(sprache), 1);
      for (let n = 2; n <= anzahlTeile; n++) seiten.push({ art: 'regal', sprache, pfad: `/regal/${n}/`, n });
      seiten.push({ art: 'qr', sprache, pfad: '/qr/' });
      seiten.push({ art: '404', sprache, pfad: '/404/' });
      if (KONTAKT.aktiv) seiten.push({ art: 'kontakt', sprache, pfad: '/kontakt/' });
      if (sprache === 'de' || sprache === 'en') {
        for (const dok of ['datenschutz', 'agb', 'support'] as const) {
          seiten.push({ art: 'recht', sprache, pfad: RECHT_PFADE[sprache][dok], dok });
        }
      }
    }
    // Das Impressum gibt es einmal (zweisprachig), an der Wurzel.
    seiten.push({ art: 'recht', sprache: 'de', pfad: IMPRESSUM_PFAD, dok: 'impressum' });
    return seiten;
  })();
  return zwischenspeicher;
}

async function finde(seitenpfad: string, sprache?: Sprache) {
  const seiten = await alleSeiten();
  return seiten.find((x) => x.pfad === seitenpfad && (!sprache || x.sprache === sprache));
}

/** Diese Seite in allen Sprachen, in denen es sie gibt: [{ sprache, pfad (mit Präfix, ohne Basis) }]. */
export async function sprachfassungen(seitenpfad: string, sprache?: Sprache) {
  const seiten = await alleSeiten();
  const selbst = await finde(seitenpfad, sprache);
  const g = selbst ? gruppe(selbst) : seitenpfad;
  return SPRACHEN.flatMap((s) => {
    const x = seiten.find((y) => y.sprache === s && gruppe(y) === g);
    return x ? [{ sprache: s, pfad: pfadIn(s, x.pfad) }] : [];
  });
}

/** Für das Kopf-Script: je Sprache die Seitenpfade, auf die automatisch umgeleitet werden darf
 *  (die 404 als '/404/'; Rechtstexte nie – sie werden nicht automatisch umgeleitet). */
export async function seitenJeSprache(): Promise<Record<string, string[]>> {
  const seiten = await alleSeiten();
  const aus: Record<string, string[]> = {};
  for (const s of SPRACHEN) aus[s] = seiten.filter((x) => x.sprache === s && x.art !== 'recht').map((x) => x.pfad);
  return aus;
}

/** Seitenpfad der gerade gerenderten Seite ohne Sprache; die Wurzel-404 zählt als '/404/'. */
export function aktuelleSeite(url: URL): string {
  const p = seitenPfad(url.pathname);
  return /^\/404(\.html|\/)?$/.test(p) ? '/404/' : p;
}

/** Seitenart für die Reichweitenmessung (page_type in src/scripts/auswertung.ts), englisch wie alle Daten dort. */
export async function seitenart(url: URL): Promise<string> {
  const selbst = await finde(aktuelleSeite(url), spracheAusPfad(url.pathname));
  if (selbst?.art === 'recht') return selbst.dok === 'support' ? 'support' : 'legal';
  const namen = { start: 'home', reel: 'reel', regal: 'shelf', qr: 'qr', '404': '404', kontakt: 'contact' } as const;
  return selbst ? namen[selbst.art] : '404';
}

/**
 * Ziele der Sprachwahl: dieselbe Seite in jeder Sprache, sonst deren Startseite. Rechtstexte gibt es
 * nur auf Deutsch und Englisch – Türkisch und Arabisch führen dort zur englischen Fassung (ersatz: 'en').
 */
export async function wechselZiele(url: URL) {
  const seite = aktuelleSeite(url);
  const aktuell = spracheAusPfad(url.pathname);
  const da = await sprachfassungen(seite, aktuell);
  const selbst = await finde(seite, aktuell);
  const englisch = da.find((f) => f.sprache === 'en');
  return SPRACHEN.map((s) => {
    const f = da.find((x) => x.sprache === s);
    if (f) return { sprache: s, pfad: f.pfad, aktuell: s === aktuell, ersatz: undefined };
    if (selbst?.art === 'recht' && englisch) return { sprache: s, pfad: englisch.pfad, aktuell: false, ersatz: 'en' as const };
    return { sprache: s, pfad: pfadIn(s, '/'), aktuell: false, ersatz: undefined };
  });
}
