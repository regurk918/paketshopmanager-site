// Das Regal: sortieren, CTA-Karten einfügen, in Teile zu je 6 Plätzen schneiden (Konzept Abschnitt 6).
import { getCollection, type CollectionEntry } from 'astro:content';
import { clipAus, type Clip } from './medien';

export const PRO_TEIL = 6;
/** Nach jedem 3. Element eine CTA-Karte, also ist jedes 4. Element eine CTA-Karte. */
export const CTA_NACH = 3;
/** Höchstens so oft lädt der Feed von selbst nach, danach nur noch per Knopf. */
export const AUTO_NACHLADEN = 2;

export type RegalPlatz =
  | {
      art: 'element';
      id: string;
      typ: 'reel' | 'tipp' | 'frage' | 'clip' | 'neu';
      titel: string;
      eintrag: CollectionEntry<'regal'> | null;
      clip: Clip | null;
      /** Landepfad, falls das Element ein Kampagnen-Reel ist. */
      reelPfad?: string;
    }
  | { art: 'cta'; id: string };

const nachDatum = (a: { date: Date; pinned?: boolean }, b: { date: Date; pinned?: boolean }) =>
  Number(!!b.pinned) - Number(!!a.pinned) || b.date.getTime() - a.date.getTime();

/** Alle Plätze des Regals in Reihenfolge, CTA-Karten schon eingefügt. */
export async function regalPlaetze(): Promise<RegalPlatz[]> {
  const elemente = (await getCollection('regal', (e) => !e.data.draft && (e.data.slot ? e.data.in_feed === true : e.data.in_feed !== false)))
    .map((e) => ({
      date: e.data.date,
      pinned: e.data.pinned,
      platz: {
        art: 'element' as const,
        id: e.id,
        typ: e.data.type,
        titel: e.data.title,
        eintrag: e,
        clip: clipAus(e.data, e.filePath),
      },
    }));

  // Kampagnen-Reels mit Video landen automatisch auch im Regal (eine Datei, zwei Orte).
  const reels = (await getCollection('reels', (r) => !r.data.draft && r.data.in_feed && !!r.data.video)).map((r) => ({
    date: r.data.date,
    pinned: false,
    platz: {
      art: 'element' as const,
      id: 'reel-' + r.id,
      typ: 'reel' as const,
      titel: r.data.title,
      eintrag: null,
      clip: clipAus(r.data, r.filePath),
      reelPfad: `/${r.id}/`,
    },
  }));

  const sortiert = [...elemente, ...reels].sort(nachDatum).map((x) => x.platz);
  const plaetze: RegalPlatz[] = [];
  sortiert.forEach((p, i) => {
    plaetze.push(p);
    if ((i + 1) % CTA_NACH === 0 && i < sortiert.length - 1) plaetze.push({ art: 'cta', id: `cta-${i + 1}` });
  });
  return plaetze;
}

/** Teil n (1-basiert) des Regals. Teil 1 steht auf der Startseite, ab Teil 2 gibt es /regal/<n>/. */
export function teil(plaetze: RegalPlatz[], n: number) {
  const anzahlTeile = Math.max(1, Math.ceil(plaetze.length / PRO_TEIL));
  return {
    plaetze: plaetze.slice((n - 1) * PRO_TEIL, n * PRO_TEIL),
    anzahlTeile,
    naechster: n < anzahlTeile ? n + 1 : null,
  };
}

/** Clip für einen Platz auf der Startseite (Hero oder Erklärvideo), falls vorhanden. */
export async function slotClip(slot: 'hero' | 'erklaervideo'): Promise<Clip | null> {
  const [e] = (await getCollection('regal', (x) => !x.data.draft && x.data.slot === slot)).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
  return e ? clipAus(e.data, e.filePath) : null;
}
