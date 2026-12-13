// Leitplanken für das Drop-in-Modell (Konzept Abschnitt 6).
// Läuft bei `astro dev` und `astro build`, bevor irgendetwas gebaut wird.
// Feldprüfung (Pflichtfelder, Längen, ct) macht das Schema in src/content.config.ts;
// hier steht alles, was das Schema nicht sehen kann: Fließtext, Dateigrößen, Farben in SVGs.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KB = 1024;
const MB = 1024 * 1024;

// Wörter, die auf der Seite nichts verloren haben (Owner-Regel: nichts Erfundenes, nichts Absolutes).
const TABU = [
  { muster: /bewertung/i, grund: 'Es gibt keine Bewertungen auf der Seite.' },
  { muster: /[★☆⭐]/u, grund: 'Keine Sterne: es gibt keine Bewertungen.' },
  { muster: /kunden sagen/i, grund: 'Keine Testimonials.' },
  { muster: /nutzer vertrauen/i, grund: 'Keine Nutzerzahlen.' },
  { muster: /dsgvo-konform/i, grund: 'Keine absoluten Rechtsaussagen. Besser: „Daten bleiben auf deinem Handy“.' },
  { muster: /testsieger|marktführer/i, grund: 'Keine erfundenen Auszeichnungen.' },
  {
    muster: /offline/i,
    grund: '„Offline“ ist noch nicht geprüft (Flugmodus-Test, Konzept Abschnitt 13). Bis dahin nicht bewerben.',
  },
];

// Signalfarben der Paketdienste und die Farben aus App-Icon/Feature-Grafik. Tabu in SVGs.
const PAKETDIENST_FARBEN = [
  'ffcc00', 'fed100', 'ffd100', 'ffd800', // Gelb
  'd40511', 'dd0435', 'dc0032', 'e2001a', // Rot
  '351c15', '5e3617', '644117', '4b2e14', // Braun
  'ffb500', 'f4b400', // Gold
  '061ab1', '172154', '0a2463', '002f6c', // Dunkelblau
  '0091cd', '008bca', '0099da', '00a0e1', // Hellblau
];

// Preis im selben Block, z. B. „1,99 €“ oder „19,99 €“.
const PREIS = /\d+,\d{2}\s?€/;

function alleDateien(ordner) {
  if (!existsSync(ordner)) return [];
  const raus = [];
  for (const name of readdirSync(ordner, { withFileTypes: true })) {
    const pfad = join(ordner, name.name);
    if (name.isDirectory()) raus.push(...alleDateien(pfad));
    else raus.push(pfad);
  }
  return raus;
}

function frontmatterUndText(quelle) {
  const m = quelle.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { kopf: '', text: quelle };
  return { kopf: m[1], text: m[2] };
}

function feld(kopf, name) {
  const m = kopf.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'));
  if (!m) return undefined;
  return m[1].trim().replace(/^["']|["']$/g, '');
}

export function pruefeInhalte(wurzel) {
  const fehler = [];
  const inhalt = join(wurzel, 'src', 'content');
  const dateien = alleDateien(inhalt);

  for (const datei of dateien) {
    const rel = relative(wurzel, datei);
    const endung = extname(datei).toLowerCase();

    if (endung === '.md') {
      const quelle = readFileSync(datei, 'utf8');
      const { kopf, text } = frontmatterUndText(quelle);

      for (const { muster, grund } of TABU) {
        if (muster.test(quelle)) fehler.push(`${rel}: verbotenes Wort (${muster.source}). ${grund}`);
      }

      if (/gratis|kostenlos/i.test(quelle) && !PREIS.test(quelle)) {
        fehler.push(
          `${rel}: „gratis“ oder „kostenlos“ ohne Preis. Im selben Block muss der Preis stehen, z. B. „danach 1,99 €/Monat“.`,
        );
      }

      // YAML rechnet „2026-13-45“ stillschweigend in ein gültiges Datum um, deshalb hier streng prüfen.
      const datum = feld(kopf, 'date');
      if (datum !== undefined) {
        const m = datum.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        if (!m || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
          fehler.push(`${rel}: date „${datum}“ ist kein gültiges Datum. Format: JJJJ-MM-TT, z. B. 2026-12-20.`);
        }
      }

      const typ = feld(kopf, 'type');
      if (typ === 'tipp' && text.trim().length > 280) {
        fehler.push(`${rel}: Ein Tipp darf höchstens 280 Zeichen Text haben (jetzt ${text.trim().length}).`);
      }

      // Medien, auf die die Datei zeigt, müssen existieren und ins Budget passen.
      const istErklaervideo = feld(kopf, 'slot') === 'erklaervideo';
      for (const name of ['video', 'video_av1']) {
        const wert = feld(kopf, name);
        if (!wert) continue;
        const ziel = resolve(dirname(datei), wert);
        if (!existsSync(ziel)) {
          fehler.push(`${rel}: ${name} zeigt auf „${wert}“, die Datei fehlt.`);
          continue;
        }
        const grenze = istErklaervideo ? 2 * MB : 1.5 * MB;
        const groesse = statSync(ziel).size;
        if (groesse > grenze) {
          fehler.push(
            `${rel}: ${wert} ist ${(groesse / MB).toFixed(2)} MB groß, erlaubt sind ${grenze / MB} MB. Neu kodieren (siehe AGENTS.md).`,
          );
        }
        if (extname(ziel).toLowerCase() !== '.mp4') {
          fehler.push(`${rel}: ${wert} muss eine .mp4-Datei sein (H.264 oder AV1, ohne Ton).`);
        }
      }
    }

    if (['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'].includes(endung)) {
      const groesse = statSync(datei).size;
      if (groesse > 250 * KB) {
        fehler.push(`${rel}: Bild ist ${Math.round(groesse / KB)} KB groß, erlaubt sind 250 KB.`);
      }
    }
  }

  // SVGs: im Inhalt und in den eigenen Grafiken (die offiziellen Store-Badges sind ausgenommen).
  const svgOrdner = [inhalt, join(wurzel, 'src', 'assets'), join(wurzel, 'public')];
  for (const ordner of svgOrdner) {
    for (const datei of alleDateien(ordner)) {
      if (extname(datei).toLowerCase() !== '.svg') continue;
      if (datei.includes(join('assets', 'badges'))) continue;
      const svg = readFileSync(datei, 'utf8').toLowerCase();
      for (const farbe of PAKETDIENST_FARBEN) {
        if (svg.includes('#' + farbe)) {
          fehler.push(`${relative(wurzel, datei)}: Farbe #${farbe} erinnert an einen Paketdienst und ist tabu.`);
        }
      }
    }
  }

  return fehler;
}

/** @returns {import('astro').AstroIntegration} */
export default function inhaltPruefung() {
  return {
    name: 'inhalt-pruefung',
    hooks: {
      'astro:config:setup': ({ config, logger }) => {
        const wurzel = fileURLToPath(config.root);
        const fehler = pruefeInhalte(wurzel);
        if (fehler.length) {
          const liste = fehler.map((f) => '  • ' + f).join('\n');
          throw new Error(`Inhaltsprüfung fehlgeschlagen (${fehler.length}):\n${liste}\n`);
        }
        logger.info('Inhaltsprüfung bestanden.');
      },
    },
  };
}
