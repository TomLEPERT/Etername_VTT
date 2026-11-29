# Etern’Âme v0.3.12 — Tables de magie sauvage

## Nouveau compendium de tables

- **Magie sauvage** : 13 RollTables en français.
- **Wild Magic** : 13 RollTables traduites en anglais.
- Chaque compendium contient une table D66 générale de 36 résultats, six tables D66 spécialisées et six sous-tables de 12 sorts (consultation par numéro).
- Pour un jet qui **résout immédiatement les sorts**, ouvrez la table D66 correspondant à la spécialisation (Géomancien, Pyromancien, Hydromancien, Aéromancien, Envoûteur ou Illusionniste). Le résultat 41 contient le profil de la créature associée.
- La formule `1d6*10+1d6` respecte le D66 : le premier dé vaut la dizaine, le second l’unité. Les seules issues possibles sont 11 à 16, 21 à 26, ..., 61 à 66.
- La table générale D66 reste disponible pour le tirage classique. Ses résultats renvoyant à un sort exigent de consulter la sous-table correspondante **au numéro indiqué**, et non de relancer 1d12.
- Les tables sont livrées **préremplies dans les bases du compendium**, pas via une initialisation au démarrage. Aucune donnée d’Actor/Item ni aucune table personnelle n’est modifiée.

## Fidélité à la source

Le résultat **35** (« téléportation de 30 m ») se trouvait avant l'en-tête dans le texte fourni ; il est réinséré dans la table. Les titres numérotés 7 et 8, déplacés par la mise en page, sont réassociés à leurs descriptions. Les annotations de Puissance sont conservées dans la description lorsqu'elles figurent dans la source.

Cette version ne lance pas automatiquement les sorts, n’applique pas les états et ne crée pas d’Actors pour les élémentaires : la RollTable affiche leurs règles et statistiques. Les données complexes conservent les formulations sources, même lorsqu'elles nécessitent encore une révision éditoriale.

## Fichiers et maintenance

- `data/source/wild-magic-fr.txt` : texte original transmis.
- `data/catalog/wild-magic-fr.json`, `wild-magic-en.json` : données structurées et traductions.
- `scripts/parse-wild-magic.py`, `build-wild-magic-en.py`, `build-wild-magic-packs.py` : extraction et construction hors Foundry.
- `packs/wild-magic/`, `packs/wild-magic-en/` : compendiums LevelDB.
- `tests/wild-magic.test.mjs` : tests du D66, des sorts et des documents sérialisés.

**Installation :** sauvegarder le monde, fermer Foundry, remplacer entièrement `Data/systems/etername`, redémarrer et consulter les compendiums « Magie sauvage » ou « Wild Magic ». Tester l'ouverture et le tirage dans Foundry V14 : les tests automatisés hors Foundry ne simulent pas l'interface.

---

# Etern’Âme v0.3.11 — Puissance temporaire et statistiques conditionnelles

- **Bonus & États → Combat :** nouveau champ « Puissance bonus des techniques »
  (`system.bonuses.combat.techniquePower`), distinct de l’ancien bonus
  `system.bonuses.power` historiquement lié à la précision.
- Lors de l'utilisation, le bonus de puissance est ajouté aux rangs de la
  **statistique principale**. Il peut faire dépasser le rang de puissance 10,
  mais ne débloque jamais les paliers 3, 6, 9 et 10, ni de coût XP.
- **Puissance & stats :** chaque statistique peut être déclarée « Sous condition ».
  L’onglet **Général** permet de l’activer/désactiver, d’ajouter N rangs
  (« Amélioré de ») ou de multiplier sa valeur finale par N.
- Les statistiques inactives restent dans la composition et continuent à
  consommer leurs emplacements et XP ; seuls leurs effets sont désactivés.
- Les statistiques non chiffrées (dont « Appliquer un état ») peuvent être
  activées/désactivées, mais ne sont jamais multipliées automatiquement.
- Les DM de plusieurs statistiques actives s’additionnent avant les bonus
  d’arme et d’attribut, qui ne sont ajoutés qu’une seule fois.
- Si tous les DM déclarés sont sous condition et désactivés, l'action
  d'attaque prévient le joueur au lieu de jeter artificiellement 1d6.
- Champs d’interface et avertissements localisés en FR/EN.

**Compatibilité :** aucun ancien champ supprimé ; les nouveaux champs sont
initialisés par les modèles Foundry. Les anciennes techniques restent valides.
Sauvegarder le monde et remplacer entièrement `Data/systems/etername`, Foundry
fermé. Les tests couvrent le calcul, les paliers, les XP et la nouvelle UI.
La validation du rendu dans Foundry V14 reste à effectuer.

---

# Etern’Âme v0.3.5 — Bonus et compteurs

- Onglet **Statistiques** : deux panneaux à parts égales (Bonus des caractéristiques / Compteurs).
- Les boutons d’ajout et suppression de bonus reconstruisent aussitôt l’affichage.
- Les bonus manuels sont sauvegardés comme un tableau entier pour protéger les
  autres lignes des mises à jour d’index de Foundry ; les bonus d’Items restent
  automatiques, non modifiables ici.
- Compteurs personnels libres : nom, maximum, valeur actuelle, boutons + / - ;
  valeurs bornées entre zéro et maximum, stockées sous `system.manualCounters`.
  Les compteurs ne changent pas les règles de combat et n’ont aucun coût en XP.
- Constructeur de technique : suppression des vignettes de répartition des slots
  de base. Le calcul conserve les **3 emplacements libres** décidés.
- Les contrôles d’accès rapide des techniques ont été masqués. Les données
  historiques `prepared` et `isQuickAccess` restent intactes pour compatibilité.
- Chaînes d’interface supplémentaires localisées en français et en anglais.

**Migration :** aucune conversion destructive. Les personnages antérieurs
reçoivent une liste de compteurs vide par le DataModel. Les bonus, techniques,
métiers et compendiums existants restent inchangés. Fermer Foundry, sauvegarder
le monde puis remplacer complètement `Data/systems/etername`.

**Contrôles :** tests Node.js, syntaxe JS, résolutions d’import et références
de templates ; rendu réel à confirmer dans Foundry V14.

---

> Version 0.3.4 : voir [REFONTE_0.3.4.md](REFONTE_0.3.4.md) pour les nouvelles fiches Héritage et Technique.

# Etern’Âme v0.3.2 — Métiers indépendants et bonus actifs

- Lorsqu’un métier est glissé sur un personnage, le métier **et ses composants**
  sont copiés dans les Items embarqués du PJ. Les UUID des compendiums ne servent
  plus qu’à retracer la provenance ; les modifications locales ne modifient pas
  les catalogues ni les autres personnages.
- Les bonus des passifs sont lus depuis les Items propres au personnage et
  recalculés par le moteur dérivé de la fiche (caractéristiques, DEF, PRC/PRD/PRM,
  sauvegardes, ressources). Les anciennes valeurs embarquées restent en secours.
- Les métiers déposés avec la v0.3.1 sont conservés. Leur première ouverture
  depuis la fiche **Métiers** convertit leurs liens en copies locales. L'icône
  « Copier les composants » est également disponible dans la carte lorsque
  cette conversion est encore nécessaire.
- Chaque métier reste limité à deux emplacements actifs. Désélectionner un
  métier ne supprime pas ses Items ni ses personnalisations.
- Corrections validées de la source des métiers : `CON → ROB`, `DEX → HAB`,
  `REF → RAI`, répercutées dans les compendiums officiels concernés.
- Les descriptions de catalogue en anglais ne sont pas toutes traduites ; les
  libellés de l’interface sont bilingues. Aucun comportement complexe n'est
  automatisé arbitrairement.

**Migration :** sauvegarder le monde et installer le ZIP en remplaçant le dossier
`Data/systems/etername` après fermeture de Foundry. Sur un personnage avec un
métier déjà installé avant la v0.3.2, ouvrir sa carte Métiers pour localiser
les composants **avant de les modifier**. La conversion ne supprime ni les
anciens passifs ni les Items de compendium. Si l'ancienne fiche avait permis
une modification directe d'un compendium, elle n'est pas transférée aux autres
métiers déjà copiés ; la nouvelle copie utilise la source disponible au moment
 de la conversion.

Tests Node.js, intégrité des compendiums, modules et traductions vérifiés hors
Foundry V14. L'ouverture réelle et les calculs affichés doivent être validés
manuellement dans l'application.

---

# Etern’Âme v0.3.1 — Onglet Métiers et bonus multiples

- Fiche personnage : onglet **Métiers** avec deux emplacements, dépôt depuis
  les compendiums, sections repliables et ouverture des fiches de composants.
- Une désélection ne supprime jamais l’Item embarqué : il peut être repris sans
  duplication ; un ID orphelin n’empêche pas un nouveau dépôt.
- Fiche des passifs : autant de lignes « Statistique / Valeur » que nécessaire.
  Les données historiques `bonusTarget/bonusValue` restent prises en compte et
  les nouvelles lignes sont enregistrées comme tableau complet.
- Fiche métier : suppression de l’encart de consultation du texte original ;
  `sourceText` reste en données pour ne pas détruire les sauvegardes historiques.
- Libellés des cibles de bonus traduits par le catalogue commun aux personnages.
- Les composants déjà liés aux métiers conservent leurs anciennes valeurs ; une
  actualisation manuelle de l’Item lié reporte ses nouveaux bonus multiples.
- Aucune mécanique narrative supplémentaire n’est automatisée par cette version.
- Références non corrigées sans accord : REF, DEX et CON dans la liste fournie.

## Installation

Fermer Foundry, sauvegarder `Data/systems/etername`, puis remplacer le dossier
par celui du ZIP. Redémarrer Foundry et créer une copie de sauvegarde du monde.
Les compendiums restent identiques : aucun Item source ou ID de compendium
n’est supprimé ni déplacé dans cette version.

## Contrôles

Tests Node, syntaxe ES et imports locaux exécutés hors Foundry V14.
Un contrôle de dépôt/affichage réel dans Foundry reste nécessaire.

---

# Etern’Âme v0.3.0 — Bibliothèque des métiers

Cette mise à jour reprend intégralement la base v0.2.4 et ajoute les
compendiums de métiers et les cinq types de composants indépendants.

Voir **REFONTE_METIERS_0.3.md** pour les nouvelles fiches, les limites
de ce jalon, les incohérences non tranchées et l'état des traductions.

---

# Etern’Âme v0.2.4 — Correctif de conservation des compétences

## Correctif prioritaire

- Les trois compétences d'une arme restent enregistrées quand le joueur change
  « Apprise », « Actif », la description ou un bonus de compétence.
- La sauvegarde de compétences utilise désormais le tableau complet, sans
  mise à jour partielle `system.skills.N.*` sur un ArrayField Foundry V14.
- Les changements de la même fiche sont traités dans l'ordre pour éviter les
  écrasements lors de modifications rapprochées.
- Les compendiums, les règles et les données sauvegardées ne sont pas modifiés.
- Si les compétences d'un Item avaient déjà été effacées avant ce correctif,
  il faut restaurer cet Item depuis le compendium ou une sauvegarde.

## Changements conservés depuis la v0.2.3

## Nouveautés

- **Armes naturelles** : 7 Items (`etername.weapons-natural`).
- **Armes à poignet** : 21 Items (`etername.weapons-sidearm`).
- **Armes en bois** : 10 Items (`etername.weapons-wooden`).
- **Armes mécaniques** : 6 Items (`etername.weapons-mechanical`).
- **Armures** : 16 Items (`etername.armors`).
- **Boucliers** : 3 Items (`etername.shields`).
- Le compendium **Espèces** et celui des **Créatures** restent disponibles.
- L’ancien compendium `etername.items` devient une **archive de compatibilité** (privée),
  afin de conserver les anciennes références `Compendium.etername.items.*`.
  Il n’est plus synchronisé au démarrage : ne pas l’utiliser pour les nouveaux objets.
- Les fiches d’armure et de bouclier reprennent l’apparence des armes ; les
  anciennes règles et valeurs de défense, de sauvegarde et d’enchantement subsistent.
- La liste déroulante de modèles (presets) est supprimée de ces deux fiches :
  les nouveaux Items se créent depuis l’onglet Items et les objets prédéfinis
  sont fournis dans leurs compendiums respectifs.
- Chaque création personnelle utilise un seul nom, une seule compétence et
  une seule description, quelle que soit sa langue.
- Les traductions anglaises des Items officiels d’armure et de bouclier
  sont conservées en métadonnées internes (`flags.etername`).

### Installation / mise à jour

1. Sauvegarder les mondes et quitter complètement Foundry V14.
2. Remplacer intégralement `Data/systems/etername` par le dossier fourni.
3. Redémarrer Foundry ; vérifier les six nouveaux compendiums.
4. Ne pas effacer `etername.items` dans les mondes déjà utilisés sans
   vérifier les liens UUID des anciennes macros, journaux et références.

### Point de règle à arbitrer

Les trois boucliers de la source précédente contiennent des compétences
« Maîtrise des armures » : elles ont été **conservées sans correction**.
Leur pertinence doit être confirmée avant d’automatiser ces compétences.

### Limites de vérification

Les tests automatisés portent sur les sources, le format statique LevelDB,
les schémas de documents et les templates. L’ouverture dans une instance
Foundry VTT V14 et le rendu des fiches doivent être validés manuellement.

---

# Etern’Âme — base indépendante pour Foundry VTT v14

**Identifiant système :** `etername` · **Version :** `0.2.2`

## Installation (FR)

1. Décompresser ce ZIP dans le dossier `Data/systems/` de Foundry VTT.
2. Vérifier que le manifeste se trouve exactement dans `Data/systems/etername/system.json`.
3. Redémarrer Foundry, puis créer un **nouveau monde** utilisant le système **Etern’Âme** (`etername`).
4. Dans l'onglet **Compendiums**, ouvrir **Équipement / Equipment** : les 44 armes, 16 armures et 3 boucliers sont déjà présents à l'installation. **Espèces / Species** contient déjà 10 espèces. Un mécanisme de secours conserve la possibilité de compléter un pack vide côté MJ, mais ne doit pas être nécessaire lors d'une installation normale.
5. Dans l'onglet **Compendiums**, ouvrir **Espèces / Species** et glisser un Item d'espèce sur la zone **Espèce** de la fiche personnage. L'Item devient embarqué dans l'acteur et fournit les bonus numériques ancestraux définis sur cet Item.

Ce système **ne modifie pas** le dossier original `eternamev2`, ni les mondes utilisant l'ancien système.

## Changements de la première étape

- Nouvelle identité indépendante `etername` ; chemins des fiches et namespaces adaptés.
- Maximum de PS (magie par serment) : **30 + 2 × INS**.
- Création de technique : **3 emplacements statistiques libres**, avec conservation du modèle technique pour les données anciennes.
- Accoutumance : **12 cases accessibles** sans boutons d'augmentation / diminution.
- Suppression des boutons de création d'armures et de boucliers sur la fiche personnage. Ces Items restent créables dans l'onglet Items.
- Nouvel Item `species` et dépôt sur le bandeau du personnage. Les héritages culturels ne sont **pas** automatiquement imposés par l'espèce.
- Onglet **Bonus et États** réorganisé : États, Caractéristiques, Combat, Ressources, Sauvegardes.
- Combat : bonus de dégâts en D6 global et spécialisés PRC / PRD / PRM, pris en compte dans les jets d'attaque. Les attaques manuelles peuvent choisir leur catégorie de précision.
- Onglet **Techniques** laissé vide sur la fiche acteur ; fiche Item technique réduite à un espace de travail provisoire. Les anciennes données de technique ne sont pas effacées.
- Catalogues de démarrage : **44 armes, 16 armures, 3 boucliers** et **10 espèces**. Les noms et descriptions des Items prédéfinis utilisent les deux langues dans les documents de catalogue.

## Réserves et futures étapes

- Les effets narratifs/complexes des espèces et les héritages culturels ne sont pas automatiquement exécutés : ils demeurent décrits ; seuls certains bonus numériques clairement identifiés sont appliqués.
- Le système d'apprentissage indépendant des composants des métiers est prévu pour la **future refonte du constructeur de techniques** : cette étape ne l'implémente pas encore.
- Les catalogues de matériaux, consommables et autres Items prédéfinis restent à convertir progressivement en compendiums. Le code des modèles, calculs et créations libres est conservé.
- Les compendiums sont désormais **préremplis dans l’archive LevelDB**. Leurs données ont été vérifiées statiquement, mais leur chargement dans une instance Foundry V14 réelle reste à confirmer.
- Les anciennes données/mondes **ne sont pas automatiquement migrés** entre `eternamev2` et `etername` ; toute importation nécessitera une procédure dédiée.
- Aucun test d'interface Foundry en jeu n'a été réalisé dans cet environnement. Les vérifications sont statiques et Node.js.

## Contrôles

```bash
node --experimental-default-type=module --test tests/*.test.mjs
```

**35 tests unitaires réussis**, imports ES locaux vérifiés et fichiers JavaScript syntaxiquement valides. La limite de 500 lignes est respectée pour les fichiers de code, sauf `module/system/constants/weapons.js` qui est un catalogue de données autorisé par les consignes du projet.

---

## English installation summary

This is a separate Foundry VTT v14 system under ID **`etername`**, independent from the old `eternamev2` package. Extract the archive into Foundry's `Data/systems/` directory so that the manifest is at `Data/systems/etername/system.json`, restart Foundry, and create a new world using this system. The shipped Equipment and Species compendiums are pre-populated with LevelDB records: 44 weapons, 16 armors, 3 shields, and 10 species. An optional GM-side fallback can populate missing entries if necessary.

Character species are assigned by dragging a `species` Item from the Species compendium onto the character sheet's Species drop area. The ancestral numeric bonuses embedded in that Item are applied. **Cultural heritage must still be chosen independently.**

The first release also fixes oath magic points to `30 + 2 × INS`, makes all 3 base technique statistic slots free, unlocks all 12 accustomance boxes, reorganizes the Bonuses & States tab, adds global and PRC/PRD/PRM-specific damage dice modifiers, and temporarily empties the Techniques UI while preserving legacy data structures.

**Limitations:** advanced species powers are not automatically executed, further predefined item categories and the learned-component registry are deferred, and no in-Foundry v14 runtime validation or automatic migration of old worlds has yet been performed. The available Node.js test suite passes; this is not a substitute for testing in Foundry.

## Version 0.2.0 — Armes et bonus

- 44 armes du nouveau catalogue, avec les corrections validées (FOR/2, HAB/2 d6, RAI, Croc/Saisit, Dard naturel).
- Fiche d’arme réorganisée et champs éditables sans sélection de preset.
- Compétences : **apprise** et **active** sont deux états indépendants ; une compétence active ne donne un bonus que si l’arme est équipée.
- Les bonus numériques pris en charge dans cette version sont ceux déclarés dans les `effects` des compétences (en particulier Auto-défense et Parade) ; les compétences narratives et conditionnelles restent descriptives.
- L’onglet Statistiques permet d’ajouter des lignes de bonus manuels.
- La synchronisation du compendium met à jour uniquement les anciennes entrées reconnues comme non modifiées. Les entrées personnalisées sont préservées ; vérifier manuellement celles que la synchronisation signale.
- Tests statiques/Node uniquement : vérification en instance Foundry V14 encore nécessaire.

## Correctif 0.2.1 — Rendu personnage et langue des fiches d’armes

- Le partial `templates/actor/parts/stats/bonus-entries.hbs` est **préchargé** par `module/etername.js`. En 0.2.0, il existait sur disque mais le préchargement manquait et l'ouverture de la fiche personnage échouait.
- Une arme créée librement affiche un seul champ Nom et un seul champ Description pour chaque compétence. Les textes saisis restent dans la langue choisie par le créateur, sans traduction forcée.
- Les armes officielles conservent leurs traductions internes : le champ unique affiche et édite la version correspondante à la langue active de Foundry. Les anciens champs linguistiques sont conservés dans le modèle pour ne pas perdre les traductions déjà enregistrées.
- Les choix de statistiques pour les lignes de bonus sont traduits en français et en anglais.
- Les noms des armes officielles se localisent dans les fiches d'armes et leurs résumés de personnage. Les listes natives des compendiums restent des documents Foundry dont le champ `name` est stocké en français ; elles ne deviennent pas automatiquement multilingues.
- Ajout d'un test de complétude du préchargement Handlebars et de tests de présentation linguistique.

**Installation d'une mise à jour :** sauvegarder votre installation puis remplacer le dossier `Data/systems/etername` par celui de cette archive (pas le dossier `eternamev2`). Le chargement en Foundry V14 reste à vérifier manuellement.


## Correctif 0.2.2 — Lisibilité et compendiums intégrés

- « Compétence 1 », « Compétence 2 », « Compétence 3 » sont en encre sombre (#302820), sans ombre ni transparence, sur le fond clair de la fiche arme.
- Correction du paquet livré : `packs/items` inclut maintenant **63 documents d’équipement** (44 armes, 16 armures, 3 boucliers) et `packs/species` inclut **10 espèces**. Les données étaient auparavant seulement présentes dans `data/catalog/*.json` et non dans les bases LevelDB livrées.
- `scripts/build-compendiums.py` permet de reconstruire les deux bases LevelDB depuis les JSON sur **une copie du dossier de build, Foundry arrêté**. Ne pas l'exécuter contre un compendium utilisateur.
- Les tests de cohérence lisent et valident le journal LevelDB livré (comptages, clés, IDs, CRC32C et présence de tous les Items du JSON source).
- **Mise à jour depuis 0.2.1 :** arrêter Foundry, sauvegarder `Data/systems/etername`, remplacer l’intégralité du dossier par celui du ZIP et redémarrer. Les documents déjà importés dans les personnages ne sont pas modifiés par cette opération. Les modifications personnelles faites directement dans les compendiums **du système** risquent d’être écrasées par le remplacement, conformément au fonctionnement des packs distribués. Préférez des compendiums de monde pour les créations personnelles.
- **Validation en jeu :** ouvrir le pack « Équipement / Equipment » et vérifier qu'il contient les armes ; tester le rendu des titres « Compétence ». Nous n’avons pas démarré Foundry V14 ici.


## Mise à jour 0.3.7

- L’ancien compendium `etername.items` n’est plus distribué. Les références UUID directes à ce pack doivent être migrées ; les Items déjà intégrés aux personnages restent indépendants.
- Quatre nouveaux packs : consommables, outils, objets et matériaux d’ingénierie. Sources dans `data/sources/materiel-aventurier.md`.
- L’atelier Techniques comporte un bouton Utiliser et la création conjointe d’une technique d’invocation et de son profil.
- Les libellés de compendiums sont en français pour éviter les intitulés doubles. Les fichiers lang conservent l’anglais de l’interface.

## Mise à jour 0.3.8 — Techniques et invocations

- Le nombre de D6 d'une technique utilisée est recalculé depuis ses statistiques de puissance et ses modificateurs au moment du jet ; le dialogue affiche ce total et non la seule décomposition.
- Dans l'atelier du personnage : action de lancer en icône de dé, modification en icône de crayon et suppression avec confirmation. Seules les copies de l'Actor sont supprimées.
- Une création de technique d'invocation ouvre son **profil d'invocation** distinct. Sa technique liée possède sa propre présentation et un lien vers le profil pour gérer la créature.
- Les quatre packs Consommables, Outils, Objets et Matériaux d'ingénierie utilisent désormais des icônes SVG intégrées au système ; les objets déjà importés dans des mondes conservent leur image propre.
- En supprimant une technique associée à une invocation, le profil est conservé et son lien est retiré. Les Actors créés dans le monde ne sont jamais effacés par cette action.
- Validation hors Foundry : tests `node --test tests/*.test.mjs`, vérification des imports, ressources et templates. Rendu réel dans Foundry V14 non exécuté ici.
