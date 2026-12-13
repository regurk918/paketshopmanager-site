# Setzt vor jeden Selektor einer Mood-CSS-Datei [data-mood='n'], wo er noch fehlt.
# Grund: Astro bündelt die Mood-CSS VOR global.css – ohne höhere Spezifität gewinnen die globalen Regeln.
# Aufruf: python3 scripts/mood-praefix.py src/moods/story/story.css 2
import re, sys
pfad, n = sys.argv[1], sys.argv[2]
css = open(pfad, encoding='utf-8').read()
pre = f"[data-mood='{n}']"
aus, i, stapel = [], 0, []  # stapel: Art jedes offenen Blocks
while i < len(css):
    if css.startswith('/*', i):
        j = css.index('*/', i) + 2; aus.append(css[i:j]); i = j; continue
    j = i
    while j < len(css) and css[j] not in '{};' and not css.startswith('/*', j):
        j += 1
    if j >= len(css):
        aus.append(css[i:]); break
    if css.startswith('/*', j):
        aus.append(css[i:j]); i = j; continue
    teil, z = css[i:j], css[j]
    if z == '{':
        kopf = teil.strip()
        innen_keyframes = bool(stapel) and stapel[-1] == 'keyframes'
        if kopf.startswith('@keyframes'):
            stapel.append('keyframes'); aus.append(teil + '{')
        elif kopf.startswith('@font-face'):
            stapel.append('font'); aus.append(teil + '{')
        elif kopf.startswith('@'):
            stapel.append('media'); aus.append(teil + '{')
        elif innen_keyframes:
            stapel.append('frame'); aus.append(teil + '{')
        else:
            stapel.append('regel')
            lead = teil[: len(teil) - len(teil.lstrip())]
            sels = [s.strip() for s in kopf.split(',')]
            neu = []
            for s in sels:
                if s.startswith(':root') or s.startswith(pre) or s.startswith('html'):
                    neu.append(s)
                else:
                    neu.append(f'{pre} {s}')
            aus.append(lead + (',\n'.join(neu)) + ' {')
        i = j + 1
    elif z == '}':
        if stapel: stapel.pop()
        aus.append(teil + '}'); i = j + 1
    else:
        aus.append(teil + ';'); i = j + 1
open(pfad, 'w', encoding='utf-8').write(''.join(aus))
print('ok', pfad)
