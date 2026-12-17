// Texte der Oberfläche je Sprache und kleine Helfer.
import { de, type Texte } from './de';
import { en } from './en';
import { tr } from './tr';
import { ar } from './ar';
import { ru } from './ru';
import { hy } from './hy';
import { vi } from './vi';
import { spracheAusPfad, type Sprache } from './sprachen';
import { appSprachCodes as codesFuer, appSprachListen, type AppSprache } from './app-sprachen';
import { APP } from '../config/site';

export const TEXTE: Record<Sprache, Texte> = { de, en, tr, ar, ru, hy, vi };
export type { Texte };

export function texte(sprache: Sprache): Texte {
  return TEXTE[sprache];
}

/** Texte zur Seite, auf der eine Komponente gerade gerendert wird. */
export function seitenTexte(url: URL): { sprache: Sprache; t: Texte } {
  const sprache = spracheAusPfad(url.pathname);
  return { sprache, t: TEXTE[sprache] };
}

/** Sprachen der App heute (Codes, feste Reihenfolge) – je nach APP.russischInDerApp, APP.armenischInDerApp und
 *  APP.vietnamesischInDerApp. */
export function appSprachCodes(): AppSprache[] {
  return codesFuer({ ru: APP.russischInDerApp, hy: APP.armenischInDerApp, vi: APP.vietnamesischInDerApp });
}

/** Spricht die App die Sprache dieser Seite noch nicht? Dann zeigt die Seite den Hinweis „kommt bald“. */
export function appSpracheFehlt(sprache: Sprache): boolean {
  return !appSprachCodes().includes(sprache);
}

/** Sprachen der App in dieser Seitensprache: { sprachen, satz, oder, anzahl } (siehe src/i18n/app-sprachen.ts). */
export function appSprachen(t: Texte) {
  return appSprachListen(t, appSprachCodes());
}

/** {{sprachen-satz}} / {{sprachen-oder}} in Markdown-Inhalten (FAQ, Regal) ersetzen. Als HTML mit Markierung
 *  data-app-sprachen (für npm run pruefen), sonst als reiner Text (JSON-LD). */
export function mitAppSprachen(text: string, t: Texte, alsHtml = true): string {
  const a = appSprachen(t);
  return text.replace(/\{\{sprachen-(satz|oder)\}\}/g, (_m, k: 'satz' | 'oder') =>
    alsHtml ? `<span data-app-sprachen>${a[k]}</span>` : a[k],
  );
}

/** Platzhalter füllen: fuellen('Seite {n}', { n: 2 }) → 'Seite 2'. */
export function fuellen(vorlage: string, werte: Record<string, string | number>): string {
  return vorlage.replace(/\{(\w+)\}/g, (m, k: string) => (k in werte ? String(werte[k]) : m));
}
