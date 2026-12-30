// Leitplanken für das Drop-in-Modell (Konzept Abschnitt 6).
// Läuft bei `astro dev` und `astro build`, bevor irgendetwas gebaut wird.
// Feldprüfung (Pflichtfelder, Längen, ct) macht das Schema in src/content.config.ts;
// hier steht alles, was das Schema nicht sehen kann: Fließtext, Dateigrößen, Farben in SVGs.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KB = 1024;
const MB = 1024 * 1024;

// Wörter, die auf der Seite nichts verloren haben (Owner-Regel: nichts Erfundenes, nichts Absolutes) –
// in allen sieben Sprachen. Gilt für jede Inhaltsdatei und für die Oberflächentexte in src/i18n/.
// Vietnamesisch: Wortgrenzen mit (?<!\p{L}) / (?!\p{L}), weil Silben wie „sao“ (Stern, aber auch „wie/warum“) oder
// „ông“ (in „không“) sonst überall träfen.
export const TABU = [
  { muster: /bewertung|\bratings?\b|\breviews?\b|değerlendirme|puanla|تقييم|مراجعات|рейтинг|отзыв|оценки пользовател|գնահատական|վարկանիշ|կարծիքներ|đánh giá|xếp hạng|nhận xét của (?:khách|người dùng)/iu, grund: 'Es gibt keine Bewertungen auf der Seite.' },
  { muster: /[★☆⭐]|(?<!\p{L})(?:\d|một|hai|ba|bốn|năm)\s*(?:ngôi\s*)?sao(?!\p{L})/iu, grund: 'Keine Sterne: es gibt keine Bewertungen.' },
  { muster: /kunden sagen|customers say|müşterilerimiz|müşteriler diyor|يقول عملاؤنا|آراء العملاء|клиенты говорят|наши клиенты|հաճախորդներն ասում|մեր հաճախորդները|հաճախորդների կարծիք|khách hàng (?:nói|của chúng tôi)|cảm nhận của khách|người dùng nói/iu, grund: 'Keine Testimonials.' },
  { muster: /nutzer vertrauen|trusted by|kullanıcı güveniyor|يثق بنا|доверяют нам|пользователей доверяют|тысячи пользователей|тысяч пользователей|վստահում են մեզ|օգտատերեր(?:ը)? վստահում|հազարավոր օգտատեր|người dùng tin (?:tưởng|dùng)|hàng (?:nghìn|ngàn|trăm|triệu) (?:người|cửa hàng)|tin dùng/iu, grund: 'Keine Nutzerzahlen.' },
  {
    muster: /dsgvo-konform|gdpr[- ]compliant|kvkk uyumlu|gdpr uyumlu|متوافق مع (?:اللائحة|gdpr)|соответств[а-яё]* (?:требованиям )?(?:gdpr|dsgvo|общему регламенту)|совместим[а-яё]* с gdpr|համապատասխան[\u0561-\u0587]* (?:է )?(?:gdpr|dsgvo|տվյալների պաշտպանության ընդհանուր կանոնակարգ)|(?:gdpr|dsgvo)[-\u0561-\u0587]* համապատասխան|tuân thủ (?:gdpr|dsgvo|quy định chung về bảo vệ dữ liệu)|(?:phù hợp|đáp ứng) (?:với )?(?:gdpr|dsgvo)/iu,
    grund: 'Keine absoluten Rechtsaussagen. Besser: „Daten bleiben auf deinem Handy“.',
  },
  { muster: /testsieger|marktführer|\bawards?\b|market leader|ödül|pazar lideri|جائزة|الرائد في السوق|наград|преми[яию]|лидер рынка|մրցանակ|շուկայի առաջատար|giải thưởng|dẫn đầu thị trường|số một thị trường/iu, grund: 'Keine erfundenen Auszeichnungen.' },
  {
    muster: /offline|ohne internet|kein internet|without (?:an )?internet|no internet|internet gerekmez|لا يحتاج (?:إلى )?(?:ال)?إنترنت|çevrimdışı|internetsiz|internet olmadan|بدون إنترنت|دون اتصال|بلا إنترنت|офлайн|оффлайн|без интернета|без подключения к интернету|интернет не нужен|не нужен интернет|օֆլայն|անցանց|առանց ինտերնետ|առանց համացանց|ինտերնետ(?:ի կարիք| պետք) չ|համացանց(?:ի կարիք| պետք) չ|ngoại tuyến|không (?:cần|có|dùng)(?: kết nối)?(?: đến)? (?:internet|mạng)|không cần đến mạng|chạy không cần mạng/iu,
    grund: '„Offline“ ist noch nicht geprüft (Flugmodus-Test, Konzept Abschnitt 13). Bis dahin nicht bewerben.',
  },
];

// „Gratis“ in jeder Sprache: steht es da, muss im selben Block (Datei) auch der Preis stehen.
const GRATIS = /gratis|kostenlos|\bfree\b|ücretsiz|bedava|مجان|бесплатн|անվճար|ձրի|miễn phí/iu;

// Armenisch (src/content/*/hy/ und src/i18n/hy.ts): Regeln, die nur dort gelten. Geprüft wird jede Zeile einer
// Inhaltsdatei bzw. jeder String in hy.ts, der armenische Buchstaben enthält.
const ARMENISCH = /[\u0531-\u0556\u0561-\u0587]/u;
const HY_REGELN = [
  {
    // Armenisch fragt mit ՞ über dem betonten Vokal und ruft mit ՜, der Satz endet mit ։ – nie mit „?“ oder „!“.
    muster: /[?!]/u,
    grund: 'Lateinisches „?“ oder „!“ in armenischem Text. Frage: ՞ über dem betonten Vokal des Frageworts, Satzende ։ (z. B. „Ինչպե՞ս չեղարկեմ։“); Ausruf: ՜.',
  },
  {
    // Die Seite duzt (դու). Höfliche Formen: դուք, Ձեր/ձեր, ձեզ…, das Hilfsverb եք/չեք („կարող եք“).
    muster: /(?<![\u0531-\u0587])(?:դուք|ձեր[ըն]?|ձեզ[\u0561-\u0587]*|եք|չեք)(?![\u0531-\u0587])/iu,
    grund: 'Höfliche Anrede (դուք/Ձեր/ձեզ/եք). Die Seite duzt: դու, քո, քեզ, „կարող ես“, Imperativ „սկանավորիր“.',
  },
  {
    // Ostarmenisch in der Rechtschreibung der Republik Armenien: kein „իւ“, kein „-երէն“ (klassisch), kein „կը“ (westarmenisch).
    muster: /իւ|երէն|(?<![\u0531-\u0587])կը(?![\u0531-\u0587])/iu,
    grund: 'Klassische oder westarmenische Schreibung (իւ, -երէն, կը + Verb). Ostarmenisch, reformierte Rechtschreibung: յու, -երեն, „կգրես“/„գրում ես“.',
  },
];

/** Verstöße gegen die armenischen Regeln in einer Liste von Texten (Zeilen oder Strings). */
function armenischFehler(texte, rel) {
  const fehler = [];
  for (const text of texte) {
    if (!ARMENISCH.test(text)) continue;
    for (const { muster, grund } of HY_REGELN) {
      const m = text.match(muster);
      if (m) fehler.push(`${rel}: ${grund} Gefunden: „${m[0]}“ in „${text.trim().slice(0, 80)}“.`);
    }
  }
  return fehler;
}

// Vietnamesisch (src/content/*/vi/ und src/i18n/vi.ts): Regeln, die nur dort gelten. Geprüft wird jede Zeile einer
// Inhaltsdatei bzw. jeder String in vi.ts, der vietnamesische Buchstaben enthält (ă đ ơ ư oder ein Ton-Zeichen).
const VIETNAMESISCH = /[ăâđêôơưĂÂĐÊÔƠƯ\u0300-\u0323\u1EA0-\u1EF9àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/u;
const VI_REGELN = [
  {
    // Die Seite duzt mit „bạn“. Höfliche oder andere Anreden sind tabu: quý khách, quý vị, anh/chị, chị, ông/bà,
    // „các bạn“ (Mehrzahl). „anh“ allein heißt auch „Englisch“ (tiếng Anh), „ông“ steckt in „không“: deshalb nur
    // als ganzes Wort und „anh“ nur zusammen mit „chị“.
    muster: /(?<!\p{L})(?:quý khách|quý vị|anh\s*(?:\/|,|hoặc|và)?\s*chị|chị|ông\s*(?:\/|,|hoặc|và)?\s*bà|ông|bà|các bạn|ngài)(?!\p{L})/iu,
    grund: 'Andere Anrede als „bạn“ (quý khách, quý vị, anh/chị, ông/bà, các bạn). Die Seite sagt immer „bạn“, Imperativ ohne Pronomen („Nhấn …“, „Hãy …“).',
  },
  {
    // Traditionelle Stellung des Tonzeichens wie in der App (hòa, khỏe, thủy, hủy, xóa), nicht die neue (hoà, khoẻ,
    // thuỷ, huỷ, xoá). Betrifft nur offene Silben auf oa, oe, uy; nach „q“ gehört das Zeichen auf das y (quý).
    muster: /(?<!\p{L})\p{L}*(?:o[àáảãạèéẻẽẹ]|(?<!q)u[ỳýỷỹỵ])(?!\p{L})/iu,
    grund: 'Neue Tonzeichen-Stellung (hoà, khoẻ, thuỷ, huỷ, xoá). Die App schreibt traditionell: hòa, khỏe, thủy, hủy, xóa.',
  },
];

/** Verstöße gegen die vietnamesischen Regeln in einer Liste von Texten (Zeilen oder Strings). Dazu: alles in NFC
 *  (fertig zusammengesetzte Zeichen), sonst fehlen in der Überschriften-Schrift die kombinierenden Akzente. */
function vietnamesischFehler(texte, rel) {
  const fehler = [];
  for (const text of texte) {
    if (text !== text.normalize('NFC')) fehler.push(`${rel}: Text nicht in NFC (kombinierende Akzente) in „${text.trim().slice(0, 80)}“. Als NFC speichern.`);
    if (!VIETNAMESISCH.test(text)) continue;
    for (const { muster, grund } of VI_REGELN) {
      const m = text.match(muster);
      if (m) fehler.push(`${rel}: ${grund} Gefunden: „${m[0]}“ in „${text.trim().slice(0, 80)}“.`);
    }
  }
  return fehler;
}

// Status „noch nicht gegengelesen“ (Standardwert der Übersetzungen). Blockiert nichts, wird nur gezählt.
const NICHT_GEGENGELESEN = /^(not yet proofread|henüz anadili|لم يراجعها|ещё не вычитано|դեռ չի ստուգվել|chưa được người bản ngữ đọc lại)/;

// Signalfarben der Paketdienste und die Farben aus App-Icon/Feature-Grafik. Tabu in SVGs.
const PAKETDIENST_FARBEN = [
  'ffcc00', 'fed100', 'ffd100', 'ffd800', // Gelb
  'd40511', 'dd0435', 'dc0032', 'e2001a', // Rot
  '351c15', '5e3617', '644117', '4b2e14', // Braun
  'ffb500', 'f4b400', // Gold
  '061ab1', '172154', '0a2463', '002f6c', // Dunkelblau
  '0091cd', '008bca', '0099da', '00a0e1', // Hellblau
];

// Preis im selben Block, z. B. „1,99 €“, „19,99 €“ oder „€1.99“.
const PREIS = /\d+[,.]\d{2}\s?€|€\s?\d+[.,]\d{2}/;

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

/** Typ des deutschen Regal-Elements zu einer Übersetzung regal/<sprache>/<ordner>.md (oder null). */
function quellTyp(inhalt, datei) {
  const m = relative(inhalt, datei).split(/[\\/]/);
  if (m[0] !== 'regal' || m[1] === 'de' || m.length !== 3) return null;
  const quelle = join(inhalt, 'regal', 'de', m[2].replace(/\.md$/, ''), 'index.md');
  return existsSync(quelle) ? feld(frontmatterUndText(readFileSync(quelle, 'utf8')).kopf, 'type') ?? null : undefined;
}

/** Wo eine Übersetzung ihre deutsche Quelle hat (für „Übersetzung ohne Quelle“). */
function quelleFuer(inhalt, datei) {
  const [art, sprache, name] = relative(inhalt, datei).split(/[\\/]/);
  if (!['en', 'tr', 'ar', 'ru', 'hy', 'vi'].includes(sprache) || !name) return null;
  const ohne = name.replace(/\.md$/, '');
  if (art === 'regal' || art === 'reels') return join(inhalt, art, 'de', ohne, 'index.md');
  if (art === 'fragen') return join(inhalt, art, 'de', name);
  return null;
}

/** Wie viele Übersetzungen sind noch nicht von einem Muttersprachler gegengelesen? (nur zur Info) */
export function offeneGegenlesungen(wurzel) {
  const zaehler = { en: 0, tr: 0, ar: 0, ru: 0, hy: 0, vi: 0 };
  const inhalt = join(wurzel, 'src', 'content');
  for (const datei of alleDateien(inhalt)) {
    const sprache = relative(inhalt, datei).split(/[\\/]/)[1];
    if (!(sprache in zaehler) || extname(datei) !== '.md') continue;
    const status = feld(frontmatterUndText(readFileSync(datei, 'utf8')).kopf, 'gegengelesen_von');
    if (!status || NICHT_GEGENGELESEN.test(status)) zaehler[sprache]++;
  }
  for (const sprache of Object.keys(zaehler)) {
    const datei = join(wurzel, 'src', 'i18n', `${sprache}.ts`);
    if (!existsSync(datei)) continue;
    const m = readFileSync(datei, 'utf8').match(/gegengelesen_von:\s*'([^']*)'/);
    if (!m || NICHT_GEGENGELESEN.test(m[1])) zaehler[sprache]++;
  }
  return zaehler;
}

export function pruefeInhalte(wurzel) {
  const fehler = [];
  const inhalt = join(wurzel, 'src', 'content');
  const dateien = alleDateien(inhalt);

  // Oberflächentexte: dieselben Wort-Regeln wie für den Inhalt.
  for (const datei of alleDateien(join(wurzel, 'src', 'i18n'))) {
    if (!/[\\/](de|en|tr|ar|ru|hy|vi)\.ts$/.test(datei)) continue;
    const quelle = readFileSync(datei, 'utf8');
    const rel = relative(wurzel, datei);
    for (const { muster, grund } of TABU) {
      if (muster.test(quelle)) fehler.push(`${rel}: verbotenes Wort (${muster.source}). ${grund}`);
    }
    if (GRATIS.test(quelle) && !PREIS.test(quelle)) fehler.push(`${rel}: „gratis“ ohne Preis.`);
    // Armenisch: nur die Strings (Kommentare dürfen Deutsch mit „?“ enthalten).
    if (/[\\/]hy\.ts$/.test(datei)) {
      const strings = [...quelle.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]);
      fehler.push(...armenischFehler(strings, rel));
    }
    // Vietnamesisch: ebenso nur die Strings (Kommentare sind Deutsch).
    if (/[\\/]vi\.ts$/.test(datei)) {
      const strings = [...quelle.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]);
      fehler.push(...vietnamesischFehler(strings, rel));
    }
  }

  for (const datei of dateien) {
    const rel = relative(wurzel, datei);
    const endung = extname(datei).toLowerCase();

    if (endung === '.md') {
      const quelle = readFileSync(datei, 'utf8');
      const { kopf, text } = frontmatterUndText(quelle);

      for (const { muster, grund } of TABU) {
        if (muster.test(quelle)) fehler.push(`${rel}: verbotenes Wort (${muster.source}). ${grund}`);
      }

      if (GRATIS.test(quelle) && !PREIS.test(quelle)) {
        fehler.push(
          `${rel}: „gratis“/„free“/„ücretsiz“/„مجانًا“/„бесплатно“/„անվճար“/„miễn phí“ ohne Preis. Im selben Block muss der Preis stehen, z. B. „danach 1,99 €/Monat“.`,
        );
      }

      if (relative(inhalt, datei).split(/[\\/]/)[1] === 'hy') fehler.push(...armenischFehler(quelle.split('\n'), rel));
      if (relative(inhalt, datei).split(/[\\/]/)[1] === 'vi') fehler.push(...vietnamesischFehler(quelle.split('\n'), rel));

      const quelleDe = quelleFuer(inhalt, datei);
      if (quelleDe && !existsSync(quelleDe)) {
        fehler.push(`${rel}: Übersetzung ohne deutsche Quelle (erwartet ${relative(wurzel, quelleDe)}). Dateiname wie im deutschen Ordner.`);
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

      const typ = feld(kopf, 'type') ?? quellTyp(inhalt, datei);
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
        const offen = offeneGegenlesungen(wurzel);
        const summe = Object.values(offen).reduce((a, b) => a + b, 0);
        if (summe) {
          logger.info(
            `Noch nicht von Muttersprachlern gegengelesen (blockiert nichts): ${Object.entries(offen)
              .map(([s, n]) => `${s} ${n}`)
              .join(', ')} Dateien.`,
          );
        }
      },
    },
  };
}
