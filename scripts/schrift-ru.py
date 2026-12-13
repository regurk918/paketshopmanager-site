# Schneidet die Überschriften-Schrift für /ru/: Geologica 800 (SIL OFL) mit Latein, Ziffern, Satzzeichen, €, №
# und dem russischen Alphabet → src/assets/fonts/geologica-800-ru.woff2 (ca. 12 KB).
# Aufruf aus dem Projektordner: python3 scripts/schrift-ru.py   (braucht fontTools: pip install fonttools brotli)
import os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from fontTools.merge import Merger

wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
quelle = os.path.join(wurzel, 'node_modules/@fontsource-variable/geologica/files')
ziel = os.path.join(wurzel, 'src/assets/fonts/geologica-800-ru.woff2')

with tempfile.TemporaryDirectory() as tmp:
    teile = []
    for teil in ['latin', 'cyrillic']:
        f = TTFont(os.path.join(quelle, f'geologica-{teil}-wght-normal.woff2'))
        statisch = instancer.instantiateVariableFont(f, {'wght': 800})
        statisch.flavor = None
        pfad = os.path.join(tmp, f'{teil}.ttf')
        statisch.save(pfad)
        teile.append(pfad)
    zusammen = os.path.join(tmp, 'geologica-800.ttf')
    Merger().merge(teile).save(zusammen)

    zeichen = (
        list(range(0x20, 0x7F))
        + [0xA0, 0xAB, 0xBB, 0xB7, 0xD7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2026, 0x20AC, 0x2116, 0x2212]
        + list(range(0x410, 0x450)) + [0x401, 0x451]
    )
    optionen = subset.Options()
    optionen.flavor = 'woff2'
    optionen.layout_features = ['kern', 'liga', 'calt', 'locl', 'case', 'tnum', 'lnum']
    optionen.name_IDs = ['*']
    optionen.notdef_outline = True
    font = TTFont(zusammen)
    s = subset.Subsetter(optionen)
    s.populate(unicodes=zeichen)
    s.subset(font)
    font.flavor = 'woff2'
    font.save(ziel)

print(f'{ziel}: {os.path.getsize(ziel)} Bytes, {len(TTFont(ziel).getBestCmap())} Zeichen')
