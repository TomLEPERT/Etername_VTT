"""Compile les catalogues JSON Etern'Âme en journaux LevelDB des compendiums.

La génération fonctionne hors Foundry, uniquement sur un dossier de build,
et part des bases LevelDB vides fournies avec l'archive initiale.
Les journaux LevelDB sont compatibles avec le stockage de Foundry V14,
sans nécessiter de connexion à une instance en cours d'utilisation.
"""
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parent.parent
BLOCK = 32768
MASK = (1 << 32) - 1


def crc32c(data: bytes) -> int:
    crc = MASK
    for byte in data:
        crc ^= byte
        for _ in range(8):
            crc = (crc >> 1) ^ (0x82F63B78 if crc & 1 else 0)
    return crc ^ MASK


def masked_crc(data: bytes) -> int:
    crc = crc32c(data)
    return (((crc >> 15) | (crc << 17)) + 0xA282EAD8) & MASK


def varint(value: int) -> bytes:
    result = bytearray()
    while value >= 128:
        result.append((value & 0x7f) | 0x80)
        value >>= 7
    result.append(value)
    return bytes(result)


def frame_record(entry: bytes, offset: int) -> bytes:
    # Une écriture peut être fragmentée sur les blocs physiques de 32 KiB.
    out = bytearray()
    pos = 0
    first = True
    while first or pos < len(entry):
        available = BLOCK - (offset % BLOCK)
        if available < 7:
            out.extend(b'\x00' * available)
            offset += available
            available = BLOCK
        chunk = entry[pos:pos + available - 7]
        last = pos + len(chunk) == len(entry)
        kind = 1 if first and last else 2 if first else 4 if last else 3
        header = struct.pack('<IHB', masked_crc(bytes([kind]) + chunk), len(chunk), kind)
        out.extend(header)
        out.extend(chunk)
        offset += len(header) + len(chunk)
        pos += len(chunk)
        first = False
    return bytes(out)


def make_pack(source: str, name: str) -> None:
    entries = json.loads((ROOT / 'data' / 'catalog' / source).read_text('utf-8'))
    assert isinstance(entries, list) and entries
    output = bytearray()
    ids = set()
    for number, data in enumerate(entries, start=1):
        catalog_id = data['flags']['etername']['catalogId']
        document_id = hashlib.sha256(catalog_id.encode('utf-8')).hexdigest()[:16]
        if document_id in ids:
            raise ValueError('ID dupliqué')
        ids.add(document_id)
        entry = {'_id': document_id, **data}
        serialized = json.dumps(entry, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
        key = f'!items!{document_id}'.encode('ascii')
        operation = b'\x01' + varint(len(key)) + key + varint(len(serialized)) + serialized
        batch = struct.pack('<QI', number, 1) + operation
        output.extend(frame_record(batch, len(output)))
    pack_file = ROOT / 'packs' / name / '000003.log'
    pack_file.write_bytes(output)
    print(f'{name}: {len(entries)} Items, {len(output)} octets LevelDB')


if __name__ == '__main__':
    import sys
    if sys.argv[1:] != ['--offline-build']:
        raise SystemExit('Génération réservée au build hors Foundry : utiliser --offline-build sur une copie du système')
    for name in ('weapons-natural', 'weapons-sidearm', 'weapons-wooden',
                 'weapons-mechanical', 'armors', 'shields'):
        make_pack(f'{name}.json', name)
    make_pack('species.json', 'species')
    make_pack('heritages.json', 'heritages')
    for pack in ('consumables', 'tools', 'objects', 'engineering-materials'):
        make_pack(f'{pack}.json', pack)
    # Professions et définitions de composants reliées par UUID déterministes.
    for name in ('professions', 'specializations', 'passives', 'keys', 'conditions', 'mechanics', 'states'):
        make_pack(f'{name}.json', name)
