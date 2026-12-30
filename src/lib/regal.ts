// Das Regal: sortieren, CTA-Karten einfügen, in Teile zu je 6 Plätzen schneiden (Konzept Abschnitt 6).
// Deutsch ist die Quelle. In anderen Sprachen erscheint nur, was übersetzt ist – nie deutscher Text.
import { getCollection, type CollectionEntry } from 'astro:content';
import { clipAus, type Clip } from './medien';
import type { Sprache } from '../i18n/sprachen';

export const PRO_TEIL = 6;
/** Nach jedem 3. Element eine CTA-Karte, also ist jedes 4. Element eine CTA-Karte. */
export const CTA_NACH = 3;
/** Höchstens so oft lädt der Feed von selbst nach, danach nur noch per Knopf. */
export const AUTO_NACHLADEN = 2;

type Text = CollectionEntry<'regal'> | CollectionEntry<'regalText'> | CollectionEntry<'reelText'> | null;

export type RegalPlatz =
  | {
      art: 'element';
      id: string;
      typ: 'reel' | 'tipp' | 'frage' | 'clip' | 'neu';
      titel: string;
      /** Eintrag, dessen Text (Markdown-Körper) gerendert wird. */
      text: Text;
      clip: Clip | null;
      /** Landepfad, falls das Element ein Kampagnen-Reel ist (ohne Sprachpräfix). */
      reelPfad?: string;
    }
  | { art: 'cta'; id: string };

const nachDatum = (a: { date: Date; pinned?: boolean }, b: { date: Date; pinned?: boolean }) =>
  Number(!!b.pinned) - Number(!!a.pinned) || b.date.getTime() - a.date.getTime();

/** Übersetzte Texte (alt, transcript) über den deutschen Clip legen. */
function clipIn(clip: Clip | null, uebersetzung: { alt?: string; transcript?: string; title?: string } | undefined) {
  if (!clip || !uebersetzung) return clip;
  return {
    ...clip,
    alt: uebersetzung.alt ?? '',
    transcript: uebersetzung.transcript ?? '',
    titel: uebersetzung.title ?? clip.titel,
  };
}

/** Alle Elemente des Regals in einer Sprache mit ihrem Datum, sortiert, ohne CTA-Karten. Entwürfe (draft) fehlen. */
async function regalElemente(sprache: Sprache) {
  const texte = new Map((await getCollection('regalText')).map((e) => [e.id, e]));
  const reelTexte = new Map((await getCollection('reelText')).map((e) => [e.id, e]));

  const elemente = (
    await getCollection('regal', (e) => !e.data.draft && (e.data.slot ? e.data.in_feed === true : e.data.in_feed !== false))
  ).flatMap((e) => {
    const u = sprache === 'de' ? null : texte.get(`${sprache}/${e.id}`);
    if (sprache !== 'de' && !u) return []; // nicht übersetzt → in dieser Sprache nicht zeigen
    const clip = clipAus(e.data, e.filePath);
    return [
      {
        date: e.data.date,
        pinned: e.data.pinned,
        platz: {
          art: 'element' as const,
          id: e.id,
          typ: e.data.type,
          titel: u ? u.data.title : e.data.title,
          text: u ?? e,
          clip: sprache === 'de' ? clip : clipIn(clip, u?.data),
        },
      },
    ];
  });

  // Kampagnen-Reels mit Video landen automatisch auch im Regal (eine Datei, zwei Orte).
  const reels = (await getCollection('reels', (r) => !r.data.draft && r.data.in_feed && !!r.data.video)).flatMap((r) => {
    const u = sprache === 'de' ? null : reelTexte.get(`${sprache}/${r.id}`);
    if (sprache !== 'de' && !u) return [];
    const clip = clipAus(r.data, r.filePath);
    return [
      {
        date: r.data.date,
        pinned: false,
        platz: {
          art: 'element' as const,
          id: 'reel-' + r.id,
          typ: 'reel' as const,
          titel: u ? u.data.title : r.data.title,
          text: null,
          clip: sprache === 'de' ? clip : clipIn(clip, u?.data),
          reelPfad: `/${r.id}/`,
        },
      },
    ];
  });

  return [...elemente, ...reels].sort(nachDatum);
}

/**
 * Stand des Inhalts in einer Sprache: Datum des neuesten veröffentlichten Regal-Elements (Tipp, Frage, Neuigkeit oder
 * Reel), nie die Bauzeit. Daraus kommen lastmod in der Sitemap, „Zuletzt aktualisiert“ im Steckbrief und dateModified im
 * JSON-LD. Gilt auch für /regal/<n>/: Jeder neue Beitrag rückt alle Teile des Regals weiter.
 */
export async function regalStand(sprache: Sprache): Promise<Date | null> {
  const zeiten = (await regalElemente(sprache)).map((x) => x.date.getTime());
  return zeiten.length ? new Date(Math.max(...zeiten)) : null;
}

/** Datum als JJJJ-MM-TT (Inhalts-Daten sind Tage in UTC). */
export const isoTag = (d: Date) => d.toISOString().slice(0, 10);

/** Alle Plätze des Regals in einer Sprache, CTA-Karten schon eingefügt. */
export async function regalPlaetze(sprache: Sprache): Promise<RegalPlatz[]> {
  const sortiert = (await regalElemente(sprache)).map((x) => x.platz);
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

/** Clip für einen Platz auf der Startseite (Hero oder Erklärvideo), falls vorhanden – mit übersetzten Texten. */
export async function slotClip(slot: 'hero' | 'erklaervideo', sprache: Sprache): Promise<Clip | null> {
  const [e] = (await getCollection('regal', (x) => !x.data.draft && x.data.slot === slot)).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
  if (!e) return null;
  const clip = clipAus(e.data, e.filePath);
  if (sprache === 'de') return clip;
  const u = (await getCollection('regalText')).find((x) => x.id === `${sprache}/${e.id}`);
  return u ? clipIn(clip, u.data) : null;
}
