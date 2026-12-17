# Schneidet die Überschriften-Schrift für /vi/: Bricolage Grotesque (SIL OFL 1.1, @fontsource-variable/bricolage-grotesque)
# im selben Schnitt wie src/assets/fonts/bricolage-800.woff2 (Gewicht 800, optische Größe 96, Breite 84), mit allen
# Zeichen von bricolage-800.woff2 (Latein, Latin-1, ı, Anführungszeichen, €, …) und dazu dem, was Vietnamesisch braucht:
#   Ă ă Đ đ Ĩ ĩ Ũ ũ Ơ ơ Ư ư (U+0102–0103, 0110–0111, 0128–0129, 0168–0169, 01A0–01A1, 01AF–01B0),
#   der ganze Block U+1EA0–1EF9 (Ạ … ỹ, auch alle Zeichen mit gestapelten Akzenten wie Ở ẫ ỗ) und ₫ (U+20AB).
# → src/assets/fonts/bricolage-800-vi.woff2. Eine Datei statt einer Ergänzung zu bricolage-800.woff2: So steht eine
# vietnamesische Überschrift immer ganz in Bricolage oder (falls die Datei zu spät kommt, font-display: optional) ganz
# in der Systemschrift, nie gemischt mitten im Wort. Nur /vi/ verweist auf sie (html[lang='vi'] in
# src/styles/global.css) und lädt sie vor; /vi/ lädt bricolage-800.woff2 dafür nicht (gleiche Bytes wie zwei Dateien).
# Vietnamesischer Text der Seite steht in NFC (fertig zusammengesetzte Zeichen, der Build prüft das); kombinierende
# Akzente (U+0300 …) sind deshalb nicht in der Untermenge.
# Die Ausgabe ist reproduzierbar: zweimal laufen lassen ergibt dieselben Bytes (Zeitstempel aus der Quelle).
# Aufruf aus dem Projektordner: python3 scripts/schrift-vi.py   (braucht fontTools: pip install fonttools brotli)
import os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from fontTools.merge import Merger

wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
quelle = os.path.join(wurzel, 'node_modules/@fontsource-variable/bricolage-grotesque/files')
ziel = os.path.join(wurzel, 'src/assets/fonts/bricolage-800-vi.woff2')

VIETNAMESISCH = (
    [0x102, 0x103, 0x110, 0x111, 0x128, 0x129, 0x168, 0x169, 0x1A0, 0x1A1, 0x1AF, 0x1B0]
    + list(range(0x1EA0, 0x1EFA))
    + [0x20AB]
)
# Dieselben Zeichen wie die Überschriften-Schrift der anderen lateinischen Seiten, damit nichts fehlt, was dort geht.
zeichen = sorted(set(TTFont(os.path.join(wurzel, 'src/assets/fonts/bricolage-800.woff2')).getBestCmap()) | set(VIETNAMESISCH))

stempel = TTFont(os.path.join(quelle, 'bricolage-grotesque-latin-standard-normal.woff2'))['head'].modified

with tempfile.TemporaryDirectory() as tmp:
    teile = []
    for teil in ['latin', 'vietnamese']:
        f = TTFont(os.path.join(quelle, f'bricolage-grotesque-{teil}-standard-normal.woff2'))
        # Derselbe Schnitt wie bricolage-800.woff2 („Bricolage Grotesque 96pt ExtraBold“, Breitenklasse 4): an den
        # Vorschubbreiten nachgemessen, wdth 84 ergibt dort exakt dieselben Breiten (A 519, n 465, o 463, W 755, m 708).
        statisch = instancer.instantiateVariableFont(f, {'wght': 800, 'opsz': 96, 'wdth': 84})
        statisch.flavor = None
        pfad = os.path.join(tmp, f'{teil}.ttf')
        statisch.save(pfad)
        teile.append(pfad)
    zusammen = os.path.join(tmp, 'bricolage-800-vi.ttf')
    Merger().merge(teile).save(zusammen)

    optionen = subset.Options()
    optionen.flavor = 'woff2'
    optionen.layout_features = ['kern', 'liga', 'calt', 'locl', 'ccmp', 'mark', 'mkmk', 'case', 'tnum', 'lnum']
    optionen.name_IDs = ['*']
    optionen.notdef_outline = True
    font = TTFont(zusammen, recalcTimestamp=False)
    font['head'].created = font['head'].modified = stempel
    s = subset.Subsetter(optionen)
    s.populate(unicodes=zeichen)
    s.subset(font)
    font.flavor = 'woff2'
    font.save(ziel)

cmap = TTFont(ziel).getBestCmap()
fehlt = [hex(z) for z in zeichen if z not in cmap]
print(f'{ziel}: {os.path.getsize(ziel)} Bytes, {len(cmap)} Zeichen' + (f', FEHLT: {fehlt}' if fehlt else ''))
