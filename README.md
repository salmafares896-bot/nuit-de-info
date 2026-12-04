
# Le Musée des Réussites de l'Humanité (2006 – 2046)

Un musée en 3D que l'on visite à la première personne : quarante ans de réussites humaines,
une visite guidée par Axel, des vitrines à frapper et des murs à démolir en casse-briques.
Projet réalisé pour la Nuit de l'Info.

**Règle du projet** : aucune image, aucun son, aucune police, aucune bibliothèque téléchargés.
Tout est dessiné (SVG, CSS, canevas) ou synthétisé (Web Audio) par le code.

## Pour le jury : ouvrir le musée

| Système | Ce qu'il faut faire |
|---|---|
| **Windows** | double-cliquer sur **`LANCER-LE-MUSEE.bat`** (rien à installer) |
| **macOS / Linux** | double-cliquer sur **`lancer-le-musee.command`** (ou `sh lancer-le-musee.command`) |

Le musée s'ouvre tout seul dans le navigateur. Laisser la petite fenêtre noire ouverte
pendant la visite, la fermer pour arrêter. Navigateur conseillé : Chrome, Edge ou Firefox.

Pourquoi un lanceur ? Ouvert par un simple double-clic sur `index.html`, le navigateur
bloque les modules JavaScript ; la page l'explique alors elle-même.

## Lancer en local (développeurs)

```bash
python -m http.server 8765
```
puis ouvrir <http://localhost:8765>. Le lanceur Windows utilise un mini-serveur PowerShell
(`outils/serveur.ps1`) ; celui de macOS / Linux prend Python 3, PHP, Ruby ou Node.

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
En Mode Démolition, seul le mur en jeu est affiché en HTML par-dessus le rendu WebGL ; à la
sortie, la salle est recuite avec ses dégâts, par petites tranches, sans figer l'image. Les vitrines ont leur propre unité, mise à jour pendant leurs animations.
Leurs objets sont de vrais maillages 3D construits par le code (`models.js` : boîtes arrondies,
révolutions, tores, tubes), éclairés par un second shader (lumière du plafond, reflets, diodes).

Si le navigateur ne sait pas « photographier » du HTML (Safari) ou n'a pas WebGL 2,
le rendu CSS 3D d'origine est utilisé automatiquement. Il prend aussi le relais en pleine
visite si la carte graphique perd son contexte WebGL (pilote réinitialisé, mobile en veille).

### Compatibilité

| Navigateur | Rendu |
|---|---|
| Chrome, Edge, Opera, Brave (ordinateur et Android) | WebGL 2 |
| Firefox | WebGL 2 si le test de démarrage réussit, sinon CSS 3D |
| Safari (macOS, iPhone, iPad) et tous les navigateurs d'iOS | CSS 3D (repli automatique) |

Navigateurs récents requis (modules ES, `inset`, `gap` en flexbox : 2021 et après).
L'interface du bas d'écran tient compte des zones de sécurité des téléphones (encoche,
barre d'accueil) et a été vérifiée de 360 × 640 à 1920 × 1080, en portrait et en paysage.

## Mise en ligne

Site 100 % statique : il suffit de servir le dossier (GitHub Pages, Netlify, OVH…).
Avant publication, compléter les champs « À compléter » de `mentions-legales.html`
(éditeur, contact, hébergeur). Aucune donnée n'est collectée ; seuls des réglages sont
gardés dans le navigateur (voir la page de mentions légales).

## Contribuer

Voir le [wiki Git](docs/WIKI-GIT.md) : branches, messages de commit, pull requests.