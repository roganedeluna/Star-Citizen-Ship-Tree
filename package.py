"""Create a standalone file with all resources embedded. Run from this directory."""
from pathlib import Path
from base64 import b64encode
import json, re

def resource(name):
    content=Path(name).read_bytes()
    if name.endswith('.svg'):
        mime='image/svg+xml'
    elif content.startswith(b'wOF2'):
        mime='font/woff2'
    elif content.startswith(b'RIFF'):
        mime='image/webp'
    elif content.startswith(b'\x89PNG'):
        mime='image/png'
    elif content.startswith(b'\xff\xd8'):
        mime='image/jpeg'
    else:
        raise ValueError(name)
    return 'data:'+mime+';base64,'+b64encode(content).decode()

def source(name):
    return Path(name).read_text(encoding='utf8')

catalog=json.loads(source('catalog.js').split('=',1)[1].strip().removesuffix(';'))
files={'brands/'+code+'.png' for code in catalog['makers']}
for ship in catalog['ships']:
    for entry in [ship,*ship['editions']]:
        for key in ('image','art'):
            if entry.get(key):
                files.add('ships/'+entry[key])
missing=[name for name in files if not Path(name).is_file()]
if missing:
    raise SystemExit(f'{len(missing)} missing images. Run python fetch.py before packaging.')
assets={name:resource(name) for name in sorted(files)}
page=source('index.html').replace('mark.svg',resource('mark.svg'))
css=re.sub(r'url\(([^)]+)\)',lambda m:'url('+resource(m[1])+')',source('style.css'))
licenses='\n'.join(source(p) for p in Path('fonts').glob('*.txt'))
page=page.replace('<link rel="stylesheet" href="style.css">','<style>\n/*'+licenses+'*/\n'+css+'</style>')
page=re.sub(r'<script defer src="[^"]+"></script>','',page)
script=('window.embeddedAssets='+json.dumps(assets)+';\n'+source('catalog.js')+'\n'+source('app.js'))
assert '</script' not in script.lower()
page=page.replace('</body>','<script>\n'+script+'\n</script>\n</body>')
out=Path('Star Citizen Ship Tree.html')
out.write_text(page,encoding='utf8')
print(out,len(assets),'images',out.stat().st_size,'bytes')
