# paketshopmanager.app – Landingpage

Statische Marketingseite für die App **Paketshop Manager** (iOS und Android), gebaut mit Astro, ausgeliefert über GitHub Pages.
Grundlage ist das freigegebene Konzept `Konzepte/landingpage-konzept.md` (liegt außerhalb dieses Repos).

- Startseite `/` als Story aus farbigen Slides (Hero + Slides 01–09 + Schluss + Slide 10 Kontaktformular), Story-Leiste oben, Sticky-Download-Leiste, Plan-B-Blatt für Instagram/TikTok
- Reel-Landepfade `/schlange/`, `/paketberg/`, `/preis/` (eigener Hero, eigene Kampagnen-Kennung, eigenes Vorschaubild)
- Das Regal: begrenzter Feed, Seiten `/regal/2/` … zum Nachladen und für Besucher ohne JavaScript
- `/qr/`: Weiche für QR-Codes (schickt je nach Handy in den passenden Store)
- Sieben Sprachen: Deutsch an der Wurzel, Englisch `/en/`, Türkisch `/tr/`, Arabisch `/ar/` (rechts nach links), Russisch `/ru/`,
  Armenisch `/hy/`, Vietnamesisch `/vi/`, jeweils alle Seiten oben mit denselben Unterpfaden; Sprachumschalter im Kopf und im Footer; automatische
  Sprachwahl nach Browsersprache
- Rechtstexte als eigene Leseseiten: `/impressum/`, `/datenschutz/`, `/agb/`, `/support/`, `/en/privacy/`, `/en/terms/`,
  `/en/support/` (immer `noindex`; Quelle `src/recht/`)
- `404.html` (plus `/<sprache>/404/`), `robots.txt`, `sitemap.xml` (alle Sprachen mit hreflang und lastmod), `llms.txt`
  (Kurzfassung für KI-Assistenten; AGENTS.md, Rezept 9b)
- Kontaktformular `/kontakt/` und als Slide 10 der Startseite und der Reel-Landepfade (alle Sprachen, Cloudflare
  Turnstile erst bei Benutzung, Versand per Resend über den Worker `worker/index.ts`); an seit 17.12.2026
  (`KONTAKT.aktiv`; AGENTS.md, Rezept 14)

Pflegen per „Datei rein, Block da“: siehe **[AGENTS.md](AGENTS.md)**.

## Lokal

```bash
npm ci
npm run dev                 # http://localhost:4321/
npm run build               # Ergebnis in dist/
npm run preview             # gebauten Stand ansehen
```

Node 22 (siehe `.nvmrc`).

## Die drei Schalter

Alle drei kommen aus Umgebungsvariablen (lokal: vor den Befehl schreiben; in GitHub Actions: Repository-Variablen).

| Variable | Bedeutung |
|---|---|
| `SITE_URL` | Herkunft ohne Pfad, für kanonische URLs, Vorschaubilder, QR-Codes |
| `BASE_PATH` | Unterpfad, unter dem die Seite liegt. Jeder interne Link und jede Datei folgt ihm (`src/lib/pfad.ts`). |
| `SITE_LAUNCHED` | `true` = Seite darf in Suchmaschinen. **Alles andere = Vorschau.** |

### Fall 1: Vorschau unter `https://regurk918.github.io/paketshopmanager-site/`

```bash
SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npm run build
```

`SITE_LAUNCHED` bleibt leer. Dann trägt jede Seite `<meta name="robots" content="noindex, nofollow">` und `robots.txt` sperrt alles.
Hinweis: Unter einem Unterpfad liest keine Suchmaschine diese `robots.txt` (sie gilt nur an der Domain-Wurzel); dort schützt das Meta-Tag.

### Fall 2: Produktion unter `https://paketshopmanager.app/`

```bash
SITE_URL=https://paketshopmanager.app BASE_PATH=/ SITE_LAUNCHED=true npm run build
```

Ohne `SITE_LAUNCHED=true` bleibt auch die Domain im Vorschau-Modus. Das ist der eine Schalter zum Start.

## Veröffentlichen (GitHub Pages)

Der Workflow `.github/workflows/deploy.yml` baut bei jedem Push auf `main` und veröffentlicht mit den offiziellen Actions
`configure-pages`, `upload-pages-artifact` und `deploy-pages`. Einmalig im Repository:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. **Settings → Secrets and variables → Actions → Variables** anlegen:

| Variable | Vorschau | Produktion |
|---|---|---|
| `SITE_URL` | `https://regurk918.github.io` | `https://paketshopmanager.app` |
| `BASE_PATH` | `/paketshopmanager-site` | `/` |
| `SITE_LAUNCHED` | *(nicht anlegen)* | `true` |

Fehlen `SITE_URL` oder `BASE_PATH`, nimmt der Build die Werte, die GitHub Pages selbst meldet.
Für die eigene Domain: unter **Settings → Pages → Custom domain** `paketshopmanager.app` eintragen (bei Actions-Deployments ist keine `CNAME`-Datei nötig), DNS laut Konzept Abschnitt 7, dann „Enforce HTTPS“. Erst danach die beiden Variablen umstellen.

## Prüfen

```bash
npm run build                                  # Inhaltsprüfung + Schema laufen automatisch mit
npm run check                                  # Typprüfung (astro check), läuft auch im Workflow
SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npm run build
npx astro preview --port 4321 --host 127.0.0.1
npm run pruefen                                # Ende-zu-Ende im Browser (Playwright, System-Chrome)
BILDER=1 npm run pruefen                       # dazu Screenshots nach docs/screenshots/
```

`npm run pruefen` läuft für alle sieben Sprachen: Es crawlt alle Seiten, Links und Bilder (dazu `lang`, `dir`, canonical,
hreflang, Store- und Rechtslinks je Sprache), testet Mini-Suche, die getippte Hero-Überschrift, den Stoppuhr-Vergleich
(Slide 03, Endbild 0:03), Sticky-Leiste, Plan-B-Blatt (auch gespiegelt auf Arabisch),
Feed (2× automatisch, dann je Tipp auf den Knopf ein Teil bis zum letzten, dann Schlusskarte), reduzierte Bewegung, Reel-Pfade
mit Clip, Entwürfe (unsichtbar), Stand des Inhalts, `llms.txt`, Kampagnen-Kennungen, QR-Weiche,
die automatische Sprachwahl mit nachgestellten Browsersprachen (mit und ohne gespeicherte Wahl, ohne JavaScript, als
Googlebot), den Sprachumschalter (Tastatur, Escape, Wahl merken, Kampagne mitnehmen), die Rechtstexte (wortgleich mit
`src/recht/`, keine Umleitung, Ziele der alten Adressen), Geräteerkennung, die Seite ohne JavaScript, Überlauf bei 360/390 px
und axe-core (WCAG 2.2 AA) auf jeder Seite, auch rechts-nach-links, dazu die Sprachen der App in allen acht Stellungen der
Schalter für Russisch, Armenisch und Vietnamesisch (sieben davon in eigenen Builds), die Reichweitenmessung in drei eigenen
Builds (live, live ohne Schlüssel, Vorschau; PostHog ist dort ein lokaler Server), die Schriften je Sprache (auf
Vietnamesisch auch die Zeilenhöhe für gestapelte Akzente), auf Vietnamesisch Anrede und NFC und auf Armenisch Satzzeichen
und Anrede. Es schickt keine Anfrage nach außen (Stores werden abgefangen).

## Gestaltung: „Story“

Die Besucher kommen aus Reels, also fühlt sich die Seite an wie eine Story: Jeder Abschnitt ist eine abgerundete, farbige
Slide auf Pflaume (`#1B1036`), oben füllt sich die Story-Leiste beim Scrollen, Sticker statt Karten. Alles in
`src/styles/global.css`, Farben als Variablen am Anfang.

| Slide | Farbe | Klasse |
|---|---|---|
| Hero, 03 Schluss mit Suchen, Schluss | Violett `#5B2BE0`, weiße Schrift (7,3:1); in 03 der Stoppuhr-Vergleich als weißer Sticker | `slide-violett` |
| 01 Kennst du das?, 07 Preis | Teal `#14B8A6` mit Schein `#2DD4BF`, Schrift Pflaume (6,8:1); Sticker mit Weiß auf `#0F766E` (5,5:1) | `slide-teal` |
| 02 Lösung, 06 Daten, 09 Regal, 10 Schreib uns (Kontaktformular, Felder weiß) | Flieder `#EDE7FF` | `slide-flieder` |
| 04 Ablauf | Pflaume hell `#2A1A52`, weiße Schrift | `slide-dunkel` |
| 05 Funktionen, 08 FAQ, Steckbrief | Weiß | `slide-weiss` |

Regeln: nie Weiß auf `#14B8A6` (2,5:1). Fokusrahmen Weiß auf dunklen, Pflaume auf hellen Slides. Pink (`#FF7EB6`) nur als
kleiner Sticker-Akzent (Chips, Typ-Etiketten, Farbkante des Frage-Stickers). Schrift: Bricolage Grotesque 800 für
Überschriften und Zahlen (Untermenge, 18 KB, plus 2 KB für ş/ğ/İ), Cairo 800 für arabische Überschriften (Untermenge,
11,7 KB, nur auf `/ar/`), Geologica 800 für alle Überschriften auf `/ru/` (Untermenge mit Kyrillisch, 12 KB), Noto Sans
Armenian (400, 700, 800; je rund 16 KB, nur auf `/hy/`) für Überschriften und Text auf `/hy/`, Bricolage mit den
vietnamesischen Zeichen (eine Datei, 19 KB, nur auf `/vi/`, statt der lateinischen Untermenge) für Überschriften auf `/vi/`,
sonst Systemschrift. Rechts-nach-links: Abstände logisch (`inline-start/end`), Sticker kippen
gespiegelt (`--spiegel`), Story-Leiste füllt sich von rechts. Bewegung: Sticker ploppen federnd
auf; bei reduzierter Bewegung steht alles still und gerade.

## Analytics

PostHog (EU-Cloud), ohne Cookies und ohne Speicher im Browser. Läuft nur im Live-Build mit Schlüssel:

```bash
POSTHOG_PROJECT_KEY=phc_… npm run build:live     # öffentlicher Projekt-Schlüssel; ohne ihn baut die Seite ohne Messung
```

Alle Ereignisse laufen durch **eine** Funktion, `src/scripts/track.ts`; sie lädt PostHog (`src/scripts/auswertung.ts`,
eigene Datei, rund 73 KB gzip) erst nach dem Laden der Seite nach. Die Daten gehen an `/api/a/…`, der Worker reicht sie
weiter (`worker/auswertung.ts`). Widerspruch: Knopf in Abschnitt 15 der Datenschutzerklärung oder Global Privacy Control.
Was gemessen wird, Voraussetzungen und Regeln: AGENTS.md, Rezept 6. Ob echte Ereignisse ankommen:

```bash
node --env-file=.env scripts/auswertung-test.mjs                          # ein Ereignis setup_test direkt an PostHog EU
node --env-file=.env scripts/auswertung-test.mjs http://localhost:8787    # dasselbe durch den Worker (npx wrangler dev)
```

## Struktur

```
src/
  content/            Inhalte (Drop-in): regal/, reels/, fragen/ – je ein Ordner pro Sprache (de = Quelle, en, tr, ar, ru, hy, vi)
  i18n/               Oberflächentexte de.ts (Quelle), en.ts, tr.ts, ar.ts, ru.ts, hy.ts, vi.ts; sprachen.ts (Pfade); sprachwahl.ts
                      (Sprachwahl); app-sprachen.ts (Sprachen der App je nach Schalter)
  recht/              Rechtstexte (unveränderte HTML-Quellen von psm.regurk.ie)
  content.config.ts   Schema mit deutschen Fehlermeldungen
  integrations/       inhalt-pruefung.mjs: Tabu-Wörter, „gratis“ ohne Preis, Dateigrößen, Paketdienst-Farben, Datum
  components/         Slides der Seite (Hero, Problem, Loesung, Ablauf, Funktionen, Daten, Preis, Faq, Regal…, Schluss),
                      MiniSuche (Frage-Sticker), StoryLeiste
  layouts/Basis.astro Kopf (Meta, noindex-Schalter, OS-Erkennung, OG, JSON-LD), Fuß, Leiste, Plan B
  lib/                pfad.ts (Basis-Pfad), store.ts (Store-Links, Kampagnen), regal.ts (Feed), medien.ts (Videos),
                      seiten.ts (welche Seite in welcher Sprache), fragen.ts (FAQ je Sprache), recht.ts (Rechtstexte)
  pages/[...pfad].astro  alle Seiten aller Sprachen aus einer Route; 404.astro
  scripts/            main.ts (das Script jeder Seite, < 8 KB), track.ts (Ereignisse, Widerspruch), auswertung.ts (PostHog,
                      lädt nur live nach), speicher-sperre.ts
  styles/global.css   Gestaltung „Story“ (Farben, Slides, Sticker, Bewegung)
  assets/             Schrift (Untermenge), Screenshots, Store-Badges, App-Icon
public/og/            Vorschaubilder fürs Teilen (je Sprache); public/favicon.svg + PNG-Icons (beides: npm run og)
public/_redirects     alte Pfade der Rechtstexte (für Cloudflare)
redirects/            psm-regurk-ie.json: Weiterleitungsliste psm.regurk.ie → paketshopmanager.app
scripts/              og-bilder.mjs, pruefen.mjs, schrift-ru.py, schrift-hy.py, schrift-vi.py (Schrift-Untermengen),
                      resend-attrappe.mjs (lokale Resend-Attrappe für wrangler dev)
worker/               Cloudflare Worker nur für /api/*: index.ts (Einstieg), kontakt.ts (/api/kontakt: Turnstile prüfen, Mail per
                      Resend), auswertung.ts (/api/a/… → PostHog), index.test.mjs (npm run test:worker)
wrangler.jsonc        Live-Worker (statische Dateien + /api/*); wrangler.vorschau.jsonc für die Vorschau mit Kontaktformular
docs/screenshots/     Screenshots der Prüfung
```

## Rechtliches

Impressum, Datenschutz, AGB und Support sind seit dem Umzug von `psm.regurk.ie` Seiten dieser Website (Quelle `src/recht/`,
Wortlaut unverändert übernommen, siehe AGENTS.md Rezept 11). Sie tragen immer `noindex`. Die alten Adressen leiten dauerhaft
um (`redirects/psm-regurk-ie.json`). Die Datenschutzerklärung beschreibt die App und in den Abschnitten 14 (Kontaktformular)
und 15 (Reichweitenmessung) die Website.
Schriften: Bricolage Grotesque, Cairo, Geologica und Noto Sans Armenian (alle SIL OFL 1.1), selbst gehostet, Lizenzen in
`src/assets/fonts/lizenzen/`.
