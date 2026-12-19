"""Download CC0 Poly Haven textures into the shared cache tools/textures/cache/<id>/ (gitignored).
Plain python3 (no packages). Run: python3 tools/textures/fetch.py [list.json]
Default list: tools/textures/list.json (the shell). A room passes its own list, e.g.
tools/rooms/kitchen/textures.json; the LICENSES.md is written next to the list file.
Each entry: {"id": "wood_floor", "res": "2k"}. Maps: diffuse (sRGB), nor_gl (OpenGL normal), rough."""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache')
MAPS = {'Diffuse': 'diff', 'nor_gl': 'nor_gl', 'Rough': 'rough'}
# Poly Haven refuses Python's default user agent; send a generic one.
HEADERS = {'User-Agent': 'texture-fetch/1.0'}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=120)

def fetch(asset, res):
    info = json.load(get(f'https://api.polyhaven.com/files/{asset}'))
    out = os.path.join(CACHE, asset); os.makedirs(out, exist_ok=True)
    got = []
    for key, short in MAPS.items():
        entry = info.get(key, {}).get(res, {}).get('jpg') or info.get(key, {}).get(res, {}).get('png')
        if not entry: continue
        ext = entry['url'].rsplit('.', 1)[-1]
        path = os.path.join(out, f'{asset}_{short}_{res}.{ext}')
        if not os.path.exists(path):
            tmp = f'{path}.{os.getpid()}.part'   # several rooms may fetch at once
            open(tmp, 'wb').write(get(entry['url']).read())
            os.replace(tmp, path)
        got.append(os.path.basename(path))
    return got

def main():
    source = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, 'list.json')
    wanted = json.load(open(source))
    lines = ['# Texture licences', '', 'All textures are CC0 from Poly Haven (https://polyhaven.com/license). Downloaded by tools/textures/fetch.py.', '']
    for item in wanted:
        files = fetch(item['id'], item.get('res', '2k'))
        print(item['id'], files)
        lines.append(f"- `{item['id']}` · https://polyhaven.com/a/{item['id']} · CC0 · {', '.join(files)}")
    out = os.path.join(os.path.dirname(source), 'LICENSES.md')
    # Keep every other section (own textures, models): only the texture list above the first '## ' is rewritten.
    rest = ''
    if os.path.exists(out):
        old = open(out).read()
        rest = old[old.index('\n## '):] if '\n## ' in old else ''
    open(out, 'w').write('\n'.join(lines) + '\n' + rest)

if __name__ == '__main__':
    main()
