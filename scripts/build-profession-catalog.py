"""Crée les catalogues de métiers et composants sans inventer de règles.

Le texte français est extrait du document transmis par l'auteur. Les éléments
homonymes sont séparés par métier : les coûts et conditions peuvent varier.
Les fiches conservent le texte intégral de leur segment dans sourceText afin que
les exemples, progressions et sous-tableaux non modélisés ne soient pas perdus.
"""
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'data' / 'source' / 'professions-fr.txt'
LINES = SOURCE.read_text('utf-8').splitlines()

# La numérotation est issue du texte fourni. Inclut les spécialisations des
# Occultistes et des Prêtres, qui ne consomment pas un métier supplémentaire.
PROFILES = [
 ('GUERRIER',1,'FOR, AGI, ROB, AUR'),('APPUIS',179,'ROB, MAG, AUR, PER'),
 ('DISCIPLE',350,'MAG, INS, SAV, BAG'),('ÉLEMENTALISTE',762,'SAV, INS, MAG, CHA'),
 ('MAGICIEN',961,'MAG, RAI, SAV, AUR'),('INGENIEUR',1161,'ROB, HAB, RAI, SAV'),
 ('RODEUR',1205,'ROB, AGI, PER, INS'),('ROUBLARD',1362,'AGI, HAB, PER, BAG'),
 ('MOINE',1471,'FOR, AGI, ROB, INS')
]
# (numéro de ligne, nom, genre, nom du métier de rattachement)
JOBS = [
 (4,'Duelliste'),(30,'Brute'),(64,'Berserker'),(108,'Combattant'),(143,'Cavalier'),
 (182,'Soldat'),(208,'Protecteur'),(236,'Académique'),(272,'Stratège'),(299,'Barde'),
 (353,'Druide'),(471,'Occultiste'),
 (484,"Nécrorubis, lame de l'abîme",'specialization','Occultiste'),
 (515,'Zhalis, titan des profondeurs','specialization','Occultiste'),
 (548,'Vrarrag','specialization','Occultiste'),
 (588,'Raakareldej','specialization','Occultiste'),
 (624,'Prêtre'),
 (642,'Meleora','specialization','Prêtre'),(666,'Faestarn','specialization','Prêtre'),
 (705,'Exdalis','specialization','Prêtre'),(734,'Veritania','specialization','Prêtre'),
 (765,'Pyromancien'),(806,'Hydromancien'),(846,'Électromancien'),
 (883,'Géomancien'),(927,'Aéromancien'),
 (964,'Illusionniste'),(1001,'Arcaniste'),(1045,'Envoûteur'),
 (1087,'Nécromancien'),(1127,'Invocateur'),(1164,'Ingénieur'),
 (1208,'Tireur'),(1240,'Chasseur'),(1288,'Scout'),(1319,'Dompteur'),
 (1365,'Voleur'),(1394,'Ombre'),(1434,'Assassin'),
 (1474,'École du poing volant'),(1513,'École des éléments'),
 (1573,'École du ki'),(1626,"École de l'homme saoule")
]
# Titres exacts des passifs ; ils ne portent pas de coût explicite.
PASSIVE_NAMES = {
 'Duelliste':['Esquive','Ambidextre','Signature de maître'],
 'Brute':['Brutalité','Ininterrompu','Présence'],
 'Berserker':['Rage','Résistance naturelle','Maniement lourd'],
 'Combattant':['Garder l’avantage','Prévisible','Parade risquée'],
 'Cavalier':['Combat monté','Choc de cavalerie','Maîtrise équestre'],
 'Soldat':["Travail d'équipe",'Sacrifiable','Rituel de camp'],
 'Protecteur':['Gardien','Incassable'],
 'Académique':['Langage hermétique','Réserve magique','Bouclier de mana'],
 'Stratège':['Maître du destin','Pilier du groupe','Vision d’échiquier'],
 'Barde':['Notes','Danse et chanson'],
 'Druide':['Druide','Tatouage druidique','Transformation animale'],
 'Occultiste':['Occultiste','Connaissance impie','Entité supérieure'],
 "Nécrorubis, lame de l'abîme":['Cristal de sang','Cœur d’abîme'],
 'Zhalis, titan des profondeurs':['Modification corporelle'],
 'Vrarrag':['Sceau de Vrarrag','Regard du Collectionneur'],
 'Raakareldej':['Chasseur de tête'],
 'Prêtre':['Prêtre','Vœux','Divinité'],
 'Meleora':['Bénédiction de Méléora'],
 'Faestarn':['Nomade','Artiste'],
 'Exdalis':['Joueur invétéré'],
 'Veritania':['Hors la loi','Loi de Véritania'],
 'Pyromancien':['Flammes dansantes','Flammes persistantes'],
 'Hydromancien':['Enfant des glaces','Armure de glace'],
 'Électromancien':['Concentration','Aimantation'],
 'Géomancien':['Robe de pierre','Sensation terrestre'],
 'Aéromancien':['Tempête déchaînée','Contrôle parfait'],
 'Illusionniste':['Mauvaise pioche','Couleurs d’ambiance'],
 'Arcaniste':['Ritualiste','Marque curative'],
 'Envoûteur':['Lien','Télékinésie'],
 'Nécromancien':['Nécromancien','Résistance à la mort','Sans vie'],
 'Invocateur':['Invocateur expert','Versatile','Invocateur'],
 'Ingénieur':['Invention','Raffinage','Gadget','Explosif'],
 'Tireur':['Esquive','Sentinelle','Acquisition de cible'],
 'Chasseur':['Proie','Isolée','Point faible'],
 'Scout':['Voyageur','Éclaireur'],
 'Dompteur':['Entraînement','Dompteur','Position de combat'],
 'Voleur':['Doigt de fée','Habile','Opportuniste','Code des roublards'],
 'Ombre':['Marque de l’ombre','Ombre étendu','Instinct de survie'],
 'Assassin':['Esquive','Vulnérable','Tueur né'],
 'École du poing volant':['Danse périlleuse','Artiste acrobatique','Artiste martial'],
 'École des éléments':['Tatouage élémentaire','Tatouage évolutif'],
 'École du ki':['KI','Absorption','Corps parfait'],
 "École de l'homme saoule":['Technique de l’homme saoul','Combat sans armure']
}

# Noms canoniques anglophones : pas de deuxième champ de saisie pour les MJ.
EN_NAMES = {
 'Duelliste':'Duelist','Brute':'Brute','Berserker':'Berserker',
 'Combattant':'Fighter','Cavalier':'Cavalier','Soldat':'Soldier',
 'Protecteur':'Protector','Académique':'Scholar','Stratège':'Strategist',
 'Barde':'Bard','Druide':'Druid','Occultiste':'Occultist','Prêtre':'Priest',
 'Meleora':'Meleora','Faestarn':'Faestarn','Exdalis':'Exdalis',
 'Veritania':'Veritania','Zhalis, titan des profondeurs':'Zhalis, Titan of the Depths',
 "Nécrorubis, lame de l'abîme":'Necro-Ruby, Blade of the Abyss',
 'Pyromancien':'Pyromancer','Hydromancien':'Hydromancer',
 'Électromancien':'Electromancer','Géomancien':'Geomancer',
 'Aéromancien':'Aeromancer','Illusionniste':'Illusionist',
 'Arcaniste':'Arcanist','Envoûteur':'Mindbinder','Nécromancien':'Necromancer',
 'Invocateur':'Summoner','Ingénieur':'Engineer','Tireur':'Marksman',
 'Chasseur':'Hunter','Scout':'Scout','Dompteur':'Beastmaster',
 'Voleur':'Thief','Ombre':'Shadow','Assassin':'Assassin',
 'École du poing volant':'School of the Flying Fist',
 'École des éléments':'School of Elements','École du ki':'School of Ki',
 "École de l'homme saoule":'School of the Drunken Master',
 'Renversé':'Prone','Déstabiliser':'Unbalanced','Déstabilisé':'Unbalanced',
 'Immobilisé':'Restrained','Peur':'Fear','Saignement':'Bleeding',
 'Aveuglé':'Blinded','Brûlure':'Burning','Blessure grave':'Severe injury',
 'Sourd':'Deafened','Choc':'Shock','Étourdi':'Stunned',
 'Nécrose':'Necrosis','Gelée':'Frozen','Silence':'Silenced',
 'Folie':'Madness','Dans les aires':'Airborne','Dans les airs':'Airborne',
 'Douleur':'Pain','Charmé':'Charmed','Charmer':'Charmed',
 'Empoisonnée':'Poisoned','Ralenti':'Slowed','Sommeil':'Sleep',
 'Fuite de mana':'Mana leak',
 'Esquive':'Dodge','Rage':'Rage','Ambidextre':'Ambidextrous',
 'Précision':'Accuracy','Parade':'Parry', 'Sprint':'Sprint',
 'Sort':'Spell','Magie utilitaire':'Utility magic',
 'Magie de soin':'Healing magic', 'Soin des blessures graves':'Severe wound healing',
 'Invocation':'Summoning','Attaque multiple':'Multiple attack',
 'Invisibilité':'Invisibility','Télékinésie':'Telekinesis',
 'Purge':'Cleanse','Déstabiliser':'Unbalance'
}

TITLE_RE = re.compile(r'^(.*?)\s*\(\s*([-+]?\s*\d+)\s*XP\s*\)\s*[.:]?$' , re.I)
HEADER_RE = re.compile(r'^(?:passifs?|cl[ée]s?|conditions?|m[ée]caniques?|[ée]tats?)\s*:?$', re.I)
ALLOWED_STATES = frozenset({'Renversé', 'Déstabiliser', 'Déstabilisé', 'Immobilisé',
 'Peur', 'Saignement', 'Aveuglé', 'Brûlure', 'Blessure grave', 'Sourd',
 'Choc', 'Étourdi', 'Nécrose', 'Gelée', 'Silence', 'Folie',
 'Dans les aires', 'Dans les airs', 'Douleur', 'Empoisonnée', 'Ralenti',
 'Charmé', 'Charmer', 'Sommeil', 'Fuite de mana'})
SECTIONS = {'passif':'passive','passifs':'passive','clé':'key','clés':'key',
 'condition':'condition','conditions':'condition','mécanique':'mechanic','mécaniques':'mechanic',
 'état':'state','états':'state'}

def slug(s):
 s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
 return re.sub(r'[^a-z0-9]+','-',s).strip('-')

def doc_id(key): return hashlib.sha256(key.encode()).hexdigest()[:16]

def pack_doc(item_type,name,description,**system):
 key=f'profession-v1:{item_type}:{system.get("sourceReference", slug(name))}'
 return {'_id': doc_id(key), 'name':name,'type':item_type,'img':'icons/svg/book.svg',
         'system':{'description':description,**system},
         'flags':{'etername':{'catalogId':key,'origin':'guide-professions-v1',
            'nameEn':EN_NAMES.get(name, '')}}}

def classify_header(line):
 value=line.strip().lower().replace(':','')
 return SECTIONS.get(value)

def extracted_components(job, lines):
 """Extrait les éléments par rubriques, sans inventer de comportement."""
 current=None; output=[]; pending=None
 named_passives=set(PASSIVE_NAMES[job]); text_outside=[]
 def flush():
  nonlocal pending
  if pending:
   pending['description']='\n'.join(pending.pop('lines')).strip()
   output.append(pending)
   pending=None
 for line in lines:
  raw=line.strip()
  sec=classify_header(raw)
  if sec:
   flush(); current=sec; continue
  if not raw: 
   if pending: pending['lines'].append('')
   continue
  if current == 'passive' and raw in named_passives:
   flush(); pending={'name':raw,'type':'passive','xpCost':0,'lines':[]}; continue
  match=TITLE_RE.match(raw)
  if current in {'key','condition','mechanic'} and match and len(match[1]) < 90:
   flush()
   pending={'name':match[1].strip(),'type':current,
            'xpCost':int(match[2].replace(' ','')),'lines':[]}; continue
  if current == 'state':
   if raw in ALLOWED_STATES:
    flush(); pending={'name':raw,'type':'state','xpCost':0,'lines':[]}; continue
   # Un tableau ou un nouvel en-tête clôt les états listés.
   flush(); current=None
   continue
  if pending: pending['lines'].append(raw)
  else: text_outside.append(raw)
 flush()
 # Sections du texte dont la structure n'est pas claire ne deviennent jamais
 # des Items fictifs. Leur texte reste conservé dans sourceText du métier.
 return output


def main():
 assert len(LINES)==1670, 'Source modifiée : revérifier les repères de découpe'
 entries={'professions':[], 'specializations':[], 'passives':[], 'keys':[],
          'conditions':[], 'mechanics':[], 'states':[]}
 for i, heading in enumerate(JOBS):
  start,name,*extra=heading; end=JOBS[i+1][0]-1 if i+1<len(JOBS) else len(LINES)
  section=LINES[start:end]  # en excluant la ligne de titre (index start-1)
  kind=extra[0] if extra else 'profession'
  parent=extra[1] if len(extra)>1 else ''
  profile=next((p for p,n,*_ in reversed(PROFILES) if n < start),'')
  if kind == 'specialization' and parent == 'Occultiste': profile='DISCIPLE'
  if kind == 'specialization' and parent == 'Prêtre': profile='DISCIPLE'
  description=[]
  for line in section:
   if classify_header(line): break
   if line.strip(): description.append(line.strip())
  # Conserve tout le segment pour ne pas perdre les tables de transformations.
  source_text='\n'.join(section).strip()
  items=extracted_components(name,section)
  links=[]
  legacy={'passives':[],'keys':[],'conditions':[],'mechanics':[],'states':[]}
  for n,comp in enumerate(items):
   type_=comp['type']
   # Un état décrit une condition unique : une seule définition réutilisée.
   ident=(f'global:{slug(comp["name"])}' if type_ == 'state'
          else f'{slug(profile)}:{slug(name)}:{type_}:{n:03}')
   target_pack={'passive':'passives','key':'keys','condition':'conditions',
                'mechanic':'mechanics','state':'states'}[type_]
   uuid=f'Compendium.etername.{target_pack}.Item.{doc_id("profession-v1:"+type_+":"+ident)}'
   d=pack_doc(type_,comp['name'],comp['description'],xpCost=comp['xpCost'],sourceReference=ident)
   if not any(row['flags']['etername']['catalogId'] == d['flags']['etername']['catalogId'] for row in entries[target_pack]):
    entries[target_pack].append(d)
   link={'uuid':uuid,'type':type_,'name':comp['name'],'description':comp['description'],
         'xpCost':comp['xpCost'],'bonusTarget':'','bonusValue':0}
   links.append(link)
   section_name={'passive':'passives','key':'keys','condition':'conditions',
                 'mechanic':'mechanics','state':'states'}[type_]
   legacy[section_name].append({'id':uuid,'name':comp['name'],'description':comp['description'],
        'xpCost':comp['xpCost'],'referenceKey':uuid,'isActive':type_=='passive'})
  parent_uuid = (f'Compendium.etername.professions.Item.' +
                 doc_id('profession-v1:profession:'+slug(profile)+':'+slug(parent))) if parent else ''
  item=pack_doc('profession',name,'\n'.join(description),
    kind=kind,profile=profile,parentName=parent,parentUuid=parent_uuid,
    specializations=[],components=links,sourceText=source_text,
    sourceReference=f'{slug(profile)}:{slug(name)}',**legacy)
  entries['specializations' if kind=='specialization' else 'professions'].append(item)
  print(f'{start:4} {name:29.29} [{kind}] {len(items):2} composants'
  )
 # Liens inverses : depuis le métier de base vers toutes ses branches.
 by_uuid = {f'Compendium.etername.professions.Item.{entry["_id"]}': entry
            for entry in entries['professions']}
 for branch in entries['specializations']:
  base = by_uuid.get(branch['system']['parentUuid'])
  if base is None: raise ValueError('Spécialisation sans métier parent : '+branch['name'])
  base['system']['specializations'].append(
    f'Compendium.etername.specializations.Item.{branch["_id"]}')
 # Composants universels explicites du Guide, page 24 ; aucun métier requis.
 universal = [
  ('key','Attaque',0,
   'Une technique d’attaque inflige des dégâts à une ou plusieurs créatures. Elle se déclenche en utilisant l’action Attaquer.',
   'An attack technique deals damage to one or more creatures and triggers with the Attack action.'),
  ('key','Rituel',0,
   'Un rituel permet d’appliquer un effet ou un état sur une cible ou un objet. Il requiert une action et un test de caractéristique de difficulté 2 ou une difficulté égale à une caractéristique /2 d’une cible si elle est adversaire. Un rituel n’est pas un sort !',
   'A ritual applies an effect or state to a target or object. It requires an action and a difficulty-2 attribute test, or a difficulty based on half an opposing target’s attribute. A ritual is not a spell.'),
  ('key','Réaction',2,
   'Une réaction est une technique déclenchée à tout moment du tour, en dépensant une action de réaction. Elle vient en supplément à une autre clé.',
   'A reaction technique may trigger at any point during a turn by spending a reaction action. It supplements another key.'),
  ('key','Opposition',1,
   'Une opposition remplace un test classique par une piste de progression opposant les personnages. Le premier à atteindre un objectif égal à 3 + Carac/2 réussit. Un objectif de durée peut être utilisé. Cette clé vient en supplément à une autre clé. En attaque, après chaque test, le plus avancé dans la progression inflige ses DM à l’autre.',
   'An opposition replaces a standard test with competing progress tracks. The first to reach 3 + attribute/2 successes wins, or an objective may use a time limit. This key supplements another. In attacks, the leader deals damage after each test.'),
  ('condition','Recharge',0,
   'Condition universelle de recharge (1 utilisation). Le coût varie de -1 à -4 XP suivant la condition de recharge choisie et validée par le MJ.',
   'Universal recharge condition (one use). Its XP discount varies from -1 to -4 depending on the recharge trigger approved by the GM.'),
  ('condition','Canalisation',1,
   'Une technique canalisée utilise une piste de progression de difficulté 5, 7 et 9. Vous consacrez toutes vos actions à la technique. À chaque objectif atteint sa puissance augmente de 2. Elle prend fin après 3 tours, en vous déplaçant ou en utilisant une réaction pour un autre but. Subir des DM impose un test de Résistance (ROB) pour la maintenir.',
   'A channeled technique uses progress thresholds of 5, 7 and 9. It takes all your actions. Each reached threshold increases power by 2. It ends after three turns, movement, or using a reaction for another purpose. Taking damage requires a Robustness resistance test to continue.')
 ]
 for type_,name,xp,fr,en in universal:
  ident=f'universal:{slug(name)}'
  d=pack_doc(type_,name,fr,xpCost=xp,sourceReference=ident)
  d['flags']['etername'].update({'universal':True,'nameEn':{'Attaque':'Attack','Rituel':'Ritual','Réaction':'Reaction','Opposition':'Opposition','Recharge':'Recharge','Canalisation':'Channeling'}[name], 'descriptionEn':en})
  entries['keys' if type_=='key' else 'conditions'].append(d)
 for name,docs in entries.items():
  path=ROOT/'data'/'catalog'/f'{name}.json' 
  path.write_text(json.dumps(docs,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 print('TOTAL', {name:len(docs) for name,docs in entries.items()})

if __name__=='__main__':
 if sys.argv[1:] != ['--offline-build']:
  raise SystemExit('Usage: build-profession-catalog.py --offline-build')
 main()
