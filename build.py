"""Join FleetYards and UEX to the read-only LIVE index made by SC Data Explorer."""
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import html, json, re, sqlite3

def read(p):
    return json.loads(Path(p).read_bytes())

cache=Path('.cache')
def api(name):
    return read(cache/(name+'.json'))['data']

history=Path('../SC Data Explorer/history')
snapshot=max(history.glob('LIVE-snapshot-*.core'))
meta=read(snapshot.with_suffix('.json'))
core=history/snapshot.read_text().strip()
db=sqlite3.connect(core.resolve().as_uri()+'?mode=ro&immutable=1',uri=True)
items={cn.split('.',1)[1].lower():(n,json.loads(stats),key) for cn,n,stats,key in db.execute(
    "SELECT classname,name,stats,key FROM summary JOIN records USING(id) WHERE classname LIKE 'EntityClassDefinition.%'")}
keys={rec[-1]:cn for cn,rec in items.items()}
types={
    'Shield':'Shield generator','PowerPlant':'Power plant','Cooler':'Cooler','QuantumDrive':'Quantum drive',
    'JumpDrive':'Jump module','Radar':'Radar','LifeSupportGenerator':'Life support','EMP':'EMP',
    'QuantumInterdictionGenerator':'Interdiction','WeaponGun':'Gun','MissileLauncher':'Missile rack',
    'Missile':'Missile','Bomb':'Bomb','TractorBeam':'Tractor beam','WeaponMining':'Mining laser',
    'SalvageHead':'Salvage head','SalvageModifier':'Salvage module','TowingBeam':'Towing beam',
    'ToolArm':'Tool arm','BombLauncher':'Bomb rack','GroundVehicleMissileLauncher':'Missile rack',
    'WeaponDefensive':'Countermeasure','Crafter':'Fabricator'}
def ports(load):
    for e in (load or {}).get('entries',[]):
        code=keys.get(e.get('entityClassReference')) or e['entityClassName'].lower()
        if code in items:
            name,stats,_=items[code]
            kind=stats.get('Type')
            if kind in types:
                yield (types[kind],name,stats.get('Size'))
        yield from ports(e.get('loadout'))

def parts(code):
    if code not in items:
        return []
    d=json.loads(db.execute('SELECT data FROM records WHERE key=?',(items[code][2],)).fetchone()[0])
    load=next((c.get('loadout') for c in d['Components'] if c['_type']=='SEntityComponentDefaultLoadoutParams'),None)
    counts=Counter(ports(load))
    return [[kind,name,size,n] for (kind,name,size),n in sorted(counts.items(),key=lambda kv:list(types.values()).index(kv[0][0]))]

fleet=read(cache/'fleet.json')
vehicles={v['id']:v for v in api('vehicles') if not v['is_addon']}
live=api('game_versions')['live']
prices=api('vehicles_purchases_prices')
usd={p['id_vehicle']:p for p in sorted(api('vehicles_prices'),key=lambda p:p['date_modified'])
     if p['currency']=='USD' and p['price']>0}

def costs(i,estimate=None):
    offers=[p for p in prices if p['id_vehicle']==i and p['price_buy']>0]
    if any(p['game_version']==live for p in offers):
        offers=[p for p in offers if p['game_version']==live]
    shops=sorted([[p['price_buy'],p['terminal_name'],p['game_version']] for p in offers])
    return dict(shops=shops,usd=usd.get(i,{}).get('price') or estimate or None,
                source='UEX' if i in usd else 'FleetYards' if estimate else None)

def clean(s):
    return re.sub('[^a-z0-9]','',html.unescape(s).lower())

aliases={'A2 Hercules':14,'Ares Inferno':17,'Ares Ion':18,'C2 Hercules':35,'C8R Pisces':37,
         'Genesis':91,'Gladius Pirate Edition':94,'HM6 Auxilia':272,'M2 Hercules':117,'MPUV':227,'Nova':137}
# UEX lists the Sabre Raven EX twice. Prefer the entry carrying a pledge price.
if 290 in vehicles and 291 in vehicles and vehicles[290]['slug']==vehicles[291]['slug']:
    del vehicles[291 if 290 in usd else 290]
lookup={clean(v['name']):i for i,v in vehicles.items()}
editions={31:30,32:30,40:39,42:41,43:41,48:47,53:52,98:97,123:122,124:122,129:128,135:134,
          144:143,160:159,167:166,195:194}
focus={
  'Avenger Stalker':['Bounty hunting','Light Fighter'],'Avenger Warlock':['Interdiction','Light Fighter'],
  'Vanguard Sentinel':['Electronic warfare','Heavy Fighter','Interdiction'],
  'Sabre Raven':['Interdiction','Medium Fighter'],'Sabre Raven EX':['Interdiction','Medium Fighter'],
  'Vanguard Harbinger':['Bomber','Heavy Fighter'],'Eclipse':['Stealth bomber','Bomber'],
  'Mercury Star Runner':['Data Running','Freight'],'Reliant Mako':['Reporting','Data Running'],
  'Scorpius Antares':['Interdiction','Heavy Fighter'],'Kraken':['Carrier','Freight'],
  'Storm AA':['Anti-Air','Tank'],'Razor EX':['Reconnaissance','Racing'],
  'Mantis':['Interdiction','Light Fighter'],'Cutlass Blue':['Interdiction','Medium Fighter'],
  'Guardian QI':['Interdiction','Heavy Fighter'],'Retaliator':['Gunship','Modular','Bomber'],
  'Cutter Scout':['Reconnaissance','Pathfinder'],'Avenger Titan':['Freight','Starter'],
  'F7C-R Hornet Tracker Mk I':['Reconnaissance','Pathfinder'],'F7C-R Hornet Tracker Mk II':['Reconnaissance','Pathfinder'],
  'F7C-S Hornet Ghost Mk I':['Stealth fighter','Medium Fighter'],'F7C-S Hornet Ghost Mk II':['Stealth fighter','Medium Fighter'],
  'Vulcan':['Repair','Refuelling'],'325a':['Light Fighter','Interdiction']}
roles={
  'Combat':'Snub Fighter|Light Fighter|Medium Fighter|Heavy Fighter|Stealth fighter|Gunship|Bomber|Stealth bomber|Interdiction|Bounty hunting|Electronic warfare|Minelayer|Frigate|Destroyer|Corvette|Battlecruiser|Anti-Air|Assault|Tank|Carrier|Dropship',
  'Freight & trade':'Freight|Merchant',
  'Exploration':'Pathfinder|Expedition|Reconnaissance|Science',
  'Mining & refining':'Mining|Refining',
  'Salvage':'Salvage',
  'Support':'Repair|Refuelling|Recovery|Cleaning',
  'Medical':'Medical',
  'Transport':'Dropship|Carrier|Passenger',
  'Racing':'Racing',
  'Touring':'Touring',
  'Intelligence':'Reconnaissance|Electronic warfare|Data Running|Reporting|Interdiction',
  'Construction':'Construction|Fabrication',
  'Multi-role':'Modular|Generalist',
  'Starter':'Starter'}
ships=[]
matched=set()
makers={}
for m in fleet:
    name=m['name']
    i=aliases.get(name,lookup.get(clean(name)))
    if i:
        assert i not in matched,name
        matched.add(i)
    maker=m['manufacturer']['code']
    makers[maker]=m['manufacturer']['name']
    if name=='MPUV': name='MPUV Tractor'
    stats=m['metrics']
    status='NPC' if not m['playerOwnable'] else 'Concept' if m['productionStatus']=='in-concept' else 'Flight ready'
    if name=='Javelin': status='Unconfirmed'
    slug=m['slug']
    other=[]
    for j,parent in editions.items():
        if i==parent:
            other.append(dict(name=vehicles[j]['name'],art='uex-135-concept.jpg' if j==135 else None,**costs(j)))
    ships.append(dict(id=slug,name=name,maker=maker,status=status,size='vehicle' if stats.get('isGroundVehicle') else stats.get('size') or 'capital',
        types=focus.get(name,m['fociLabels']),image=slug+'.webp',art=slug+'-concept.webp' if status=='Concept' else None,
        crew=m['crew'].get('label'),cargo=stats.get('cargo'),length=stats.get('length'),beam=stats.get('beam'),
        height=stats.get('height'),scm=m.get('speeds',{}).get('scmSpeed'),speed=m.get('speeds',{}).get('maxSpeed'),
        parts=[] if status=='Concept' else parts(m['scIdentifier'].lower()),editions=other,**costs(i,m.get('pledgePrice'))))

# UEX-only hulls use the matching family render when no dedicated image exists.
extra={
    125:('ARGO','snub','Freight','argo_mpuv','MPUV Tractor'),
    126:('ARGO','snub','Passenger','argo_mpuv_transport','MPUV Tractor'),
    243:('MISC','large','Construction',None,None),244:('ARGO','vehicle','Construction',None,None),
    258:('ARGO','vehicle','Assault','argo_atls_ikti','ATLS IKTI Akuma'),
    259:('ARGO','vehicle','Assault',None,'ATLS IKTI Akuma'),
    260:('ARGO','vehicle','Mining','argo_atls_geo_ikti','ATLS GEO'),
    261:('ARGO','vehicle','Mining',None,'ATLS GEO')}
for i,(maker,size,kind,code,base) in extra.items():
    v=vehicles[i]
    art=f'uex-{i}-concept.jpg' if not base else None
    image=next((s['image'] for s in ships if s['name']==base),art)
    ships.append(dict(id='uex-'+str(i),name=v['name'],maker=maker,status='Unconfirmed' if i>=258 else 'Concept' if v['is_concept'] else 'Flight ready',
        size=size,types=[kind],image=image,art=art,illustration=base,crew=v['crew'].split(',')[-1],cargo=v['scu'] or None,
        length=v['length'] or None,beam=v['width'] or None,height=v['height'] or None,parts=parts(code),editions=[],**costs(i)))

assert set(vehicles)==matched|set(editions)|set(extra),set(vehicles)-matched-set(editions)-set(extra)
assert len(set(s['id'] for s in ships))==len(ships)
for s in ships:
    s['roles']=[r for r,typeset in roles.items() if set(s['types']).intersection(typeset.split('|'))]
    assert s['roles'],s['name']
    for pic in (s['art'],s['image']):
        assert not pic or (Path('ships')/pic).is_file(),pic
payload=dict(makers=makers,roles={k:v.split('|') for k,v in roles.items()},ships=ships,build=meta['build'],version=live,
             date=datetime.fromtimestamp((cache/'vehicles.json').stat().st_mtime,timezone.utc).date().isoformat())
Path('catalog.js').write_text('const catalog = '+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8')
print(len(ships),'models,',len(editions),'editions,',len(makers),'manufacturers')
print(Counter(s['status'] for s in ships))
print({key:sum(bool(s[key]) for s in ships) for key in ['parts','shops','usd']})
print('Missing loadout:',[s['name'] for s in ships if s['status']=='Flight ready' and not s['parts']])
