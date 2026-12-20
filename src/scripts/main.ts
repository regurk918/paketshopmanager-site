// Das Script jeder Seite (Budget ≤ 8 KB). Alles ist Zusatz: Ohne JavaScript funktioniert die
// Seite mit beiden Store-Buttons, statischem Regal-Link und FAQ als <details>.
// Speichert nur eine ausdrücklich gewählte Sprache (localStorage „psm-sprache“), sonst nichts – kein Cookie
// (dazu, nur auf Wunsch, den Widerspruch gegen die Reichweitenmessung, siehe track.ts).
// Texte für das Script stehen als data-Attribute im HTML (in der Sprache der Seite).
import { track } from './track';
import { grundKampagne, kampagneAusParametern, storeHref, type Store } from '../lib/store';

const d = document.documentElement;
const sprache = d.lang || 'de';
const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sparen = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const inApp = d.dataset.inapp === '1';
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

// ── Kampagne: utm_* aus der Adresse übernehmen, dann aus der Adresszeile entfernen ──────────────
const params = new URLSearchParams(location.search);
const kampagne = kampagneAusParametern(grundKampagne(d.dataset.kampagne || 'web', d.dataset.ct), params);
const utm = new URLSearchParams([...params].filter(([k]) => k.startsWith('utm_'))).toString();
if (utm) {
  const rest = new URLSearchParams([...params].filter(([k]) => !k.startsWith('utm_'))).toString();
  history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
}

function storeLinks(root: ParentNode = document) {
  $$<HTMLAnchorElement>('a[data-store]', root).forEach((a) => (a.href = storeHref(a.dataset.store as Store, kampagne, sprache)));
}
storeLinks();
track('pageview', { kampagne: kampagne.ct });

// ── Plan B für In-App-Browser (Instagram, TikTok) ───────────────────────────────────────────────
const blatt = $<HTMLDialogElement>('#plan-b');
let planB = 0;
const planBAbbrechen = () => clearTimeout(planB);
addEventListener('pagehide', planBAbbrechen);
document.addEventListener('visibilitychange', () => document.hidden && planBAbbrechen());

document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-store]');
  if (a) {
    const store = a.dataset.store as Store;
    track('store_click', { store, platz: a.closest<HTMLElement>('[data-platz]')?.dataset.platz, kampagne: kampagne.ct });
    if (inApp && blatt) {
      clearTimeout(planB);
      planB = window.setTimeout(() => {
        if (document.hidden || blatt.open) return;
        blatt.dataset.store = store;
        blatt.showModal();
        leiste();
        track('fallback_shown', { store });
      }, 1500);
    }
  }
  const l = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-lang]');
  if (l) {
    // Ausdrückliche Wahl merken: Sie gewinnt künftig immer über die Browsersprache.
    try {
      localStorage.setItem('psm-sprache', l.dataset.lang || 'de');
    } catch {
      /* privater Modus: dann gilt die Wahl nur für diesen Klick */
    }
    l.hash = location.hash;
    track('lang_open', { lang: l.dataset.lang, von: sprache });
  }
  // Sprachwahl schließen, wenn daneben getippt wird.
  for (const w of $$<HTMLDetailsElement>('details[data-sprachwahl][open]')) {
    if (!w.contains(e.target as Node)) w.open = false;
  }
});

// ── Sprachwahl: dieselbe Seite in der anderen Sprache, Kampagnen-Parameter wandern mit ─────────────
if (utm) $$<HTMLAnchorElement>('a[data-lang]').forEach((a) => (a.search = utm));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const w of $$<HTMLDetailsElement>('details[data-sprachwahl][open]')) {
    w.open = false;
    $<HTMLElement>('summary', w)?.focus();
  }
});

if (blatt) {
  blatt.addEventListener('close', () => leiste());
  // Tipp auf den abgedunkelten Rand schließt das Blatt.
  blatt.addEventListener('click', (e) => e.target === blatt && blatt.close());
  const knopf = $<HTMLButtonElement>('[data-kopieren]', blatt);
  const feld = $<HTMLInputElement>('[data-link]', blatt);
  knopf?.addEventListener('click', async () => {
    const link = location.origin + location.pathname + (utm ? '?' + utm : '');
    let ok = false;
    try {
      await navigator.clipboard.writeText(link);
      ok = true;
    } catch {
      if (feld) {
        feld.value = link;
        feld.hidden = false;
        feld.select();
        ok = document.execCommand('copy');
      }
    }
    knopf.textContent = (ok ? knopf.dataset.kopiert : knopf.dataset.fehler) || '';
    track('fallback_copy');
  });
}

// ── Sticky-Download-Leiste ──────────────────────────────────────────────────────────────────────
const bar = $('#download-leiste');
const heroCta = $('[data-cta="hero"]');
let heroSichtbar = !!heroCta;
const andere = new Set<Element>();
function leiste() {
  if (!bar) return;
  const an = !heroSichtbar && andere.size === 0 && !blatt?.open;
  bar.classList.toggle('is-an', an);
  bar.inert = !an;
}
if (bar && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (e.target === heroCta) heroSichtbar = e.isIntersecting;
      else if (e.isIntersecting) andere.add(e.target);
      else andere.delete(e.target);
    }
    leiste();
  });
  if (heroCta) io.observe(heroCta);
  $$('[data-cta="preis"], [data-cta="ende"]').forEach((el) => io.observe(el));
  leiste();
}

// ── Fallen, landen, einrasten: jedes Element genau einmal ───────────────────────────────────────
const drop = reduziert || !('IntersectionObserver' in window)
  ? null
  : new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            drop!.unobserve(e.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    );
// Kein getBoundingClientRect hier: Das würde Layout erzwingen, auch in noch übersprungenen Abschnitten.
function dropBeobachten(root: ParentNode = document) {
  if (drop) $$('.drop:not(.is-in)', root).forEach((el) => drop.observe(el));
}
// Die Klasse „reveal“ setzt schon das Kopf-Script. Kam dieses Script zu spät (Sicherheitsnetz hat
// alles gezeigt), bleibt alles sichtbar und nichts wird nachträglich versteckt.
if (drop && d.classList.contains('reveal')) dropBeobachten();
d.dataset.bereit = '1';

// ── Videos: nur Poster laden, stumm abspielen ab 60 % Sichtbarkeit, immer nur eins ────────────────
let aktiv: HTMLVideoElement | null = null;
const vio =
  reduziert || sparen
    ? null
    : new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            const v = e.target as HTMLVideoElement;
            if (e.intersectionRatio >= 0.6) {
              if (aktiv && aktiv !== v) aktiv.pause();
              aktiv = v;
              v.play().catch(() => {});
            } else v.pause();
          }),
        { threshold: [0, 0.6] },
      );
function videos(root: ParentNode = document) {
  $$<HTMLElement>('[data-clip]', root).forEach((fig) => {
    const v = $<HTMLVideoElement>('video', fig)!;
    const knopf = $<HTMLButtonElement>('[data-clip-play]', fig);
    v.addEventListener('play', () => {
      fig.classList.add('laeuft');
      if (aktiv && aktiv !== v) aktiv.pause();
      aktiv = v;
      track('video_play', { clip: fig.dataset.clip });
    });
    v.addEventListener('pause', () => fig.classList.remove('laeuft'));
    knopf?.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
    if (vio && v.hasAttribute('data-auto')) vio.observe(v);
  });
}
if (document.readyState === 'complete') videos();
else addEventListener('load', () => videos());

// ── Stoppuhr-Vergleich (Slide Nutzen): läuft, solange er im Bild ist; beide Uhren im selben Takt ──────
// Rechts: „Mül“ wird getippt, nach 3 Sekunden steht der Treffer da und die Uhr bleibt stehen.
// Links läuft die Uhr weiter, nach dem Fund rechts im Zeitraffer, Namen werden verworfen.
// Ohne JS oder mit reduzierter Bewegung: das Endbild (1:27 gegen 0:03).
const TAKT = 2; // angezeigte Sekunden je echter Sekunde, bis rechts gefunden ist
const RAFFER = 12; // danach links
const uhr = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
$$<HTMLElement>('[data-duell]').forEach((box) => {
  if (reduziert || !('IntersectionObserver' in window)) return;
  const namen: string[] = JSON.parse(box.dataset.namen || '[]');
  const wort = box.dataset.getippt || '';
  const ohne = $('[data-uhr="ohne"]', box)!, mit = $('[data-uhr="mit"]', box)!;
  const name = $('[data-name]', box)!, nein = $('[data-nein]', box)!, feld = $('[data-feld]', box)!;
  let start = 0, raf = 0;
  const schritt = (jetzt: number) => {
    const echt = (jetzt - start) / 1000;
    const s = echt * TAKT;
    const links = s < 3 ? s : 3 + (echt - 3 / TAKT) * RAFFER;
    ohne.textContent = uhr(Math.min(links, 599));
    const getippt = Math.min(wort.length, Math.max(0, Math.floor((s - 0.4) / 0.6) + 1));
    feld.textContent = wort.slice(0, getippt);
    const fertig = s >= 3;
    box.classList.toggle('gefunden', fertig);
    mit.textContent = uhr(Math.min(s, 3));
    const k = Math.floor(echt / 0.8);
    name.textContent = namen[k % namen.length];
    nein.classList.toggle('zeigen', echt % 0.8 > 0.5);
    raf = requestAnimationFrame(schritt);
  };
  new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        cancelAnimationFrame(raf);
        if (e.isIntersecting) {
          box.classList.add('laeuft');
          start = performance.now();
          raf = requestAnimationFrame(schritt);
        }
      }),
    { threshold: 0.6 },
  ).observe(box);
});

// ── Mini-Suche „Probier’s aus“ (wie App 1.1.0: Treffer ab dem ersten Buchstaben) ─────────────────
// Vergleich ohne Groß/klein und ohne Unterschied zwischen ı, İ, I und i (Türkisch); Länge bleibt gleich,
// damit die Markierung an der richtigen Stelle sitzt.
const falten = (s: string) =>
  [...s]
    .map((c) => {
      const k = c.toLowerCase();
      return (k.length === 1 ? k : k[0]).replace('ı', 'i');
    })
    .join('');
/** Stelle, an der ein Wort des Namens (Vor- oder Nachname) mit k beginnt, sonst -1. */
const wortanfang = (name: string, k: string) => {
  let i = name.indexOf(k);
  while (i > 0 && name[i - 1] !== ' ') i = name.indexOf(k, i + 1);
  return i;
};
$$<HTMLElement>('[data-demo]').forEach((demo) => {
  const pakete: [number, string, string][] = JSON.parse(demo.dataset.demo || '[]');
  const feld = $<HTMLInputElement>('input', demo)!;
  const aus = $('[data-demo-ergebnis]', demo)!;
  const leer = $('[data-leer]', demo);
  let benutzt = false;
  const suche = () => {
    const q = feld.value.trim();
    aus.replaceChildren();
    if (!q) {
      if (leer) aus.append(leer);
      return;
    }
    if (!benutzt) track('demo_used');
    benutzt = true;
    const k = falten(q);
    // Wortanfänge zuerst; mitten im Namen zählt erst ab 3 Buchstaben.
    const anfang = pakete.filter(([, name]) => wortanfang(falten(name), k) >= 0);
    const mitten = k.length < 3 ? [] : pakete.filter((p) => !anfang.includes(p) && falten(p[1]).includes(k));
    const treffer = [...anfang, ...mitten];
    if (!treffer.length) {
      const p = document.createElement('p');
      p.className = 'kein-treffer';
      // Griechisch, Kyrillisch, Armenisch, Hebräisch, Arabisch: Hinweis auf lateinische Buchstaben statt „kein Paket“.
      const andereSchrift = /[\u0370-\u03FF\u0400-\u04FF\u0530-\u06FF]/.test(q);
      p.textContent = andereSchrift && demo.dataset.andereSchrift
        ? demo.dataset.andereSchrift
        : (demo.dataset.keinTreffer || '{q}').replace('{q}', q);
      if (andereSchrift) p.dataset.andereSchrift = '';
      aus.append(p);
      return;
    }
    for (const [nr, name, fach] of treffer) {
      const vorn = wortanfang(falten(name), k);
      const i = vorn < 0 ? falten(name).indexOf(k) : vorn;
      const zeile = document.createElement('div');
      zeile.className = 'treffer';
      const n = document.createElement('span');
      n.className = 'treffer-nr';
      n.textContent = String(nr);
      const nm = document.createElement('span');
      nm.className = 'treffer-name';
      nm.dir = 'ltr';
      const m = document.createElement('mark');
      m.textContent = name.slice(i, i + q.length);
      nm.append(name.slice(0, i), m, name.slice(i + q.length));
      const f = document.createElement('span');
      f.className = 'treffer-fach';
      f.textContent = fach;
      zeile.append(n, nm, f);
      aus.append(zeile);
    }
  };
  feld.addEventListener('input', suche);
  $$<HTMLButtonElement>('[data-wert]', demo).forEach((b) =>
    b.addEventListener('click', () => {
      feld.value = b.dataset.wert || '';
      suche();
    }),
  );
  if (feld.value) suche();
});

// ── FAQ ─────────────────────────────────────────────────────────────────────────────────────────
$$<HTMLDetailsElement>('details[data-faq]').forEach((x) =>
  x.addEventListener('toggle', () => x.open && track('faq_open', { frage: x.dataset.faq })),
);

// ── Das Regal: höchstens 2× automatisch nachladen, dann nur per Knopf, dann Schlusskarte ─────────
const liste = $('[data-regal-liste]');
const mehr = $<HTMLAnchorElement>('[data-regal-mehr]');
const ende = $('[data-regal-ende]');
const live = $('[data-regal-live]');
const waechter = $('[data-regal-waechter]');
let autoRunden = 0;
let laedt = false;

async function nachladen(auto: boolean) {
  if (laedt || !mehr || !liste) return;
  laedt = true;
  mehr.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(mehr.href);
    if (!r.ok) throw new Error(String(r.status));
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const neu = $$('[data-regal-liste] > li', doc).map((li) => document.importNode(li, true));
    liste.append(...neu);
    storeLinks(liste);
    dropBeobachten(liste);
    videos(liste);
    if (live) live.textContent = (live.dataset.geladen || '{n}').replace('{n}', String(neu.length));
    track('feed_more', { auto });
    if (!auto) $<HTMLElement>('h3', neu[0])?.focus();
    const weiter = $<HTMLAnchorElement>('[data-regal-mehr]', doc);
    if (weiter) mehr.href = weiter.getAttribute('href')!;
    else {
      mehr.remove();
      waechter?.remove();
      if (ende) ende.hidden = false;
    }
  } catch {
    location.href = mehr.href; // ohne Nachladen: normale Seite /regal/<n>/
  } finally {
    laedt = false;
    mehr?.removeAttribute('aria-busy');
  }
}

if (mehr) {
  mehr.addEventListener('click', (e) => {
    e.preventDefault();
    nachladen(false);
  });
  if (waechter && !reduziert && 'IntersectionObserver' in window) {
    const wio = new IntersectionObserver(
      async (es) => {
        if (!es.some((e) => e.isIntersecting) || laedt) return;
        autoRunden++;
        await nachladen(true);
        wio.unobserve(waechter);
        if (autoRunden < 2 && waechter.isConnected) wio.observe(waechter);
      },
      { rootMargin: '0px 0px 600px 0px' },
    );
    wio.observe(waechter);
  }
}
