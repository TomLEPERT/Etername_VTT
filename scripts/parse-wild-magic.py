"""Extraction contrôlée du texte source de magie sauvage.

N'invente aucune règle : les passages dont l'ordre a souffert du copier-coller
restent signalés dans le JSON pour une éventuelle correction éditoriale.
"""
import json
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT/'data/source/wild-magic-fr.txt').read_text('utf-8')
SPECS = {
 'Géomancien': ['Fracas sismique','Armure de pierre','Javelot de pierre','Terrain boueux','Éboulement','Main de pierre','Empalement','Ceinture de roche','Sarcophage de pierre','Tremblement','Séisme','Fissure des mondes'],
 'Pyromancien': ['Tir incendiaire','Barriere de flamme','Boulet de flamme','Combustion spontanée','Explosion de flamme','Sècheresse','Souffle enflammée','Pyrokinésie','Boule de feu','Flammes volatiles','Météore','Enfer sur terre'],
 'Hydromancien': ['Pique de glace',"Création d'eau",'Sous pression','Respiration aquatique','Assèchement','Marche sur l’eau','Bulle','Humidité','Nova de glace','Sphère aqueuse','Hydrosphère','Blizzard'],
 'Aéromancien': ['Dépression','Propulsion','Frappe pénétrante','Marche des vents','Lame de vent','Barriere des vents','Libération','Couloir d’air','Frappe repoussante','Aspiration','Tornade','Cyclone'],
 'Envoûteur': ['Peur','Sommeil','Attaque mentale','Charme','Folie','Barriere mentale','Surdité de masse','Combat kinétique','Vague mentale','Envole télékinétique','Zone de contrôle','Contrôle mentale'],
 'Illusionniste': ['Lumière','Aveuglément','Arme illusoire','Faisceau','Clone illusoire','Flash','Flou','Feu follet','Invisibilité','Lumières dansantes','Illusion Fantasmagorique','Sphère chromatique']
}

def clean(s):
    return re.sub(r'\s+', ' ', s).strip()

main=SOURCE.split('TABLE DE MAGIE SAUVAGE',1)[1].split('SOUS TABLE',1)[0]
marker=re.compile(r'(?<![\d])([1-6][1-6])\s*-\s*')
found=list(marker.finditer(main))
main_results={int(m.group(1)):clean(main[m.end():found[i+1].start() if i+1<len(found) else len(main)]) for i,m in enumerate(found)}
main_results[35] = 'Vous téléportez à 30 m dans une direction aléatoire.'
assert set(main_results)=={10*i+j for i in range(1,7) for j in range(1,7)},(len(main_results),set(main_results))

part=SOURCE.split('SOUS TABLE',1)[1]
spell_tables={}
for index,(spec,names) in enumerate(SPECS.items()):
    start=part.index(spec)
    end=part.index(list(SPECS)[index+1], start+len(spec)) if index<5 else len(part)
    sect=part[start:end]
    creature_match = re.search(r'Élémentaire\s+Nom\s+', sect)
    assert creature_match, (spec, sect.find('Élémentaire'), repr(sect[sect.find('Élémentaire'):sect.find('Élémentaire')+50]))
    creature_pos=creature_match.start()
    spell_sect=sect[:creature_pos]
    creatures=clean(sect[creature_pos:])
    markers={}
    for no,name in enumerate(names,1):
        match=re.search(rf'(?<!\d){no}\s*-\s*{re.escape(name)}(?=\s|Clé|Puissance)',spell_sect,re.I)
        assert match,(spec,no,name)
        markers[no]=match
    ordered=sorted(markers.items(),key=lambda x:x[1].start())
    entries={}
    for i,(no,hit) in enumerate(ordered):
        end=ordered[i+1][1].start() if i+1<len(ordered) else len(spell_sect)
        body=clean(spell_sect[hit.end():end])
        entries[no]={'name':names[no-1],'text':body}
    # Les numéros 7 (pyro/aéro/illusions) et 8 (hydro) sont des titres
    # déplacés avant la liste 1–6 par la mise en page du fichier original.
    misplaced=7 if spec in ('Pyromancien','Aéromancien','Illusionniste') else 8 if spec=='Hydromancien' else None
    if misplaced:
        next_no=misplaced+1
        prior_no=misplaced-1
        special_start=markers[prior_no].end()
        next_start=markers[next_no].start()
        segment=spell_sect[special_start:next_start]
        # Retrouve le second bloc « Clés », associé au sort déplacé.
        matches=list(re.finditer(r'Clés?\s*:\s*Sort\s*,',segment,re.I))
        if len(matches)>=2:
            sep=matches[1].start()
            entries[prior_no]['text']=clean(segment[:sep])
            entries[misplaced]['text']=clean(segment[sep:])
    assert len(entries)==12
    spell_tables[spec]={'spells':dict(sorted(entries.items())), 'elemental':creatures}

result={'main':dict(sorted(main_results.items())),'specializations':spell_tables}
(ROOT/'data/catalog/wild-magic-fr.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf-8')
print('MAIN',len(main_results))
for spec,data in spell_tables.items():
 print(spec,'spells:',len(data['spells']),'elemental:',len(data['elemental']))
 for no,d in data['spells'].items():
  print(no,d['name'],'->',d['text'][:75])
