// Inhaltsmodell „Datei rein, Block da“ (Konzept Abschnitt 6).
// Jede Regel hier bricht den Build mit einer deutschen Meldung ab, wenn eine Datei sie verletzt.
// Weitere Prüfungen (Tabu-Wörter, Dateigrößen, Preis neben „gratis“): src/integrations/inhalt-pruefung.mjs
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { existsSync, readdirSync } from 'node:fs';

/** Video-Felder, gemeinsam für Regal-Elemente und Reel-Landepfade. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function videoFelder(image: () => any) {
  return {
    video: z.string().regex(/^\.\/[\w.-]+\.mp4$/, { message: 'video: relativer Pfad wie „./clip.mp4“.' }).optional(),
    video_av1: z
      .string()
      .regex(/^\.\/[\w.-]+\.mp4$/, { message: 'video_av1: relativer Pfad wie „./clip.av1.mp4“.' })
      .optional(),
    poster: image().optional(),
    alt: z.string().min(10, { message: 'alt: Beschreibe in einem Satz, was zu sehen ist.' }).max(200).optional(),
    transcript: z
      .string()
      .min(20, { message: 'transcript: Textfassung des Videos in 1–2 Sätzen.' })
      .max(400)
      .optional(),
    duration_s: z.number().positive().max(120, { message: 'duration_s: höchstens 120 Sekunden.' }).optional(),
  };
}

type VideoDaten = {
  video?: string;
  poster?: unknown;
  alt?: string;
  transcript?: string;
  duration_s?: number;
};

function pruefeVideo(d: VideoDaten, ctx: z.RefinementCtx, pflicht: boolean, wofuer: string) {
  if (pflicht && !d.video) {
    ctx.addIssue({ code: 'custom', path: ['video'], message: `${wofuer}: „video“ ist Pflicht.` });
  }
  if (d.video || d.poster) {
    for (const f of ['poster', 'alt', 'transcript', 'duration_s'] as const) {
      if (d[f] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [f],
          message: `Mit Video oder Poster ist „${f}“ Pflicht (Barrierefreiheit, Konzept Abschnitt 5/6).`,
        });
      }
    }
  }
  if (d.poster && !d.video) {
    ctx.addIssue({ code: 'custom', path: ['video'], message: 'Poster ohne Video: bitte „video“ ergänzen.' });
  }
}

// ── Das Regal: der begrenzte Feed. Ein Element = ein Ordner mit index.md (+ Medien). ──────────────
const regal = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/regal', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z
      .object({
        type: z.enum(['reel', 'tipp', 'frage', 'clip', 'neu'], {
          message: 'type: erlaubt sind reel, tipp, frage, clip oder neu.',
        }),
        title: z
          .string({ message: 'title fehlt.' })
          .min(3, { message: 'title: mindestens 3 Zeichen.' })
          .max(60, { message: 'title: höchstens 60 Zeichen.' }),
        date: z.coerce.date({ message: 'date fehlt oder ist kein Datum (JJJJ-MM-TT).' }),
        ...videoFelder(image),
        campaign: z.string().regex(/^[a-z0-9-]+$/, { message: 'campaign: nur a–z, 0–9 und -, z. B. schlange.' }).optional(),
        lang: z.enum(['de', 'tr', 'ar']).default('de'),
        pinned: z.boolean().default(false),
        draft: z.boolean().default(false),
        // Optional: Platz auf der Startseite statt im Feed (Hero-Clip auf „/“ oder Erklärvideo in Fach 04).
        slot: z.enum(['hero', 'erklaervideo']).optional(),
        in_feed: z.boolean().optional(),
      })
      .superRefine((d, ctx) => {
        pruefeVideo(d, ctx, d.type === 'reel' || d.type === 'clip' || !!d.slot, `type „${d.type}“`);
      }),
});

// ── Kampagnen-Reels = Landepfade /<ordnername>/ ──────────────────────────────────────────────────
const reels = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/reels', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string().min(3).max(60, { message: 'title: höchstens 60 Zeichen.' }),
        date: z.coerce.date({ message: 'date fehlt oder ist kein Datum (JJJJ-MM-TT).' }),
        h1: z.string().min(5).max(80, { message: 'h1: höchstens 80 Zeichen.' }),
        h1_markiert: z.string().min(2).max(6).optional(),
        subline: z.string().min(20).max(240, { message: 'subline: höchstens 240 Zeichen.' }),
        ct: z
          .string()
          .max(30, { message: 'ct: Apple erlaubt höchstens 30 Zeichen.' })
          .regex(/^[A-Za-z0-9._-]+$/, { message: 'ct: nur Buchstaben, Ziffern, Punkt, Minus, Unterstrich.' }),
        utm_campaign: z.string().regex(/^[a-z0-9_-]+$/, { message: 'utm_campaign: nur a–z, 0–9, - und _.' }),
        ...videoFelder(image),
        in_feed: z.boolean().default(true),
        draft: z.boolean().default(false),
      })
      .superRefine((d, ctx) => {
        if (d.h1_markiert && !d.h1.includes(d.h1_markiert)) {
          ctx.addIssue({ code: 'custom', path: ['h1_markiert'], message: 'h1_markiert muss wörtlich in h1 vorkommen.' });
        }
        pruefeVideo(d, ctx, false, 'Reel');
      }),
});

// ── FAQ: eine Datei pro Frage, Antwort im Text der Datei ─────────────────────────────────────────
const fragen = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/fragen' }),
  schema: z.object({
    frage: z.string().min(5).max(120, { message: 'frage: höchstens 120 Zeichen.' }),
    reihenfolge: z.number().int({ message: 'reihenfolge: ganze Zahl.' }),
  }),
});

// ── Sprach-Einstiege /tr/, /ar/ (Konzept Abschnitt 4). Bewusst leer, bis ein Muttersprachler gegengelesen hat. ──
const SPRACH_ORDNER = './src/content/sprachen';
const gibtSprachen = existsSync(SPRACH_ORDNER) && readdirSync(SPRACH_ORDNER).some((f) => /^[a-z]{2}\.md$/.test(f));
const sprachen = defineCollection({
  // Ohne Sprachdatei kein glob (spart Warnungen im Build-Log).
  loader: gibtSprachen ? glob({ pattern: '[a-z][a-z].md', base: SPRACH_ORDNER }) : () => [],
  schema: z.object({
    lang: z.enum(['tr', 'ar']),
    dir: z.enum(['ltr', 'rtl']),
    name: z.string(), // Name der Sprache in der Sprache selbst, z. B. „Türkçe“
    gegengelesen_von: z.string().min(2, {
      message: 'gegengelesen_von: Wer hat als Muttersprachler gegengelesen? Ohne Gegenlesung wird nichts veröffentlicht.',
    }),
    title: z.string().max(70),
    h1: z.string().max(80),
    text: z.string().max(400),
    schritte: z.array(z.string().max(140)).length(3),
    preis: z.string().max(400),
    button: z.string().max(40),
    hinweis: z.string().max(200),
    zur_deutschen_seite: z.string().max(60),
  }),
});

export const collections = { regal, reels, fragen, sprachen };
