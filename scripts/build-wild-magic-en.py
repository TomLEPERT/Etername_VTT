"""Catalogue anglais des résultats de magie sauvage, destiné au build hors ligne.

Les noms de caractéristiques (MAG, ROB, etc.) restent ceux des règles. Les notes
éditoriales des tableaux français ne sont pas transformées en nouvelles règles.
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
main = {
11:'You gain one additional action.',
12:'Cast spell number 7 from the subtable associated with your wild magic.',
13:'Your saving tracks improve by 1 for 3 rounds.',
14:'Cast spell number 1 from the subtable associated with your wild magic.',
15:'Gain one additional die on all characteristic or opposed tests for 3 rounds.',
16:'The next creature you touch gains 3 extra HP until its next rest.',
21:'Cast spell number 8 from the subtable associated with your wild magic.',
22:'Your movement speed becomes 0 for this round.',
23:'Cast spell number 2 from the subtable associated with your wild magic.',
24:'Gain one additional die on resistance tests for 3 rounds.',
25:'For 1 hour, you speak in a voice that is not your own.',
26:'A structure within a 30 m radius around you is teleported up to 60 km away.',
31:'Cast spell number 3 from the subtable associated with your wild magic.',
32:'You have disadvantage on all characteristic and opposed tests.',
33:'Roll 1d6: on an even result, increase your size by one category; otherwise, decrease it by one.',
34:'Your next attack has advantage.',
35:'You teleport 30 m in a random direction.',
36:'Cast spell number 9 from the subtable associated with your wild magic.',
41:'An elemental from the subtable associated with your wild magic appears; it is hostile to everyone.',
42:'Lose one die on all characteristic and opposed tests.',
43:'Cast spell number 10 from the subtable associated with your wild magic.',
44:'Gain 6 m of movement speed for this round.',
45:'Cast spell number 4 from the subtable associated with your wild magic.',
46:'Your saving tracks worsen by 1 for 3 rounds.',
51:'You become invisible for 3 rounds.',
52:'For the next hour, letters float over your head; when someone asks you a question, words appear to answer it, preventing you from lying.',
53:'Your next attack has disadvantage.',
54:'Cast spell number 11 from the subtable associated with your wild magic.',
55:'You levitate 3 m above the ground for 3 rounds.',
56:'Cast spell number 5 from the subtable associated with your wild magic.',
61:'Roll one fewer die on resistance tests for 3 rounds.',
62:'Cast spell number 6 from the subtable associated with your wild magic.',
63:'Recover 3 HP at the start of each of your turns for 3 rounds.',
64:'You gain advantage on all characteristic and opposed tests.',
65:'Cast spell number 12 from the subtable associated with your wild magic.',
66:'You gain one additional reaction action.'
}

def parse_entries(text):
    lines = [x.strip() for x in text.strip().splitlines() if x.strip()]
    entries = {}
    for i,line in enumerate(lines,1):
        name, desc = line.split('|',1)
        entries[i]={'name':name.strip(),'text':desc.strip()}
    assert len(entries)==12,len(entries)
    return entries

specs = {
'Géomancien': ('Geomancer',parse_entries('''
Seismic Shatter|Spell, Attack. Make a magical attack against every creature in your control zone. They suffer 1d6 + MAG/2 earth damage and must pass a ROB resistance test or become Prone.
Stone Armor|Spell, Ritual. On a successful MAG characteristic test, gain +1 DEF for 2 rounds.
Stone Javelin|Spell, Attack. Make a magical attack against three different creatures within 6 m; each suffers 1d6 + MAG/2 earth damage.
Muddy Ground|Spell, Ritual. On a successful MAG characteristic test, create an area of mud within your control zone for 5 rounds; it is difficult terrain.
Rockslide|Spell, Attack. Make a magical attack on a 3 m radius area up to 12 m away. All creatures take 5d6 + MAG/2 earth damage and the terrain becomes difficult.
Stone Hands|Spell, Ritual. On a successful MAG characteristic test, summon two stone hands for 6 rounds: one can strike a creature in your control zone, the other improves your parry saving track by 1.
Impale|Spell, Attack. Make a magical attack against one creature within 18 m; it takes 7d6 + MAG/2 earth damage and must pass a ROB resistance test or be Immobilized for 1 round.
Rock Belt|Spell, Ritual. On a successful MAG characteristic test, rocks circle you for 8 rounds, improving your parry saving track by 3.
Stone Sarcophagus|Spell, Attack. Make a magical attack against one creature within 18 m. A stone sarcophagus encloses it; it suffers 9d6 + MAG/2 earth damage and suffocates under the underwater breathing rules. The sarcophagus is a Medium stone structure. The source lists Power 0 and 8 for damage.
Tremor|Spell, Ritual. On a successful MAG characteristic test, the ground shakes for 4 rounds. At the start of each turn, creatures within a 30 m radius must pass an AGI resistance test or become Unbalanced for 1 round. Source Power allocations: 1 Duration; 2 Target; 9 Radius.
Earthquake|Spell, Attack. Make a magical attack against all structures in a 15 m radius. They take 11d6 + MAG/2 earth damage; creatures inside or near them take half. Source Power allocations: 3 Duration; 10 Damage.
World Rift|Spell, Ritual. On a successful MAG test, a fissure 30 m long, 15 m wide, and 60 m deep opens beneath a creature within 66 m. It must pass an AGI test (difficulty 3) or fall. On the following round you may spend your entire turn beginning to close the fissure; it closes at the start of your next turn. Source Power allocations include 4/6 Damage, 5/7 Duration, 10 Range.
''')),
'Pyromancien': ('Pyromancer',parse_entries('''
Incendiary Shot|Spell, Attack. Make a magical attack against a target within 6 m, dealing 1d6 + MAG/2 fire damage and applying Burning.
Flame Barrier|Spell, Ritual. On a successful MAG test, a fire barrier surrounds you for 2 rounds. Creatures entering or ending their turn in your control zone take 1d6 + MAG/2 fire damage and Burning.
Firebolt|Spell, Attack. Make a magical attack over an area 6 m long and 3 m wide, dealing 3d6 + MAG/2 fire damage.
Spontaneous Combustion|Spell, Ritual. On a MAG test against a target's ROB/2 within 30 m, apply Burning; repeat Burning rolls until it ends. Once extinguished, the target is immune to Burning until combat ends.
Flame Explosion|Spell, Attack. Make a magical attack against a target within 12 m; flames strike all creatures in a 3 m radius for 5d6 + MAG/2 fire damage and Burning.
Drought|Spell, Ritual. On a successful MAG test, make a dry area 6 m away with a 6 m radius for 6 rounds. Within it Burning ends only on a roll of 1; creatures catch fire on a Burning roll of 2 or higher.
Flaming Breath|Spell, Attack. Make a magical attack in a small breath-shaped area, dealing 9d6 + MAG/2 fire damage and Burning. Source Power allocation: 6 Damage.
Pyrokinesis|Spell, Ritual. On a successful MAG test, move flames 6 m within a 24 m radius for 3 rounds using a Use an Object action. Creatures touched by moved flames gain Burning. Source Power allocations: 1 Duration; 7 Radius.
Fireball|Spell, Attack. Make a magical attack at a range of 18 m, dealing 9d6 + MAG/2 fire damage and Burning in a 3 m radius. Source Power allocations: 2 and 8 Damage.
Volatile Flames|Spell, Ritual. On a successful MAG test, flames within 30 m explode for 4 rounds. Whenever a creature suffers Burning damage, it deals that damage to all creatures in its control zone. Source Power allocations: 3 Range; 9 Radius.
Meteor|Spell, Attack. Make a magical attack within 18 m, dealing 11d6 + MAG/2 fire damage and Prone in a 9 m radius. Source Power allocations: 4 and 10 Damage.
Hell on Earth|Spell, Ritual. On a successful MAG test, the air burns in a 33 m radius around you for 5 rounds. Burning deals an additional MAG/2 fire damage. Source Power allocations: 5 Duration; 10 Radius.
''')),
'Hydromancien': ('Hydromancer',parse_entries('''
Ice Spike|Spell, Attack. Make a magical attack against a target within 6 m; it takes 1d6 + MAG/2 ice damage and Frozen.
Create Water|Spell, Ritual. On a successful MAG test, create 18 m³ of water at a range of 6 m.
Under Pressure|Spell, Attack. Make a magical attack that fires a jet of water up to 18 m, dealing 1d6 + MAG/2 damage.
Water Breathing|Spell, Ritual. On a successful MAG test, a target within 6 m can breathe underwater for 5 rounds.
Desiccation|Spell, Attack. Make a magical attack that dries out a target within 12 m, dealing 5d6 + MAG/2 damage. If it dies, it is completely dehydrated.
Walk on Water|Spell, Ritual. On a successful MAG test, a target within 12 m can walk on water for 6 rounds.
Bubble|Spell, Attack. Make a magical attack within 18 m, dealing 7d6 + MAG/2 ice damage and Frozen. If the target acquires a freezing value, a bubble shield of that value surrounds it instead and lifts it that many meters into the air.
Humidity|Spell, Ritual. On a successful MAG test, make a humid area at a range of 12 m, radius 6 m, lasting 8 rounds. In it, Burning ends on a roll of 3 or less and creatures catch fire on 4 or higher. Source Power allocations: 0 Damage; 7 Duration; 1 Volume; 2 Range; 3 and 5 Duration; 4 and 6 Damage.
Ice Nova|Spell, Attack. Make a magical attack against a target within 12 m; all creatures in a 6 m radius take 9d6 + MAG/2 ice damage and Frozen. Source Power allocation: 8 Damage.
Water Sphere|Spell, Ritual. On a successful MAG test, create a protective sphere around a target within 6 m, granting a fire saving track of 4 for 10 rounds. Source Power allocation: 9 Duration.
Hydrosphere|Spell, Attack, Channeling. Make a magical attack at 24 m, creating a sphere that deals 11d6 + MAG/2 damage and Frozen to all creatures within a 6 m radius. Each round of channeling, move it 6 m. Source Power allocation: 10 Damage.
Blizzard|Spell, Ritual. On a successful MAG test, create a blizzard in a 33 m radius around you for 5 rounds. Creatures beginning their turns there suffer Frozen. Source Power allocation: 10 Radius.
''')),
'Aéromancien': ('Aeromancer',parse_entries('''
Pressure Drop|Spell, Attack. Make a magical attack firing an air projectile at a target within 6 m, dealing 1d6 + MAG/2 wind damage.
Propulsion|Spell, Ritual. On a successful MAG test, leap 12 m.
Piercing Strike|Spell, Attack. Make a melee magical attack dealing 3d6 + MAG/2 wind damage; the target cannot use armor or parry saving tracks.
Wind Walk|Spell, Ritual. On a successful MAG test, a creature within 6 m gains 4 m movement for 2 rounds.
Wind Blade|Spell, Attack. Make a magical attack in an area 12 m long and 6 m wide. All creatures hit suffer 5d6 + MAG/2 wind damage and must pass a ROB resistance test or become Prone.
Wind Barrier|Spell, Ritual. On a successful MAG test, a creature within 6 m gains +6 DEF against magical attacks for 2 rounds.
Release|Spell, Attack. Make a magical attack throughout your control zone. All creatures hit suffer 9d6 + MAG/2 wind damage and must pass a ROB resistance test or be pushed 1d6 m. Source Power allocation: 6 Damage.
Air Corridor|Spell, Ritual. On a successful MAG test, create a wind corridor 6 m long and 3 m wide for 1 round. Choose wind direction at the start of each round. Moving with it grants +8 movement; moving against it requires a FOR resistance test or causes Slowed for 1 round. Source Power allocations: 0 and 1 Range; 2 and 4 Damage; 3 and 7 Speed; 5 DEF.
Repelling Strike|Spell, Attack. Make a melee magical attack dealing 11d6 + MAG/2 wind damage; the target must pass a ROB resistance test or be pushed 1d6 m. Source Power allocation: 8 Damage.
Suction|Spell, Ritual. On a successful MAG test, create an immobile small tornado at 6 m for 4 rounds. When a projectile hits it, redirect it to a target within the attack's remaining range with +10 PRD. Source Power allocation: 9 PRD.
Tornado|Spell, Attack. Make a magical attack across an area 18 m long and 9 m wide, dealing 13d6 + MAG/2 wind damage. Creatures must pass a ROB resistance test or become Airborne. Source Power allocation: 10 Damage.
Cyclone|Spell, Ritual. On a successful MAG test, create a cyclone centered on you with a 33 m radius and a 6 m radius eye, lasting 3 rounds. Creatures entering or starting turns within it must pass a FOR resistance test or become Prone. The cyclone grants medium cover. Source Power allocation: 10 Radius.
''')),
'Envoûteur': ('Enchanter',parse_entries('''
Fear|Spell, Attack. Make a magical attack against a target within 6 m, dealing 1d6 + MAG/2 mental damage; it must pass an INS resistance test or suffer Fear.
Sleep|Spell, Ritual. On a MAG test against a target's INS/2 within 6 m, it falls Asleep for 2 rounds.
Mental Attack|Spell, Attack. Make a magical attack against a target within 6 m, dealing 3d6 + MAG/2 mental damage.
Charm|Spell, Ritual. On a MAG test against a target's INS/2 within 12 m, it becomes Charmed for 4 rounds.
Madness|Spell, Attack. Make a magical attack against a target within 30 m, dealing 1d6 + MAG/2 mental damage; it must pass an INS resistance test or suffer Madness for 2 rounds.
Mental Barrier|Spell, Ritual. On a successful MAG test, improve a target's mental saving track by 2 for 6 rounds, range 6 m.
Mass Deafness|Spell, Attack. Make a magical attack in a 3 m radius area within 12 m. Creatures take 7d6 + MAG/2 mental damage and must pass an INS resistance test or become Deaf for 2 rounds.
Kinetic Combat|Spell, Ritual. On a successful MAG test, a target within 6 m gains +8 DEF against melee and ranged attacks for 3 rounds. Source Power allocations: 1, 3 and 5 Duration; 2 and 6 Damage; 4 Range; 7 DEF.
Mental Wave|Spell, Attack. Make a magical attack centered on you in a 9 m radius dealing 9d6 + MAG/2 mental damage. Source Power allocation: 8 Damage.
Telekinetic Flight|Spell, Ritual. On a successful MAG test, a target within 18 m can levitate up to 6 m high for 10 rounds. Source Power allocation: 9 Duration.
Control Zone|Spell, Ritual. On a successful MAG test, create a 15 m radius zone centered on you. Creatures entering or starting their turns must pass a FOR resistance test or become Prone; an already Prone creature that fails cannot get up. Source Power allocation: 10 Duration.
Mind Control|Spell, Ritual. On a MAG test against a target's INS/2 within 30 m, control it for 11 rounds. At the start of its turns and when damaged, it can make an INS test toward freedom; freeing itself is a progress track of difficulty 3 + MAG/2. Source Power allocation: 10 Duration.
''')),
'Illusionniste': ('Illusionist',parse_entries('''
Light|Spell, Ritual. On a successful MAG test, create an intangible light source within 6 m, illuminating a 3 m radius for 1 round.
Blinding Flash|Spell, Attack. Make a magical attack against a target within 12 m, dealing 1d6 + MAG/2 D6 magical damage; it must pass a ROB resistance test or become Blinded for 1 round.
Illusory Weapon|Spell, Ritual. On a successful MAG test, enchant a weapon in your control zone to make it difficult for enemies to perceive for 1 round; attacks with it gain +3 PRC.
Beam|Spell, Attack. Make a magical attack sending a concentrated light beam to a target within 12 m, dealing 4d6 + MAG/2 D6 fire damage.
Illusory Clone|Spell, Ritual. On a successful MAG test, create a clone for 6 rounds. It acts independently and disappears if it takes damage.
Flash|Spell, Attack. Make a magical attack in a 6 m radius area within 36 m, dealing 1d6 + MAG/2 D6 magical damage; targets must pass a ROB resistance test or become Blinded for 1 round.
Blur|Spell, Ritual. On a successful MAG test, surround yourself with hard-to-target visual illusions for 7 rounds, improving your dodge saving track by 3. Source Power allocation: 6 Duration.
Will-o'-the-Wisp|Spell, Attack. Make a magical attack filling a 3 m radius area within 18 m with multicolored light. Creatures starting a turn there take 8d6 + MAG/2 D6 fire damage. Source Power allocations: 1 Range; 7 Damage.
Invisibility|Spell, Ritual. On a successful MAG test, bend light around yourself and become invisible for 11 rounds. Source Power allocations: 2 PRC; 8 Duration.
Dancing Lights|Spell, Attack. Make a magical attack blinding every creature in your control zone for 10d6 + MAG/2 D6 magical damage; creatures must pass a ROB resistance test or become Blinded for 1 round. Source Power allocations: 3 and 9 Damage.
Phantasmagoric Illusion|Spell, Ritual. On a successful MAG test, create a 41 m³ visual and audible illusion for 11 rounds. It cannot be a living creature, but can be touched, climbed and manipulated. A creature may recognize it with an INS test (difficulty 3), then ignore it and pass through. Source Power allocations: 4 and 10 Duration.
Chromatic Sphere|Spell, Attack. Create a shifting-color sphere at 18 m for 3 rounds, illuminating a 3 m radius. At the end of each turn, make a magical attack against a target within 6 m for 11d6 + MAG/2 D6 magical damage. At creation and each turn, change its color to apply the reversed Color Ambience passive effect to everyone lit by it. Source Power allocations: 5 and 10 Range.
'''))
}
elementals = {
'Géomancien': 'Stone Avatar', 'Pyromancien':'Fire Avatar',
'Hydromancien':'Ice Avatar', 'Aéromancien':'Wind Avatar',
'Envoûteur':'Nightmare', 'Illusionniste':'Illusory Avatar'
}
# Creature profiles from the supplied source. Empty HP/XP/saving-track cells remain unspecified.
elemental_text = {
 'Géomancien': (
 'Stone Avatar — Elemental, Very Large. Speed 18m, initiative 5, DEF 6, Fascination magic. '
 'FOR 8 (4+), ROB 10 (4+), HAB 3 (5+), AGI 1 (6+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 4 (5+), BAG 0, MAG 8 (4+), CHA 3 (5+). '
 'PRC 4, PRD 1, PRM 4; 2 actions, 1 reaction. Strength: Lightning (6); weakness: Wind. '
 'Immune to Earth, Poisoned, Slowed and Bleeding. Unarmed: PRC 5, melee, 4d6 bludgeoning. '
 'Unarmed: Overpowering, Self-defense. Stone Robe (passive): improve armor saving track by 3. '
 'Earth Sense (passive): sense vibrations within 18m, detect invisible creatures and cannot be surprised by creatures in that area. '
 'Stone Hands (complex ritual, Power 5 Duration): on a successful MAG test, create two hands for 6 rounds: one attacks within your control zone, the other improves parry by 1. '
 'Rockslide (complex attack, Power 4 Damage): magical attack against a 3m radius within 12m for 5d6 + MAG/2 earth damage, leaving difficult terrain.'),
 'Pyromancien': (
 'Fire Avatar — Elemental, Very Large. Speed 18m, initiative 12, DEF 5, Fascination magic. '
 'FOR 3 (5+), ROB 6 (4+), HAB 3 (5+), AGI 8 (4+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 4 (5+), BAG 0, MAG 10 (4+), CHA 3 (5+). '
 'PRC 1, PRD 1, PRM 5; 2 actions, 1 reaction. Strength: Wind (6); weakness: Ice. '
 'Immune to Fire, Poisoned, Burning and Bleeding. Unarmed: PRC 2, melee, 1d6 fire. '
 'Flame Barrier (passive): creatures entering or ending turns within your control zone take 1d6 + MAG/2 fire damage and Burning. '
 'Persistent Flames (passive): fire techniques leave a flame source for 3 rounds; absorb up to three sources or remove Burning from a creature within 6m to gain +3 PRM per source for 1 round. '
 'Flame Explosion (complex attack, Power 4 Damage): magical attack against a target within 12m, affecting a 3m radius for 5d6 + MAG/2 fire damage and Burning. '
 'Spontaneous Combustion (complex ritual, Power 3 Range): MAG test against target ROB/2 within 30m; apply Burning until extinguished, then immunity to Burning until end of combat.'),
 'Hydromancien': (
 'Ice Avatar — Elemental, Very Large. Speed 18m, initiative 5, DEF 6, Fascination magic. '
 'FOR 8 (4+), ROB 10 (4+), HAB 3 (5+), AGI 1 (6+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 4 (5+), BAG 0, MAG 8 (4+), CHA 3 (5+). '
 'PRC 4, PRD 1, PRM 4; 2 actions, 1 reaction. Strength: Fire (6); weakness: Lightning. '
 'Immune to Ice, Poisoned, Frozen and Bleeding. Unarmed: PRC 5, melee, 4d6 bludgeoning; Overpowering and Self-defense. '
 'Ice Armor (passive): immune to Frozen. Each time you apply Frozen, gain a stackable shield absorbing 3 damage until combat ends or the shield is destroyed. '
 'Ice Nova (complex attack, Power 8 Damage): magical attack within 12m, 6m radius, 9d6 + MAG/2 ice damage and Frozen. '
 'Blizzard (complex ritual, Power 10 Radius): on a successful MAG test, create a blizzard in a 33m radius for 5 rounds; creatures beginning turns there suffer Frozen.'),
 'Aéromancien': (
 'Wind Avatar — Elemental, Very Large. Speed 18m, initiative 12, DEF 5, Fascination magic. '
 'FOR 3 (5+), ROB 6 (4+), HAB 3 (5+), AGI 8 (4+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 4 (5+), BAG 0, MAG 10 (4+), CHA 3 (5+). '
 'PRC 1, PRD 1, PRM 5; 2 actions, 1 reaction. Strength: Earth (6); weakness: Fire. '
 'Immune to Wind, Poisoned, Prone and Bleeding. Unarmed: PRC 2, melee, 1d6 wind. '
 'Flame Barrier (as named in the supplied source, passive): creatures entering or ending their turn in the control zone take 1d6 + MAG/2 wind damage and must pass a ROB resistance test or become Prone. '
 'Unleashed Storm (passive): attacks not reduced by a saving track deal unlimited damage. '
 'Tornado (complex attack, Power 10 Damage): magical attack across 18m by 9m, 13d6 + MAG/2 wind damage, ROB resistance test or Airborne. '
 'Piercing Strike (complex attack, Power 2 Damage): melee magical attack dealing 3d6 + MAG/2 wind damage; target cannot use armor or parry saves.'),
 'Envoûteur': (
 'Nightmare — Anomaly, Very Large. Speed 18m, initiative 14, DEF 8, Fascination magic. '
 'FOR 1 (6+), ROB 6 (4+), HAB 8 (4+), AGI 10 (4+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 6 (4+), BAG 0, MAG 10 (4+), CHA 1 (6+). '
 'PRC 0, PRD 4, PRM 5; 2 actions, 1 reaction. Strength: Physical (6); weakness: Magic. '
 'Immune to Poisoned, Prone, Bleeding, Madness, Charmed and Fear. Claw: PRC 4, melee, 4d6 mental damage; Self-defense and Deadly. '
 'Presence (passive): progress track of difficulty 3 + AUR/2. At combat start, visible enemies test INS. Gain +1 PRM against those not at the target; failing creatures are frozen and can only work on the track. '
 'Mental Wave (complex attack, Power 8 Damage): magical attack centered on self, 9m radius, 9d6 + MAG/2 mental damage. '
 'Control Zone (complex ritual, Power 10 Duration): on a MAG test, create a 15m radius zone; intruders or those starting turns there test FOR or fall Prone. Already prone creatures that fail cannot rise.'),
 'Illusionniste': (
 'Illusory Avatar — Elemental, Very Large. Speed 18m, initiative 12, DEF 5, Fascination magic. '
 'FOR 0, ROB 6 (4+), HAB 8 (4+), AGI 8 (4+), PER 3 (5+), INS 4 (5+), RAI 3 (5+), SAV 1 (6+), AUR 4 (5+), BAG 0, MAG 10 (4+), CHA 1 (3+). '
 'PRC 0, PRD 4, PRM 5; 2 actions, 1 reaction. Immune to Physical and Mental damage, Madness, Fear and Bleeding. '
 'Claw: PRC 4, melee, 4d6 mental damage. Bad Draw (passive): when a creature contacts one of your illusions, make a magical attack for 6d6 magical damage. '
 'Illusory Clone (complex ritual, Power 4 Duration): successful MAG test creates a clone for 6 rounds; it acts independently and disappears when damaged. '
 'Dancing Lights (complex attack, Power 9 Damage): magical attack against creatures in your control zone for 10d6 + MAG/2 D6 magical damage, ROB resistance test or Blinded for 1 round.')
}

source=json.loads((ROOT/'data/catalog/wild-magic-fr.json').read_text('utf-8'))
assert set(main)==set(map(int,source['main']))
assert set(specs)==set(source['specializations'])
out={'main':{str(k):v for k,v in sorted(main.items())},'specializations':{}}
for key,(name,spells) in specs.items():
    assert len(spells)==len(source['specializations'][key]['spells'])==12
    out['specializations'][key]={'name':name,'spells':{str(k):v for k,v in spells.items()},'elementalName':elementals[key], 'elemental':elemental_text[key]}
(ROOT/'data/catalog/wild-magic-en.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n','utf-8')
print('English catalog generated: 36 main, 72 spell descriptions, 6 creature names')
