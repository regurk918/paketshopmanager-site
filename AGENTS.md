# Rezepte für die Pflege (Menschen und Agenten)

Grundregel: **Ein Element = eine Datei (bzw. ein Ordner).** Der Build prüft jede Datei und bricht mit einer deutschen
Meldung ab, wenn etwas fehlt oder gegen die Regeln verstößt. Danach `npm run build`, bei Grün committen. Veröffentlicht
wird nur mit `npm run deploy` (Cloudflare); ein Push auf `main` aktualisiert lediglich die GitHub-Pages-Vorschau.

Was der Build ablehnt (Schema in `src/content.config.ts`, Leitplanken in `src/integrations/inhalt-pruefung.mjs`):
fehlende Pflichtfelder (`alt`, `transcript`, `poster`, `duration_s` bei Video), Titel über 60 Zeichen, Tipps über 280 Zeichen,
ungültiges Datum, `ct` über 30 Zeichen, Videos über 1,5 MB (Erklärvideo 2 MB), Bilder über 250 KB,
verbotene Wörter in allen sechs Sprachen (Bewertungen/ratings/değerlendirme/تقييم/рейтинг/գնահատական, Kundenstimmen,
Nutzerzahlen, „DSGVO-konform“/GDPR-compliant/KVKK uyumlu, Auszeichnungen, „offline“/„ohne Internet“/çevrimdışı/بدون إنترنت/
без интернета/առանց ինտերնետի), Sterne, „gratis/kostenlos/free/ücretsiz/مجانًا/бесплатно/անվճար“ ohne Preis in derselben
Datei, Übersetzungen ohne deutsche Quelle, Paketdienst-Farben in SVGs; auf Armenisch zusätzlich lateinisches „?“/„!“,
höfliche Anrede (դուք/Ձեր/ձեզ/եք) und klassische oder westarmenische Schreibung (Abschnitt 12). Dieselben Wort-Regeln
gelten für die Oberflächentexte in `src/i18n/`.

## 0. Sprachen: so ist es aufgebaut

Sechs Sprachen: Deutsch (Quelle, an der Wurzel `/`), Englisch `/en/`, Türkisch `/tr/`, Arabisch `/ar/` (rechts nach links),
Russisch `/ru/`, Armenisch `/hy/`, jeweils mit denselben Unterpfaden (`/tr/schlange/`, `/hy/regal/2/` …).

**Zwei Schalter in `src/config/site.ts`: `APP.russischInDerApp` und `APP.armenischInDerApp`.** Seit App-Version 1.1.0
spricht die App beide Sprachen (1.0.2 konnte Deutsch, Englisch, Türkisch, Arabisch); **beide Schalter stehen auf `true`**.
Dann steht jede der sechs Sprachen in jeder Sprachliste der App, in allen sechs Seitensprachen (Hero, Kachel „6 Sprachen“,
Steckbrief, FAQ „Sprachen“, Regal-Tipp „Sprache“, JSON-LD `inLanguage`), und keine Seite zeigt einen Hinweis. Die
Schalter sind unabhängig voneinander. Steht einer auf `false` (nur für eine App-Version ohne diese Sprache), zeigen die
Seiten dieser Sprache vor dem ersten Download-Knopf, beim Schluss-CTA und auf `/<sprache>/qr/` den Hinweis „… kommt bald,
bis dahin gibt es die App auf …“ (`/ru/`: „Русский язык в приложении скоро появится …“, `/hy/`: „Հավելվածի հայերեն
տարբերակը շուտով կլինի …“), und die Sprache fehlt in allen Sprachlisten der App (auch im Hinweis der jeweils anderen
Sprache). **Nach jeder Änderung eines Schalters: bauen, `npm run pruefen`.** Die Listen baut
`src/i18n/app-sprachen.ts` aus Bausteinen unter `appSprachen` in `src/i18n/<sprache>.ts` (`namen`, `namenSatz` für
gebeugte Formen wie russisch „на немецком“, `verbinden`, `anzahl`, `hinweis` mit `{satz}`); Reihenfolge immer
de, en, tr, ar, ru, hy. In Markdown stehen dafür die Platzhalter `{{sprachen-satz}}` und `{{sprachen-oder}}`.
`npm run pruefen` liest die Stellung aus `site.ts` und prüft alle vier Stellungen gleich gründlich: die eingestellte am
Build hinter `astro preview`, die drei anderen je in einem eigenen Build in `.tmp/schalter-an/`.

- **Oberflächentexte** (Knöpfe, Slides, Meta-Titel, Plan B, Leiste …): `src/i18n/de.ts` ist die Quelle, `en.ts`, `tr.ts`, `ar.ts`,
  `ru.ts`, `hy.ts` haben genau dieselbe Form – fehlt ein Schlüssel, meldet `npm run check` einen Fehler.
- **Inhalte** (Regal, FAQ, Reel-Texte): ein Ordner pro Sprache, Deutsch ist die Quelle (siehe Rezept 1). Fehlt eine
  Übersetzung, fehlt das Element in dieser Sprache – es erscheint nie deutscher Text auf einer fremden Seite.
- **Gegenlesen**: Jede Übersetzung hat `gegengelesen_von`. Steht dort der Standardwert („not yet proofread …“, „henüz …“,
  „لم يراجعها …“, „ещё не вычитано …“, „դեռ չի ստուգվել …“), ist sie noch nicht von einem Muttersprachler gelesen. Das blockiert nichts; der Build zählt es nur
  („Noch nicht von Muttersprachlern gegengelesen …“). Nach dem Gegenlesen den Namen eintragen.
- **Ton**: kurz, einfach, per du (Türkisch „sen“, Russisch „ты“, Armenisch „դու“). Begriffe wie in der App
  (App-Version 1.1.0: `paketshop-app-sdk58/i18n/locales/*.json`, sechs Sprachen): Englisch „package“, Türkisch
  Raf/Bölme/kargo firması/„Alındı olarak işaretle“, Arabisch طرد/شركة الشحن/رف/مقصورة. Namen von Bereichen, Knöpfen und
  Filtern der App („Handy wechseln“, „Pakete exportieren“, Filter „Abgelaufen“ …) in jeder Sprache wörtlich aus der
  App übernehmen, nie neu übersetzen. Das Glossar in Abschnitt 12 hält die armenischen Begriffe von Seite und App gleich.
  Preise und Testbedingungen exakt wie auf Deutsch (1,99 € / 19,99 €, 30 Tage, Kündigung 24 Stunden vorher).
- **Automatische Sprachwahl**: Wer eine deutsche Seite ohne eigene Wahl öffnet und unter seinen Browsersprachen als erste
  der sechs angebotenen Englisch, Türkisch, Arabisch, Russisch oder Armenisch hat (`navigator.languages` der Reihe nach;
  `fr, en` → Englisch, `fr, de, en` → Deutsch, `hy-AM` → Armenisch), landet vor dem ersten Bild auf derselben Seite in seiner
  Sprache (Parameter und Anker bleiben). Eine Wahl im Sprachumschalter gewinnt immer und wird gemerkt (`localStorage`
  „psm-sprache“, sonst nichts). Seiten unter `/en|tr|ar|ru|hy/` leiten nie um; Crawler, Seiten ohne JavaScript, die
  QR-Weiche und die Rechtstexte auch nicht. Logik in einer Funktion: `sprachZiel()` in `src/i18n/sprachwahl.ts` (für eine
  spätere Edge-Funktion mit `acceptLanguage()` aus derselben Datei); ihre Sprachliste steht dort noch einmal (eingebettetes
  ES2015), `npm run pruefen` vergleicht sie mit `SPRACHEN` in `src/i18n/sprachen.ts`.

## 1. Neuen Tipp oder neue Frage ins Regal legen (in sechs Sprachen)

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
`reihenfolge`), Übersetzungen `src/content/fragen/<en|tr|ar|ru|hy>/<nn>-<name>.md` (nur `frage` und Antwort).
`<nn>` ist gleich `reihenfolge` (ganze Zahl). Neue Frage zwischen zwei bestehenden: die Dateien dahinter in allen sechs
Ordnern um eins hochzählen (`git mv`) und ihre `reihenfolge` mit. Die Kennung der Frage (`data-faq`, Anker
`#frage-<nn>-<name>`) ändert sich dabei; `npm run pruefen` sucht die Kontakt-Frage unter `15-kontakt`. Heute 15 Fragen.

`type: neu` erscheint mit dem Etikett „Neu in der App“; der Titel wiederholt „Neu“ deshalb nicht, Text wie ein Tipp höchstens 280
Zeichen (der Build prüft die Länge nur bei `tipp`), nur Fakten, die in der veröffentlichten App-Version stimmen.

Nach jedem 3. Element setzt der Build eine CTA-Karte. 6 Plätze stehen auf der Startseite, der Rest auf `/regal/2/` usw.
Heute 19 Elemente und 6 CTA-Karten, also 25 Plätze: Startseite und `/regal/2/` bis `/regal/5/` (dort steht nur noch
ein Platz). Der Feed lädt zweimal von selbst nach, danach lädt jeder Tipp auf „Mehr aus dem Regal“ einen Teil.
Nur Fakten über die App, die belegt sind (Konzept, App-Texte). Keine erfundenen Zahlen, Stimmen oder Bewertungen.

## 2. Reel einbauen (Landepfad + Regal)

Die drei Landepfade gibt es schon (`src/content/reels/de/schlange|paketberg|preis/index.md`), noch ohne Video.
Ihre Texte in den anderen Sprachen stehen in `src/content/reels/<en|tr|ar|ru|hy>/<pfad>.md` (`title`, `h1`, optional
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
sonst zerreißt die verbundene Schrift), `subline`, `ct` (≤ 30 Zeichen), `utm_campaign`; dazu die fünf Textdateien
`src/content/reels/<en|tr|ar|ru|hy>/<pfad>.md`. Danach `npm run og` für die Vorschaubilder aller Sprachen. Reservierte Namen:
regal, qr, 404, tr, ar, en, ru, hy, de, og, datenschutz, agb, support, impressum, privacy, terms.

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

Dieselben Links funktionieren mit `/en/`, `/tr/`, `/ar/`, `/ru/`, `/hy/` davor; die Kennung bleibt gleich. Google Play bekommt zusätzlich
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
`public/og/<en|tr|ar|ru|hy>/` (1200 × 630, Story-Design mit der Überschrift der Seite, Arabisch gespiegelt, und echtem Such-Bildschirm) sowie die Icons `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`,
`icon-512.png` aus `public/favicon.svg`. Braucht Chrome lokal.

## 10. Gestaltung ändern

Alles steht in `src/styles/global.css` („Story“, Tabelle der Slides im README). Eine Slide bekommt ihre Farbe über eine
Klasse am `<section>` (`slide slide-violett|teal|flieder|dunkel|weiss`), nicht über ihre Position. Neue Farben nur mit
geprüftem Kontrast (AA): `npm run pruefen` misst mit axe-core alle Seiten und die Fokusrahmen nach.
Nie Weiß auf Teal `#14B8A6`; keine Paketdienst-Farben (Gelb/Rot, Rot, Braun/Gold, Hellblau, Dunkelblau/Gelb).

## 11. Rechtstexte (Impressum, Datenschutz, AGB, Support)

Die Rechtstexte sind Seiten dieser Website: `/impressum/` (eine zweisprachige Seite), `/datenschutz/`, `/agb/`,
`/support/` und `/en/privacy/`, `/en/terms/`, `/en/support/`. Türkische, arabische, russische und armenische Seiten
verlinken die englischen Fassungen (im Text mit „(in English)“ in ihrer Sprache) und sagen im Footer, dass es die Texte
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
| Vor- oder Nachname | անուն կամ ազգանուն | „3 Buchstaben vom Namen“ → „անվան կամ ազգանվան 3 տառ“ |
| (3 Buchstaben) tippen, eintippen | մուտքագրել | auf einen Knopf tippen → սեղմել |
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
