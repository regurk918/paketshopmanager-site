// Schickt EIN Test-Ereignis „setup_test“ an PostHog, um zu sehen, ob echte Ereignisse ankommen (AGENTS.md, Rezept 6).
// Den Schlüssel liest es nur aus POSTHOG_PROJECT_KEY (öffentlicher Projekt-Schlüssel phc_…) und zeigt ihn nie an.
//
//   node --env-file=.env scripts/auswertung-test.mjs                          direkt an PostHog EU (ohne Worker)
//   node --env-file=.env scripts/auswertung-test.mjs http://localhost:8787    über den lokalen Worker (npx wrangler dev)
//
// Das Ereignis ist ein cookieloses wie die von der Seite ($cookieless_mode, distinct_id $posthog_cookieless). Ist in
// PostHog „Cookieless tracking“ aus, nimmt PostHog es zwar an (200), verwirft es aber und meldet unter Data management →
// Ingestion warnings „discarded cookieless event“. Sonst steht es nach etwa einer Minute unter Activity → Events.
const schluessel = (process.env.POSTHOG_PROJECT_KEY || '').trim();
if (!/^phc_[A-Za-z0-9_-]+$/.test(schluessel)) {
  console.error('POSTHOG_PROJECT_KEY fehlt oder ist kein öffentlicher Projekt-Schlüssel (phc_…). Der Wert wird nicht angezeigt.');
  process.exit(2);
}
const worker = process.argv[2];
const ziel = worker ? new URL('/api/a/e/', worker) : new URL('https://eu.i.posthog.com/e/');
const jetzt = new Date().toISOString();
const ereignis = {
  event: 'setup_test',
  timestamp: jetzt,
  properties: {
    distinct_id: '$posthog_cookieless',
    $cookieless_mode: true,
    $process_person_profile: false,
    $host: 'paketshopmanager.app',
    $pathname: '/setup-test/',
    $current_url: 'https://paketshopmanager.app/setup-test/',
    $raw_user_agent: 'paketshopmanager-setup-test/1',
    $lib: 'setup-test',
    page_type: 'setup_test',
    via: worker ? 'worker' : 'direct',
  },
};
const kopf = { 'Content-Type': 'application/json', 'User-Agent': 'paketshopmanager-setup-test/1' };
// Der Worker nimmt nur Anfragen der eigenen Seite an: Origin wie ein Browser auf dieser Seite.
if (worker) Object.assign(kopf, { Origin: ziel.origin, 'Sec-Fetch-Site': 'same-origin' });
console.log(`Sende setup_test an ${ziel.href} …`);
try {
  const r = await fetch(ziel, { method: 'POST', headers: kopf, body: JSON.stringify({ api_key: schluessel, batch: [ereignis], sent_at: jetzt }) });
  const text = (await r.text()).slice(0, 300);
  console.log(`Antwort ${r.status}: ${text}`);
  console.log(r.ok ? 'Angenommen. In PostHog unter Activity → Events nach „setup_test“ suchen (etwa eine Minute).' : 'Nicht angenommen (siehe Antwort).');
  process.exit(r.ok ? 0 : 1);
} catch (e) {
  console.error(`Nicht erreichbar: ${e.message}`);
  process.exit(1);
}
