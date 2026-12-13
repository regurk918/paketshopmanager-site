// 7-Segment-Ziffern für die Anzeigetafel („Jetzt dran: 17“). Ziffern werden gezeichnet, nicht generiert.
//   a
// f   b
//   g
// e   c
//   d
export type Segment = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

export const SEGMENTE: Record<Segment, { x: number; y: number; w: number; h: number }> = {
  a: { x: 12, y: 0, w: 36, h: 10 },
  b: { x: 50, y: 10, w: 10, h: 38 },
  c: { x: 50, y: 58, w: 10, h: 38 },
  d: { x: 12, y: 96, w: 36, h: 10 },
  e: { x: 0, y: 58, w: 10, h: 38 },
  f: { x: 0, y: 10, w: 10, h: 38 },
  g: { x: 12, y: 48, w: 36, h: 10 },
};

const KARTE: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
};

export function an(zeichen: string): Set<string> {
  return new Set((KARTE[zeichen] ?? '').split(''));
}
