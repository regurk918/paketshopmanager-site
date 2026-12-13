// Videos liegen neben ihrer index.md im Inhaltsordner. Vite kopiert sie beim Bauen nach /_astro/
// (mit Hash und Basis-Pfad). Hier wird der relative Pfad aus der Inhaltsdatei zur fertigen URL.
import type { ImageMetadata } from 'astro';

const VIDEOS = import.meta.glob<string>('/src/content/**/*.mp4', {
  query: '?url',
  import: 'default',
  eager: true,
});

export interface Clip {
  mp4: string;
  av1?: string;
  poster: ImageMetadata;
  alt: string;
  transcript: string;
  dauer: number;
  titel: string;
}

interface MitVideo {
  video?: string;
  video_av1?: string;
  poster?: ImageMetadata;
  alt?: string;
  transcript?: string;
  duration_s?: number;
}

function aufloesen(dateiPfad: string, relativ: string): string {
  const ordner = '/' + dateiPfad.replace(/^\.?\//, '').replace(/\/[^/]+$/, '');
  const ziel = `${ordner}/${relativ.replace(/^\.\//, '')}`;
  const gefunden = VIDEOS[ziel];
  if (!gefunden) throw new Error(`Video nicht gefunden: ${ziel} (aus ${dateiPfad})`);
  return gefunden;
}

/** Liefert einen fertigen Clip oder null, wenn die Datei kein Video hat. */
export function clipAus(data: MitVideo & { title?: string }, dateiPfad: string | undefined): Clip | null {
  if (!data.video || !data.poster || !dateiPfad) return null;
  return {
    mp4: aufloesen(dateiPfad, data.video),
    av1: data.video_av1 ? aufloesen(dateiPfad, data.video_av1) : undefined,
    poster: data.poster,
    alt: data.alt ?? '',
    transcript: data.transcript ?? '',
    dauer: data.duration_s ?? 0,
    titel: data.title ?? '',
  };
}
