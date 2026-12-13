// Store-Links mit Kampagnen-Kennung. Wird beim Bauen UND im Browser benutzt (gleiche Logik).
// App Store: ct (≤ 30 Zeichen) + mt=8, pt nur, wenn das Provider-Token eingetragen ist.
// Google Play: URL-kodierter referrer mit utm_source/utm_medium/utm_campaign.

export const APP_STORE_URL = 'https://apps.apple.com/de/app/paketshop-manager/id6777671866';
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.paketshop.manager';

/**
 * Provider-Token aus App Store Connect (Analytics → Acquisition → Campaigns).
 * Nicht geheim. Einmal erzeugen und hier eintragen, dann zählt Apple die Kampagnen.
 */
export const APP_STORE_PROVIDER_TOKEN = '';

export type Store = 'ios' | 'android';

export interface Kampagne {
  /** z. B. web, schlange, paketberg, preis, bio, flyer */
  campaign: string;
  /** App-Store-Kampagne, z. B. schlange-ig */
  ct: string;
  source: string;
  medium: string;
}

const KURZ: Record<string, string> = {
  instagram: 'ig',
  tiktok: 'tt',
  facebook: 'fb',
  whatsapp: 'wa',
  youtube: 'yt',
  website: 'web',
  print: 'print',
};

const sauber = (s: string) => s.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);

/** Kampagne ohne Parameter in der Seiten-URL (so wird beim Bauen vorbelegt). */
export function grundKampagne(campaign: string, ct = campaign): Kampagne {
  return { campaign, ct, source: 'website', medium: 'landingpage' };
}

/**
 * Übernimmt utm_source/utm_medium/utm_campaign aus der Seiten-URL.
 * Beispiel: /schlange/?utm_source=instagram&utm_medium=story → ct „schlange-ig“, Play-Kampagne „schlange“.
 * /?utm_source=instagram&utm_medium=bio → ct „bio-ig“, Play-Kampagne „bio“ (Tabelle im Konzept, Abschnitt 2).
 */
export function kampagneAusParametern(grund: Kampagne, p: URLSearchParams): Kampagne {
  const source = sauber(p.get('utm_source') || '');
  const medium = sauber(p.get('utm_medium') || '');
  let campaign = sauber(p.get('utm_campaign') || '') || grund.campaign;
  if (!p.get('utm_campaign') && medium === 'bio' && grund.campaign === 'web') campaign = 'bio';
  if (!source) return { ...grund, campaign, ct: campaign === grund.campaign ? grund.ct : campaign };
  const basisCt = campaign === grund.campaign ? grund.ct : campaign;
  const teile = [basisCt, KURZ[source] || source.slice(0, 6)];
  if (medium === 'paid') teile.push('paid');
  return { campaign, ct: teile.join('-').slice(0, 30), source, medium: medium || 'social' };
}

export function storeHref(store: Store, k: Kampagne): string {
  if (store === 'ios') {
    const q = new URLSearchParams();
    if (APP_STORE_PROVIDER_TOKEN) q.set('pt', APP_STORE_PROVIDER_TOKEN);
    q.set('ct', k.ct.slice(0, 30));
    q.set('mt', '8');
    return `${APP_STORE_URL}?${q.toString()}`;
  }
  const referrer = new URLSearchParams({
    utm_source: k.source,
    utm_medium: k.medium,
    utm_campaign: k.campaign,
  }).toString();
  return `${PLAY_URL}&referrer=${encodeURIComponent(referrer)}`;
}
