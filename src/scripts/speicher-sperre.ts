// Muss in auswertung.ts der erste Import sein: sperrt localStorage und sessionStorage zum Schreiben, während
// posthog-js ausgewertet wird. Auch mit cookieless_mode: 'always' legt es dabei sonst kurz einen Probe-Eintrag an
// (__mplssupport__) und löscht ihn wieder; die Datenschutzerklärung sagt aber, dass nichts gespeichert wird.
// Mit der Sperre hält posthog-js den Speicher für nicht verfügbar und arbeitet nur im Arbeitsspeicher.
// Die Auswertung der Module ist ein einziger synchroner Schritt, dazwischen läuft kein anderes Script; der Microtask
// danach gibt das Schreiben wieder frei, auch wenn posthog-js einen Fehler wirft.
// npm run pruefen zählt jeden Schreibzugriff (Abschnitt 7g) und merkt, wenn eine neue Version das anders macht.
const schreiben = Storage.prototype.setItem;
Storage.prototype.setItem = () => {};
queueMicrotask(() => {
  Storage.prototype.setItem = schreiben;
});
export {};
