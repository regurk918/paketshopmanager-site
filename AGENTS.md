# Rezepte für die Pflege (Menschen und Agenten)

Grundregel: **Ein Element = eine Datei (bzw. ein Ordner).** Der Build prüft jede Datei und bricht mit einer deutschen
Meldung ab, wenn etwas fehlt oder gegen die Regeln verstößt. Danach `npm run build`, bei Grün committen; der Push auf
`main` veröffentlicht automatisch.

Was der Build ablehnt (Schema in `src/content.config.ts`, Leitplanken in `src/integrations/inhalt-pruefung.mjs`):
fehlende Pflichtfelder (`alt`, `transcript`, `poster`, `duration_s` bei Video), Titel über 60 Zeichen, Tipps über 280 Zeichen,
ungültiges Datum, `ct` über 30 Zeichen, Videos über 1,5 MB (Erklärvideo 2 MB), Bilder über 250 KB,
die Wörter „Bewertung“, „Kunden sagen“, „Nutzer vertrauen“, „DSGVO-konform“, „offline“, Sterne,
„gratis/kostenlos“ ohne Preis in derselben Datei, Paketdienst-Farben in SVGs.

## 1. Neuen Tipp oder neue Frage ins Regal legen

Ordner `src/content/regal/<JJJJ-MM-TT>-<kurzname>/` mit `index.md`:

```markdown
---
type: tipp            # tipp | frage | clip | reel | neu
title: "Dicker Stift, große Zahl"
date: 2026-12-20      # sortiert das Regal, neu zuerst
# pinned: true        # optional: oben anheften
# draft: true         # optional: noch nicht veröffentlichen
---

Schreib die Nummer mit dickem Marker auf zwei Seiten. Dann siehst du sie auch, wenn das Paket quer liegt.
```

Nach jedem 3. Element setzt der Build eine CTA-Karte. 6 Plätze stehen auf der Startseite, der Rest auf `/regal/2/` usw.
Nur Fakten über die App, die belegt sind (Konzept, App-Texte). Keine erfundenen Zahlen, Stimmen oder Bewertungen.

## 2. Reel einbauen (Landepfad + Regal)

Die drei Landepfade gibt es schon (`src/content/reels/schlange|paketberg|preis/index.md`), noch ohne Video.
Sobald ein Reel fertig ist:

1. Video für das Web kodieren (ohne Ton, eingebrannte Untertitel sind im Master), Poster ziehen:

```bash
ffmpeg -i reel-master.mp4 -vf "scale=720:1280,fps=30" -an -c:v libx264 -profile:v main -preset slow -crf 27 \
  -pix_fmt yuv420p -movflags +faststart src/content/reels/schlange/clip.mp4
ffmpeg -ss 1 -i src/content/reels/schlange/clip.mp4 -frames:v 1 -q:v 3 src/content/reels/schlange/poster.jpg
# optional kleiner: AV1 zusätzlich
ffmpeg -i src/content/reels/schlange/clip.mp4 -c:v libsvtav1 -crf 38 -preset 6 -an -movflags +faststart src/content/reels/schlange/clip.av1.mp4
```

2. In `index.md` die vorbereiteten Zeilen einkommentieren und ausfüllen:

```yaml
video: ./clip.mp4
# video_av1: ./clip.av1.mp4
poster: ./poster.jpg
alt: "Was im ersten Bild zu sehen ist, in einem Satz."
transcript: "Textfassung des Reels in 1–2 Sätzen."
duration_s: 9
```

Ergebnis: Auf `/schlange/` läuft der Clip im Hero im Handy-Rahmen (statt des Such-Bildschirms, die Mini-Suche bleibt als
Sticker davor, die Textfassung steht darunter), und der Reel erscheint
automatisch im Regal der Startseite (`in_feed: false` verhindert das). **Rohdateien nie ins Repo** (GitHub lehnt > 100 MB ab).

Neuer Landepfad: neuen Ordner `src/content/reels/<pfad>/index.md` mit `title`, `date`, `h1`, optional `h1_markiert`
(die 3 Buchstaben, die wie ein Suchtreffer markiert werden, müssen wörtlich in `h1` stehen), `subline`, `ct` (≤ 30 Zeichen),
`utm_campaign`. Danach `npm run og` für das Vorschaubild. Reservierte Namen: regal, qr, 404, tr, ar, en, de, og.

## 3. Hero-Clip für `/` oder Erklärvideo für Slide 03 („Vom Eingang bis zur Abholung“)

Ordner im Regal mit `slot`:

```yaml
---
type: clip
title: "Pakete per Nummer finden"
date: 2026-12-20
slot: hero            # oder: erklaervideo
video: ./clip.mp4
poster: ./poster.jpg
alt: "…"
transcript: "…"
duration_s: 8
---
```

Hero-Clip: 6–8 s, Schleife, ≤ 400 KB, 540 × 960. Erklärvideo: 25–30 s, ≤ 2 MB, 720 × 1280, startet nur auf Tipp.
Die drei echten Bildschirme bleiben unter dem Erklärvideo stehen. Mit `in_feed: true` erscheint der Clip zusätzlich im Regal.

## 4. Kampagnen-Links für Bio, Story und Anzeige

Die Store-Links bekommen die Kennung automatisch. Nur der Link auf die Seite muss stimmen:

| Wo | Link | App-Store `ct` | Play-Kampagne / Quelle |
|---|---|---|---|
| Instagram-Bio | `/?utm_source=instagram&utm_medium=bio` | `bio-ig` | `bio` / `instagram` |
| TikTok-Bio | `/?utm_source=tiktok&utm_medium=bio` | `bio-tt` | `bio` / `tiktok` |
| Story-Sticker „Die Schlange“ | `/schlange/?utm_source=instagram&utm_medium=story` | `schlange-ig` | `schlange` / `instagram` |
| Anzeige „Der Paketberg“ | `/paketberg/?utm_source=instagram&utm_medium=paid` | `paketberg-ig-paid` | `paketberg` / `instagram` |
| Drucksachen | `/qr/` (optional `?c=flyer`) | `flyer-qr` | `flyer` / `print` |
| Direkt | `/` | `web` | `web` / `website` |

Die Seite entfernt die `utm_*`-Parameter danach aus der Adresszeile (geteilte Links bleiben sauber), speichert nichts.
Logik: `src/lib/store.ts`.

**Apple zählt Kampagnen erst mit Provider-Token:** einmal in App Store Connect → Analytics → Acquisition → Campaigns
einen Kampagnen-Link erzeugen, das `pt=…` daraus in `APP_STORE_PROVIDER_TOKEN` in `src/lib/store.ts` eintragen. Nicht geheim.

## 5. Türkisch / Arabisch freischalten

Erst nach Gegenlesung durch Muttersprachler. Datei `src/content/sprachen/tr.md` (bzw. `ar.md` mit `dir: rtl`), Felder laut
Schema `sprachen`, Texte im Konzept Abschnitt 4. Pflichtfeld `gegengelesen_von`. Dann entstehen `/tr/` bzw. `/ar/`,
Sprach-Chips im Kopf und Footer und `hreflang`. Schrift für ş/ğ/İ ist schon da (`bricolage-800-tr.woff2`).

## 6. Analytics einbauen

Nur `src/scripts/track.ts` ändern (Beacon per `navigator.sendBeacon`, nur Pfad, Ereignis, Kampagne). Kein Anbieter-Snippet
in den `<head>`, kein Cookie, kein localStorage. Datenschutzerklärung auf psm.regurk.ie um den Website-Teil ergänzen.

## 7. Wenn der Build rot ist

- Meldung „Inhaltsprüfung fehlgeschlagen“: Liste lesen, jede Zeile nennt Datei und Regel.
- Meldung „data does not match collection schema“: Feldname und Grund stehen darunter.
- Video zu groß: mit höherem `-crf` (z. B. 30) neu kodieren oder kürzen.
- Danach immer `npm run pruefen` gegen `astro preview` (siehe README).

## 8. Performance-Budget (Konzept Abschnitt 6)

Erster Bildschirm ≤ 150 KB übertragen, Lighthouse mobil Performance ≥ 95, ganze Seite ohne Videos ≤ 300 KB.
Heute: ca. 55 KB im ersten Bildschirm (Hero mit Handy-Bild und Story-Schrift). Neue Bilder nur über `astro:assets` (`<Picture>` mit AVIF/WebP), unterhalb des ersten
Bildschirms mit `loading="lazy"`. Kein Fremd-Request (keine Fonts, CDNs, YouTube).

## 9. Vorschaubilder fürs Teilen

`npm run og` erzeugt `public/og/start.jpg` und je Reel-Ordner `public/og/<name>.jpg` (1200 × 630, Story-Design mit
Reel-Überschrift und echtem Such-Bildschirm) sowie die Icons `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`,
`icon-512.png` aus `public/favicon.svg`. Braucht Chrome lokal.

## 10. Gestaltung ändern

Alles steht in `src/styles/global.css` („Story“, Tabelle der Slides im README). Eine Slide bekommt ihre Farbe über eine
Klasse am `<section>` (`slide slide-violett|teal|flieder|dunkel|weiss`), nicht über ihre Position. Neue Farben nur mit
geprüftem Kontrast (AA): `npm run pruefen` misst mit axe-core alle Seiten und die Fokusrahmen nach.
Nie Weiß auf Teal `#14B8A6`; keine Paketdienst-Farben (Gelb/Rot, Rot, Braun/Gold, Hellblau, Dunkelblau/Gelb).
