// PostHog (EU-Cloud) ohne Cookies. Lädt nur über src/scripts/track.ts nach, als eigene Datei aus diesem Bundle (kein
// Script von posthog.com). Schmale Ausgabe von posthog-js: nur Seitenaufrufe, Verweildauer, Scrolltiefe und Klicks;
// Aufzeichnungen, Umfragen, Feature-Flags und Toolbar sind gar nicht enthalten (und unten zusätzlich ausgeschaltet).
// Die Daten gehen an die eigene Adresse /api/a/…, der Worker reicht sie weiter (worker/auswertung.ts).
// Ereignisse und Eigenschaften heißen englisch, sie stehen so in PostHog.
import './speicher-sperre'; // zuerst, vor posthog-js
import posthog from 'posthog-js/dist/module.slim.no-external';
import { AnalyticsExtensions } from 'posthog-js/dist/extension-bundles';
import { darfMessen, type Daten, type Ereignis } from './track';

interface Start {
  schluessel: string;
  pfad: string;
  seitenart: string;
  /** utm_* der Adresse beim Öffnen; main.ts hat sie schon aus der Adresszeile genommen. */
  utm: Record<string, string>;
}

/** Wo ein Store-Link steht: data-platz im HTML → position in PostHog. */
const POSITION: Record<string, string> = {
  hero: 'hero',
  preis: 'price',
  ende: 'closing',
  regal: 'shelf',
  sticky: 'sticky_bar',
  seite: 'qr_page',
  qr: 'qr_redirect',
};

/** Klick-Kennungen in einer Adresse: dieselben, die posthog-js mit mask_personal_data_properties kennt, dazu igsh. */
const KLICK_KENNUNG = /([?&](?:gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|twclid|li_fat_id|igshid|ttclid|rdt_cid|epik|qclid|sccid|sscid|oppref|bfcid|irclid|_kx|igsh)=)[^&#]*/gi;

/** Die drei Ereignisse, die PostHog bekommt. Alle anderen aus track.ts bleiben auf der Seite. */
function uebersetze(ereignis: Ereignis, daten: Daten): [string, Daten] | null {
  if (ereignis === 'store_click') {
    return ['store_click', { store: daten.store === 'ios' ? 'apple' : 'google', position: POSITION[String(daten.platz)] ?? 'other' }];
  }
  if (ereignis === 'contact_submitted') return ['contact_submitted', {}];
  if (ereignis === 'lang_open' && daten.lang !== daten.von) return ['language_switch', { from: daten.von, to: daten.lang }];
  return null;
}

export function starte({ schluessel, pfad, seitenart, utm }: Start) {
  const immer = { lang: document.documentElement.lang, page_type: seitenart, ...utm };
  posthog.init(schluessel, {
    api_host: location.origin + pfad,
    ui_host: 'https://eu.posthog.com',
    // Ohne Cookies und ohne Speicher: PostHog zählt Besucher mit einem täglich wechselnden Hash auf dem Server.
    cookieless_mode: 'always',
    persistence: 'memory',
    disable_persistence: true,
    cross_subdomain_cookie: false, // sonst probiert posthog-js mit einem Test-Cookie die Domain aus
    person_profiles: 'never',
    // Klick-Kennungen wie fbclid und gclid gehören zu einzelnen Personen: nur „<masked>“ senden. utm_* bleibt.
    mask_personal_data_properties: true,
    custom_personal_data_properties: ['igsh'], // Kennung in geteilten Instagram-Links
    capture_pageview: true,
    capture_pageleave: true, // Verweildauer und Scrolltiefe
    autocapture: true,
    extensionClasses: { autocapture: AnalyticsExtensions.autocapture },
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    // Letzte Stelle vor dem Versand: nach einem Widerspruch geht nichts mehr raus, auch nicht beim Verlassen der Seite.
    before_send: (e) => {
      if (!e || !darfMessen()) return null;
      const p: Record<string, unknown> = { ...e.properties, ...immer };
      // posthog-js maskiert die Klick-Kennungen in der Adresse, aber nicht in der verweisenden Adresse.
      if (typeof p.$referrer === 'string') p.$referrer = p.$referrer.replace(KLICK_KENNUNG, '$1<masked>');
      return { ...e, properties: p };
    },
  });
  return (ereignis: Ereignis, daten: Daten) => {
    const x = uebersetze(ereignis, daten);
    // Sofort und als Beacon: Store-Links und die Sprachwahl führen von der Seite weg.
    if (x) posthog.capture(x[0], x[1], { send_instantly: true, transport: 'sendBeacon' });
  };
}
