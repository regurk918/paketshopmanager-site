// Mood-Vorschauen für den Vergleich (/mood/). Pro Mood: Ordner src/moods/<name>/ + Seite src/pages/mood/<n>/.
// Zum Entfernen eines Moods: beide löschen und den Eintrag hier streichen. Siehe LIESMICH.md.

export const MOODS = [
  {
    n: 1,
    name: 'Nachtschicht',
    zeile: 'Dunkel im Markengrün, Leuchtschrift und die Aufrufanzeige vom Tresen, die beim Tippen auf die gesuchte Nummer springt.',
    farben: ['#05211e', '#0a2f2b', '#2dd4bf', '#14b8a6', '#e8fffb'],
  },
  {
    n: 2,
    name: 'Story',
    zeile: 'Die Seite als Story wie auf Instagram: farbige Slides in Violett und Pink, die Mini-Suche als Frage-Sticker.',
    farben: ['#5b2be0', '#ff7eb6', '#ede7ff', '#1b1036', '#2dd4bf'],
  },
  {
    n: 3,
    name: 'Schaufenster',
    zeile: 'Das Kiosk-Fenster: Plakatschrift, Preis-Stern, Preisschilder an der Schnur, Orange und Limette mit harten Kanten.',
    farben: ['#ff5f1f', '#c8f25a', '#000000', '#ffffff', '#0f766e'],
  },
] as const;
