// Die fünf Sprachen der Seite. Deutsch liegt an der Wurzel (/), die anderen unter /en/, /tr/, /ar/, /ru/
// mit denselben Unterpfaden. (Die App selbst gibt es heute auf Deutsch, Englisch, Türkisch und Arabisch.)

export const SPRACHEN = ['de', 'en', 'tr', 'ar', 'ru'] as const;
export type Sprache = (typeof SPRACHEN)[number];
export const STANDARD: Sprache = 'de';

export const SPRACH_INFO: Record<
  Sprache,
  { name: string; kurz: string; dir: 'ltr' | 'rtl'; ogLocale: string; recht: 'de' | 'en' }
> = {
  de: { name: 'Deutsch', kurz: 'DE', dir: 'ltr', ogLocale: 'de_DE', recht: 'de' },
  en: { name: 'English', kurz: 'EN', dir: 'ltr', ogLocale: 'en_GB', recht: 'en' },
  tr: { name: 'Türkçe', kurz: 'TR', dir: 'ltr', ogLocale: 'tr_TR', recht: 'en' },
  ar: { name: 'العربية', kurz: 'AR', dir: 'rtl', ogLocale: 'ar_AR', recht: 'en' },
  ru: { name: 'Русский', kurz: 'RU', dir: 'ltr', ogLocale: 'ru_RU', recht: 'en' },
};

export function istSprache(x: unknown): x is Sprache {
  return typeof x === 'string' && (SPRACHEN as readonly string[]).includes(x);
}

const BASIS = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Seitenpfad ohne Basis und ohne Sprachpräfix, z. B. '/en/schlange/' → '/schlange/'. */
export function seitenPfad(pathname: string): string {
  let p = pathname.startsWith(BASIS) ? pathname.slice(BASIS.length) : pathname;
  if (!p.startsWith('/')) p = '/' + p;
  const m = p.match(/^\/(en|tr|ar|ru)(\/.*)?$/);
  return m ? m[2] || '/' : p;
}

/** Sprache einer Seite aus ihrem Pfad. */
export function spracheAusPfad(pathname: string): Sprache {
  let p = pathname.startsWith(BASIS) ? pathname.slice(BASIS.length) : pathname;
  const m = p.match(/^\/(en|tr|ar|ru)(\/|$)/);
  return m ? (m[1] as Sprache) : 'de';
}

/** Pfad einer Seite in einer Sprache (ohne Basis): pfadIn('tr', '/schlange/') → '/tr/schlange/'. */
export function pfadIn(sprache: Sprache, seite: string): string {
  return sprache === 'de' ? seite : `/${sprache}${seite}`;
}
