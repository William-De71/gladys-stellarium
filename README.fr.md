# Gladys Stellarium

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-stellarium?sort=semver)](https://github.com/William-De71/gladys-stellarium/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-stellarium/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-stellarium/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Stellarium pour Gladys Assistant](cover.jpg)

Une intégration externe de [Gladys Assistant](https://gladysassistant.com) pour [Stellarium](https://stellarium.org), le planétarium libre. Gladys pilote le ciel de votre PC de salon, de votre box TV ou de votre projecteur de coupole, y écrit des messages, et sait quelles planètes sont levées ce soir.

## Fonctionnalités

- **Un appareil, le planétarium** : onze interrupteurs d’affichage (atmosphère, sol, points cardinaux, lignes, noms et dessins des constellations, grilles azimutale et équatoriale, noms des planètes, objets du ciel profond, mode nuit), l’écoulement du temps, le paysage, la culture du ciel et le script sous forme de listes reprenant les choix de Stellarium, l’objet sélectionné.
- **Actions de scène** : viser un objet, lire un objet (au-dessus de l’horizon ? hauteur, magnitude, lever, passage au méridien, coucher), lancer ou arrêter un script, **écrire un message dans le ciel**, régler le temps et sa vitesse, régler la vue, placer Stellarium sur une maison de Gladys.
- **Déclencheurs de scène** : un objet sélectionné dans Stellarium, un script qui démarre ou se termine, Stellarium joignable ou injoignable.
- **Widgets de tableau de bord** : le planétarium, et la Lune et les planètes calculées par Stellarium.
- Uniquement en local, grâce au plug-in Remote Control livré avec Stellarium ; anglais, français, allemand et espagnol partout.

## Fonctionnement

![Architecture : le conteneur de l’intégration lit et pilote Stellarium par son plug-in Remote Control, sur le réseau local (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-stellarium]
  I -- "l'appareil, les états modifiés, les événements de scène, les widgets" --> G
  I -- "GET /api/main/status?propId=n (toutes les 2 s), /api/scripts/status" --> S[Stellarium, Remote Control :8090]
  I -- "POST /api/stelproperty/set, /api/main/focus, /api/scripts/run…" --> S
```

D’une scène à un message dans le ciel :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant S as Stellarium
  I->>S: GET /api/main/status?propId=-2 (toutes les propriétés une fois)
  I->>S: paysages, cultures du ciel, scripts
  I->>G: appareil découvert « Stellarium »
  U->>G: Découverte, ajout du planétarium
  I->>G: états (interrupteurs, temps, listes, sélection)
  U->>S: clique sur Saturne
  I->>G: événement de scène object_selected (Saturne, planète, 26°)
  G->>I: action de scène show_message « Le dîner est prêt ! »
  I->>S: POST /api/scripts/direct (LabelMgr.labelScreen, core.wait)
```

![Une vraie capture de Stellarium 26.3 (instance de test) montrant le message « Gladys: dinner is ready! » écrit par l’action show_message](docs/assets/stellarium-message.jpg)

### Transport

`transports: ["local"]` : l’intégration ne parle qu’au Stellarium de votre réseau, en HTTP simple sur le port de Remote Control (8090 par défaut). Rien ne sort de chez vous. La seule autorisation est `location` : l’action « Placer Stellarium sur une maison » lit la position de la maison choisie et l’envoie à votre Stellarium, nulle part ailleurs. Le conteneur ne garde rien dans `/data`.

## Appareils et fonctionnalités

| Fonctionnalité                                                                                                                                                            | Catégorie / type    | Valeurs                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------ |
| Atmosphère, sol, points cardinaux, lignes, noms et dessins des constellations, grille azimutale, grille équatoriale, noms des planètes, objets du ciel profond, mode nuit | `switch` / `binary` | 0 éteint, 1 allumé                                           |
| Écoulement du temps                                                                                                                                                       | `switch` / `binary` | 0 en pause, 1 en marche (retour à la vitesse réelle)         |
| Paysage, culture du ciel                                                                                                                                                  | `text` / `select`   | les identifiants que Stellarium liste                        |
| Script                                                                                                                                                                    | `text` / `select`   | « Aucun script » (l’arrête) ou un script, qui se lance alors |
| Objet sélectionné                                                                                                                                                         | `text` / `text`     | le nom affiché par Stellarium, en lecture seule              |

Un interrupteur dont le module est désactivé dans Stellarium est omis. Les listes suivent ce que contient votre Stellarium (les paysages et scripts ajoutés apparaissent après « Tester la connexion » ou une recherche).

## Déclencheurs, actions de scène et widgets

![Illustration générée des deux widgets : le planétarium avec le champ de vision, le temps, le lieu, la sélection et le script, et les planètes visibles — pas une capture d’écran](docs/assets/widgets.fr.png)

Widgets :

- **Planétarium** : champ de vision ; Stellarium en ligne, temps (maintenant, en pause, ×3600…), lieu, objet sélectionné, script ; **Revenir à maintenant**, **Pause** ou **Lecture**, **Arrêter le script**, **Viser la Lune**.
- **Planètes visibles** : la Lune et les sept planètes pour le lieu et l’heure de Stellarium, levées d’abord et les plus hautes en premier, avec hauteur et magnitude ; lever, passage au méridien, coucher, azimut et constellation au toucher.

Déclencheurs : **Un objet est sélectionné dans Stellarium** (filtre : objet), **Un script Stellarium démarre** et **se termine** (filtre : fichier du script), **Stellarium devient joignable ou injoignable**. Ils ne se déclenchent jamais pour ce que Gladys fait elle-même : viser Mars depuis une scène ne déclenche pas « un objet est sélectionné ».

Actions : **Viser un objet dans Stellarium** (le centrer, zoomer, le sélectionner seulement), **Lire un objet** (sorties : trouvé, au-dessus de l’horizon, hauteur, azimut, type, magnitude, lever, passage au méridien, coucher, constellation), **Lancer un script** et **Arrêter le script**, **Écrire un message dans le ciel** (durée, taille, couleur), **Régler le temps** (une date et une vitesse, ou retour à maintenant), **Régler la vue** (azimut, hauteur, champ de vision), **Placer Stellarium sur une maison**.

Exemples :

- Au coucher du soleil → placer Stellarium sur la maison, revenir à maintenant → lire Jupiter → envoyer « Jupiter : hauteur {altitude}°, se couche à {set} » avec les sorties de l’action.
- Quand on sonne → écrire « Quelqu’un à la porte » dans le ciel pendant 15 s.
- Quand quelqu’un sélectionne la Lune dans Stellarium → baisser les lumières du salon.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l’installer).
- Stellarium (testé avec la 26.3) sur un ordinateur de votre réseau, avec le plug-in **Remote Control** chargé au démarrage, son serveur activé automatiquement, et le port joignable depuis Gladys (8090 par défaut ; autorisez-le dans le pare-feu de cet ordinateur).

## Installation

- **Depuis le store** : Intégrations → Stellarium → Installer.
- **Depuis l’URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-stellarium`.
- **Mode développeur** : lancez `npm start` avec les variables fournies par Gladys (voir Développement).

## Configuration

| Champ ou bouton           | Défaut | Signification                                                           |
| ------------------------- | ------ | ----------------------------------------------------------------------- |
| Adresse de Stellarium     | —      | Adresse IP ou nom de l’ordinateur (`192.168.1.20`, `pc.local`)          |
| Port                      | 8090   | Port de Remote Control                                                  |
| Mot de passe (facultatif) | —      | Seulement si « Utiliser un mot de passe » est coché dans Remote Control |
| Tester la connexion       | —      | Version, lieu, scripts, paysages, heure et sélection                    |

## Utilisation

1. Dans Stellarium : Configuration (F2) → Plugins → Remote Control → « Charger au démarrage », redémarrez, puis cochez « Serveur activé » et « Activer automatiquement au démarrage ».
2. Dans Gladys : Intégrations → Stellarium → Configuration, saisissez l’adresse, cliquez sur **Tester la connexion**.
3. **Découverte**, puis ajoutez le planétarium.
4. Ajoutez les widgets **Planétarium** et **Planètes visibles** à un tableau de bord, et écrivez vos scènes.

## Développement

```bash
npm install
npm test                       # node --test, ne touche jamais le réseau
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (fournies par Gladys en mode développeur), et l’intégration lit `TZ` (première supposition de la langue). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK. N’importe quel Stellarium avec Remote Control convient ; la page Swagger de l’API est sur `http://<adresse>:8090/docs/index.html`.

Le client utilise `node:http`, pas `fetch` : le serveur web de Stellarium lit les noms d’en-têtes avec leur casse, et le `content-length` en minuscules de `fetch` laisse le corps du formulaire non lu. Les tests couvrent le client (noms d’en-têtes, Basic avec un utilisateur vide, corps « error: » en HTTP 200, 401, 404), les fonctions de temps, de vue et de script, l’appareil (champs exigés par la découverte, couples catégorie / type, états), les événements de scène, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l’intégration face au faux Gladys du SDK et à un faux Stellarium construit sur des réponses capturées sur Stellarium 26.3. `test/structure.test.js` fige toutes les clés que les utilisateurs enregistrent.

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version à partir des [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (mineure sous la 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` affiche la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour terminer une release.
- Après la première release, rendez le package `ghcr.io` public (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez les problèmes avec les versions de Gladys, de l’intégration et de Stellarium, le résultat de « Tester la connexion » et les journaux de l’intégration.

## Contribuer

Les issues et pull requests sont bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et gardez inchangés tous les identifiants externes et clés enregistrées (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. Remote Control ne chiffre rien et, sans mot de passe, n’importe qui sur votre réseau peut piloter votre Stellarium, avec ou sans Gladys : mettez un mot de passe si votre réseau est partagé, et n’ouvrez jamais son port sur Internet. Les messages écrits dans le ciel sont construits par l’intégration comme de simples chaînes : aucun code saisi dans une scène ne s’exécute dans Stellarium.

## Captures à venir

Les images des widgets sont des illustrations, pas des captures ; le ciel avec le message est une vraie capture d’un Stellarium de test. Les vraies captures de Gladys iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (adresse, port, « Tester la connexion »), `discovery.png` (le planétarium), `device.png` (ses interrupteurs et listes), `scene.png` (l’action « Écrire un message dans le ciel »).

## Licence

[Licence Apache 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). Stellarium est un logiciel libre (GPL-2.0) des développeurs de Stellarium ; cette intégration n’est pas affiliée au projet Stellarium, les faits du protocole viennent de la documentation de Remote Control, aucun code n’a été copié. Merci à la documentation et au SDK de Gladys.
