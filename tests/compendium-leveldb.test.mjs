/**
 * Contrôle le catalogue réellement livré dans les journaux LevelDB de Foundry.
 * Ne valide pas l'ouverture des packs par le runtime Foundry V14.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const BLOCK = 32768;
const MASK = 0xffffffff;

function checksum(input) {
  let value = MASK;
  for (const byte of input) {
    value = (value ^ byte) >>> 0;
    for (let i = 0; i < 8; i++) value = value & 1 ? (value >>> 1) ^ 0x82f63b78 : value >>> 1;
  }
  value = (value ^ MASK) >>> 0;
  return ((value >>> 15 | value << 17) + 0xa282ead8) >>> 0;
}

function readVarint(buffer, at) {
  let value = 0, multiplier = 1;
  while (true) {
    assert.ok(at < buffer.length);
    const part = buffer[at++];
    value += (part & 0x7f) * multiplier;
    if (part < 128) return { value, at };
    multiplier *= 128;
  }
}

export function unpackLog(bytes) {
  const documents = [];
  let at = 0, fragments = [];
  while (at < bytes.length) {
    const room = BLOCK - (at % BLOCK);
    if (room < 7) {
      assert.ok(bytes.subarray(at, at + room).every(value => !value));
      at += room;
      continue;
    }
    const crc = bytes.readUInt32LE(at);
    const length = bytes.readUInt16LE(at + 4);
    const kind = bytes.at(at + 6);
    const payload = bytes.subarray(at + 7, at + 7 + length);
    assert.ok(length <= room - 7, 'Enregistrement LevelDB hors bloc');
    assert.equal(crc, checksum(Buffer.concat([Buffer.from([kind]), payload])));
    at += 7 + length;
    if (kind === 1) fragments = [payload];
    else if (kind === 2) fragments = [payload];
    else if (kind === 3 || kind === 4) fragments.push(payload);
    else assert.fail(`Type de journal LevelDB inconnu : ${kind}`);
    if (kind !== 1 && kind !== 4) continue;
    const batch = Buffer.concat(fragments);
    assert.equal(batch.readUInt32LE(8), 1, 'Une entrée par lot');
    assert.equal(batch[12], 1, 'Opération put');
    let loc = readVarint(batch, 13);
    const key = batch.subarray(loc.at, loc.at + loc.value).toString();
    loc = readVarint(batch, loc.at + loc.value);
    const body = batch.subarray(loc.at, loc.at + loc.value).toString('utf8');
    const document = JSON.parse(body);
    assert.equal(key, `!items!${document._id}`);
    documents.push(document);
    assert.equal(loc.at + loc.value, batch.length);
    fragments = [];
  }
  return documents;
}

for (const [source, pack, expected] of [
  ['species.json', 'species', 10],
  ['heritages.json', 'heritages', 25]
]) {
  test(`compendium ${pack} : les ${expected} documents sont dans LevelDB`, () => {
    const sourceDocs = JSON.parse(readFileSync(new URL(`../data/catalog/${source}`, import.meta.url)));
    const records = unpackLog(readFileSync(new URL(`../packs/${pack}/000003.log`, import.meta.url)));
    assert.equal(records.length, expected);
    assert.deepEqual(new Set(records.map(d => d.flags.etername.catalogId)),
      new Set(sourceDocs.map(d => d.flags.etername.catalogId)));
    assert.equal(new Set(records.map(d => d._id)).size, expected);
  });
}
