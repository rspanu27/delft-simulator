"""Stamp every module with a content hash so browsers never mix an old cached file with a new one.

GitHub Pages lets browsers keep files for 10 minutes. ES modules import each other by plain relative paths, so after a
deploy a browser can run a new main.js against an old cached module (or the reverse). This rewrites the import map in
index.html to point every src/**/*.js at "<file>?v=<hash of its content>", and the entry script
the same way. It also lists them all as modulepreload: without that a browser finds out about each file only after reading
the one that imports it, a long chain of waits on a slow connection. Run it before each commit that changes code:  python tools/stamp.py
"""
import hashlib, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / 'index.html'
h = lambda p: hashlib.sha1(p.read_bytes()).hexdigest()[:10]

html = INDEX.read_text(encoding='utf-8')
m = re.search(r'(<script type="importmap">)(.*?)(</script>)', html, re.S)
imap = json.loads(m.group(2))
imports = {k: v for k, v in imap['imports'].items() if not k.startswith('./src/')}
for f in sorted((ROOT / 'src').rglob('*.js')):
    rel = './' + f.relative_to(ROOT).as_posix()
    imports[rel] = f'{rel}?v={h(f)}'
imap['imports'] = imports
html = html[:m.start(2)] + '\n' + json.dumps(imap, indent=1) + '\n' + html[m.end(2):]
html = re.sub(r'<script type="module" src="src/main\.js[^"]*"></script>',
              f'<script type="module" src="src/main.js?v={h(ROOT / "src" / "main.js")}"></script>', html)
ready = [imap['imports']['three'], imap['imports']['three/addons/'] + 'utils/BufferGeometryUtils.js'] + [v for k, v in imports.items() if k.startswith('./src/')]
links = '\n'.join(f'<link rel="modulepreload" href="{u}"' + (' crossorigin' if u.startswith('http') else '') + '>' for u in ready)
html, n = re.subn(r'<!-- preload -->.*?<!-- /preload -->', lambda _: f'<!-- preload -->\n{links}\n<!-- /preload -->', html, flags=re.S)
assert n == 1, 'index.html needs one <!-- preload --> ... <!-- /preload --> block after the import map'
INDEX.write_text(html, encoding='utf-8')

print(f'stamped {len(imports) - 2} modules')

assert all('?v=' in v for k, v in imports.items() if k.startswith('./src/')), 'every module must be stamped'
