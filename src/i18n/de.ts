// Alle Texte der Oberfläche auf Deutsch – die Ausgangssprache. en.ts, tr.ts, ar.ts, ru.ts, hy.ts und vi.ts müssen
// genau dieselbe Form haben (TypeScript prüft das). Platzhalter in geschweiften Klammern: {q}, {n}, {titel} …
// „gegengelesen_von“ ist nur ein Status für die Pflege und wird nie angezeigt.

export const de = {
  gegengelesen_von: 'Ausgangstext',
  meta: {
    title: 'Paketshop Manager – Pakete per Nummer finden',
    description:
      'Die App für deinen Paketshop: Jedes Paket bekommt eine Nummer, bei der Abholung reichen ein paar Buchstaben. 30 Tage gratis, danach 1,99 €/Monat.',
    ogTitle: 'Buchstaben tippen. Paket gefunden.',
    ogDescription:
      'Paketshop Manager gibt jedem Paket eine Nummer. 30 Tage gratis, danach 1,99 € im Monat. Für iPhone und Android.',
    ogBildAlt: 'Paketshop Manager: „{titel}“ auf Violett, daneben ein Handy mit dem Such-Bildschirm der App.',
    titelMuster: '{h1} – Paketshop Manager',
    ogPreis: '<b>30 Tage gratis</b>, danach 1,99 €/Monat',
  },
  kopf: {
    sprung: 'Zum Download',
    sprungInhalt: 'Zum Inhalt',
    impressum: 'Impressum',
    appLaden: 'App laden',
    sprache: 'Sprache',
    spracheWaehlen: 'Sprache wählen, jetzt Deutsch',
    andereSprachen: 'Andere Sprachen',
  },
  cta: {
    knopf: '30 Tage gratis testen',
    imAppStore: 'im App Store',
    beiGooglePlay: 'bei Google Play',
    preiszeileLang:
      'Danach 1,99 € im Monat oder 19,99 € im Jahr, inkl. MwSt. Zum Start schließt du das Abo im Store ab. Kündigst du bis 24 Stunden vor Ende der Testphase, zahlst du nichts.',
    preiszeileKurz: 'danach 1,99 €/Monat',
    altAndroid: 'Android-Handy? Hier zu Google Play.',
    altIos: 'iPhone? Hier zum App Store.',
  },
  hero: {
    anhaenger: 'Die App für deinen Paketshop',
    h1: 'Buchstaben tippen. Paket gefunden.',
    markiert: 'Pak',
    unterzeile:
      'Jedes Paket bekommt beim Eingang eine Nummer. Kommt der Kunde, tippst du die ersten Buchstaben vom Namen und weißt sofort, wo sein Paket liegt. Kein Wühlen im Stapel, während die Schlange wächst.',
    handyAlt: 'Paket-Suche in der App: „Mül“ getippt, Peter Müller mit Nummer 3 und Lagerort Regal 1 + Fach 2.',
    fakten: ['Für iPhone und Android', '{sprachen}', 'Ohne Konto'],
  },
  demo: {
    titel: 'Probier’s aus',
    label: 'Tippe die ersten Buchstaben vom Vor- oder Nachnamen.',
    platzhalter: 'z. B. Mül oder Yıl',
    hinweis: 'Treffer ab dem ersten Buchstaben',
    beispiele: 'Beispiel einsetzen',
    leer: 'Hier erscheint die Nummer.',
    keinTreffer: 'Kein Paket für „{q}“. In der echten App siehst du hier deine eigenen Pakete.',
    andereSchrift: 'Auf den Labels stehen die Namen in lateinischen Buchstaben. Probier’s zum Beispiel mit „Mül“.',
    statisch: 'So sieht ein Treffer aus, wenn du „Yıl“ tippst:',
    fuss: 'Beispieldaten, frei erfunden.',
    orte: ['Regal 1 · Fach 2', 'Regal 2', 'Raum hinten', 'Regal 3 · Fach 1', 'Regal 3 · Fach 1', 'Regal 2 · Fach 3'],
  },
  problem: {
    titel: 'Kennst du das?',
    karten: [
      { titel: 'Die Suche', text: '„Yılmaz, bitte.“ Und du gehst den Stapel durch. Paket für Paket.' },
      { titel: 'Die Schlange', text: 'Drei Leute warten. Du suchst immer noch das erste Paket.' },
      { titel: 'Die Verwechslung', text: 'Zwei Müller, zwei Pakete. Und das falsche geht über den Tresen.' },
      { titel: 'Die Aushilfe', text: 'Du bist kurz weg – und das Handy klingelt: „Wo liegt das Paket von Becker?“' },
      { titel: 'Die Frist', text: 'Das Paket liegt schon ewig. Muss es zurück? Keiner weiß es genau.' },
    ],
    uebergang: 'Das Problem ist nicht dein Regal. Es ist das Sortieren nach Namen.',
  },
  loesung: {
    titel: 'Nummer statt Name. In 3 Schritten.',
    regalLabel: 'Fünf Pakete liegen jetzt geordnet im Regal, mit den Nummern 1 bis 5.',
    schritt: 'Schritt',
    schritte: [
      {
        titel: 'Paket kommt rein',
        text: 'Scanne das Label mit der Kamera. Die App liest Name und Paketdienst. Klappt das mal nicht, tippst du beides ein. Dann bekommt das Paket seine Nummer.',
      },
      {
        titel: 'Nummer drauf, ab ins Regal',
        text: 'Schreib die Nummer groß aufs Paket. Wenn du willst, gibst du in der App noch das Fach an, zum Beispiel „Regal 2 · Fach 1“.',
      },
      {
        titel: 'Kunde kommt',
        text: 'Tippe die ersten Buchstaben vom Vor- oder Nachnamen. Die App zeigt die Nummer. Paket greifen, als abgeholt markieren, fertig. Die Nummer ist danach wieder frei.',
      },
    ],
  },
  nutzen: {
    titel: 'Schluss mit Suchen.',
    einleitung: 'Ohne Nummern suchst du jedes Paket im Stapel, jeden Tag, bei jedem Kunden. Mit Paketshop Manager weißt du in Sekunden, wo es liegt.',
    duell: {
      label: 'Vergleich: links die Suche im Stapel, die Uhr läuft weiter. Rechts die Suche in der App: „Mül“ getippt, Peter Müller, Nummer 3, nach 3 Sekunden gefunden.',
      ohne: 'Ohne Nummern',
      mit: 'Mit Paketshop Manager',
      namen: ['Schmidt?', 'Yılmaz?', 'Becker?', 'Kaya?', 'Nowak?'],
      nein: 'Nein.',
      sucht: 'Du suchst noch\u00a0…',
      getippt: 'Mül',
      name: 'Peter Müller',
      fach: 'Regal 1 · Fach 2',
      gefunden: 'Gefunden.',
    },
    kern: 'Jedes Paket in Sekunden. Statt Minuten im Stapel.',
    karten: [
      { titel: 'Kürzere Schlange', text: 'Der Kunde sagt seinen Namen, du greifst ins richtige Fach. Die anderen warten kürzer.' },
      { titel: 'Kein falsches Paket', text: 'Zwei Müller? Du siehst Vorname, Nummer und Fach, bevor etwas über den Tresen geht.' },
      { titel: 'Jeder findet alles', text: 'Aushilfe oder Familie: ein paar Buchstaben, und sie wissen, wo das Paket liegt. Ohne Anruf bei dir.' },
      { titel: 'Nichts bleibt liegen', text: 'Die App zeigt dir, welche Pakete schon zu lange liegen. Zurück an den Paketdienst, bevor es Ärger gibt.' },
    ],
  },
  ablauf: {
    titel: 'Vom Eingang bis zur Abholung',
    einleitung: 'Echte App, echte Bildschirme. So sieht der Ablauf am Tresen aus.',
    einleitungVideo: 'Echte App, echte Bildschirmaufnahme, {n} Sekunden. Ohne Ton, die Untertitel erklären alles.',
    liste: 'Drei Bildschirme der App, auf dem Handy seitlich wischen',
    schirme: [
      {
        titel: 'Eingang',
        text: 'Nach dem Scan bekommt das Paket seine Nummer, hier die 5.',
        alt: 'Hinweis in der App: Paket erfolgreich gespeichert. Große Nummer 5. Schreibe diese Nummer auf das Paket von John Chen.',
      },
      {
        titel: 'Suche',
        text: '„Mül“ getippt, schon steht die 3 mit Lagerort da.',
        alt: 'Paket-Suche in der App: Eingabe „Mül“, darunter Peter Müller mit Nummer 3 und dem Lagerort Regal 1 + Fach 2.',
      },
      {
        titel: 'Abholung',
        text: 'Paket raus, „Als abgeholt markieren“ – die Nummer ist wieder frei.',
        alt: 'Abholung in der App: Nummer 2, Hans Lehmann, Regal 2 + Fach 1, darunter der Knopf „Als abgeholt markieren“.',
      },
    ],
    textfassung:
      'Textfassung: Drei echte Bildschirme der App mit erfundenen Namen. Nach dem Scan zeigt die App die Nummer 5 für John Chen. In der Suche reicht „Mül“, und Peter Müller erscheint mit Nummer 3 und Lagerort. Bei der Abholung tippst du auf „Als abgeholt markieren“.',
  },
  funktionen: {
    titel: 'Alles, was du am Tresen brauchst.',
    kacheln: [
      { titel: 'Lagerorte', text: 'Leg Regale und Fächer an. Die App sagt dir, wo das Paket liegt.' },
      {
        titel: 'Lagerfrist',
        text: 'Pro Paketdienst einstellbar, Standard 7 Tage. Überfällige Pakete werden rot markiert, auf Wunsch mit Benachrichtigung.',
      },
      { titel: 'Alle Pakete', text: 'Eine Liste mit allem, was gerade im Laden liegt, mit Filter für überfällige Pakete.' },
      { titel: 'Nummern kommen wieder', text: 'Paket abgeholt? Dann ist die Nummer wieder frei. So bleiben die Zahlen klein.' },
      { titel: '{anzahl}', text: '{sprachen}. Arabisch auch von rechts nach links.' },
      { titel: 'Gut lesbar', text: 'Hell oder dunkel, vier Schriftgrößen.' },
      { titel: 'Ohne Konto', text: 'Keine Anmeldung, kein Passwort.' },
      { titel: 'Lernt mit', text: 'Korrigierst du eine Erkennung, merkt sich die App das Muster, direkt auf deinem Handy.' },
    ],
  },
  daten: {
    titel: 'Deine Paketdaten bleiben im Laden.',
    text: 'Namen, Nummern, Lagerorte: Alles wird nur auf deinem Handy gespeichert. Keine Cloud, kein Konto, keine Werbung. Auch wir sehen deine Daten nicht. Die Texterkennung läuft direkt auf dem Handy.',
    link: 'Datenschutzerklärung lesen',
    ehrlichTitel: 'Ehrlich gesagt',
    ehrlich: [
      'Ein Handy pro Laden. Jedes Handy zählt seine eigenen Nummern.',
      'Löschst du die App, sind auch die Daten weg.',
      'Die Abholung bestätigst du weiter wie gewohnt beim Paketdienst. Paketshop Manager ersetzt dessen Gerät oder App nicht.',
      'Name oder Paketdienst falsch erfasst? Paket als abgeholt markieren und neu anlegen. Nachträglich ändern kannst du nur den Lagerort.',
    ],
  },
  preis: {
    titel: 'Ein Preis. Alles drin.',
    gratis: '30 Tage gratis',
    monat: { vor: 'danach', preis: '1,99 €', nach: 'im Monat' },
    jahr: { vor: 'oder', preis: '19,99 €', nach: 'im Jahr' },
    umgerechnet: '(ca. 1,67 € im Monat)',
    tag: 'Keine 7 Cent am Tag.',
    warum: 'Dafür findest du jedes Paket in Sekunden, statt im Stapel zu suchen.',
    warumLink: 'So sieht das aus',
    haken: ['Alle Funktionen', 'iPhone und Android', 'Ohne Werbung'],
    klein:
      'Preise inkl. MwSt. Abo und Zahlung laufen über den App Store oder Google Play. Ohne Abo lässt sich die App nicht nutzen. Das Abo verlängert sich automatisch, wenn du nicht spätestens 24 Stunden vor Ablauf kündigst – das gilt auch für die Testphase. Paketshop Manager ist für die gewerbliche Nutzung gedacht (siehe {agb}).',
    agb: 'AGB',
  },
  faq: { titel: 'Fragen, kurz beantwortet' },
  regal: {
    titel: 'Aus dem Regal: Clips und Tipps für deinen Paketshop',
    einleitung: 'Hier landen neue Clips und Tipps aus dem Paketshop-Alltag.',
    mehr: 'Mehr aus dem Regal',
    geladen: '{n} weitere Beiträge geladen.',
    ctaTitel: 'Fach frei für dein erstes Paket.',
    endeTitel: 'Das Regal ist leer – fürs Erste.',
    endeText: 'Zeit für deine erste Nummer.',
    arten: { reel: 'Reel', tipp: 'Tipp', frage: 'Kurz gefragt', clip: 'Clip', neu: 'Neu in der App' },
    mehrZu: 'Mehr zu „{titel}“',
    seiteTitel: 'Aus dem Regal, Seite {n}',
    seiteBeschreibung:
      'Clips und Tipps für deinen Paketshop: Pakete per Nummer finden, Regale beschriften, Lagerfristen im Blick.',
    seiteIntro: 'Clips und Tipps für deinen Paketshop.',
    beitraege: 'Beiträge, Seite {n}',
    zurStartseite: 'Zur Startseite',
  },
  schluss: {
    titel: 'Deine erste Nummer wartet.',
    text: 'Lade Paketshop Manager, starte die 30 Tage gratis und gib dem nächsten Paket die Nummer 1.',
    badgeAppStore: 'Laden im App Store',
    badgeGooglePlay: 'Jetzt bei Google Play',
    fuerIphone: 'für iPhone',
    fuerAndroid: 'für Android',
    qrHinweis: 'Mit der Handy-Kamera scannen.',
  },
  steckbrief: {
    titel: 'Paketshop Manager auf einen Blick',
    // {datum}: neuester Beitrag im Regal (regalStand in src/lib/regal.ts), nicht die Bauzeit.
    aktualisiert: 'Zuletzt aktualisiert: {datum}',
    eintraege: [
      ['Was', 'App für Paketshops: Jedes Paket bekommt beim Eingang eine Nummer, bei der Abholung reichen ein paar Buchstaben vom Namen.'],
      ['Für wen', 'Spätis, Kioske, Schreibwarenläden und andere kleine Läden mit Paketshop-Annahme. Für die gewerbliche Nutzung.'],
      ['Preis', '30 Tage gratis, danach 1,99 € im Monat oder 19,99 € im Jahr, inkl. MwSt. Ohne Abo keine Nutzung.'],
      ['Plattformen', 'iPhone ab iOS 16.4 und Android-Handys. Keine eigene iPad-Version.'],
      ['Sprachen', '{sprachen}'],
      ['Daten', 'Nur auf dem Handy gespeichert. Kein Konto, keine Cloud, keine Werbung.'],
      ['Anbieter', 'REGURK LIMITED, Dublin'],
    ],
  },
  fuss: {
    datenschutz: 'Datenschutz',
    agb: 'AGB',
    support: 'Support',
    rechtHinweis: '',
    firma: 'Paketshop Manager ist eine App der REGURK LIMITED, Dublin.',
    marken:
      'DHL, UPS, GLS, Hermes und DPD sind Marken ihrer jeweiligen Inhaber. Paketshop Manager ist ein unabhängiges Produkt und nicht mit diesen Unternehmen verbunden.',
    apple:
      'Apple und das Apple-Logo sind Marken der Apple Inc. App Store ist eine Dienstleistungsmarke der Apple Inc. Google Play und das Google Play-Logo sind Marken von Google LLC.',
    sprachen: 'Sprachen',
  },
  leiste: {
    label: 'App herunterladen',
    gratis: '30 Tage gratis',
    dann: 'dann 1,99 €/Monat',
    laden: 'Laden',
    zusatz: ': Paketshop Manager, 30 Tage gratis',
    andere: 'App laden',
    andereKlein: 'iPhone oder Android',
  },
  planB: {
    titel: 'Der Store öffnet sich nicht?',
    text: 'Instagram und TikTok blockieren manchmal Links in den Store. So klappt’s:',
    schritte: ['Tippe oben rechts auf ⋯', 'Wähle „Im Browser öffnen“.', 'Tippe dort auf „30 Tage gratis testen“.'],
    kopieren: 'Link kopieren',
    kopiert: 'Kopiert ✓',
    kopiertFehler: 'Link oben markiert, jetzt kopieren',
    schliessen: 'Schließen',
    zusatzIos: 'Oder öffne den App Store und such nach „Paketshop Manager“.',
    zusatzAndroid: 'Oder öffne Google Play und such nach „Paketshop Manager“.',
    skizze: 'Skizze: oben rechts auf die drei Punkte tippen, dann „Im Browser öffnen“ wählen.',
    skizzeOeffnen: 'Im Browser öffnen',
    skizzeTeilen: 'Link teilen',
    link: 'Link zu dieser Seite',
  },
  seite404: {
    title: 'Dieses Fach ist leer – Paketshop Manager',
    h1: 'Dieses Fach ist leer.',
    text: 'Die Seite gibt’s nicht (mehr). Dein Paketshop-Regal findest du hier:',
    knopf: 'Zur Startseite',
  },
  qr: {
    title: 'Paketshop Manager laden',
    h1: 'Paketshop Manager laden',
    waehle: 'Wähle deinen Store:',
    warte: 'Einen Moment, der Store öffnet sich …',
  },
  recht: {
    hinweis: 'Die Rechtstexte gibt es auf Deutsch und Englisch.',
    ersatzHinweis: 'Text auf Englisch',
    beschreibung: '{titel} – Paketshop Manager, eine App der REGURK LIMITED, Dublin.',
  },
  // Sprachen der App (nicht der Website). Die Listen baut src/i18n/app-sprachen.ts aus diesen Bausteinen, je nach
  // den Schaltern APP.russischInDerApp, APP.armenischInDerApp und APP.vietnamesischInDerApp (Reihenfolge immer
  // de, en, tr, ar, ru, hy, vi).
  appSprachen: {
    namen: { de: 'Deutsch', en: 'Englisch', tr: 'Türkisch', ar: 'Arabisch', ru: 'Russisch', hy: 'Armenisch', vi: 'Vietnamesisch' },
    // Form im Satz („auf …“), falls die Sprache beugt (Russisch: Präpositiv); sonst dieselben Namen.
    namenSatz: { de: 'Deutsch', en: 'Englisch', tr: 'Türkisch', ar: 'Arabisch', ru: 'Russisch', hy: 'Armenisch', vi: 'Vietnamesisch' },
    // [zwischen zwei Namen, vor dem letzten]: liste „A, B, C“, satz „A, B und C“, oder „A, B oder C“.
    verbinden: {
      liste: [', ', ', '] as [string, string],
      satz: [', ', ' und '] as [string, string],
      oder: [', ', ' oder '] as [string, string],
    },
    anzahl: { 4: '4 Sprachen', 5: '5 Sprachen', 6: '6 Sprachen', 7: '7 Sprachen' },
    // Hinweis „kommt bald“ auf Seiten einer Sprache, die die App noch nicht spricht (nur ru, hy und vi haben einen);
    // {satz} = die Sprachen der App heute.
    hinweis: '',
  },
  // Kontaktformular /kontakt/ (nur wenn KONTAKT.aktiv in src/config/site.ts; AGENTS.md, Rezept 14). {email}, {link}: Platzhalter.
  kontakt: {
    fussLink: 'Kontakt',
    h1: 'Schreib uns',
    beschreibung: 'Frage, Idee oder Fehler in der App? Schreib uns über das Formular, wir antworten per E-Mail.',
    intro: 'Frage, Idee oder ein Fehler in der App? Schreib uns hier, wir antworten dir per E-Mail.',
    name: 'Name',
    freiwillig: 'freiwillig',
    email: 'E-Mail-Adresse',
    emailHinweis: 'Hierhin schicken wir die Antwort.',
    nachricht: 'Nachricht',
    nachrichtHinweis: 'Mindestens 10, höchstens 3000 Zeichen.',
    falle: 'Dieses Feld bitte leer lassen',
    senden: 'Nachricht senden',
    sendet: 'Wird gesendet …',
    fehler: {
      titel: 'Bitte prüf das noch mal:',
      emailLeer: 'Bitte gib deine E-Mail-Adresse ein.',
      emailFalsch: 'Diese E-Mail-Adresse sieht unvollständig aus, zum Beispiel name@beispiel.de.',
      nachrichtKurz: 'Bitte schreib mindestens 10 Zeichen.',
      nachrichtLang: 'Bitte schreib höchstens 3000 Zeichen.',
      nameLang: 'Bitte höchstens 100 Zeichen.',
      pruefung: 'Die Prüfung gegen Spam ist noch nicht fertig. Warte einen Moment und tippe dann noch mal auf „Nachricht senden“.',
      captcha: 'Die Prüfung gegen Spam hat nicht geklappt. Bitte versuch es noch mal.',
      zuViele: 'Gerade kommen zu viele Nachrichten an. Bitte versuch es in einer Minute noch mal.',
      versand: 'Die Nachricht ist leider nicht angekommen. Versuch es später noch mal oder schreib direkt an {email}.',
      verbindung: 'Keine Verbindung zum Server. Prüf deine Verbindung und versuch es noch mal.',
    },
    danke: 'Danke, deine Nachricht ist angekommen.',
    dankeText: 'Wir antworten dir per E-Mail an {email}.',
    ohneJs: 'Das Formular braucht JavaScript. Schreib uns einfach eine E-Mail:',
    ohnePruefung: 'Die Prüfung gegen Spam lädt gerade nicht. Schreib uns einfach eine E-Mail:',
    adresseSupport: 'Hilfe mit der App',
    adresseAllgemein: 'Alles andere',
    datenschutz: 'Was mit deinen Angaben passiert: Name (falls angegeben), E-Mail-Adresse und Nachricht gehen per E-Mail an unser Postfach, verschickt über den Dienst Resend. Vorher prüft Cloudflare Turnstile anhand von IP-Adresse und Browserdaten, ob hier ein Mensch schreibt. Auf der Website wird nichts gespeichert. Mehr dazu in der {link}.',
    datenschutzLink: 'Datenschutzerklärung',
    supportFrage: 'Lieber gleich hier schreiben?',
    supportLink: 'Zum Kontaktformular',
  },
  clip: { abspielen: 'Video abspielen' },
  jsonLd: { os: 'iOS 16.4 oder neuer, Android' },
};

export type Texte = typeof de;
