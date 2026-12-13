# Rezepte für die Pflege (Menschen und Agenten)

Grundregel: **Ein Element = eine Datei (bzw. ein Ordner).** Der Build prüft jede Datei und bricht mit einer deutschen
Meldung ab, wenn etwas fehlt oder gegen die Regeln verstößt. Danach `npm run build`, bei Grün committen; der Push auf
`main` veröffentlicht automatisch.

Was der Build ablehnt (Schema in `src/content.config.ts`, Leitplanken in `src/integrations/inhalt-pruefung.mjs`):
fehlende Pflichtfelder (`alt`, `transcript`, `poster`, `duration_s` bei Video), Titel über 60 Zeichen, Tipps über 280 Zeichen,
ungültiges Datum, `ct` über 30 Zeichen, Videos über 1,5 MB (Erklärvideo 2 MB), Bilder über 250 KB,
verbotene Wörter in allen fünf Sprachen (Bewertungen/ratings/değerlendirme/تقييم/рейтинг, Kundenstimmen, Nutzerzahlen,
„DSGVO-konform“/GDPR-compliant/KVKK uyumlu, Auszeichnungen, „offline“/„ohne Internet“/çevrimdışı/بدون إنترنت), Sterne,
„gratis/kostenlos/free/ücretsiz/مجانًا“ ohne Preis in derselben Datei, Übersetzungen ohne deutsche Quelle,
Paketdienst-Farben in SVGs. Dieselben Wort-Regeln gelten für die Oberflächentexte in `src/i18n/`.

## 0. Sprachen: so ist es aufgebaut

Fünf Sprachen: Deutsch (Quelle, an der Wurzel `/`), Englisch `/en/`, Türkisch `/tr/`, Arabisch `/ar/` (rechts nach links),
Russisch `/ru/`, jeweils mit denselben Unterpfaden (`/tr/schlange/`, `/ru/regal/2/` …).

**Schalter `APP.russischInDerApp` (`src/config/site.ts`)**: Die Website spricht Russisch, die App heute noch nicht
(Russisch kommt mit App-Version 1.1.0; 1.0.2 kann Deutsch, Englisch, Türkisch, Arabisch). Solange der Schalter `false` ist,
zeigt `/ru/` vor dem ersten Download-Knopf, beim Schluss-CTA und auf `/ru/qr/` den Hinweis „Русская версия приложения
скоро появится …“, und Russisch steht in keiner Sprachliste der App – in keiner Sprache (Hero, Kachel „4 Sprachen“,
Steckbrief, FAQ „Sprachen“, Regal-Tipp „Sprache“, JSON-LD `inLanguage`). **Nach dem Release von 1.1.0: auf `true`
setzen, bauen, `npm run pruefen`.** Dann verschwindet der Hinweis und Russisch steht überall in den Listen. Die Listen
kommen aus `appSprachen` in `src/i18n/<sprache>.ts` (Index 0 ohne, Index 1 mit Russisch); in Markdown stehen dafür die
Platzhalter `{{sprachen-satz}}` und `{{sprachen-oder}}`. `npm run pruefen` prüft beide Stellungen (die zweite in
einem eigenen Build mit umgelegtem Schalter).

- **Oberflächentexte** (Knöpfe, Slides, Meta-Titel, Plan B, Leiste …): `src/i18n/de.ts` ist die Quelle, `en.ts`, `tr.ts`, `ar.ts`
  haben genau dieselbe Form – fehlt ein Schlüssel, meldet `npm run check` einen Fehler.
- **Inhalte** (Regal, FAQ, Reel-Texte): ein Ordner pro Sprache, Deutsch ist die Quelle (siehe Rezept 1). Fehlt eine
  Übersetzung, fehlt das Element in dieser Sprache – es erscheint nie deutscher Text auf einer fremden Seite.
- **Gegenlesen**: Jede Übersetzung hat `gegengelesen_von`. Steht dort der Standardwert („not yet proofread …“, „henüz …“,
  „لم يراجعها …“), ist sie noch nicht von einem Muttersprachler gelesen. Das blockiert nichts; der Build zählt es nur
  („Noch nicht von Muttersprachlern gegengelesen …“). Nach dem Gegenlesen den Namen eintragen.
- **Ton**: kurz, einfach, per du (Türkisch „sen“). Begriffe wie in der App (`paketshop-app2/i18n/locales/*.json`):
  Englisch „package“, Türkisch Raf/Bölme/kargo firması/„Alındı olarak işaretle“, Arabisch طرد/شركة الشحن/رف/مقصورة.
  Preise und Testbedingungen exakt wie auf Deutsch (1,99 € / 19,99 €, 30 Tage, Kündigung 24 Stunden vorher).
- **Automatische Sprachwahl**: Wer eine deutsche Seite ohne eigene Wahl öffnet und unter seinen Browsersprachen als erste
  der fünf angebotenen Englisch, Türkisch, Arabisch oder Russisch hat (`navigator.languages` der Reihe nach; `fr, en` → Englisch,
  `fr, de, en` → Deutsch), landet vor dem ersten Bild auf derselben Seite in seiner Sprache (Parameter und Anker bleiben).
  Eine Wahl im Sprachumschalter gewinnt immer und wird gemerkt (`localStorage` „psm-sprache“, sonst nichts). Seiten unter
  `/en|tr|ar|ru/` leiten nie um; Crawler, Seiten ohne JavaScript, die QR-Weiche und die Rechtstexte auch nicht.
  Logik in einer Funktion: `sprachZiel()` in `src/i18n/sprachwahl.ts` (für eine spätere Edge-Funktion mit
  `acceptLanguage()` aus derselben Datei).

## 1. Neuen Tipp oder neue Frage ins Regal legen (in fünf Sprachen)

Deutsch zuerst – Ordner `src/content/regal/de/<JJJJ-MM-TT>-<kurzname>/` mit `index.md`:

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

Dann je eine Datei pro Übersetzung mit **demselben Namen wie der Ordner**, nur Texte (Typ, Datum, Video kommen aus
dem deutschen Ordner):

```text
src/content/regal/en/2026-12-20-dicker-stift.md
src/content/regal/tr/2026-12-20-dicker-stift.md
src/content/regal/ar/2026-12-20-dicker-stift.md
src/content/regal/ru/2026-12-20-dicker-stift.md
```

```markdown
---
title: "Kalın kalem, büyük numara"
gegengelesen_von: "henüz anadili Türkçe olan biri tarafından okunmadı"   # nach dem Gegenlesen: Name
# alt: "…"          # nur bei Clips: Alt-Text und Textfassung in dieser Sprache
# transcript: "…"
---

Numarayı kalın bir kalemle iki yüzüne yaz. Böylece paket yan yatsa bile numarayı görürsün.
```

Fehlt eine Sprache, fehlt das Element nur dort. FAQ genauso: `src/content/fragen/de/<nn>-<name>.md` (mit `frage`,
`reihenfolge`), Übersetzungen `src/content/fragen/<en|tr|ar|ru>/<nn>-<name>.md` (nur `frage` und Antwort).

Nach jedem 3. Element setzt der Build eine CTA-Karte. 6 Plätze stehen auf der Startseite, der Rest auf `/regal/2/` usw.
Nur Fakten über die App, die belegt sind (Konzept, App-Texte). Keine erfundenen Zahlen, Stimmen oder Bewertungen.

## 2. Reel einbauen (Landepfad + Regal)

Die drei Landepfade gibt es schon (`src/content/reels/de/schlange|paketberg|preis/index.md`), noch ohne Video.
Ihre Texte in den anderen Sprachen stehen in `src/content/reels/<en|tr|ar|ru>/<pfad>.md` (`title`, `h1`, optional
`h1_markiert`, `subline`, bei Video `alt` und `transcript`). Kampagne (`ct`, `utm_campaign`) und Video kommen immer aus
der deutschen Datei – `/tr/schlange/` zählt also unter derselben Kampagne wie `/schlange/`.
Sobald ein Reel fertig ist:

1. Video für das Web kodieren (ohne Ton, eingebrannte Untertitel sind im Master), Poster ziehen:

```bash
ffmpeg -i reel-master.mp4 -vf "scale=720:1280,fps=30" -an -c:v libx264 -profile:v main -preset slow -crf 27 \
  -pix_fmt yuv420p -movflags +faststart src/content/reels/de/schlange/clip.mp4
ffmpeg -ss 1 -i src/content/reels/de/schlange/clip.mp4 -frames:v 1 -q:v 3 src/content/reels/de/schlange/poster.jpg
# optional kleiner: AV1 zusätzlich
ffmpeg -i src/content/reels/de/schlange/clip.mp4 -c:v libsvtav1 -crf 38 -preset 6 -an -movflags +faststart src/content/reels/de/schlange/clip.av1.mp4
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

Neuer Landepfad: neuen Ordner `src/content/reels/de/<pfad>/index.md` mit `title`, `date`, `h1`, optional `h1_markiert`
(die 3 Buchstaben, die wie ein Suchtreffer markiert werden, müssen wörtlich in `h1` stehen; auf Arabisch nur ganze Wörter,
sonst zerreißt die verbundene Schrift), `subline`, `ct` (≤ 30 Zeichen), `utm_campaign`; dazu die drei Textdateien
`src/content/reels/<en|tr|ar|ru>/<pfad>.md`. Danach `npm run og` für die Vorschaubilder aller Sprachen. Reservierte Namen:
regal, qr, 404, tr, ar, en, de, og, datenschutz, agb, support, impressum, privacy, terms.

## 3. Hero-Clip für `/` oder Erklärvideo für Slide 03 („Vom Eingang bis zur Abholung“)

Ordner im Regal (`src/content/regal/de/…`) mit `slot`; für die anderen Sprachen `alt`/`transcript` in den Übersetzungsdateien:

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

Dieselben Links funktionieren mit `/en/`, `/tr/`, `/ar/`, `/ru/` davor; die Kennung bleibt gleich. Google Play bekommt zusätzlich
`hl=<sprache>`. App Store: deutsche Seiten verlinken den deutschen Store (`/de/`), alle anderen den Link ohne Länderkürzel
(die App-Store-App öffnet ohnehin den Store des Apple-Kontos). Die Seite entfernt die `utm_*`-Parameter danach aus der
Adresszeile (geteilte Links bleiben sauber); beim Sprachwechsel wandern sie mit. Logik: `src/lib/store.ts`.

**Apple zählt Kampagnen erst mit Provider-Token:** einmal in App Store Connect → Analytics → Acquisition → Campaigns
einen Kampagnen-Link erzeugen, das `pt=…` daraus in `APP_STORE_PROVIDER_TOKEN` in `src/lib/store.ts` eintragen. Nicht geheim.

## 5. Text einer Sprache ändern oder eine Übersetzung gegenlesen lassen

Oberfläche: `src/i18n/<sprache>.ts`, Inhalte: die Dateien unter `src/content/*/<sprache>/`. Nach dem Gegenlesen den Namen in
`gegengelesen_von` eintragen (in `src/i18n/<sprache>.ts` oben, in jeder Inhaltsdatei im Kopf). Lange türkische Wörter und
arabische Zeilenhöhen prüft `npm run pruefen` (kein Überlauf bei 360 und 390 px, axe auch rechts-nach-links).
Schriften: Bricolage für Latein (+ ş/ğ/İ), Cairo 800 (Untermenge, 11,7 KB) für arabische Überschriften, nur auf `/ar/` geladen,
Geologica 800 (Untermenge mit Latein, Ziffern und russischem Alphabet, 12 KB) für alle Überschriften auf `/ru/` – Bricolage
hat kein Kyrillisch, `/ru/` lädt es deshalb gar nicht. Untermenge neu schneiden: `python3 scripts/schrift-ru.py`.
Neue arabische Zeichen in Überschriften: Untermenge neu schneiden (`pyftsubset` aus `@fontsource-variable/cairo`).

## 6. Analytics einbauen

Nur `src/scripts/track.ts` ändern (Beacon per `navigator.sendBeacon`, nur Pfad, Ereignis, Kampagne). Kein Anbieter-Snippet
in den `<head>`, kein Cookie, kein weiterer localStorage-Eintrag. Datenschutzerklärung (`src/recht/`) vorher um den
Website-Teil ergänzen lassen (Wortlaut vom Anwalt).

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

`npm run og` erzeugt `public/og/start.jpg` und je Reel-Ordner `public/og/<name>.jpg`, dasselbe für jede Sprache unter
`public/og/<en|tr|ar|ru>/` (1200 × 630, Story-Design mit der Überschrift der Seite, Arabisch gespiegelt, und echtem Such-Bildschirm) sowie die Icons `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`,
`icon-512.png` aus `public/favicon.svg`. Braucht Chrome lokal.

## 10. Gestaltung ändern

Alles steht in `src/styles/global.css` („Story“, Tabelle der Slides im README). Eine Slide bekommt ihre Farbe über eine
Klasse am `<section>` (`slide slide-violett|teal|flieder|dunkel|weiss`), nicht über ihre Position. Neue Farben nur mit
geprüftem Kontrast (AA): `npm run pruefen` misst mit axe-core alle Seiten und die Fokusrahmen nach.
Nie Weiß auf Teal `#14B8A6`; keine Paketdienst-Farben (Gelb/Rot, Rot, Braun/Gold, Hellblau, Dunkelblau/Gelb).

## 11. Rechtstexte (Impressum, Datenschutz, AGB, Support)

Die Rechtstexte sind Seiten dieser Website: `/impressum/` (eine zweisprachige Seite), `/datenschutz/`, `/agb/`,
`/support/` und `/en/privacy/`, `/en/terms/`, `/en/support/`. Türkische und arabische Seiten verlinken die englischen
Fassungen und sagen im Footer, dass es die Texte auf Deutsch und Englisch gibt.

- Quelle: `src/recht/*.html` – die Dateien der früheren Seite psm.regurk.ie (siehe `src/recht/LIESMICH.md`, dort
  auch die freigegebenen Änderungen an den Support-Seiten). Wortlaut nur dort ändern und nur nach Freigabe; Datenschutz,
  AGB und Impressum nie selbst umschreiben, kürzen oder übersetzen (Anwalt).
- Zwei Kontaktadressen nach Zweck (beide in `src/config/site.ts`): `hallo@paketshopmanager.app` (`APP.kontakt`) für
  jeden allgemeinen Kontakt – Footer, Organization-JSON-LD, Impressum, Datenschutz, AGB –, `support@paketshopmanager.app`
  (`APP.support`) nur für technische Hilfe – Support-Seiten (Kontaktkasten, „Ein Bug? Eine Idee?“). Ein Satz, der beides
  abdeckt (FAQ „Kontakt“: Frage oder Fehler), nennt beide Adressen. `npm run pruefen` prüft diese Zuordnung und dass die
  alte Adresse `psm@regurk.ie` auf keiner Seite mehr steht.
- Die Seiten tragen immer `noindex` (auch nach dem Start), sind aber verlinkt und erreichbar.
- `npm run pruefen` vergleicht den sichtbaren Text jeder Rechtsseite Zeichen für Zeichen mit der Quelle.
- Alte Adressen (`psm.regurk.ie/de/privacy.html` usw.) stecken in ausgelieferten App-Versionen und Store-Einträgen:
  Die Weiterleitungen in `redirects/psm-regurk-ie.json` dauerhaft auf Cloudflare lassen. `public/_redirects` enthält
  dieselben Pfade für den Fall, dass alte Pfade auf dieser Domain ankommen.
