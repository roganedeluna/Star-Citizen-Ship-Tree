"""Download public reference data for an offline build. No credentials required."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse
import subprocess, json, re, sys, time

cache=Path('.cache')
cache.mkdir(exist_ok=True)
for folder in ('ships','brands','fonts'):
    Path(folder).mkdir(exist_ok=True)

def fetch(dest,url,refresh=False):
    path=Path(dest)
    if path.is_file() and not refresh:
        return True
    if urlparse(url).hostname not in ('api.fleetyards.net','fleetyards.net','api.uexcorp.uk',
                                      'cdn.jsdelivr.net','assets.uexcorp.space','cdn.uexcorp.space'):
        raise ValueError(url)
    tmp=path.with_suffix('.part')
    result=subprocess.run(['curl','--proto','=https','-fsSL','--retry','2','--max-time','40',
                           '--max-filesize','20000000',url,'-o',str(tmp)])
    if not result.returncode and tmp.stat().st_size>40:
        raw=tmp.read_bytes()
        if path.suffix=='.json':
            json.loads(raw)
        elif path.suffix!='.txt' and not raw.startswith((b'RIFF',b'\x89PNG',b'\xff\xd8',b'wOF2')):
            print('Invalid',dest,flush=True)
            return False
        tmp.replace(path)
        return True
    print('Failed',dest,flush=True)
    return False

def main():
    refresh='--refresh' in sys.argv
    for key in ['vehicles','vehicles_prices','vehicles_purchases_prices','game_versions']:
        if not fetch(cache/(key+'.json'),'https://api.uexcorp.uk/2.0/'+key,refresh):
            raise RuntimeError(key)
    models=[]
    page=1
    while True:
        dest=cache/('models'+(str(page) if page>1 else '')+'.json')
        if not fetch(dest,f'https://api.fleetyards.net/v1/models?perPage=240&page={page}',refresh):
            raise RuntimeError(dest)
        result=json.loads(dest.read_bytes())
        models+=result['items']
        if page>=result['meta']['pagination']['totalPages']:
            break
        page+=1
    (cache/'fleet.json').write_text(json.dumps(models),encoding='utf8')
    tasks={}
    for m in models:
        code=m['manufacturer']['code']
        slug=m['slug']
        assert re.fullmatch('[A-Z0-9]+',code) and re.fullmatch('[a-z0-9-]+',slug)
        icon=m['manufacturer'].get('icon') or m['manufacturer'].get('logo')
        if icon:
            tasks[f'brands/{code}.png']=icon['url']
        photo=m['media'].get('angledViewColored') or m['media']['angledView']
        tasks[f'ships/{slug}.webp']=photo['smallUrl']
        if m['productionStatus']=='in-concept':
            tasks[f'ships/{slug}-concept.webp']=m['media']['storeImage']['mediumUrl']
    for v in json.loads((cache/'vehicles.json').read_bytes())['data']:
        if v['id'] in (135,243,244):
            tasks[f"ships/uex-{v['id']}-concept.jpg"]=v['url_photo']
    if '--links' in sys.argv:
        # Keep only the public image locations. Never persist credentials or query strings.
        for url in tasks.values():
            u=urlparse(url)
            if (u.scheme!='https' or u.netloc not in {'api.fleetyards.net','fleetyards.net',
                    'assets.uexcorp.space','cdn.uexcorp.space'} or u.query or u.fragment
                    or any(ch in url for ch in '"<>')):
                raise ValueError('Unexpected public image address')
        Path('media.js').write_text('window.publicMedia = '+json.dumps(tasks,indent=2,sort_keys=True)+';\n',encoding='utf8')
        print(len(tasks),'public image links')
        return
    for font,weight in [('rajdhani',600),('rajdhani',700),('barlow',500),('barlow',600)]:
        base='https://cdn.jsdelivr.net/npm/@fontsource/'+font+'@5/'
        tasks[f'fonts/{font}-{weight}.woff2']=base+f'files/{font}-latin-{weight}-normal.woff2'
        tasks[f'fonts/{font}.txt']=base+'LICENSE'
    def download(item):
        ok=fetch(*item)
        time.sleep(.25)
        return ok
    with ThreadPoolExecutor(4) as pool:
        done=sum(pool.map(download,tasks.items()))
        print(done, 'of',len(tasks),'assets')
        if done!=len(tasks):
            raise SystemExit('Some assets failed. Run fetch.py again to retry them.')
if __name__=='__main__':
    main()
