# Schneidet die Schriften für /hy/ aus Noto Sans Armenian (SIL OFL 1.1, @fontsource-variable/noto-sans-armenian):
# Weder Bricolage (Überschriften) noch die Systemschrift-Kette sind für Armenisch verlässlich, deshalb setzt /hy/
# Überschriften UND Fließtext in Noto Sans Armenian. Drei feste Schnitte, je mit Latein, Ziffern, Satzzeichen, €
# und dem ganzen armenischen Block (U+0531–U+058F, auch ։ ՞ ՜ ՝ ՛ ֊ und ֏):
#   src/assets/fonts/noto-sans-armenian-800.woff2   Überschriften und Knöpfe: Gewicht 800, Breite 80 (schmal wie Bricolage)
#   src/assets/fonts/noto-sans-armenian-400.woff2   Fließtext normal
#   src/assets/fonts/noto-sans-armenian-700.woff2   Fließtext fett (500 nimmt 400, 600 nimmt 700)
# Quelle: @fontsource-variable/noto-sans-armenian 5.3.1 (devDependency, nur für dieses Script; der Build nutzt die
# drei fertigen Dateien). Die Ausgabe ist reproduzierbar: zweimal laufen lassen ergibt dieselben Bytes.
# Aufruf aus dem Projektordner: python3 scripts/schrift-hy.py   (braucht fontTools: pip install fonttools brotli)
import os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from fontTools.merge import Merger

wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
quelle = os.path.join(wurzel, 'node_modules/@fontsource-variable/noto-sans-armenian/files')
ziele = {
    800: (80, 'noto-sans-armenian-800.woff2'),
    400: (100, 'noto-sans-armenian-400.woff2'),
    700: (100, 'noto-sans-armenian-700.woff2'),
}

zeichen = (
    list(range(0x20, 0x7F))  # Latein
    + list(range(0xA0, 0x100))  # Latin-1: «», ·, ×, ©, ü, ö, ä …
    + [0x131, 0x2010, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2024, 0x2026, 0x20AC, 0x2212]
    + list(range(0x531, 0x590))  # Armenisch, mit ։ (0589), ֊ (058A), ՚–՟ (055A–055F), և (0587), ֏ (058F)
)

stempel = TTFont(os.path.join(quelle, 'noto-sans-armenian-armenian-standard-normal.woff2'))['head'].modified

with tempfile.TemporaryDirectory() as tmp:
    for gewicht, (breite, name) in ziele.items():
        teile = []
        for teil in ['latin', 'armenian']:
            f = TTFont(os.path.join(quelle, f'noto-sans-armenian-{teil}-standard-normal.woff2'))
            statisch = instancer.instantiateVariableFont(f, {'wght': gewicht, 'wdth': breite})
            statisch.flavor = None
            pfad = os.path.join(tmp, f'{teil}-{gewicht}.ttf')
            statisch.save(pfad)
            teile.append(pfad)
        zusammen = os.path.join(tmp, f'noto-{gewicht}.ttf')
        Merger().merge(teile).save(zusammen)

        optionen = subset.Options()
        optionen.flavor = 'woff2'
        optionen.layout_features = ['kern', 'liga', 'calt', 'locl', 'ccmp', 'mark', 'mkmk', 'case', 'tnum', 'lnum']
        optionen.name_IDs = ['*']
        optionen.notdef_outline = True
        # Ohne Zeitstempel des Laufs (fontTools setzt beim Speichern „jetzt“ ein): beide Daten aus der Quelle, dann
        # ergibt dieselbe Quelle Byte für Byte dieselben Dateien (nachprüfbar mit git diff).
        font = TTFont(zusammen, recalcTimestamp=False)
        font['head'].created = font['head'].modified = stempel
        s = subset.Subsetter(optionen)
        s.populate(unicodes=zeichen)
        s.subset(font)
        font.flavor = 'woff2'
        ziel = os.path.join(wurzel, 'src/assets/fonts', name)
        font.save(ziel)
        cmap = TTFont(ziel).getBestCmap()
        fehlt = [hex(z) for z in range(0x531, 0x557)] + [hex(z) for z in range(0x561, 0x588)] + [hex(z) for z in (0x589, 0x55D, 0x55E, 0x55C, 0x55B, 0xAB, 0xBB)]
        fehlt = [z for z in fehlt if int(z, 16) not in cmap]
        print(f'{ziel}: {os.path.getsize(ziel)} Bytes, {len(cmap)} Zeichen' + (f', FEHLT: {fehlt}' if fehlt else ''))
