"""Construit hors Foundry les packs LevelDB de tables de magie sauvage.

Responsabilités : encoder les RollTable et TableResult dans les deux collections
LevelDB, conserver leurs identifiants déterministes et ne modifier aucun monde.
Ne calcule ni règles de magie ni dégâts : le catalogue est la source des textes.
"""
import hashlib
from html import escape
import json
from pathlib import Path
import runpy
import shutil
import struct
ROOT = Path(__file__).resolve().parents[1]
codec = runpy.run_path(str(ROOT/'scripts/build-compendiums.py'))
frame_record = codec['frame_record']
varint = codec['varint']

SLOT_BY_ROLL = {12:7,14:1,21:8,23:2,31:3,36:9,43:10,
                45:4,54:11,56:5,62:6,65:12}
SPECIALIZATIONS = ['Géomancien','Pyromancien','Hydromancien',
                   'Aéromancien','Envoûteur','Illusionniste']

def stable_id(label):
    return hashlib.sha256(label.encode('utf-8')).hexdigest()[:16]

def html_result(title, body):
    return f'<p><strong>{escape(title)}</strong></p><p>{escape(body)}</p>'

def entry(num, title, body):
    return {'number':num, 'text':html_result(title,body)}

def make_tables(lang):
    catalog=json.loads((ROOT/f'data/catalog/wild-magic-{lang}.json').read_text('utf8'))
    main=catalog['main']
    is_fr=lang=='fr'
    tables=[]
    def add(slug,name,formula,results,description):
        expected=36 if formula.startswith('1d6') else 12
        assert len(results)==expected,(slug,len(results))
        tables.append({'slug':slug,'name':name,'formula':formula,
                       'description':description,'results':results})
    common_name='Magie sauvage — D66' if is_fr else 'Wild Magic — D66'
    main_entries=[entry(int(k),f'D66 : {k}',v) for k,v in sorted(main.items(),key=lambda kv:int(kv[0]))]
    intro = ('Le premier D6 indique les dizaines, le second les unités. '
             'Pour un sort ou un élémentaire, consulter la spécialisation de la créature.'
             if is_fr else
             'The first D6 is the tens digit and the second D6 is the ones digit. '
             'For a spell or elemental, use the caster’s specialization.')
    add('general',common_name,'1d6*10+1d6',main_entries,intro)
    for spec in SPECIALIZATIONS:
        block=catalog['specializations'][spec]
        spells=block['spells']
        name=spec if is_fr else block['name']
        subname=f'Sous-table — {name}' if is_fr else f'Subtable — {name}'
        sub_entries=[entry(no,f'{no} — {spells[str(no)]["name"]}',spells[str(no)]['text'])
                    for no in range(1,13)]
        add('spells-'+SPECIALIZATIONS.index(spec).__str__(),subname,'1d12',sub_entries,
            ('Table de consultation des douze sorts. Le jet D66 sélectionne un numéro précis : '
             'ne pas relancer 1d12 pour remplacer ce numéro.' if is_fr else
             'Reference table of 12 spells. D66 selects one fixed spell number: '
             'do not roll a new 1d12 to replace it.'))
        resolved=[]
        for roll in sorted(int(k) for k in main):
            if roll in SLOT_BY_ROLL:
                number=SLOT_BY_ROLL[roll]
                spell=spells[str(number)]
                label=f'{roll} — {name} : {number}. {spell["name"]}'
                resolved.append(entry(roll,label,spell['text']))
            elif roll==41:
                label=f'41 — {name} : Élémentaire' if is_fr else f'41 — {name}: Elemental'
                if is_fr:
                    creature=block['elemental']
                else:
                    creature=block['elemental']
                resolved.append(entry(roll,label,creature))
            else:
                resolved.append(entry(roll,f'D66 : {roll}',main[str(roll)]))
        spec_label=f'Magie sauvage — {name} (D66)' if is_fr else f'Wild Magic — {name} (D66)'
        add('resolved-'+str(SPECIALIZATIONS.index(spec)),spec_label,'1d6*10+1d6',resolved,
            ('Un jet D66 résout directement les sorts propres à cette spécialisation.' if is_fr else
             'A single D66 roll directly resolves spells for this specialization.'))
    assert len(tables)==13
    return tables

def record(key, value, sequence):
    data = json.dumps(value,ensure_ascii=False,separators=(',',':')).encode('utf8')
    k = key.encode('ascii')
    put = b'\x01'+varint(len(k))+k+varint(len(data))+data
    return struct.pack('<QI',sequence,1)+put

def write_pack(lang, tables):
    name='wild-magic' if lang=='fr' else 'wild-magic-en'
    dest=ROOT/'packs'/name
    template=ROOT/'packs/keys'
    dest.mkdir(exist_ok=True)
    for source in ('CURRENT','MANIFEST-000002','LOCK','LOG'):
        shutil.copyfile(template/source,dest/source)
    data=bytearray()
    count=0
    for table in tables:
        table_id=stable_id('etername.wild-magic.'+lang+'.'+table['slug'])
        result_ids=[stable_id('etername.wild-magic.'+lang+'.'+table['slug']+'.'+str(r['number']))
                    for r in table['results']]
        obj={'_id':table_id,'name':table['name'],'img':'icons/svg/d20.svg',
             'description':'<p>'+escape(table['description'])+'</p>',
             'formula':table['formula'],'replacement':True,'displayRoll':True,
             'results':result_ids,'flags':{'etername':{'wildMagicId':table['slug'],'locale':lang}},
             'sort':count,'ownership':{'default':2}}
        for key,content in [(f'!tables!{table_id}',obj)]+[
            (f'!tables.results!{table_id}.{rid}',
             {'_id':rid,'type':'text','text':result['text'],'img':'icons/svg/d20.svg',
              'weight':1,'range':[result['number'],result['number']],'drawn':False,'flags':{}})
            for result,rid in zip(table['results'],result_ids)]:
            count+=1
            data.extend(frame_record(record(key,content,count),len(data)))
    (dest/'000003.log').write_bytes(data)
    print(name,':',len(tables),'tables,',count,'documents,',len(data),'bytes')

if __name__=='__main__':
    for lang in ('fr','en'):
        write_pack(lang,make_tables(lang))
