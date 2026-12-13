// FAQ je Sprache: Reihenfolge und Bestand kommen aus den deutschen Dateien (fragen/de/), Text und
// Antwort aus fragen/<sprache>/<gleicher Dateiname>.md. Fehlt die Übersetzung, fehlt die Frage.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Sprache } from '../i18n/sprachen';

export interface Frage {
  id: string;
  frage: string;
  /** Eintrag, dessen Markdown-Körper die Antwort ist. */
  eintrag: CollectionEntry<'fragen'> | CollectionEntry<'fragenText'>;
}

export async function fragenIn(sprache: Sprache): Promise<Frage[]> {
  const quelle = (await getCollection('fragen')).sort((a, b) => a.data.reihenfolge - b.data.reihenfolge);
  if (sprache === 'de') return quelle.map((f) => ({ id: f.id, frage: f.data.frage, eintrag: f }));
  const texte = new Map((await getCollection('fragenText')).map((e) => [e.id, e]));
  return quelle.flatMap((f) => {
    const u = texte.get(`${sprache}/${f.id}`);
    return u ? [{ id: f.id, frage: u.data.frage, eintrag: u }] : [];
  });
}
