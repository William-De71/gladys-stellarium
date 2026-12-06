# Stellarium

## Présentation

Cette intégration permet à Gladys de piloter [Stellarium](https://stellarium.org), le planétarium libre, sur un ordinateur de votre réseau : le PC du salon, un mini-PC derrière la télé, le projecteur d’une coupole. Gladys affiche ou masque les constellations, les grilles ou l’atmosphère, arrête et relance le temps, change de paysage, lance les spectacles (scripts), vise une planète, **écrit un message dans le ciel**, et sait quelles planètes sont levées ce soir.

Tout passe par le plug-in **Remote Control** livré avec Stellarium, sur votre réseau local. Rien ne sort de chez vous.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Stellarium (testé avec la 26.3) sur un ordinateur de votre réseau.
- Le plug-in **Remote Control** démarré :
  1. Dans Stellarium, ouvrez Configuration (F2) → Plugins → Remote Control, cochez **Charger au démarrage**, puis redémarrez Stellarium.
  2. De retour dans Configuration → Plugins → Remote Control → **configurer** : cochez **Serveur activé** et **Activer automatiquement au démarrage**. Notez le port (8090 par défaut). Cochez **Utiliser un mot de passe** et choisissez-en un si d’autres personnes utilisent votre réseau.
- Le port joignable depuis Gladys : autorisez-le dans le pare-feu de l’ordinateur où tourne Stellarium.

Vérifiez depuis un navigateur de votre réseau : `http://<adresse de l’ordinateur>:8090` affiche la page de télécommande de Stellarium.

## Configuration

| Champ                     | Que saisir                                                              |
| ------------------------- | ----------------------------------------------------------------------- |
| Adresse de Stellarium     | Adresse IP ou nom de l’ordinateur : `192.168.1.20`, `pc.local`          |
| Port                      | Le port de Remote Control, 8090 par défaut                              |
| Mot de passe (facultatif) | Seulement si « Utiliser un mot de passe » est coché dans Remote Control |

Cliquez ensuite sur **Tester la connexion** : Gladys affiche la version de Stellarium, son lieu, le nombre de scripts et de paysages, son heure et l’objet sélectionné.

## Utilisation

### Appareil

Ouvrez l’onglet **Découverte** et ajoutez **Stellarium**. L’appareil comporte :

- onze interrupteurs : atmosphère, sol, points cardinaux, lignes des constellations, noms des constellations, dessins des constellations, grille azimutale, grille équatoriale, noms des planètes, objets du ciel profond, mode nuit ;
- **Écoulement du temps** : éteint met le temps en pause, allumé le relance en temps réel ;
- **Paysage** et **Culture du ciel** : les listes de ce que contient votre Stellarium ;
- **Script** : choisissez un spectacle pour le lancer, « Aucun script » pour l’arrêter ;
- **Objet sélectionné** : ce qui est sélectionné dans Stellarium, en lecture seule.

Un interrupteur dont le module est désactivé dans Stellarium n’apparaît pas. Vous avez ajouté un paysage ou un script ? Cliquez de nouveau sur « Tester la connexion », puis mettez l’appareil à jour depuis la Découverte si besoin.

### Widgets du tableau de bord

![Illustration générée des deux widgets : le planétarium avec le champ de vision, le temps, le lieu, la sélection et le script, et les planètes visibles — pas une capture d’écran](https://raw.githubusercontent.com/William-De71/gladys-stellarium/main/docs/assets/widgets.fr.png)

- **Planétarium** : le champ de vision, puis si Stellarium répond, son heure (maintenant, en pause, ×3600…), son lieu, l’objet sélectionné et le script ; boutons **Revenir à maintenant**, **Pause** ou **Lecture**, **Arrêter le script**, **Viser la Lune**.
- **Planètes visibles** : la Lune et les sept planètes pour le lieu et l’heure de Stellarium, celles au-dessus de l’horizon d’abord, les plus hautes en premier, avec leur hauteur et leur magnitude ; touchez-en une pour son lever, son passage au méridien, son coucher, son azimut et sa constellation.

### Scènes

Actions :

- **Viser un objet dans Stellarium** : Moon, Jupiter, Sirius, M31… ; le centrer, zoomer dessus ou seulement le sélectionner. Sorties : trouvé, objet, au-dessus de l’horizon, hauteur, azimut.
- **Lire un objet dans Stellarium** : les mêmes sorties plus le type, la magnitude, le lever, le passage au méridien, le coucher et la constellation, sans bouger la vue.
- **Lancer un script Stellarium** (nom de fichier ou nom : `planets_tour.ssc`, `Planet Objects Tour`) et **Arrêter le script Stellarium**.
- **Écrire un message dans le ciel** : une ligne de texte sur le ciel pendant 1 à 600 secondes, petite, moyenne ou grande, jaune, blanche, rouge, verte ou bleue. Pas pendant un script.
- **Régler le temps dans Stellarium** : une date (`2027-08-12T22:00:00+02:00`) et une vitesse (en pause, temps réel, 1 minute, 1 heure ou 1 jour par seconde) ; les deux vides : retour à maintenant.
- **Régler la vue dans Stellarium** : azimut (0 nord, 90 est), hauteur (0 l’horizon, 90 le zénith), champ de vision, en degrés.
- **Placer Stellarium sur une maison** : le ciel vu depuis la maison, à sa position dans Gladys.

Déclencheurs :

- **Un objet est sélectionné dans Stellarium** (filtre : l’objet tel que Stellarium le nomme).
- **Un script Stellarium démarre** et **Un script Stellarium se termine** (filtre : le nom de fichier).
- **Stellarium devient joignable ou injoignable**.

Ils ne se déclenchent jamais pour ce que Gladys fait elle-même : une scène qui vise Mars ne déclenche pas « un objet est sélectionné », un script lancé par une scène ne déclenche pas « un script démarre » (mais sa fin, si).

Exemples :

- Quand on sonne → écrire « Quelqu’un à la porte » dans le ciel pendant 15 secondes.
- Au coucher du soleil → placer Stellarium sur la maison, revenir à maintenant → lire Jupiter → envoyer un message avec sa hauteur et son coucher.
- Quand quelqu’un sélectionne la Lune dans Stellarium → baisser les lumières du salon.

### Transport

Uniquement en local : Gladys lit Stellarium toutes les 2 secondes sur votre réseau (seulement ce qui a changé), et réessaie toutes les 15 secondes quand Stellarium est fermé. La position d’une maison n’est lue que par l’action « Placer Stellarium sur une maison », et n’est envoyée qu’à votre Stellarium.

## Dépannage

- **« Stellarium ne répond pas »** : Stellarium est-il lancé, avec le serveur de Remote Control activé ? Ouvrez `http://<adresse>:8090` depuis un autre ordinateur : si la page ne s’affiche pas, vérifiez le pare-feu de l’ordinateur où tourne Stellarium et le port.
- **« Stellarium refuse le mot de passe »** : le mot de passe de l’intégration doit être celui de Remote Control ; laissez-le vide si « Utiliser un mot de passe » n’est pas coché.
- **Un interrupteur manque** : le module est désactivé dans Stellarium (Configuration → Plugins, ou les options d’affichage).
- **« A script is running in Stellarium: the message waits for its end »** : Stellarium exécute un script à la fois, et le message en est un ; arrêtez d’abord le script.
- **Un objet est introuvable** : utilisez son nom anglais ou le nom affiché par Stellarium (Moon, Jupiter, Sirius, M31).
- Signalez un problème sur [GitHub](https://github.com/William-De71/gladys-stellarium/issues) avec les versions de Gladys, de l’intégration et de Stellarium, et le résultat de « Tester la connexion ».
