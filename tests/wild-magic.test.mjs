/**
 * Vérifie hors Foundry les 36 issues du D66 et les deux compendiums RollTable.
 * Une comparaison du seul JSON serait insuffisante : contrôler les documents
 * sérialisés dans les journaux LevelDB est essentiel pour éviter un pack vide.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readJSON = name => JSON.parse(readFileSync(new URL(`../data/catalog/${name}`, import.meta.url)));
const readLog = name => readFileSync(new URL(`../packs/${name}/000003.log`, import.meta.url));
const expectedD66 = Array.from({length: 36}, (_,i) => (Math.floor(i/6)+1)*10+i%6+1);

/** Décode les écritures LevelDB, y compris les fragments sur blocs de 32 Ko. */
function decodeLog(bytes) {
  const docs = new Map();
  let at=0, segments=[];
  const varint=(buffer,origin)=>{
    let value=0, scale=1, cursor=origin;
    while (true) {
      const byte=buffer[cursor++];
      value+=(byte&127)*scale;
      if (byte<128) break;
      scale*=128;
    }
    return [value,cursor];
  };
  while (at<bytes.length) {
    const room=32768-(at%32768);
    if (room<7) {at+=room;continue;}
    const size=bytes.readUInt16LE(at+4),kind=bytes[at+6];
    assert.ok(size<=room-7);
    segments.push(bytes.subarray(at+7,at+7+size));
    at+=size+7;
    if (kind!==1 && kind!==4) continue;
    const buffer=Buffer.concat(segments);segments=[];
    assert.equal(buffer.readUInt32LE(8),1);
    assert.equal(buffer[12],1);
    let [keyLength,cursor]=varint(buffer,13);
    const key=buffer.toString('utf8',cursor,cursor+keyLength);
    cursor+=keyLength;
    let length;
    [length,cursor]=varint(buffer,cursor);
    docs.set(key,JSON.parse(buffer.toString('utf8',cursor,cursor+length)));
  }
  return docs;
}

for (const lang of ['fr','en']) {
  const pack=lang==='fr'?'wild-magic':'wild-magic-en';
  const catalog=readJSON(`wild-magic-${lang}.json`);
  test(`${lang} : 36 résultats distincts, dont 35`,()=>{
    assert.deepEqual(Object.keys(catalog.main).map(Number).sort((a,b)=>a-b),expectedD66);
    assert.match(catalog.main['35'],lang==='fr'?/30 m/:/30 m/);
    assert.equal(Object.keys(catalog.specializations).length,6);
    for (const data of Object.values(catalog.specializations)) {
      assert.equal(Object.keys(data.spells).length,12);
      for (let n=1;n<=12;n++) assert.ok(data.spells[String(n)].text);
    }
  });
  test(`${lang} : toutes les RollTables sont dans la base distribuée`,()=>{
    const entries=decodeLog(readLog(pack));
    const tables=[...entries].filter(([key])=>key.startsWith('!tables!'));
    const results=[...entries].filter(([key])=>key.startsWith('!tables.results!'));
    assert.equal(tables.length,13);
    assert.equal(results.length,324);
    for (const [key,table] of tables) {
      assert.equal(key,`!tables!${table._id}`);
      assert.ok(table.formula==='1d6*10+1d6'||table.formula==='1d12');
      const expected=table.formula==='1d12'?12:36;
      assert.equal(table.results.length,expected);
      const ranges=table.results.map(id=>{
        const row=entries.get(`!tables.results!${table._id}.${id}`);
        assert.ok(row,`Résultat manquant dans ${table.name}`);
        assert.equal(row.type,'text');
        assert.equal(row.drawn,false);
        assert.deepEqual(row.range,[row.range[0],row.range[0]]);
        return row.range[0];
      }).sort((a,b)=>a-b);
      assert.deepEqual(ranges,expected===12?Array.from({length:12},(_,i)=>i+1):expectedD66);
    }
  });
  test(`${lang} : les tables spécialisées résolvent les numéros fixes`,()=>{
    const entries=decodeLog(readLog(pack));
    const table=[...entries].filter(([key])=>key.startsWith('!tables!')).map(([,v])=>v).find(x=>x.name.includes(lang==='fr'?'Pyromancien (D66)':'Pyromancer (D66)'));
    assert.ok(table);
    const row=num=>table.results.map(id=>entries.get(`!tables.results!${table._id}.${id}`)).find(r=>r.range[0]===num);
    assert.match(row(12).text,lang==='fr'?/Souffle enflammée/:/Flaming Breath/);
    assert.match(row(14).text,lang==='fr'?/Tir incendiaire/:/Incendiary Shot/);
    assert.match(row(35).text,/30 m/);
    assert.match(row(41).text,lang==='fr'?/Avatar de feu/:/Fire Avatar/);
  });
}
