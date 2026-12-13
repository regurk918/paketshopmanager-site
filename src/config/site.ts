// Feste Fakten der Seite an einer Stelle. Nur Fakten aus dem Konzept, nichts erfinden.

/** Vorschau oder Start: kommt aus der Umgebungsvariable SITE_LAUNCHED (astro.config.mjs). */
export const LAUNCHED: boolean = __SITE_LAUNCHED__;

export const APP = {
  name: 'Paketshop Manager',
  anbieter: 'REGURK LIMITED',
  ort: 'Dublin',
  email: 'psm@regurk.ie',
  appStoreId: '6777671866',
  playId: 'com.paketshop.manager',
} as const;

export const RECHT = {
  impressum: 'https://psm.regurk.ie/impressum.html',
  datenschutz: 'https://psm.regurk.ie/de/privacy.html',
  agb: 'https://psm.regurk.ie/de/terms.html',
  support: 'https://psm.regurk.ie/de/support.html',
} as const;

export const PREIS = {
  monat: '1,99 €',
  jahr: '19,99 €',
  jahrProMonat: '1,67 €',
  testTage: 30,
  monatZahl: '1.99',
  jahrZahl: '19.99',
} as const;

export const TEXT = {
  preiszeileLang:
    'Danach 1,99 € im Monat oder 19,99 € im Jahr, inkl. MwSt. Zum Start schließt du das Abo im Store ab. Kündigst du bis 24 Stunden vor Ende der Testphase, zahlst du nichts.',
  meta: {
    title: 'Paketshop Manager – Pakete per Nummer finden',
    description:
      'Die App für deinen Paketshop: Jedes Paket bekommt eine Nummer, bei der Abholung reichen 3 Buchstaben. 30 Tage gratis, danach 1,99 €/Monat.',
    ogTitle: '3 Buchstaben tippen. Paket gefunden.',
    ogDescription:
      'Paketshop Manager gibt jedem Paket eine Nummer. 30 Tage gratis, danach 1,99 € im Monat. Für iPhone und Android.',
  },
} as const;

/** Hero der Startseite (auch für die Mood-Vorschauen). */
export const HERO_START = {
  h1: '3 Buchstaben tippen. Paket gefunden.',
  markiert: 'Pak',
  unterzeile:
    'Jedes Paket bekommt beim Eingang eine Nummer. Die schreibst du drauf und legst es ins Regal. Kommt der Kunde, tippst du 3 Buchstaben vom Namen – und die App zeigt dir die Nummer.',
};

/** Pfade, die kein Reel-Ordner belegen darf. */
export const RESERVIERTE_PFADE = ['regal', 'qr', '404', 'tr', 'ar', 'en', 'de', '_astro', 'og', 'mood'];
