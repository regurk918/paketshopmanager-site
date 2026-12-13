// Texte der Oberfläche je Sprache und kleine Helfer.
import { de, type Texte } from './de';
import { en } from './en';
import { tr } from './tr';
import { ar } from './ar';
import { spracheAusPfad, type Sprache } from './sprachen';

export const TEXTE: Record<Sprache, Texte> = { de, en, tr, ar };
export type { Texte };

export function texte(sprache: Sprache): Texte {
  return TEXTE[sprache];
}

/** Texte zur Seite, auf der eine Komponente gerade gerendert wird. */
export function seitenTexte(url: URL): { sprache: Sprache; t: Texte } {
  const sprache = spracheAusPfad(url.pathname);
  return { sprache, t: TEXTE[sprache] };
}

/** Platzhalter füllen: fuellen('Seite {n}', { n: 2 }) → 'Seite 2'. */
export function fuellen(vorlage: string, werte: Record<string, string | number>): string {
  return vorlage.replace(/\{(\w+)\}/g, (m, k: string) => (k in werte ? String(werte[k]) : m));
}
