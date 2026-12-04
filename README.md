# Le Musée des Réussites de l'Humanité (2006 – 2046)

Un musée en 3D que l'on visite à la première personne : quarante ans de réussites humaines,
une visite guidée par Axel, des vitrines à frapper et des murs à démolir en casse-briques.
Projet réalisé pour la Nuit de l'Info.

**Règle du projet** : aucune image, aucun son, aucune police, aucune bibliothèque téléchargés.
Tout est dessiné (SVG, CSS, canevas) ou synthétisé (Web Audio) par le code.

## Lancer en local

```bash
python -m http.server 8765
```
puis ouvrir <http://localhost:8765>. (Les modules ES ne se chargent pas depuis `file://`.)

## Commandes

| Action | Clavier | Souris / tactile |
|---|---|---|
| Avancer / reculer | Z S ou ↑ ↓ | molette, pavé ▲ ▼ |
| Tourner | Q D ou ← → | glisser horizontalement |
| Visée à la souris (la souris dirige le regard) | R pour activer / libérer (ou Échap) | — |
| Regarder en haut / en bas | Page↑ / Page↓ (V : baisser), C pour recentrer | glisser verticalement |
| Courir · sauter · demi-tour | Maj · Espace · X | boutons du pavé |
| Coup de poing / de pied | F / G | boutons Poing / Pied |

## Architecture

```
index.html          interface (barre, plan, guide, cartel, pavé, HUD du jeu)
css/style.css       styles de l'interface et de la scène CSS 3D
js/museum.js        point d'entrée : construction du musée, caméra, visite, accessibilité
js/glview.js        rendu WebGL 2 de la scène (voir ci-dessous)
js/textures.js      textures procédurales (pierre, parquet, bois)
js/art.js           tableaux et vue sur 2046 en SVG
js/exhibits.js      vitrines (socle, verre) et objets en faces CSS (rendu de secours)
js/models.js        objets des vitrines en vrais volumes éclairés (rendu WebGL)
js/breaker.js       Mode Démolition (casse-briques sur les vraies pierres du mur)
js/maze.js          Défi 2 : le labyrinthe du tableau-portail (chargé à la demande)
js/audio.js         bruitages et musique synthétisés
js/data.js          contenus : salles, œuvres, textes d'Axel
```

### Rendu : une maquette CSS 3D, dessinée par WebGL

Le musée est décrit en HTML / CSS 3D (`museum.js`). Dessiner directement des milliers de
plans CSS 3D sature la carte graphique (30 à 50 images/s, gels jusqu'à 1 s) et provoque
des bugs de texture : un calque CSS de plus de ~8 000 px n'est plus affiché.

`glview.js` lit donc cette maquette une fois, au chargement :

1. **Relevé** : chaque plan plat de la scène devient une « feuille » dont la matrice 3D
   est recomposée à partir des styles calculés (position, `transform`, `transform-origin`).
2. **Cuisson** : les aplats deviennent de simples couleurs ; les autres feuilles sont
   dessinées par le navigateur dans une image SVG `<foreignObject>` (avec la feuille de style
   du site), puis envoyées à la carte graphique comme textures (mipmaps, filtrage anisotrope).
3. **Rendu** : quelques appels de dessin par image, tampon de profondeur, transparences triées.

Le DOM reste en place mais invisible : ses boutons gardent le clic et le focus clavier.
Le Mode Démolition repasse au rendu CSS le temps de la partie, puis la salle est recuite
avec ses dégâts. Les vitrines ont leur propre unité, mise à jour pendant leurs animations.
Leurs objets sont de vrais maillages 3D construits par le code (`models.js` : boîtes arrondies,
révolutions, tores, tubes), éclairés par un second shader (lumière du plafond, reflets, diodes).

Si le navigateur ne sait pas « photographier » du HTML (Safari) ou n'a pas WebGL 2,
le rendu CSS 3D d'origine est utilisé automatiquement.

## Mise en ligne

Site 100 % statique : il suffit de servir le dossier (GitHub Pages, Netlify, OVH…).
Avant publication, compléter les champs « À compléter » de `mentions-legales.html`
(éditeur, contact, hébergeur). Aucune donnée n'est collectée ; seuls des réglages sont
gardés dans le navigateur (voir la page de mentions légales).

## Contribuer

Voir le [wiki Git](docs/WIKI-GIT.md) : branches, messages de commit, pull requests.
