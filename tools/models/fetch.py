"""Download CC0 Poly Haven models (glTF, 1k or 2k textures) into tools/textures/cache/models/<id>/ (gitignored).
Plain python3. Run: python3 tools/models/fetch.py tools/rooms/<room>/models.json
models.json: [{"id": "sofa_02", "res": "1k"}]. Appends a "Models" section to the room's LICENSES.md."""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(os.path.dirname(HERE), 'textures', 'cache', 'models')
HEADERS = {'User-Agent': 'texture-fetch/1.0'}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=180)


def save(url, path):
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f'{path}.{os.getpid()}.part'
    open(tmp, 'wb').write(get(url).read())
    os.replace(tmp, path)


def fetch(asset, res):
    info = json.load(get(f'https://api.polyhaven.com/files/{asset}'))
    g = info['gltf'][res]['gltf']
    out = os.path.join(CACHE, asset, res)
    main = os.path.join(out, os.path.basename(g['url']))
    save(g['url'], main)
    for rel, entry in g.get('include', {}).items():
        save(entry['url'], os.path.join(out, rel))
    return main


def main():
    source = os.path.abspath(sys.argv[1])
    wanted = json.load(open(source))
    lines = ['', '## Models', '', 'CC0 models from Poly Haven (https://polyhaven.com/license), fetched by tools/models/fetch.py.', '']
    for item in wanted:
        path = fetch(item['id'], item.get('res', '1k'))
        print(item['id'], path)
        lines.append(f"- `{item['id']}` · https://polyhaven.com/a/{item['id']} · CC0")
    lic = os.path.join(os.path.dirname(source), 'LICENSES.md')
    text = open(lic).read() if os.path.exists(lic) else '# Licences\n'
    if '## Models' in text:
        text = text[:text.index('\n## Models')]
    open(lic, 'w').write(text.rstrip('\n') + '\n' + '\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
