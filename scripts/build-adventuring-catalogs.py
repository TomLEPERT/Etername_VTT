"""Génère les quatre catalogues d'équipement depuis le tableau utilisateur.

Le script s'utilise exclusivement sur une copie du projet : pas d'écriture de
mondes Foundry ni de modification d'Items appartenant à des personnages.
Les descriptions non renseignées restent vides, sans invention de règles.
"""
from pathlib import Path
import json, re, unicodedata

ROOT = Path(__file__).resolve().parent.parent
# Le tableau utilisateur est conservé dans les sources du projet pour reconstruire les packs.
FALLBACK = ROOT / 'data/sources/materiel-aventurier.md'


def slug(value):
    basic = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', basic).strip('-')


def parse_source(text):
    rows, category = [], None
    for line in text.splitlines():
        if line.startswith('#### Les consommables'):
            pass
        if not line.startswith('|'): continue
        cells = [c.strip().replace('\xa0', ' ') for c in line.strip().strip('|').split('|')]
        if len(cells) < 3: continue
        name, weight, price = cells[:3]
        if name.lower() in {'les consommables', 'les outils', 'les objets'}:
            category = {'les consommables':'consumables','les outils':'tools','les objets':'objects'}[name.lower()]
            continue
        if category is None or not re.fullmatch(r'(?:\d+(?:\.\d+)?)', weight): continue
        match = re.fullmatch(r'(\d+)\s*(PC|PA|PO)',price)
        if not match: raise ValueError(f'Prix inconnu: {name} : {price}')
        rows.append((category,name,float(weight),int(match[1]),match[2].lower()))
    return rows


def parse_descriptions(text):
    descriptions = {}
    section = False
    current = None
    buffer = []
    def flush():
        if current: descriptions[slug(current)] = '\n'.join(buffer).strip()
    for line in text.splitlines():
        if line.startswith('#### Les consommables') or line.startswith('#### Les objets') or line.startswith('#### Les outils'):
            section=True;flush();current=None;buffer=[];continue
        if line.startswith('##### ') and section:
            flush();current=line[6:].strip();buffer=[];continue
        if line.startswith('#### ') or line.startswith('### '):
            flush();current=None;buffer=[];section=False;continue
        if current and line.strip(): buffer.append(line.strip())
    flush()
    return descriptions


def translated_description(name, descriptions):
    normalized = slug(name)
    aliases = {'huile-1l':'huile-1l','poudre-a-canon':'poudre-a-canon-1-unite','papier':'papier-1-feuille',
               'corde':'corde-3m','echelle-de-corde':'echelle-de-corde-3m',
               'reserve-de-poudre':'reserve-de-poudre'}
    return descriptions.get(normalized, descriptions.get(aliases.get(normalized,''), ''))


def make_entry(category,name,weight,value,currency,descriptions):
    image = {'consumables':'systems/etername/assets/icons/equipment/consumable.svg',
             'tools':'systems/etername/assets/icons/equipment/tool.svg',
             'objects':'systems/etername/assets/icons/equipment/object.svg'}[category]
    entry = {'name':name,'type':{'consumables':'consumable','tools':'tool','objects':'object'}[category],
             'img':image,
             'system':{'quantity':1,'location':'backpack','description':translated_description(name,descriptions),
                      'weight':weight,'price':{currency:value}},
             'flags':{'etername':{'catalogId':f'{category}.{slug(name)}','catalogRevision':1}}}
    if category=='consumables': entry['system']['category']='misc'
    else: entry['system']['equipped']=False
    return entry


def build():
    text=FALLBACK.read_text('utf-8')
    descriptions=parse_descriptions(text)
    for category in ('consumables','tools','objects'):
        source=[make_entry(c,n,w,v,m,descriptions) for c,n,w,v,m in parse_source(text) if c==category]
        (ROOT/'data/catalog'/f'{category}.json').write_text(json.dumps(source,ensure_ascii=False,indent=2)+'\n')
        print(category,len(source))
    engineering=[
     ('Basique',15,'pa','Pièces simples, brutes ou communes pour l’entretien et les réparations mineures.'),
     ('Intermédiaire',85,'po','Composants spécialisés ou raffinés utilisés pour les fonctions d’une invention et les gadgets.'),
     ('Complexe',800,'po','Pièces maîtresses rares nécessaires au noyau technologique d’une invention complète, parfois récupérables après destruction.')]
    materials=[]
    for label,amount,currency,description in engineering:
        materials.append({'name':f'Matériaux d’ingénierie — {label.lower()}', 'type':'material',
                          'img':'systems/etername/assets/icons/equipment/engineering.svg',
                          'system':{'description':description,'quantity':1,'weight':0,'location':'backpack',
                                    'category':'engineering','price':{currency:amount}},
                          'flags':{'etername':{'catalogId':f'engineering-materials.{slug(label)}','catalogRevision':1}}})
    (ROOT/'data/catalog/engineering-materials.json').write_text(json.dumps(materials,ensure_ascii=False,indent=2)+'\n')
    print('engineering-materials',len(materials))


if __name__=='__main__': build()
