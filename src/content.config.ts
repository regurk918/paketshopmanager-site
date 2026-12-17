// Inhaltsmodell „Datei rein, Block da“ (Konzept Abschnitt 6).
// Jede Regel hier bricht den Build mit einer deutschen Meldung ab, wenn eine Datei sie verletzt.
// Weitere Prüfungen (Tabu-Wörter, Dateigrößen, Preis neben „gratis“): src/integrations/inhalt-pruefung.mjs
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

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

// Sprachen der Übersetzungen (Deutsch ist die Quelle). „gegengelesen_von“ ist nur ein Status für die Pflege:
// fehlt er, gilt der Text als noch nicht von einem Muttersprachler gegengelesen. Er blockiert nichts und wird nie angezeigt.
const gegengelesen = z.string().min(2).optional();
const uebersetzungsId = ({ entry }: { entry: string }) => entry.replace(/\.md$/, '');

// ── Das Regal: der begrenzte Feed. Quelle: regal/de/<ordner>/index.md (+ Medien). ──────────────────
const regal = defineCollection({
  loader: glob({ pattern: 'de/*/index.md', base: './src/content/regal', generateId: ({ entry }) => entry.split('/')[1] }),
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
        pinned: z.boolean().default(false),
        draft: z.boolean().default(false),
        // Optional: Platz auf der Startseite statt im Feed (Hero-Clip auf „/“ oder Erklärvideo in Slide 03).
        slot: z.enum(['hero', 'erklaervideo']).optional(),
        in_feed: z.boolean().optional(),
      })
      .superRefine((d, ctx) => {
        pruefeVideo(d, ctx, d.type === 'reel' || d.type === 'clip' || !!d.slot, `type „${d.type}“`);
      }),
});

// ── Übersetzungen des Regals: regal/<en|tr|ar|ru|hy|vi>/<ordner>.md – nur Texte; Typ, Datum, Medien kommen aus de/ ──
const regalText = defineCollection({
  loader: glob({ pattern: '{en,tr,ar,ru,hy,vi}/*.md', base: './src/content/regal', generateId: uebersetzungsId }),
  schema: z.object({
    title: z.string().min(3).max(60, { message: 'title: höchstens 60 Zeichen.' }),
    alt: z.string().min(10).max(200).optional(),
    transcript: z.string().min(20).max(400).optional(),
    gegengelesen_von: gegengelesen,
  }),
});

// ── Kampagnen-Reels = Landepfade /<ordnername>/ (Quelle: reels/de/<ordner>/index.md) ──────────────
const reels = defineCollection({
  loader: glob({ pattern: 'de/*/index.md', base: './src/content/reels', generateId: ({ entry }) => entry.split('/')[1] }),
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

// ── Texte der Reel-Landepfade: reels/<en|tr|ar|ru|hy|vi>/<ordner>.md (gleiche Kampagne, gleiches Video) ──────
const reelText = defineCollection({
  loader: glob({ pattern: '{en,tr,ar,ru,hy,vi}/*.md', base: './src/content/reels', generateId: uebersetzungsId }),
  schema: z
    .object({
      title: z.string().min(3).max(60, { message: 'title: höchstens 60 Zeichen.' }),
      h1: z.string().min(5).max(80, { message: 'h1: höchstens 80 Zeichen.' }),
      h1_markiert: z.string().min(2).max(8).optional(),
      subline: z.string().min(20).max(260, { message: 'subline: höchstens 260 Zeichen.' }),
      alt: z.string().min(10).max(200).optional(),
      transcript: z.string().min(20).max(400).optional(),
      gegengelesen_von: gegengelesen,
    })
    .superRefine((d, ctx) => {
      if (d.h1_markiert && !d.h1.includes(d.h1_markiert)) {
        ctx.addIssue({ code: 'custom', path: ['h1_markiert'], message: 'h1_markiert muss wörtlich in h1 vorkommen.' });
      }
    }),
});

// ── FAQ: eine Datei pro Frage, Antwort im Text. Quelle fragen/de/, Übersetzungen fragen/<sprache>/ ──
const fragen = defineCollection({
  loader: glob({ pattern: 'de/*.md', base: './src/content/fragen', generateId: ({ entry }) => entry.split('/')[1].replace(/\.md$/, '') }),
  schema: z.object({
    frage: z.string().min(5).max(120, { message: 'frage: höchstens 120 Zeichen.' }),
    reihenfolge: z.number().int({ message: 'reihenfolge: ganze Zahl.' }),
  }),
});
const fragenText = defineCollection({
  loader: glob({ pattern: '{en,tr,ar,ru,hy,vi}/*.md', base: './src/content/fragen', generateId: uebersetzungsId }),
  schema: z.object({
    frage: z.string().min(5).max(140, { message: 'frage: höchstens 140 Zeichen.' }),
    gegengelesen_von: gegengelesen,
  }),
});

export const collections = { regal, regalText, reels, reelText, fragen, fragenText };
