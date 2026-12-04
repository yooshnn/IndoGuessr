"""index.html from src/game.html: inlines the Hangul reader and, if given, the Street View key.
Without a key the game runs without photos (signs and map only)."""
import re


def build(root, out_path, key=''):
    page = open(f'{root}/src/game.html', encoding='utf-8').read()
    hangul = open(f'{root}/src/hangul.js', encoding='utf-8').read()
    hangul = '\n'.join(l for l in hangul.split('\n') if 'module.exports' not in l)
    assert '/*HANGUL*/' in page and "const SV_KEY='';" in page
    page = page.replace('/*HANGUL*/', hangul).replace("const SV_KEY='';", f"const SV_KEY='{key}';")
    open(out_path, 'w', encoding='utf-8').write(page)
    print(f'page: {out_path} ({len(page) // 1024} KB, {"with" if key else "no"} Street View key)')
