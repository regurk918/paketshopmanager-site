# Rezepte für die Pflege (Menschen und Agenten)

Grundregel: **Ein Element = eine Datei (bzw. ein Ordner).** Der Build prüft jede Datei und bricht mit einer deutschen
Meldung ab, wenn etwas fehlt oder gegen die Regeln verstößt. Danach `npm run build`, bei Grün committen. Veröffentlicht
wird nur mit `npm run deploy` (Cloudflare); ein Push auf `main` aktualisiert lediglich die GitHub-Pages-Vorschau.

Was der Build ablehnt (Schema in `src/content.config.ts`, Leitplanken in `src/integrations/inhalt-pruefung.mjs`):
fehlende Pflichtfelder (`alt`, `transcript`, `poster`, `duration_s` bei Video), Titel über 60 Zeichen, Tipps über 280 Zeichen,
ungültiges Datum, `ct` über 30 Zeichen, Videos über 1,5 MB (Erklärvideo 2 MB), Bilder über 250 KB,
verbotene Wörter in allen sieben Sprachen (Bewertungen/ratings/değerlendirme/تقييم/рейтинг/գնահատական/đánh giá,
Kundenstimmen, Nutzerzahlen, „DSGVO-konform“/GDPR-compliant/KVKK uyumlu/tuân thủ GDPR, Auszeichnungen/giải thưởng,
„offline“/„ohne Internet“/çevrimdışı/بدون إنترنت/без интернета/առանց ինտերնետի/ngoại tuyến/không cần mạng), Sterne
(auch „5 sao“), „gratis/kostenlos/free/ücretsiz/مجانًا/бесплатно/անվճար/miễn phí“ ohne Preis in derselben Datei,
Übersetzungen ohne deutsche Quelle, Paketdienst-Farben in SVGs; auf Armenisch zusätzlich lateinisches „?“/„!“, höfliche
Anrede (դուք/Ձեր/ձեզ/եք) und klassische oder westarmenische Schreibung (Abschnitt 12); auf Vietnamesisch jede andere
Anrede als „bạn“ (quý khách, quý vị, anh/chị, ông/bà, các bạn), die neue Tonzeichen-Stellung (hoà, thuỷ, xoá) und Text,
der nicht in NFC steht (Abschnitt 13). Dieselben Wort-Regeln gelten für die Oberflächentexte in `src/i18n/`.

## 0. Sprachen: so ist es aufgebaut

Sieben Sprachen: Deutsch (Quelle, an der Wurzel `/`), Englisch `/en/`, Türkisch `/tr/`, Arabisch `/ar/` (rechts nach
links), Russisch `/ru/`, Armenisch `/hy/`, Vietnamesisch `/vi/`, jeweils mit denselben Unterpfaden (`/tr/schlange/`,
`/vi/regal/2/` …).

**Drei Schalter in `src/config/site.ts`: `APP.russischInDerApp`, `APP.armenischInDerApp` und
`APP.vietnamesischInDerApp`.** Seit App-Version 1.1.0 spricht die App Russisch und Armenisch (1.0.2 konnte Deutsch,
Englisch, Türkisch, Arabisch); **diese beiden Schalter stehen auf `true`**. Die vietnamesische App-Übersetzung ist
fertig und kommt mit App-Version 1.1.0 (Builds 60/20); bis 1.1.0 in den Stores ist, **steht
`APP.vietnamesischInDerApp` auf `false`**. Ein Schalter auf `true`: Die
Sprache steht in jeder Sprachliste der App, in allen sieben Seitensprachen (Hero, Kachel „6 Sprachen“, Steckbrief,
FAQ „Sprachen“, Regal-Tipp „Sprache“, JSON-LD `inLanguage`), und ihre Seiten zeigen keinen Hinweis. Die Schalter sind
unabhängig voneinander. Ein Schalter auf `false`: Die Seiten dieser Sprache zeigen vor dem ersten Download-Knopf, beim
Schluss-CTA und auf `/<sprache>/qr/` den Hinweis „… kommt bald, bis dahin gibt es die App auf …“ (`/ru/`: „Русский язык
в приложении скоро появится …“, `/hy/`: „Հավելվածի հայերեն տարբերակը շուտով կլինի …“, `/vi/`: „Tiếng Việt trong ứng
dụng sắp ra mắt …“), und die Sprache fehlt in allen Sprachlisten der App (auch in den Hinweisen der anderen Sprachen).
Heute heißt das: `/vi/` zeigt den Hinweis, die Listen nennen sechs Sprachen. **Nach dem App-Release mit Vietnamesisch:
`APP.vietnamesischInDerApp` auf `true`, bauen, `npm run pruefen`** (dann „7 Sprachen“ überall, `anzahl` 7 steht in jeder
Sprachdatei bereit). **Nach jeder Änderung eines Schalters: bauen, `npm run pruefen`.** Die Listen baut
`src/i18n/app-sprachen.ts` aus Bausteinen unter `appSprachen` in `src/i18n/<sprache>.ts` (`namen`, `namenSatz` für
gebeugte Formen wie russisch „на немецком“, `verbinden`, `anzahl`, `hinweis` mit `{satz}`); Reihenfolge immer
de, en, tr, ar, ru, hy, vi. In Markdown stehen dafür die Platzhalter `{{sprachen-satz}}` und `{{sprachen-oder}}`.
`npm run pruefen` liest die Stellung aus `site.ts` und prüft alle acht Stellungen der drei Schalter gleich gründlich: die
eingestellte am Build hinter `astro preview`, die sieben anderen je in einem eigenen Build in `.tmp/schalter-an/`.

- **Oberflächentexte** (Knöpfe, Slides, Meta-Titel, Plan B, Leiste …): `src/i18n/de.ts` ist die Quelle, `en.ts`, `tr.ts`, `ar.ts`,
  `ru.ts`, `hy.ts`, `vi.ts` haben genau dieselbe Form – fehlt ein Schlüssel, meldet `npm run check` einen Fehler.
- **Inhalte** (Regal, FAQ, Reel-Texte): ein Ordner pro Sprache, Deutsch ist die Quelle (siehe Rezept 1). Fehlt eine
  Übersetzung, fehlt das Element in dieser Sprache – es erscheint nie deutscher Text auf einer fremden Seite.
- **Gegenlesen**: Jede Übersetzung hat `gegengelesen_von`. Steht dort der Standardwert („not yet proofread …“, „henüz …“,
  „لم يراجعها …“, „ещё не вычитано …“, „դեռ չի ստուգվել …“, „chưa được người bản ngữ đọc lại“), ist sie noch nicht von einem Muttersprachler gelesen. Das blockiert nichts; der Build zählt es nur
  („Noch nicht von Muttersprachlern gegengelesen …“). Nach dem Gegenlesen den Namen eintragen.
- **Ton**: kurz, einfach, per du (Türkisch „sen“, Russisch „ты“, Armenisch „դու“, Vietnamesisch „bạn“). Begriffe wie in der App
  (App-Version 1.1.0: `paketshop-app-sdk58/i18n/locales/*.json`, sieben Sprachen): Englisch „package“, Türkisch
  Raf/Bölme/kargo firması/„Alındı olarak işaretle“, Arabisch طرد/شركة الشحن/رف/مقصورة. Namen von Bereichen, Knöpfen und
  Filtern der App („Handy wechseln“, „Pakete exportieren“, Filter „Abgelaufen“ …) in jeder Sprache wörtlich aus der
  App übernehmen, nie neu übersetzen. Das Glossar in Abschnitt 12 hält die armenischen Begriffe von Seite und App gleich,
das in Abschnitt 13 die vietnamesischen (Quelle: `i18n/locales/vi.json` und `i18n/locales/vi-glossar.md` der App,
  `paketshop-app-sdk58`, Branch `upgrade/sdk-58`).
  Preise und Testbedingungen exakt wie auf Deutsch (1,99 € / 19,99 €, 30 Tage, Kündigung 24 Stunden vorher).
- **Automatische Sprachwahl**: Wer eine deutsche Seite ohne eigene Wahl öffnet und unter seinen Browsersprachen als erste
  der sieben angebotenen Englisch, Türkisch, Arabisch, Russisch, Armenisch oder Vietnamesisch hat (`navigator.languages`
  der Reihe nach; `fr, en` → Englisch, `fr, de, en` → Deutsch, `hy-AM` → Armenisch, `vi-VN` → Vietnamesisch), landet vor dem ersten Bild auf derselben Seite in seiner
  Sprache (Parameter und Anker bleiben). Eine Wahl im Sprachumschalter gewinnt immer und wird gemerkt (`localStorage`
  „psm-sprache“, sonst nichts). Seiten unter `/en|tr|ar|ru|hy|vi/` leiten nie um; Crawler, Seiten ohne JavaScript, die
  QR-Weiche und die Rechtstexte auch nicht. Logik in einer Funktion: `sprachZiel()` in `src/i18n/sprachwahl.ts` (für eine
  spätere Edge-Funktion mit `acceptLanguage()` aus derselben Datei); ihre Sprachliste steht dort noch einmal (eingebettetes
  ES2015), `npm run pruefen` vergleicht sie mit `SPRACHEN` in `src/i18n/sprachen.ts`.

## 1. Neuen Tipp oder neue Frage ins Regal legen (in sieben Sprachen)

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
src/content/regal/hy/2026-12-20-dicker-stift.md
src/content/regal/vi/2026-12-20-dicker-stift.md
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
`reihenfolge`), Übersetzungen `src/content/fragen/<en|tr|ar|ru|hy|vi>/<nn>-<name>.md` (nur `frage` und Antwort).
`<nn>` ist gleich `reihenfolge` (ganze Zahl). Neue Frage zwischen zwei bestehenden: die Dateien dahinter in allen sieben
Ordnern um eins hochzählen (`git mv`) und ihre `reihenfolge` mit. Die Kennung der Frage (`data-faq`, Anker
`#frage-<nn>-<name>`) ändert sich dabei; `npm run pruefen` sucht die Kontakt-Frage unter `15-kontakt`. Heute 15 Fragen.

`type: neu` erscheint mit dem Etikett „Neu in der App“; der Titel wiederholt „Neu“ deshalb nicht, Text wie ein Tipp höchstens 280
Zeichen (der Build prüft die Länge nur bei `tipp`), nur Fakten, die in der veröffentlichten App-Version stimmen.

Nach jedem 3. Element setzt der Build eine CTA-Karte. 6 Plätze stehen auf der Startseite, der Rest auf `/regal/2/` usw.
Heute 24 Elemente (21 Beiträge, 3 Reels) und 7 CTA-Karten, also 31 Plätze: Startseite und `/regal/2/` bis `/regal/6/`
(dort steht nur noch ein Platz). Der Feed lädt zweimal von selbst nach, danach lädt jeder Tipp auf „Mehr aus dem Regal“ einen Teil.
Nur Fakten über die App, die belegt sind (Konzept, App-Texte). Keine erfundenen Zahlen, Stimmen oder Bewertungen.

**Entwürfe freigeben:** Mit `draft: true` im deutschen `index.md` fehlt der Beitrag in jeder Sprache, im Regal wie in der
Sitemap; die Übersetzungen dürfen schon daliegen. Zum Veröffentlichen die Zeile `draft: true` löschen, bauen, prüfen,
veröffentlichen. Das Datum plant nichts: Es sortiert nur. Wer früher oder später veröffentlicht, setzt `date` auf den
Tag der Veröffentlichung (`npm run pruefen` lehnt ein Datum in der Zukunft ab). Vorbereitet sind vier Tipps:
`2027-01-06-eingangsdatum`, `2027-01-13-mehrere-pakete`, `2027-01-20-zettel-am-tresen`, `2027-01-27-keine-initialen`.

**Stand des Inhalts:** `regalStand()` in `src/lib/regal.ts` ist das Datum des neuesten veröffentlichten Beitrags (oder
Reels im Regal) einer Sprache, nie die Bauzeit. Daraus kommen `lastmod` in der Sitemap, „Zuletzt aktualisiert“ unter dem
Steckbrief und `dateModified` der `FAQPage` im JSON-LD.

## 2. Reel einbauen (Landepfad + Regal)

Die drei Landepfade (`src/content/reels/de/schlange|paketberg|preis/index.md`) haben seit 30.12.2026 ihr Video.
Ihre Texte in den anderen Sprachen stehen in `src/content/reels/<en|tr|ar|ru|hy|vi>/<pfad>.md` (`title`, `h1`, optional
`h1_markiert`, `subline`, bei Video `alt` und `transcript`). Kampagne (`ct`, `utm_campaign`) und Video kommen immer aus
der deutschen Datei – `/tr/schlange/` zählt also unter derselben Kampagne wie `/schlange/`.
Neues oder ausgetauschtes Reel:

1. Video für das Web kodieren (ohne Ton, eingebrannte Untertitel sind im Master), Poster ziehen. Master ist die
   Web-Fassung, nicht die Instagram-Datei (dort steht „Link in der Bio.“): `node web-reels.mjs` in
   `Promo/instagram/werkzeug/` (außerhalb dieses Repos) baut sie nach `Promo/instagram/fertig/web/<reel>-web.mp4`:

```bash
ffmpeg -i reel-master.mp4 -vf "scale=720:1280,fps=30" -an -c:v libx264 -profile:v main -preset slow -crf 27 \
  -pix_fmt yuv420p -movflags +faststart src/content/reels/de/schlange/clip.mp4
# Farben umrechnen (Video bt709, JPEG bt601), sonst springt die Farbe beim Start des Videos:
ffmpeg -ss 1 -i src/content/reels/de/schlange/clip.mp4 -frames:v 1 -q:v 3 \
  -vf "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p" src/content/reels/de/schlange/poster.jpg
# optional kleiner: AV1 zusätzlich
ffmpeg -i src/content/reels/de/schlange/clip.mp4 -c:v libsvtav1 -crf 38 -preset 6 -an -movflags +faststart src/content/reels/de/schlange/clip.av1.mp4
```

2. In `index.md` ausfüllen:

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
automatisch im Regal der Startseite (`in_feed: false` verhindert das). Das `date` bestimmt den Platz im Regal; nie zwei
Clips hintereinander (`npm run pruefen` merkt es), heute steht „Der Paketberg“ zwischen den beiden neuesten Tipps, „Der
Preis“ und „Die Schlange“ weiter hinten. Die Clips sind deutsch: `alt` und `transcript` der Übersetzungen sagen das. **Rohdateien nie ins Repo** (GitHub lehnt > 100 MB ab).

Neuer Landepfad: neuen Ordner `src/content/reels/de/<pfad>/index.md` mit `title`, `date`, `h1`, optional `h1_markiert`
(die 3 Buchstaben, die wie ein Suchtreffer markiert werden, müssen wörtlich in `h1` stehen; auf Arabisch nur ganze Wörter,
sonst zerreißt die verbundene Schrift; auf Vietnamesisch ganze Silben), `subline`, `ct` (≤ 30 Zeichen), `utm_campaign`;
dazu die sechs Textdateien `src/content/reels/<en|tr|ar|ru|hy|vi>/<pfad>.md`. Danach `npm run og` für die Vorschaubilder
aller Sprachen. Reservierte Namen: regal, qr, 404, tr, ar, en, ru, hy, vi, de, og, datenschutz, agb, support, impressum, privacy, terms, kontakt, api.

## 3. Hero-Clip für `/` oder Erklärvideo für Slide 04 („Vom Eingang bis zur Abholung“)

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

Dieselben Links funktionieren mit `/en/`, `/tr/`, `/ar/`, `/ru/`, `/hy/`, `/vi/` davor; die Kennung bleibt gleich. Google Play bekommt zusätzlich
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
Noto Sans Armenian in drei Schnitten (400, 700, 800 schmal; je rund 16 KB) für Überschriften **und** Fließtext auf `/hy/`
(Abschnitt 12); neu schneiden: `python3 scripts/schrift-hy.py` (reproduzierbar, gleiche Bytes).
Bricolage mit den vietnamesischen Zeichen (eine Datei mit Latein und Ă Đ Ơ Ư, U+1EA0–1EF9, ₫; 19 KB) für alle
Überschriften auf `/vi/`, statt `bricolage-800.woff2` (Abschnitt 13); neu schneiden: `python3 scripts/schrift-vi.py`
(reproduzierbar, gleiche Bytes).
Neue arabische Zeichen in Überschriften: Untermenge neu schneiden (`pyftsubset` aus `@fontsource-variable/cairo`).

## 6. Reichweitenmessung (PostHog)

PostHog, EU-Cloud, `cookieless_mode: 'always'`: kein Cookie, kein Eintrag im Browser, keine Aufzeichnung, keine Profile.
An ist sie nur, wenn **beides** stimmt: `SITE_LAUNCHED=true` und `POSTHOG_PROJECT_KEY=phc_…` beim Bauen (`AUSWERTUNG` in
`src/config/site.ts`). `astro dev`, Vorschau-Builds und Builds ohne Schlüssel laden nichts. Der Schlüssel ist öffentlich;
einen persönlichen (`phx_…`) lehnt der Build ab. Nicht auf GitHub Pages setzen: Dort gibt es keinen Worker für `/api/a/`.

- **Ablauf:** `track()` in `src/scripts/track.ts` meldet jedes Ereignis → nach dem Laden der Seite kommt
  `src/scripts/auswertung.ts` (schmale Ausgabe von `posthog-js`, aus dem eigenen Bundle) → `/api/a/…` → Worker
  (`worker/auswertung.ts`) → PostHog. Der Worker lässt nur durch, was posthog-js hier braucht: `POST /api/a/e/` von der
  eigenen Seite, höchstens 1 MB, wenige Kopfzeilen (nie Cookie, Authorization, Referer), dazu die IP des Besuchers als
  `X-Forwarded-For`. Antworten sind immer JSON, Weiterleitungen werden zu 502, alles andere ist 404.
- **Ereignisse** (englisch, nur Kennungen, nie eingegebener Text): `$pageview`, `$pageleave` (Verweildauer, Scrolltiefe),
  `$autocapture` (Klicks), `store_click` (`store`: apple/google, `position`: hero, price, shelf, closing, sticky_bar,
  qr_page, qr_redirect, `campaign`: ct des Store-Links, auf der QR-Weiche `<c>-qr`), `contact_submitted`,
  `language_switch` (`from`, `to`), `faq_open` (`question`: Kennung der Frage), `video_play` (`clip`, einmal je Clip und
  Seite), `demo_used` (Mini-Suche, einmal je Seite), `feed_more` (`automatic`), `fallback_shown` (`store`) und
  `fallback_copy` (Plan-B-Blatt). An jedem: `lang`, `page_type` (home, reel, shelf, legal, support, contact, qr, 404).
  Übersetzung von track.ts nach PostHog: `uebersetze()` in `src/scripts/auswertung.ts`.
  Neuer Store-Link: `data-store` und `data-platz` nicht vergessen, sonst zählt er nicht (`npm run pruefen` merkt es).
- **Formulare:** Der Formular-Block trägt `ph-no-capture`. Nie Inhalte aus Formularen senden.
- **Widerspruch:** Knopf in Abschnitt 15 der Datenschutzerklärung (`psm_keine_auswertung=1` in localStorage) oder
  Global Privacy Control im Browser. Dann lädt PostHog gar nicht.
- **Ungefährer Standort:** Im Modus ohne Cookies entfernt PostHog die IP, bevor es einen Ort bestimmt. Deshalb schreibt der
  Worker Land, Region und Stadt aus Cloudflares `request.cf` in jedes Ereignis (`$geoip_country_code`,
  `$geoip_country_name`, `$geoip_subdivision_1_name`, `$geoip_city_name`), nie Koordinaten, PLZ oder IP. Dafür schickt
  posthog-js ohne gzip (`disable_compression`); Beacons kommen als Base64, das liest der Worker auch. Was er nicht lesen
  kann, geht unverändert und ohne Standort weiter.
- **Echte Annahme prüfen:** `node --env-file=.env scripts/auswertung-test.mjs` schickt ein Ereignis `setup_test` direkt an
  PostHog EU; mit der Adresse eines lokalen Workers (`npx wrangler dev --port 8787` nach `npm run build:live` mit Schlüssel)
  als Argument geht es durch den Worker. Der Schlüssel kommt nur aus `POSTHOG_PROJECT_KEY`.
- **Datenschutzerklärung:** Neue Daten oder Optionen erst in Abschnitt 15 ergänzen und freigeben lassen. Der Text setzt den
  Free-Tarif voraus (Speicherdauer fest ein Jahr, in bezahlten Tarifen zwei) und einen unterschriebenen
  Auftragsverarbeitungsvertrag.
- **Im PostHog-Projekt:** Settings → Project → Web analytics → „Enable cookieless tracking“ muss an sein, sonst verwirft
  PostHog alle Ereignisse.
- **Neue Version von `posthog-js`:** danach `npm run pruefen` (Abschnitt 7g zählt jeden Schreibzugriff auf den Speicher).

## 6b. Markierung der Hero-Überschrift

Die grüne Markierung („Pak“, „Пос“, „Ծան“ …) liegt hinter der Schrift und hat eigene Abstände (`--kasten-oben/-unten`, Zeilenhöhe von `.hero h1` je Sprache in global.css). Nach jeder Änderung an Überschrift, Schrift oder Zeilenhöhe: `npm run markierung` gegen `astro preview` (Port 4321, Vorschau-Basis). Es misst an den Bildpunkten in jeder Sprache auf 320–1280 px, ob weiße Schrift im Kasten liegt, Buchstaben herausragen oder weniger als 3 px Luft zu den Nachbarzeilen bleiben.

## 7. Wenn der Build rot ist

- Meldung „Inhaltsprüfung fehlgeschlagen“: Liste lesen, jede Zeile nennt Datei und Regel.
- Meldung „data does not match collection schema“: Feldname und Grund stehen darunter.
- Video zu groß: mit höherem `-crf` (z. B. 30) neu kodieren oder kürzen.
- Danach immer `npm run pruefen` gegen `astro preview` (siehe README).

## 8. Performance-Budget (Konzept Abschnitt 6)

Erster Bildschirm ≤ 150 KB übertragen, Lighthouse mobil Performance ≥ 95, ganze Seite ohne Videos ≤ 300 KB.
Heute (gzip, Handy): beim Öffnen 73 KB auf `/`, 67 bis 87 KB auf den Reel-Pfaden, 105 KB auf `/hy/`; ganze Seite ohne
Videos höchstens 190 KB. Videos laden erst, wenn sie zu 60 % im Bild sind; ihr Poster (14 bis 20 KB) lädt sofort, deshalb
höchstens einen Clip in die ersten 6 Plätze des Regals. Neue Bilder nur über `astro:assets` (`<Picture>` mit AVIF/WebP), unterhalb des ersten
Bildschirms mit `loading="lazy"`. Kein Fremd-Request (keine Fonts, CDNs, YouTube).

## 9. Vorschaubilder fürs Teilen

`npm run og` erzeugt `public/og/start.jpg` und je Reel-Ordner `public/og/<name>.jpg`, dasselbe für jede Sprache unter
`public/og/<en|tr|ar|ru|hy|vi>/` (1200 × 630, Story-Design mit der Überschrift der Seite, Arabisch gespiegelt, und echtem Such-Bildschirm) sowie die Icons `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`,
`icon-512.png` aus `public/favicon.svg`. Braucht Chrome lokal.

## 9b. Suchmaschinen und KI-Suche

- `public/llms.txt`: Kurzfassung der Seite für KI-Assistenten (Englisch, mit deutschen Kurzfakten). Nur Fakten, die auf der
  Seite stehen. Ändern sich Preis, iOS-Version, Sprachen der App, FAQ-Kennungen oder Adressen, dort mit ändern;
  `npm run pruefen` vergleicht Preise, iOS-Version und Sprachen und prüft jeden Link, jeden Anker und die verbotenen Wörter.
- `src/pages/sitemap.xml.ts`: Startseiten und Regal-Seiten mit `lastmod` (Rezept 1, „Stand des Inhalts“). Reel-Pfade
  (canonical auf die Startseite) und Rechtstexte (noindex) stehen absichtlich nicht darin.
- `src/pages/robots.txt.ts`: live für alle Crawler offen, auch für KI-Crawler.

## 10. Gestaltung ändern

Alles steht in `src/styles/global.css` („Story“, Tabelle der Slides im README). Eine Slide bekommt ihre Farbe über eine
Klasse am `<section>` (`slide slide-violett|teal|flieder|dunkel|weiss`), nicht über ihre Position. Neue Farben nur mit
geprüftem Kontrast (AA): `npm run pruefen` misst mit axe-core alle Seiten und die Fokusrahmen nach.
Nie Weiß auf Teal `#14B8A6`; keine Paketdienst-Farben (Gelb/Rot, Rot, Braun/Gold, Hellblau, Dunkelblau/Gelb).

## 11. Rechtstexte (Impressum, Datenschutz, AGB, Support)

Die Rechtstexte sind Seiten dieser Website: `/impressum/` (eine zweisprachige Seite), `/datenschutz/`, `/agb/`,
`/support/` und `/en/privacy/`, `/en/terms/`, `/en/support/`. Türkische, arabische, russische, armenische und
vietnamesische Seiten verlinken die englischen Fassungen (im Text mit „(in English)“ in ihrer Sprache) und sagen im Footer, dass es die Texte
auf Deutsch und Englisch gibt.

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

## 12. Armenisch (`/hy/`): Sprache, Schrift, Schalter, Glossar

**Sprache.** Ostarmenisch, wie es in der Republik Armenien gesprochen und unterrichtet wird, in der reformierten
Rechtschreibung (Tag `hy`, `lang="hy"`): „հայերեն“, „ծրագիր“, „գրում ես“ – nicht westarmenisch („կը գրես“), nicht
klassisch („հայերէն“, „իւ“). Leser: armenischsprachige Inhaber und Aushilfen in Spätis und Kiosken in Deutschland, am
Handy bei der Arbeit. Immer **դու** („սկանավորիր“, „քո“, „կարող ես“), nie „դուք/Ձեր/ձեզ/եք“; freundlich wie unter
Kollegen, kein Slang, kein Amtston. Der Build lehnt höfliche Formen, lateinisches „?“/„!“, „իւ“, „-երէն“ und „կը“ ab
(`src/integrations/inhalt-pruefung.mjs`), `npm run pruefen` sucht auf jeder `/hy/`-Seite noch einmal danach.

- **Satzzeichen**: Satzende „։“ (U+0589, nicht der lateinische Doppelpunkt); Frage „՞“ (U+055E) auf dem betonten Vokal des
  gefragten Worts („Ինչպե՞ս“, „Կարո՞ղ եմ“, „ճանաչո՞ւմ“) und trotzdem „։“ am Ende; Ausruf „՜“ auf dem Wort; „՝“ (U+055D) für
  Pause, Apposition und „hier:“ („օրինակ՝ «Դարակ 2»“, „հետո՝ 1,99 €“); Betonung „՛“ in „տե՛ս“; Anführungszeichen «…».
  Preise und Zahlen wie in den anderen Sprachen: 1,99 €, 19,99 €, 24 ժամ, 30 օր.
- **Grammatik, die beim Übersetzen auffiel**: Nach Zahlen steht die Einzahl („30 օր“, „4 լեզու“, „երկու ծանրոց“). Der
  bestimmte Artikel heißt vor einem Wort, das mit Vokal beginnt, „-ն“ statt „-ը“ („Խնդիրն անուններով …“, „Paketshop
  Manager-ն անկախ …“). Für Dinge „դա/դրա“, für Menschen „նա/նրա“ („դրա համարը“, aber „Ցույց տուր նրան“ für die Aushilfe).
  „Name“ zum Tippen ist immer „անուն կամ ազգանուն“ (Vor- oder Nachname). Die Aushilfe ist geschlechtsneutral (նա).
- **Lateinisch bleiben**: Paketshop Manager, Paketshop, DHL, Hermes, DPD, GLS, UPS, App Store, Google Play, Play Store,
  Android, iPhone, iPad, iOS, REGURK LIMITED, „Späti“ (einmal erklärt: „Späti-ներ (թաղային խանութներ)“), Adressen. Endungen
  mit Bindestrich: „Paketshop Manager-ը“, „App Store-ում“, „iPhone-ի“. Namen auf den Labels sind lateinisch, also sucht
  man auch auf Armenisch mit lateinischen Buchstaben („Mül“).
- **Rechtstexte und Bildschirme**: Rechtstexte gibt es nur auf Deutsch und Englisch; `/hy/` verlinkt die englischen mit
  „(անգլերենով)“. Die App-Bildschirme sind deutsch und als solche gekennzeichnet („(էկրանը գերմաներեն է)“).
- **Gegenlesen**: Niemand im Team liest Armenisch. Bis ein Muttersprachler gelesen hat, steht in jeder Datei
  „դեռ չի ստուգվել մայրենի լեզվով խոսողի կողմից“. Offene Fragen an die Gegenleser stehen unter dem Glossar.

**Schrift.** Noto Sans Armenian (SIL OFL 1.1, Lizenz in `src/assets/fonts/lizenzen/LICENSE-NotoSansArmenian-OFL.txt`) für
Überschriften und Fließtext, weil Bricolage kein Armenisch hat und eine Systemschrift nicht überall alle Zeichen
(։ ՞ ՜ ՝) gleich setzt. Drei Untermengen mit Latein, Latin-1, Ziffern, €, Anführungszeichen und dem ganzen armenischen
Block: `noto-sans-armenian-800.woff2` (Überschriften, Knöpfe; Breite 80), `-400` und `-700` (Text), je rund 16 KB, aus
`@fontsource-variable/noto-sans-armenian` (nur für das Script, devDependency) mit `python3 scripts/schrift-hy.py`
geschnitten (gleiche Quelle → gleiche Bytes). Nur `/hy/` verweist auf die Schrift (`html[lang='hy']` in
`src/styles/global.css`) und lädt sie vor; `unicode-range` schickt Zeichen außerhalb der Untermenge (✓ → ⋯, Kyrillisch,
Arabisch in der Sprachwahl) zur Systemschrift. `font-display: block`: lieber bis zu 3 s unsichtbar als armenischer Text
in einer Systemschrift. Überschriften haben mehr Zeilenhöhe (h1 1,1, h2 1,08), weil Unterlängen tief (bis 0,25 em) und
Oberlängen hoch (bis 0,77 em) reichen; die Markierung „Ծան“ liegt hinter der Schrift, damit sie keine Unterlängen
verdeckt. `npm run pruefen` misst, dass jeder Text mit armenischen Buchstaben in dieser Schrift gezeichnet wird, dass `/hy/`
genau die drei Dateien lädt und keine andere Sprache sie lädt.

**Schalter.** `APP.armenischInDerApp` in `src/config/site.ts` (seit App-Version 1.1.0 `true`), unabhängig von
`APP.russischInDerApp`, siehe Abschnitt 0. Text des Hinweises (nur bei `false`): `appSprachen.hinweis` in `src/i18n/hy.ts`.

**Glossar** (Website und App; ein armenisches Wort je Begriff). Seit 1.1.0 hat die App eigene armenische Texte
(`paketshop-app-sdk58/i18n/locales/hy.json`); Namen von Knöpfen und Bereichen der App stehen auf der Seite wörtlich
wie dort, in «…»:

| Deutsch | Armenisch | Hinweis |
|---|---|---|
| Paket | ծանրոց | auch im Suchtreffer-Beispiel „Ծան“ |
| Paketshop (Annahme- und Ausgabestelle) | ծանրոցների կետ | „Die App für deinen Paketshop“ → „Հավելված քո ծանրոցների կետի համար“; unsicher, siehe unten |
| Späti, Kiosk | Späti (թաղային խանութ), կրպակ | „Späti“ bleibt erkennbar |
| Paketdienst | առաքման ծառայություն | „pro Paketdienst“ → „յուրաքանչյուր առաքման ծառայության համար“ |
| Sonstige (Paketdienst in der App) | Այլ | als Bezeichnung in «…» |
| Label (Versandetikett) | պիտակ | nur das Etikett auf dem Paket |
| Schild am Regal / Regale beschriften | գրություն / անուն դնել | nicht „պիտակ“, damit Label eindeutig bleibt; „ցուցանակ“ (Ladenschild) und „մակագրել“ (buchsprachlich) nach der Zweitlesung ersetzt |
| Lagerort | պահման վայր | Mehrzahl պահման վայրեր |
| Regal | դարակ | „Regal 1“ → „Դարակ 1“ |
| Fach | խցիկ | „Regal 2 · Fach 1“ → „Դարակ 2 · խցիկ 1“ |
| Lagerfrist | պահման ժամկետ | Einstellung „Lagerfristen“ → «Պահման ժամկետներ» |
| überfällig | ժամկետանց | „rot markiert“ → „նշվում են կարմիրով“ |
| Eingang (Annahme eines Pakets) | ընդունում | „beim Eingang“ → „ընդունման ժամանակ“ |
| Abholung (Herausgabe an den Kunden) | հանձնում | Sicht des Ladens: der Laden händigt aus |
| als abgeholt markieren | նշել որպես հանձնված | Knopf: «Նշել որպես հանձնված» |
| Abholbestätigung beim Paketdienst | հանձնման հաստատում | |
| Kunde | հաճախորդ | |
| Aushilfe | օգնական | geschlechtsneutral |
| Tresen | վաճառասեղան | |
| Nummer | համար | „Nummer 5“ → „5 համարը“ / „համար 5“ |
| Vor- oder Nachname | անուն կամ ազգանուն | „die ersten Buchstaben vom Namen“ → „անվան կամ ազգանվան առաջին տառերը“ |
| (Buchstaben) tippen, eintippen | մուտքագրել | auf einen Knopf tippen → սեղմել |
| scannen / Scanner | սկանավորել / սկաներ | |
| Texterkennung / Erkennung korrigieren | տեքստի ճանաչում / ուղղել ճանաչման սխալը | |
| Suche (Funktion) | որոնում | im Erzähltext „suchen“ auch փնտրել |
| Liste / „Alle Pakete“ | ցանկ / «Բոլոր ծանրոցները» | filtern → զտել, Filter → զտիչ |
| Einstellungen | Կարգավորումներ | so auch Google Play auf Armenisch |
| Handy wechseln (Bereich in den Einstellungen) | «Հեռախոսի փոխում» | App-Wortlaut 1.1.0; „unter …“ → „«Հեռախոսի փոխում» բաժնում“; hieß vorher „Daten übertragen“ («Տվյալների տեղափոխում»), umbenannt, weil die Datenschutztexte „keine Übertragung“ sagen |
| exportieren / importieren (Pakete) | արտահանել / ներմուծել | Knöpfe «Արտահանել ծանրոցները», «Ներմուծել ծանրոցները» (App) |
| auf ein neues Handy umziehen | (ծանրոցները) տեղափոխել նոր հեռախոս | wie die App: «Ծանրոցներդ տեղափոխիր այլ հեռախոս» |
| Kennwort / verschlüsselt | գաղտնաբառ / գաղտնագրված | App-Wortlaut; „mindestens 8 Zeichen“ → „առնվազն 8 նիշ“ |
| Datei | ֆայլ | „Datei schicken“ → „ֆայլն ուղարկել“ |
| ersetzen (beim Import) | փոխարինել | „werden ersetzt“ → „փոխարինվում են“ |
| Filter „Abgelaufen“ / nach Lagerort filtern | «Ժամկետանց» զտիչ / զտել ըստ պահման վայրի | Name des Filters aus der App; vor „ըստ“ Artikel „-ն“ („ցանկն ըստ“) |
| mehrere (Lagerorte) / auf einmal | մի քանի (պահման վայր) / միանգամից | nach „մի քանի“ Einzahl; Namen mit Komma trennen → „բաժանիր ստորակետով“ |
| speichern (Knopf) / gespeichert sein | Պահպանել / պահվում է | App-Wortlaut seit 12/2026; Android sagt für den Knopf „Պահել“, das hieße bei „Paket“ aber auch „behalten“ |
| Pakete gesamt (Zähler im Eingang) / Eingang (Kopfzeile) | Ընդամենը / Ընդունում | kurz, weil die langen Formen auf dem Handy abgeschnitten wurden |
| Profilbild (Play Store) | պրոֆիլի նկար | so auch Android |
| KI (in sichtbaren Sätzen) | հավելվածը („die App lernt …“) | die Abkürzung „ԱԲ“ nur in den Überschriften des Trainings-Bereichs |
| Darstellung (Einstellung) | Տեսք | |
| hell / dunkel | բաց / մուգ (թեմա) | |
| Schriftgröße | տառաչափ | „vier Schriftgrößen“ → „տառաչափի չորս տարբերակ“ |
| Blitz(licht) | լուսաթարթիչ | |
| Tutorial | ուղեցույց | |
| Benachrichtigung | ծանուցում | |
| Konto / ohne Konto | հաշիվ / առանց հաշվի | so auch Google („Google հաշիվ“) |
| Abo | բաժանորդագրություն | Abo abschließen → բաժանորդագրվել |
| Testphase | փորձաշրջան | „30 Tage gratis testen“ → «Փորձիր 30 օր անվճար» |
| gratis | անվճար | nur mit Preis im selben Block (Build-Regel) |
| kündigen | չեղարկել (բաժանորդագրությունը) | |
| verlängert sich automatisch | ավտոմատ երկարաձգվում է | so Android auf Armenisch; nicht „ինքնաբերաբար“ (heißt eher „spontan“). 24 Stunden vorher: „ոչ ուշ, քան … 24 ժամ առաջ“ |
| inkl. MwSt. | ներառյալ ԱԱՀ | |
| Store (allgemein) | հավելվածների խանութ | App Store, Google Play bleiben lateinisch |
| App / herunterladen | հավելված / ներբեռնել | |
| Datenschutzerklärung / AGB / Support | գաղտնիության քաղաքականություն / պայմաններ / աջակցություն | |
| Zahlungen & Abos (Google Play) | Վճարումներ և բաժանորդագրություններ | Wortlaut von Google Play (hy), geprüft 12/2026 |
| Abonnements, Abo kündigen (iPhone) | Բաժանորդագրություններ, Չեղարկել բաժանորդագրությունը | iOS hat keine armenische Oberfläche (Apple, 12/2026): Übersetzung, die FAQ sagt das |
| Clip / Tipp / Reel | հոլովակ / խորհուրդ / Ռիլս | |

**Offen für die Gegenleser** (nicht geprüft, bewusst so entschieden): „ծանրոցների կետ“ für Paketshop (Alternative
„ծանրոցների ընդունման կետ“); „Ռիլս“ für Reel;
„Բացել դիտարկիչում“ für „Im Browser öffnen“ (Instagram und TikTok haben keine armenische Oberfläche, der Knopf heißt dort
so, wie das Handy eingestellt ist); „Չեղարկել բաժանորդագրությունը“ als Name des Google-Play-Knopfs (nicht geprüft).
Neu mit App-Version 1.1.0, noch von niemandem gelesen: FAQ `08-umziehen`, die angehängten Sätze in `06-zwei-handys`,
`07-app-loeschen` und im Regal-Eintrag `2026-12-07-zwei-handys`, die drei Regal-Einträge `2026-12-16-mehrere-lagerorte`,
`2026-12-17-lagerort-filter`, `2026-12-18-umziehen`.

## 13. Vietnamesisch (`/vi/`): Sprache, Schrift, Schalter, Glossar

**Sprache.** Standard-Vietnamesisch, wie es in Vietnam geschrieben wird (Tag `vi`, `lang="vi"`), volle Diakritika in
NFC, traditionelle Stellung des Tonzeichens wie in der App (hòa, khỏe, thủy, hủy, xóa – nicht hoà, khoẻ, thuỷ, huỷ,
xoá). Leser: vietnamesischsprachige Inhaber und Aushilfen von Paketshops, Spätis und Kiosken in Deutschland (in Berlin
viele), am Handy bei der Arbeit. Immer **bạn** („của bạn“, „bạn nhập …“); Aufforderungen ohne Pronomen („Nhấn …“,
„Hãy …“), wo „bạn“ schwer wirkt. Nie „quý khách“, „quý vị“, „anh/chị“, „ông/bà“, „các bạn“; freundlich, kurz, kein
Amtston. „Tippen“ auf einen Knopf ist immer „nhấn“, Buchstaben eintippen „nhập“. Der Build lehnt andere Anreden, die
neue Tonzeichen-Stellung und Text außerhalb von NFC ab (`src/integrations/inhalt-pruefung.mjs`), `npm run pruefen`
sucht auf jeder `/vi/`-Seite noch einmal nach Anrede und NFC.

- **Satzzeichen und Zahlen**: lateinisch („.“, „?“, „:“), Anführungszeichen “…”. Preise wie auf Deutsch mit Komma: 1,99 €,
  19,99 €, „1,99 €/tháng“, 24 giờ, 30 ngày.
- **Lateinisch bzw. deutsch bleiben**: Paketshop Manager, Paketshop (so sagen es vietnamesische Ladenbesitzer in
  Deutschland; erklärt als „cửa hàng“), Späti, DHL, Hermes, DPD, GLS, UPS, App Store, Google Play, Play Store, Android,
  iPhone, iPad, iOS, REGURK LIMITED, Impressum, Reel, Adressen. Namen auf den Labels sind lateinisch (Mini-Suche „Mül“).
- **Rechtstexte und Bildschirme**: Rechtstexte gibt es nur auf Deutsch und Englisch; `/vi/` verlinkt die englischen mit
  „(bằng tiếng Anh)“. Die App-Bildschirme sind deutsch und als solche gekennzeichnet („(màn hình bằng tiếng Đức)“).
- **Gegenlesen**: Niemand im Team liest Vietnamesisch. Bis ein Muttersprachler gelesen hat, steht in jeder Datei
  „chưa được người bản ngữ đọc lại“. Offene Fragen an die Gegenleser stehen unter dem Glossar.

**Schrift.** Bricolage Grotesque (SIL OFL 1.1) wie auf Deutsch, aber aus einer eigenen Datei
`bricolage-800-vi.woff2` (19 KB): alle Zeichen von `bricolage-800.woff2` plus Ă ă Đ đ Ĩ ĩ Ũ ũ Ơ ơ Ư ư, der Block
U+1EA0–1EF9 (alle Zeichen mit gestapelten Akzenten wie Ở ẫ ỗ) und ₫, im selben Schnitt (Gewicht 800, optische Größe
96, Breite 84; an den Vorschubbreiten nachgemessen), geschnitten mit `python3 scripts/schrift-vi.py` aus
`@fontsource-variable/bricolage-grotesque` (devDependency; gleiche Quelle → gleiche Bytes). Eine Datei statt einer
Ergänzung: Eine Überschrift steht ganz in Bricolage oder (kommt die Datei zu spät, `font-display: optional`) ganz in der
Systemschrift, nie mit Akzent-Buchstaben aus einer anderen Schrift mitten im Wort. Nur `/vi/` verweist auf sie
(`html[lang='vi']` in `src/styles/global.css`) und lädt sie vor; `/vi/` lädt `bricolage-800.woff2` dafür nicht (erster
Bildschirm rund 2 KB mehr als auf Deutsch). Fließtext bleibt Systemschrift. Gestapelte Akzente reichen bis 1,01 em über
die Grundlinie: Überschriften haben auf `/vi/` mehr Zeilenhöhe (h1 1,14; h2, Kernsatz und „Miễn phí 30 ngày“ 1,12;
h3 1,2), der Hero ist so groß wie auf `/ru/`, die Markierung „bưu“ liegt hinter der Schrift. `npm run pruefen` misst,
dass Überschriften und Knöpfe auf `/vi/` ganz in dieser Schrift stehen, die Zeilenhöhe mindestens 1,1 ist, `/vi/` nur
diese Datei lädt und keine andere Sprache sie lädt.

**Schalter.** `APP.vietnamesischInDerApp` in `src/config/site.ts` (heute `false`; die App-Übersetzung ist fertig und
kommt mit App-Version 1.1.0, Builds 60/20; nach dem Store-Release auf `true`), unabhängig von den beiden anderen,
siehe Abschnitt 0. Text des Hinweises: `appSprachen.hinweis` in `src/i18n/vi.ts`.

**Glossar** (Website und App; ein vietnamesisches Wort je Begriff, wie in `vi.json` / `vi-glossar.md` der App). Namen
von Knöpfen, Bereichen und Filtern der App stehen auf der Seite wörtlich wie dort, in “…”:

| Deutsch | Vietnamesisch | Hinweis |
|---|---|---|
| Paket | bưu kiện | eine Form für 1 und viele („5 bưu kiện“); Markierung im Hero „bưu“ |
| Paketnummer (Nummer der App) | số bưu kiện / số | nicht „mã vận đơn“ (Sendungsnummer des Paketdienstes) |
| Paketdienst | hãng vận chuyển | „Sonstige“ → “Khác” |
| Paketshop | Paketshop | „Die App für deinen Paketshop“ → „Ứng dụng cho Paketshop của bạn“ |
| Laden | cửa hàng | „Store“ allgemein → „cửa hàng ứng dụng“ |
| Späti, Kiosk, Schreibwarenladen | Späti, ki-ốt, cửa hàng văn phòng phẩm | |
| Regal / Fach / Raum hinten / Keller | kệ / ngăn / phòng sau / tầng hầm | „Regal 2 · Fach 1“ → „Kệ 2 · Ngăn 1“ |
| Lagerort | vị trí | Einstellung “Vị trí để hàng”; „Lagerorte anlegen“ → „tạo vị trí“ |
| Lagerfrist | thời hạn giữ hàng | Einstellung “Thời hạn giữ hàng (ngày)” |
| überfällig / Filter „Abgelaufen“ | quá hạn / “Quá hạn” | „rot markiert“ → „được đánh dấu màu đỏ“ |
| Eingang (Annahme) | nhận hàng | Reiter “Nhận hàng”; „beim Eingang“ → „khi nhận hàng“ |
| Abholung (durch den Kunden) | (khách) lấy hàng | nicht „nhận“, das ist die Annahme im Laden |
| als abgeholt markieren | đánh dấu đã lấy | Knopf “Đánh dấu đã lấy” |
| Label scannen / Scanner | quét nhãn / máy quét | Kamera → máy ảnh |
| (Buchstaben) tippen / auf Knopf tippen | nhập / nhấn | „nhập“ allein nur fürs Eintippen (Name, Kennwort) |
| eintippen (statt scannen) / manuell | nhập … bằng tay | nie „nhập tay“ oder „thủ công“; App-Knopf “Nhập bằng tay” |
| (Paket) erfassen / falsch erfasst | thêm (bưu kiện) / bị ghi sai | nicht „nhập“, nie „nhập hàng“ (Ware einkaufen); „Falsch erfasst?“ → „Ghi sai?“ wie App-FAQ |
| Funktion (der App) | tính năng | nicht „chức năng“ („Alle Funktionen“ → „Đủ mọi tính năng“) |
| nicht / noch nicht | không / chưa | „chưa“ nur, wo Deutsch „noch nicht“ meint; „Keine 7 Cent“ → „Chưa đến 7 cent“ (= weniger als) |
| Vorname / Nachname | tên / họ | „Vor- oder Nachname“ → „tên hoặc họ“ |
| Kunde | khách | nie „quý khách“ |
| Aushilfe | người làm thêm | unsicher, siehe unten |
| Tresen | quầy | |
| Suche (Reiter) | “Tìm kiếm” | Reiter heißen „mục“ |
| Liste „Alle Pakete“ | “Tất cả bưu kiện” | Filter → bộ lọc |
| Einstellungen / Darstellung / Schriftgröße | Cài đặt / “Giao diện” / cỡ chữ | hell / dunkel → sáng / tối |
| Handy wechseln (Bereich) | “Đổi điện thoại” | nicht „chuyển dữ liệu“ |
| Pakete exportieren / importieren | “Xuất bưu kiện” / “Nhập từ tệp” | Knöpfe der App; im Text „xuất bưu kiện ra tệp“ / „nhập từ tệp“, nie „nhập“ allein |
| Kennwort / Datei / verschlüsselt | mật khẩu / tệp / được mã hóa | „mindestens 8 Zeichen“ → „ít nhất 8 ký tự“ |
| Texterkennung / Erkennung korrigieren | nhận dạng chữ / sửa một lần nhận dạng | |
| Blitz(licht) | đèn flash | |
| Tutorial / Benachrichtigung | hướng dẫn / thông báo | |
| Konto / ohne Konto | tài khoản / không cần tài khoản | „keine Anmeldung“ → „không phải tạo tài khoản“ (nicht „đăng ký“, das ist das Abo) |
| Abo / ein Abo abschließen | gói đăng ký / chọn gói đăng ký | iPhone-Schritte mit den iOS-Menünamen wie App-FAQ `a13_ios`: “Đăng ký”, “Hủy đăng ký”. Google Play sagt „gói thuê bao“: in den Play-Schritten Googles Menünamen “Thanh toán và gói thuê bao”, “Gói thuê bao”, “Hủy gói thuê bao” |
| 2 Monate gratis (Jahresabo) | Tiết kiệm 2 tháng | falls die Ersparnis je auf der Seite steht; nicht „Miễn phí 2 tháng“ (klingt nach zweitem Test) |
| 30 Tage gratis testen / Testphase | Dùng thử miễn phí 30 ngày / thời gian dùng thử | Knopf wörtlich wie in der App |
| gratis | miễn phí | nur mit Preis im selben Block (Build-Regel) |
| kündigen | hủy | „spätestens 24 Stunden vorher“ → „chậm nhất 24 giờ trước“ |
| verlängert sich automatisch | tự động gia hạn | |
| inkl. MwSt. | đã bao gồm VAT | |
| App / herunterladen | ứng dụng / tải | |
| Datenschutzerklärung / AGB / Support | chính sách quyền riêng tư / điều khoản / hỗ trợ | |
| Clip / Tipp / Kurz gefragt / Neu in der App | Video / Mẹo / Hỏi nhanh / Mới trong ứng dụng | Clips im Text „video ngắn“ |
| Internet | mạng / kết nối | „brauchen keine Verbindung“ → „không cần kết nối“; nie „không cần mạng/internet“ (Build-Regel wie „ohne Internet“) |

**Offen für die Gegenleser** (nicht geprüft, bewusst so entschieden): „người làm thêm“ für Aushilfe (Alternative
„người phụ việc“); “Mở trong trình duyệt” als Name des Instagram-/TikTok-Knopfs „Im Browser öffnen“; „Đăng ký“ und
„Hủy đăng ký“ als iPhone-Menünamen (wie App-FAQ `a13_ios`, nicht am Gerät geprüft); „ki-ốt“; „bút dạ“ für Marker;
Hero „Nhập vài chữ cái. Thấy ngay bưu kiện.“; „Số quay vòng“ für „Nummern kommen wieder“; „Tự học“ für die Kachel
„Lernt mit“ (vorher „Biết học hỏi“, klang nach Charakterzug eines Menschen); „Hàng người chờ“ für „Die Schlange“
(Alternative „Hàng chờ“ oder „Xếp hàng“; bewusst nicht geändert, weil Reel-Überschrift und Vorschaubild daran hängen);
„Ghi sai?“ für „Falsch erfasst?“. Zweite Lesung (blinde Rückübersetzung ins Deutsche und Abgleich mit der App,
kein Muttersprachler) am 17.12.2026: Bedeutung, Preise und Bedingungen stimmen; angeglichen wurden „nhập từ tệp“,
„bằng tay“, „tính năng“, „ghi sai“, „chọn gói đăng ký“ und die iPhone-Menünamen.

## 14. Kontaktformular (`/kontakt/` und Slide 10): Schalter, Vorschau, Worker, Secrets

**Stand: an** (seit 17.12.2026). Der Anwalt hat den Datenschutztext freigegeben (Entwurf:
`Konzepte/datenschutz-kontaktformular-entwurf.md`); er steht als Abschnitt 14 in `src/recht/de|en/privacy.html`
(Folgeänderungen in 2, 5, 6, 7 und 10, siehe `src/recht/LIESMICH.md`). Für den Live-Betrieb brauchen beide Secrets
am Live-Worker (unten); ohne sie antwortet `/api/kontakt` mit 503 und das Formular meldet einen Fehler mit der Adresse.

**Schalter.** `KONTAKT.aktiv` in `src/config/site.ts`, im Code `true`. Aus (`false`) heißt: keine Seite `/kontakt/`,
keine Slide 10, kein Link darauf (Footer, Support-Seiten), das Turnstile-Script steht auf keiner Seite. Ein Build mit
`KONTAKT_VORSCHAU=1` schaltet es auch bei `false` ein (für die Vorschau-Worker). `npm run pruefen` liest die Stellung
aus `site.ts`.

**Was an ist:** `/kontakt/` in allen sieben Sprachen (Story-Design, `noindex`, nicht in der Sitemap) zum direkten
Verlinken, dasselbe Formular als **Slide 10 „Schreib uns“** am Ende der Startseite und der Reel-Landepfade (Flieder,
nach dem Schluss-CTA, vor dem Steckbrief, Anker `#kontakt`, Story-Leiste: 12 Segmente für 12 Slides), Link „Kontakt“
im Footer jeder Seite, Kasten „Lieber gleich hier schreiben?“ unter dem Text der Support-Seiten (außerhalb des
Rechtstexts). Texte: Block `kontakt` in `src/i18n/<sprache>.ts` (per du, auf Deutsch keine Gedankenstriche). Formular:
`src/components/KontaktFormular.astro` (Präfix der ids als `kennung`: `k` auf `/kontakt/`, `ks` in der Slide; jedes
Formular einer Seite hat eigenen Zustand), Seite: `KontaktSeite.astro`, Slide: `KontaktAbschnitt.astro`. Ohne
JavaScript stehen statt des Formulars nur `support@` und `hallo@`; lädt Turnstile nicht, kommen die Adressen dazu.
Turnstile (Script von `challenges.cloudflare.com`) lädt erst beim ersten Klick oder Fokus im Formular, nie beim Öffnen
oder Scrollen der Seite (Abschnitt 8: sonst kein Fremd-Request); der Code dafür steht nur auf Seiten mit Formular.

**Worker.** `worker/index.ts` (Einstieg; nur der Standard-Export, jeder weitere Export gälte der Workers-Laufzeit als
eigener Einstiegspunkt) mit der Logik in `worker/kontakt.ts` läuft neben den statischen Dateien;
`assets.run_worker_first: ["/api/*"]` schickt nur `/api/*` dorthin, jede andere Anfrage bleibt eine kostenlose
Asset-Anfrage. `POST /api/kontakt` (JSON oder
form-encoded): Herkunft (Origin = eigene Seite), Größe (16 KB), Honigtopf `website` (gefüllt → „ok“, aber kein
Versand), Felder (Name ≤ 100, E-Mail Pflicht, Nachricht 10 bis 3000 Zeichen), Turnstile bei Cloudflare (`success`,
`hostname` in `ERLAUBTE_HOSTS`, `action` = `kontakt`), dann Resend an `support@paketshopmanager.app` mit Reply-To des
Absenders, Betreff „Kontaktformular: <erste 60 Zeichen>“, nur Text. Antworten als JSON mit `fehler`-Code (400, 403,
405, 413, 415, 429, 502, 503). Nichts wird gespeichert, geloggt werden nur Fehlercodes, keine Antwort an den Absender.
Ohne die beiden Secrets antwortet der Endpunkt mit 503 (so bleibt er auf dem Live-Worker aus). Ein Ratenlimit je IP
nutzt der Worker, wenn die Bindung `KONTAKT_LIMIT` existiert; sie ist nicht eingeschaltet, weil die Cloudflare-Doku
nicht sagt, ob es sie im Workers-Free-Plan gibt (Beispiel auskommentiert in `wrangler.vorschau.jsonc`).
Neuer Hostname fürs Widget (z. B. `www.`): im Turnstile-Dashboard eintragen und in `ERLAUBTE_HOSTS` ergänzen.

**Secrets** (nie ins Repo, nie in `.env` dieses Ordners): `RESEND_API_KEY` (Resend, Sending access für
paketshopmanager.app) und `TURNSTILE_SECRET_KEY` (Turnstile-Widget, Secret key). Der Site-Key ist öffentlich und steht
in `KONTAKT.turnstileSiteKey`.

**Vorschau veröffentlichen** (Worker `paketshopmanager-vorschau`; für `paketshopmanager-vorschau-110` an alle drei
`wrangler`-Befehle `--name paketshopmanager-vorschau-110` hängen und dessen `SITE_URL` nehmen):

```bash
KONTAKT_VORSCHAU=1 SITE_URL=https://paketshopmanager-vorschau.regurk.workers.dev BASE_PATH=/ npm run build
npx wrangler secret put RESEND_API_KEY -c wrangler.vorschau.jsonc          # einmal je Worker, fragt nach dem Wert
npx wrangler secret put TURNSTILE_SECRET_KEY -c wrangler.vorschau.jsonc    # einmal je Worker
npx wrangler deploy -c wrangler.vorschau.jsonc
```

`wrangler.vorschau.jsonc` verlangt beide Secrets (`secrets.required`): Fehlen sie, bricht `wrangler deploy` ab.
`wrangler.jsonc` (Live) verlangt sie absichtlich nicht, damit `npm run deploy` auch mit ausgeschaltetem Formular geht.

**Prüfen.** `npm run pruefen` prüft die Stellung aus `site.ts`: an (heute) Formular, Slide 10 in jeder Sprache
(Stelle, Story-Leiste, eindeutige ids, Turnstile erst bei Benutzung, axe, 360 px, `/ar/`), aus kein `/kontakt/`, keine
Slide, keine Links, kein Turnstile. Steht der Schalter auf `false`, die Vorschau mit derselben Variable bauen und prüfen:

```bash
KONTAKT_VORSCHAU=1 SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npm run build
SITE_URL=https://regurk918.github.io BASE_PATH=/paketshopmanager-site npx astro preview --port 4321 --host 127.0.0.1
KONTAKT_VORSCHAU=1 npm run pruefen      # Turnstile und /api/kontakt als Attrappen: Labels, Fehler, Erfolg, Fokus, axe, 360 px
npm run test:worker                     # Worker: Felder, Honigtopf, Herkunft, Turnstile, Resend-Anfrage (ohne Netz)
npm run check:worker                    # Typprüfung des Workers
```

**Lokal testen mit `wrangler dev`** (echtes Formular, nichts geht raus): Turnstile mit den offiziellen Test-Keys
(Site-Key `1x00000000000000000000AA` besteht immer, `2x00000000000000000000AB` scheitert; Secret
`1x0000000000000000000000000000000AA` besteht, `2x0000000000000000000000000000000AA` scheitert; mit Test-Secret meldet
Cloudflare den Host `example.com`, den der Worker nur dann akzeptiert) und die Resend-Attrappe statt Resend.
`RESEND_API_URL` gilt nur für `localhost`/`127.0.0.1`. Braucht Internet (Turnstile-Script und siteverify).

```bash
KONTAKT_VORSCHAU=1 TURNSTILE_SITE_KEY=1x00000000000000000000AA BASE_PATH=/ npm run build
npm run resend-attrappe &               # http://127.0.0.1:8789/emails, legt Mails in .tmp/resend-attrappe/ ab
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA RESEND_API_KEY=re_attrappe \
  npx wrangler dev -c wrangler.vorschau.jsonc --port 8787 --var RESEND_API_URL:http://127.0.0.1:8789/emails
# dann http://localhost:8787/kontakt/ öffnen und absenden
```
