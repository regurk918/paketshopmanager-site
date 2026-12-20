# Rechtstexte (Impressum, Datenschutz, AGB, Support)

Diese Dateien sind die Rechtstexte der Seite, übernommen am 13.12.2026 unverändert aus dem
Repository `psm-legal` (Stand: Commit f850348, bis dahin veröffentlicht unter psm.regurk.ie).
Sie sind ab jetzt die einzige Quelle: Änderungen am Wortlaut nur hier und nur nach Freigabe.

Änderungen seit der Übernahme (jeweils vom Owner freigegeben):

- 13.12.2026, nur `de/support.html` und `en/support.html`: neue Kontaktadresse
  support@paketshopmanager.app; Antworten zu Internet, lokalem Lernen (wie Datenschutzerklärung 3.2),
  Kündigungsweg (Menünamen wie Apple und Google sie heute zeigen), Kündigungsfrist der Testphase
  (24 Stunden wie AGB 3.3) und Korrektur vor dem Speichern angeglichen.
- 13.12.2026, `impressum.html`, `de|en/privacy.html`, `de|en/terms.html`: nur die Kontaktadresse
  (Text und `mailto:`-Links), sonst unverändert (Anwalt). Zuerst psm@regurk.ie → support@paketshopmanager.app,
  dann nach Entscheidung des Owners → hallo@paketshopmanager.app (allgemeiner Kontakt).
- 17.12.2026, `de/privacy.html` und `en/privacy.html`: neuer Abschnitt 14 „Website paketshopmanager.app“
  (Kontaktformular, Cloudflare Turnstile) und die Folgeänderungen in den Abschnitten 2, 5, 6, 7 und 10, Stand
  17. Dezember 2026. Wortlaut vom Anwalt freigegeben (Entwurf `Konzepte/datenschutz-kontaktformular-entwurf.md`,
  Teile B, D und E); die offenen Stellen des Entwurfs sind mit den geprüften Angaben gefüllt (Resend: Plus Five Five,
  Inc., Versand aus der EU-Region Irland, Standardvertragsklauseln Modul 2, 30 Tage; Cloudflare: Anschrift,
  EU-U.S. Data Privacy Framework).
- ENTWURF, noch nicht freigegeben (Stand 20.12.2026), `de/privacy.html` und `en/privacy.html`: neuer Abschnitt 15
  „Reichweitenmessung (PostHog)“ mit dem Knopf zum Widerspruch und die Folgeänderungen in den Abschnitten 2, 5, 6, 7
  und 10. Vor der Veröffentlichung freigeben lassen und diesen Punkt anpassen. Der Text setzt voraus: PostHog Cloud EU
  im Free-Tarif (Speicherdauer dort fest ein Jahr, in bezahlten Tarifen zwei), unterschriebener Auftragsverarbeitungs-
  vertrag (PostHog: Settings → Legal), „Cookieless tracking“ im Projekt an.

Welche Adresse wohin gehört: hallo@paketshopmanager.app für jeden allgemeinen Kontakt (Impressum, Datenschutz,
AGB), support@paketshopmanager.app nur für technische Hilfe (Support-Seiten: Kontaktkasten und „Ein Bug? Eine
Idee?“). Dieselbe Aufteilung steht in `src/config/site.ts` (`APP.kontakt`, `APP.support`).

| Datei | Seite |
| --- | --- |
| `impressum.html` | `/impressum/` (eine zweisprachige Seite für alle Sprachen) |
| `de/privacy.html`, `de/terms.html`, `de/support.html` | `/datenschutz/`, `/agb/`, `/support/` |
| `en/privacy.html`, `en/terms.html`, `en/support.html` | `/en/privacy/`, `/en/terms/`, `/en/support/` |

Beim Bauen nimmt `src/lib/recht.ts` den Inhalt zwischen `<div class="container">` und
`<div class="footer">` und setzt ihn in das Seitendesign. Dabei ändert sich kein sichtbares Wort,
nur Technik: Links auf die alten Dateinamen werden zu den neuen Adressen, externe Links bekommen
`rel="noopener"`, ein Inline-Stil wird zur Klasse `klein`. Kopf, Sprachumschalter und Fußzeile der
alten Dateien werden nicht übernommen (die Seite hat eigene).

`npm run pruefen` vergleicht den sichtbaren Text jeder gebauten Seite mit diesen Dateien und
schlägt bei jeder Abweichung fehl.

Was zu tun ist, wenn sich ein Text ändert: die Datei hier bearbeiten (Format wie bisher), bauen,
`npm run pruefen`. Neue Inline-Stile (`style="…"`) bricht der Build ab – stattdessen eine Klasse
nehmen und in `src/styles/global.css` unter „Rechtstexte“ gestalten.
