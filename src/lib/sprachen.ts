// Gegengelesene Sprach-Einstiege (src/content/sprachen/tr.md, ar.md). Heute: keine.
import { getCollection } from 'astro:content';

const DATEIEN = import.meta.glob('/src/content/sprachen/[a-z][a-z].md');

export async function sprachSeiten() {
  if (Object.keys(DATEIEN).length === 0) return [];
  return getCollection('sprachen');
}
