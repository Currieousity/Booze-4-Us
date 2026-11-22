"""Package the implemented screens as an offline HTML preview and source zip.

No runtime dependencies, build service, registration, or publication is used.
The multi-file dist/ remains the authoritative, readable implementation.
"""
from pathlib import Path
import base64
import re
from urllib.parse import quote
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
OUT = ROOT / 'artifacts'
OUT.mkdir(exist_ok=True)


def data_uri(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


html = (DIST / 'index.html').read_text()
css = (DIST / 'styles.css').read_text()
for font in ['TitanOne-Regular.ttf', 'Nunito-Variable.ttf']:
    css = css.replace('./assets/fonts/' + font, data_uri(DIST / 'assets/fonts' / font, 'font/ttf'))
html = re.sub(r'    <link rel="preload"[^>]+>\n', '', html)
html = html.replace('<link rel="stylesheet" href="./styles.css">', '<style>\n' + css + '\n</style>')
html = html.replace('./assets/favicon.svg', 'data:image/svg+xml,' + quote((DIST / 'assets/favicon.svg').read_text(), safe=''))

modules = []
for name in ['fixtures.js', 'state.js', 'components.js', 'app.js']:
    source = (DIST / name).read_text()
    source = re.sub(r'^import [^\n]+\n', '', source, flags=re.MULTILINE)
    source = re.sub(r'^export ', '', source, flags=re.MULTILINE)
    modules.append(source)
script = '\n\n'.join(modules)
script = script.replace('const standalonePreview = false;', 'const standalonePreview = true;')
script = script.replace('./assets/khaotic-wordmark.png', data_uri(DIST / 'assets/khaotic-wordmark.png', 'image/png'))
script = script.replace('./assets/art.svg#', '#')
assert '</script' not in script.lower(), 'Inline script must not contain a closing script tag'
html = html.replace('<script type="module" src="./app.js"></script>', '<script type="module">\n' + script + '\n</script>')
sprite = (DIST / 'assets/art.svg').read_text().replace('<svg xmlns="http://www.w3.org/2000/svg">', '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">', 1)
html = html.replace('<body>', '<body>\n' + sprite)
assert not re.search(r'(src|href)="\./|url\([\'"]?\./', html), 'Standalone artifact has an unresolved local asset'
(OUT / 'KHAOTIC-preview.html').write_text(html)

with zipfile.ZipFile(OUT / 'KHAOTIC-source.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(ROOT.rglob('*')):
        relative = path.relative_to(ROOT)
        if path.is_file() and relative.parts[0] not in {'.git', '.data', '.vercel', '.openai', 'artifacts', 'node_modules', '__pycache__'} and (not path.name.startswith('.env') or path.name == '.env.example'):
            archive.write(path, Path('khaotic') / relative)

print('Created artifacts/KHAOTIC-preview.html (offline; open directly in a browser)')
print('Created artifacts/KHAOTIC-source.zip (complete project source)')
(OUT / 'KHAOTIC-multiplayer.zip').write_bytes((OUT / 'KHAOTIC-source.zip').read_bytes())
print('Created artifacts/KHAOTIC-multiplayer.zip (server + screens + instructions)')
