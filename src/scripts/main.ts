// Das einzige Script der Seite (Budget ≤ 8 KB). Alles ist Zusatz: Ohne JavaScript funktioniert die
// Seite mit beiden Store-Buttons, statischem Regal-Link und FAQ als <details>.
// Speichert nichts: kein Cookie, kein localStorage.
import { track } from './track';
import { grundKampagne, kampagneAusParametern, storeHref, type Store } from '../lib/store';

const d = document.documentElement;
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
  $$<HTMLAnchorElement>('a[data-store]', root).forEach((a) => (a.href = storeHref(a.dataset.store as Store, kampagne)));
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
  if (l) track('lang_open', { lang: l.dataset.lang });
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
    knopf.textContent = ok ? 'Kopiert ✓' : 'Link oben markiert, jetzt kopieren';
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

// ── Mini-Suche „Probier’s aus“ (verhält sich wie die App: ab 3 Buchstaben, Teil des Namens) ───────
$$<HTMLElement>('[data-demo]').forEach((demo) => {
  const pakete: [number, string, string][] = JSON.parse(demo.dataset.demo || '[]');
  const feld = $<HTMLInputElement>('input', demo)!;
  const aus = $('[data-demo-ergebnis]', demo)!;
  const regal = $$<HTMLElement>('[data-nr]', demo);
  const leer = $('[data-leer]', demo);
  let benutzt = false;
  // Mood-Bilder (z. B. die LED-Anzeige) hören auf dieses Ereignis: treffer = null heißt „unter 3 Buchstaben“.
  const melden = (treffer: [number, string, string][] | null) =>
    demo.dispatchEvent(new CustomEvent('psm:treffer', { bubbles: true, detail: { treffer } }));
  const suche = () => {
    const q = feld.value.trim();
    aus.replaceChildren();
    if (q.length < 3) {
      regal.forEach((p) => p.classList.remove('is-treffer', 'is-gedimmt'));
      if (leer) aus.append(leer);
      melden(null);
      return;
    }
    if (!benutzt) track('demo_used');
    benutzt = true;
    const k = q.toLowerCase();
    const treffer = pakete.filter(([, name]) => name.toLowerCase().includes(k));
    regal.forEach((p) => {
      const hit = treffer.some(([nr]) => String(nr) === p.dataset.nr);
      p.classList.toggle('is-treffer', hit);
      p.classList.toggle('is-gedimmt', !hit);
    });
    melden(treffer);
    if (!treffer.length) {
      const p = document.createElement('p');
      p.className = 'kein-treffer';
      p.textContent = `Kein Paket für „${q}“. In der echten App siehst du hier deine eigenen Pakete.`;
      aus.append(p);
      return;
    }
    for (const [nr, name, fach] of treffer) {
      const i = name.toLowerCase().indexOf(k);
      const zeile = document.createElement('div');
      zeile.className = 'treffer';
      const n = document.createElement('span');
      n.className = 'treffer-nr';
      n.textContent = String(nr);
      const nm = document.createElement('span');
      nm.className = 'treffer-name';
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
    if (live) live.textContent = `${neu.length} weitere Beiträge geladen.`;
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
