# paketshopmanager.app – Landingpage

Statische Marketingseite für die App **Paketshop Manager** (iOS und Android), gebaut mit Astro, ausgeliefert über GitHub Pages.
Grundlage ist das freigegebene Konzept `Konzepte/landingpage-konzept.md` (liegt außerhalb dieses Repos).

- Startseite `/` als Story aus farbigen Slides (Hero + Slides 01–08 + Schluss), Story-Leiste oben, Sticky-Download-Leiste, Plan-B-Blatt für Instagram/TikTok
- Reel-Landepfade `/schlange/`, `/paketberg/`, `/preis/` (eigener Hero, eigene Kampagnen-Kennung, eigenes Vorschaubild)
- Das Regal: begrenzter Feed, Seiten `/regal/2/` … zum Nachladen und für Besucher ohne JavaScript
- `/qr/`: Weiche für QR-Codes (schickt je nach Handy in den passenden Store)
- `404.html`, `robots.txt`, `sitemap.xml`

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

`npm run pruefen` crawlt alle Seiten, Links und Bilder, testet Mini-Suche, Sticky-Leiste, Plan-B-Blatt, Feed (2× automatisch, dann Knopf, dann Schlusskarte), reduzierte Bewegung, Reel-Pfade, Kampagnen-Kennungen, Geräteerkennung und die Seite ohne JavaScript. Es schickt keine Anfrage nach außen (Stores, psm.regurk.ie werden abgefangen).

## Gestaltung: „Story“

Die Besucher kommen aus Reels, also fühlt sich die Seite an wie eine Story: Jeder Abschnitt ist eine abgerundete, farbige
Slide auf Pflaume (`#1B1036`), oben füllt sich die Story-Leiste beim Scrollen, Sticker statt Karten. Alles in
`src/styles/global.css`, Farben als Variablen am Anfang.

| Slide | Farbe | Klasse |
|---|---|---|
| Hero, Schluss | Violett `#5B2BE0`, weiße Schrift (7,3:1) | `slide-violett` |
| 01 Kennst du das?, 06 Preis | Teal `#14B8A6` mit Schein `#2DD4BF`, Schrift Pflaume (6,8:1); Sticker mit Weiß auf `#0F766E` (5,5:1) | `slide-teal` |
| 02 Lösung, 05 Daten, 08 Regal | Flieder `#EDE7FF` | `slide-flieder` |
| 03 Ablauf | Pflaume hell `#2A1A52`, weiße Schrift | `slide-dunkel` |
| 04 Funktionen, 07 FAQ, Steckbrief | Weiß | `slide-weiss` |

Regeln: nie Weiß auf `#14B8A6` (2,5:1). Fokusrahmen Weiß auf dunklen, Pflaume auf hellen Slides. Pink (`#FF7EB6`) nur als
kleiner Sticker-Akzent (Chips, Typ-Etiketten, Farbkante des Frage-Stickers). Schrift: Bricolage Grotesque 800 für
Überschriften und Zahlen (Untermenge, 18 KB, plus 2 KB für ş/ğ/İ), sonst Systemschrift. Bewegung: Sticker ploppen federnd
auf; bei reduzierter Bewegung steht alles still und gerade.

## Analytics

Bewusst noch keins (Tool nicht gewählt). Alle Ereignisse aus dem Konzept (`store_click`, `fallback_shown`, `fallback_copy`, `demo_used`, `video_play`, `lang_open`, `feed_more`, `faq_open`, dazu `pageview`) laufen durch **eine** Funktion: `src/scripts/track.ts`. Sie tut heute nichts. Dort kommt der cookielose Beacon hin, sonst nirgends. Beim Einbau den Website-Abschnitt der Datenschutzerklärung auf psm.regurk.ie ergänzen.

## Struktur

```
src/
  content/            Inhalte (Drop-in): regal/, reels/, fragen/, sprachen/
  content.config.ts   Schema mit deutschen Fehlermeldungen
  integrations/       inhalt-pruefung.mjs: Tabu-Wörter, „gratis“ ohne Preis, Dateigrößen, Paketdienst-Farben, Datum
  components/         Slides der Seite (Hero, Problem, Loesung, Ablauf, Funktionen, Daten, Preis, Faq, Regal…, Schluss),
                      MiniSuche (Frage-Sticker), StoryLeiste
  layouts/Basis.astro Kopf (Meta, noindex-Schalter, OS-Erkennung, OG, JSON-LD), Fuß, Leiste, Plan B
  lib/                pfad.ts (Basis-Pfad), store.ts (Store-Links, Kampagnen), regal.ts (Feed), medien.ts (Videos)
  scripts/            main.ts (das einzige Script, < 8 KB), track.ts (Analytics-Platz)
  styles/global.css   Gestaltung „Story“ (Farben, Slides, Sticker, Bewegung)
  assets/             Schrift (Untermenge), Screenshots, Store-Badges, App-Icon
public/og/            Vorschaubilder fürs Teilen; public/favicon.svg + PNG-Icons (beides: npm run og)
scripts/              og-bilder.mjs, pruefen.mjs
docs/screenshots/     Screenshots der Prüfung
```

## Rechtliches

Impressum, Datenschutz, AGB und Support liegen auf `psm.regurk.ie` und werden im Footer (und Impressum zusätzlich im Kopf) verlinkt. Diese Seite enthält keine eigenen Rechtstexte.
Schrift: Bricolage Grotesque (SIL OFL 1.1), selbst gehostet, Lizenz in `src/assets/fonts/lizenzen/`.
