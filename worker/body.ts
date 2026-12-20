/** Body einer Anfrage lesen, höchstens `grenze` Bytes; null = zu groß. Zählt beim Lesen mit, weil Content-Length fehlen
 *  oder falsch sein kann, und bricht ab, sobald die Grenze überschritten ist. */
export async function leseBytes(request: Request, grenze: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('Content-Length') || '0') > grenze) return null;
  if (!request.body) return new Uint8Array(0);
  const leser = request.body.getReader();
  const teile: Uint8Array[] = [];
  let summe = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    summe += value.byteLength;
    if (summe > grenze) {
      await leser.cancel();
      return null;
    }
    teile.push(value);
  }
  const alles = new Uint8Array(summe);
  let pos = 0;
  for (const t of teile) {
    alles.set(t, pos);
    pos += t.byteLength;
  }
  return alles;
}
