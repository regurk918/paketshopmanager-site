# Mood-Vorschauen (Gestaltungsvarianten)

Drei Gestaltungen derselben Startseite zum Vergleichen, Stand 13.12.2026:

| Pfad | Mood | Ordner |
|---|---|---|
| `/mood/1/` | Nachtschicht (dunkel, Markengrün, Aufrufanzeige) | `src/moods/nacht/` |
| `/mood/2/` | Story (Slides in Violett/Pink, Frage-Sticker) | `src/moods/story/` |
| `/mood/3/` | Schaufenster (Plakat, Preis-Stern, Preisschilder) | `src/moods/schaufenster/` |
| `/mood/` | Übersicht mit Links, auch auf das aktuelle Design `/` | `src/pages/mood/index.astro` |

Alle Mood-Seiten tragen `noindex`, stehen nicht in der Sitemap und sind von nirgends verlinkt außer von `/mood/`.
Inhalt, Preise, Rechtslinks, Store-Logik und Tracking kommen aus denselben Komponenten wie `/`.

## Wie ein Mood gebaut ist

- **Seite** `src/pages/mood/<n>/index.astro`: rendert `Startseite` mit `mood={…}` und einem eigenen Hero im Slot `hero`.
- **Hero** `src/moods/<name>/Hero….astro`: eigene Komposition aus den gemeinsamen Teilen `HeroText` und `RegalDemo`.
- **CSS** `src/moods/<name>/<name>.css`: jede Regel beginnt mit `[data-mood='<n>']`. Astro bündelt diese CSS **vor**
  `global.css`, deshalb muss jede Regel spezifischer sein als die globale. Nach dem Bearbeiten:
  `python3 scripts/mood-praefix.py src/moods/<name>/<name>.css <n>` setzt fehlende Präfixe.
- **Schrift**: eine selbst gehostete Untermenge pro Mood im Mood-Ordner (Lizenzen liegen daneben).

## Einen Mood entfernen

1. Ordner `src/moods/<name>/` löschen.
2. Ordner `src/pages/mood/<n>/` löschen.
3. Eintrag in `src/moods/moods.ts` streichen.
4. Ungenutzte Schrift-Pakete aus `devDependencies` entfernen (`@fontsource-variable/unbounded` + `dseg` für Nachtschicht,
   `@fontsource-variable/bricolage-grotesque` für Story, `@fontsource/anton` für Schaufenster) – sie dienen nur zum
   Erzeugen der Untermengen.

Alle Moods entfernen: zusätzlich `src/moods/`, `src/pages/mood/`, `scripts/mood-praefix.py` löschen und `'mood'` aus
`RESERVIERTE_PFADE` in `src/config/site.ts` streichen. Die allgemeinen Haken bleiben harmlos stehen und können bleiben:
`mood`/`themeColor`/`farbschema`/`schrift` in `Basis.astro`, Slot `hero` und Prop `mood` in `Startseite.astro`,
Slots `vor`/`nach` und Prop `regal` in `RegalDemo.astro`, das Ereignis `psm:treffer` in `src/scripts/main.ts`.

## Einen Mood zum Hauptdesign machen

Sinnvoll ist, den Mood dann nicht als Aufsatz zu lassen, sondern seine Regeln in `src/styles/global.css` zu überführen
(ohne `[data-mood]`-Präfix), den Mood-Hero zum `Hero.astro` zu machen, die Schrift in `src/assets/fonts/` zu verschieben,
OG-Bilder neu zu erzeugen (`npm run og`, Vorlage anpassen) und danach `npm run pruefen` laufen zu lassen.
