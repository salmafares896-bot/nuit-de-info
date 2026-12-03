# Musée des Réussites de l'Humanité · 2006 → 2046

Un musée en 3D qu'on visite à la première personne, directement dans le navigateur.
Un hall, quatre salles, 53 œuvres (dont les 25 inventions primées de 2020 à 2044), un guide qui s'appelle Axel.
On peut tout regarder de près, sauter, frapper les vitrines, démolir les murs en casse-briques,
et entrer dans un tableau pour jouer au **Labyrinthe des Inventions** (défi 2).

- HTML, CSS et JavaScript, sans framework, sans bibliothèque, sans étape de build.
- Aucune image, aucun son, aucune police téléchargés : tout est dessiné ou synthétisé par le code.
- ≈ 380 Ko de fichiers au total.

---

## Lancer le projet

Les modules JavaScript ne se chargent pas en `file://`, il faut un petit serveur local. À la racine :

```bash
python -m http.server 8000
```

puis ouvrir <http://localhost:8000>. `npx serve .` ou l'extension VS Code « Live Server » marchent aussi.

Au démarrage, un écran de chargement prépare tout le musée (voir [Préchargement](#préchargement)), puis le bouton **Entrer** ouvre la visite.

## Mettre en ligne

Rien à compiler : on publie `index.html`, `css/` et `js/` tels quels.

| Hébergeur | Comment |
|---|---|
| GitHub Pages | *Settings › Pages*, branche `main`, dossier racine. |
| Netlify, Vercel | Lier le dépôt, commande de build vide, dossier publié `.` |
| Apache, Nginx | Copier les fichiers. Vérifier que `.js` est servi en `text/javascript`. |

## Commandes

| Action | Clavier | Souris / tactile |
|---|---|---|
| Avancer, reculer | `Z` `S` ou `↑` `↓` | glisser verticalement, molette |
| Tourner | `Q` `D` ou `←` `→` (s'arrête net au relâchement) | glisser horizontalement |
| Courir | `Maj` maintenue | |
| Sauter | `Espace` | bouton **Sauter** |
| Demi-tour | `X` | bouton **Demi-tour** |
| Coup de poing, coup de pied | `F`, `G` | boutons **Poing**, **Pied** |
| Voir une œuvre de près | `Tab` puis `Entrée` | clic sur l'œuvre |
| Reculer, fermer | `Échap` | bouton **Reculer** |

## Ce qu'on peut faire

### Visiter
- **Le hall** : un mur d'entrée en pierre de taille avec la grande porte vitrée qui donne sur la ville de 2046 et le linteau gravé « Entrée du musée », une rosace au sol, quatre panneaux d'accueil.
- **Quatre salles** reliées par des portes, chacune avec sa couleur, sa frise gravée, ses tableaux éclairés, ses cartels, un lambris et un tapis. Une sortie « Retour en 2046 » au bout.
- **Déplacement libre avec collisions** : on glisse le long des murs, on contourne les podiums, on ne passe d'une salle à l'autre que par les portes. Le mini-plan en bas à droite emmène directement dans une salle.
- **Saut** : `Espace` fait sauter la caméra (≈ 1,5 m, parabole, petite flexion à la réception). On peut sauter en marchant.
- **Cliquer sur une œuvre** : on s'en approche et son cartel s'ouvre (année, type, texte, œuvre précédente / suivante).
- **Visite guidée** : Axel traverse les salles avec vous dans l'ordre chronologique et commente chaque œuvre. Lecture automatique possible.

### Axel, le guide
Axel est le gardien du musée. Il parle comme quelqu'un qui travaille là depuis longtemps : phrases courtes, quelques souvenirs, un peu d'humour, et il remarque quand vous avez cassé quelque chose.
Il présente chaque salle quand on y entre. Son portrait (cheveux, sourcils, barbe naissante, blouson de l'équipe avec badge) cligne des yeux et bouge la bouche quand il parle.
L'audioguide vocal (menu Accessibilité) lit ses répliques avec une voix française du système, masculine si elle existe.

### Frapper les vitrines
Les inventions sont exposées en volume sur des podiums en marbre (plinthe sombre, fût, corniche dorée) sous une vitrine.
- `F` donne un coup de poing, `G` un coup de pied. Si une vitrine est devant vous à moins de 10 m, on s'avance en garde face à elle.
- **La caméra reste à hauteur d'yeux** : seul un petit élan avant / arrière et un léger roulis accompagnent le geste.
- À l'écran : un poing (manche de blouson, phalanges ombrées) ou une semelle de basket (crampons, jean) qui arme, part, marque un petit rebond à l'impact et revient. Des traits de vitesse et une étoile d'impact marquent le contact, synchronisés avec les dégâts.
- Dégâts progressifs : la vitre se fend, puis vole en éclats ; l'objet vacille, puis tombe ; enfin le socle se fend. Le cartel indique l'état. **Restaurer** remet tout en place.

### Démolir les murs
- Chaque mur est découpé en deux travées (20 niveaux). **Démolir ce mur** recule la caméra face à la travée regardée ; le cordon de sécurité devient la raquette.
- Les briques sont les vrais éléments du mur : pierres de taille, panneaux du lambris, lettres de la frise, lampes, tableaux (3 coups) et cartels.
- Les dégâts restent pendant la visite : par chaque trou on voit 2046, les gravats s'entassent, les cadres pendent de travers. Les murs de porte ont deux faces : une pierre cassée d'un côté disparaît aussi de l'autre.
- Pas de vies, un record mémorisé, des bonus (multi-billes, cordon élargi, balle perforante, ralenti). `Espace` lance, `P` met en pause, `Échap` revient à la visite.

### Accessibilité
- **Plan du musée** : toutes les salles et œuvres sous forme de boutons ; choisir une œuvre y emmène et place le focus sur son cartel.
- Navigation 100 % clavier, focus bien visible, cibles d'au moins 38 px.
- Audioguide vocal, régions `aria-live` pour la position, le guide et le jeu.
- Contraste élevé, taille du texte de 87,5 % à 175 %, préférences mémorisées. `prefers-reduced-motion` et `forced-colors` respectés ; « Caméra : instantanée » supprime tous les mouvements de caméra.

### Interface
Inspirée de la signalétique des musées : papier crème, encre noire, un seul rouge, filets nets et angles droits, capitales espacées pour les boutons, serif pour les titres. Pas d'icônes génériques ni d'emoji.

## Défi 2 : le Labyrinthe des Inventions

### Y entrer
À chaque visite, un tableau tiré au hasard brille (halo doré, bandeau « Défi 2 »). Le plan indique lequel. Cliquez dessus, puis sur **Entrer dans le tableau** : la caméra plonge dans la toile et le jeu s'ouvre. Il est déjà chargé, l'ouverture est immédiate.

### Règles
- Labyrinthe vu de dessus, généré à chaque partie. Départ en haut à gauche, sortie en bas à droite (dalle dorée « SORTIE »).
- `ZQSD` / flèches pour bouger, `Espace` ou clic pour tirer, `V` vue d'ensemble, `P` pause, `Échap` retour au musée.
- **Le décor** : sol en marbre veiné, murs porteurs en blocs de pierre taillée vus de dessus (arêtes éclairées, joints, couronnement de laiton), murs de briques fissurées qui cèdent sous les tirs. Piège : certains murs porteurs sont déguisés en briques sans fissure.
- **Le joueur** est un petit personnage vu de dessus (blouson, cheveux, bras qui balancent en marchant), tourné vers sa direction de tir.
- **Les gardiens** sont des robots ronds en métal dont la visière rouge regarde où ils vont. Ils tirent quand vous êtes aligné (−40 points, +3 s). Un tir les éteint 10 s (+75).
- **25 portes**, une par invention primée ; chacune déclenche un effet qui change avec le temps (toutes les 20 s en Classique, 8 s en Chaos).
- Pas de vies. Score = points + bonus de temps + 20 par porte différente. Classements locaux par mode (score, temps, portes, clics).
- Modes : **Classique**, **Chaos** (5 gardiens plus rapides), **Zen** (ni gardiens ni brouillard).

### Effets des portes (pour le jury)

| Porte (invention, année) | Effets, en alternance dans le temps |
|---|---|
| Parapluie Kosmo 2020 ❓ | effet **au hasard** |
| Le Cube 2021 ❓ | +100 / −100 |
| Boîte Octogonale 2022 | +250 / +100 |
| CrosKod III 2023 | Soin (efface les malus, +50) / Scanner |
| Futur Bleu 2024 | Gardiens figés 8 s |
| BraSleep 2025 | Somnolence (ralenti 6 s) / **le chrono ment** 10 s |
| Ultime Anime Fight 2026 | Tir triple 15 s / Secousse « on sent les coups » (+50) |
| Power Shoes 2027 | Vitesse ×1,6 8 s |
| Le Park 2028 | Bouclier 10 s / Téléportation au hasard |
| Cyclosphere 2029 | Bouclier 10 s |
| Flexi Rail 2030 | Téléportation / **Commandes inversées** 8 s |
| Scanneur Pro-Info 2031 | Scanner : l'effet actuel de chaque porte s'affiche 15 s |
| Trampo-Zbouing 2032 | Tirs rebondissants 15 s |
| Cyber-Crunch 2033 | **Points inversés** 12 s / +250 |
| Algo-Fuel 2034 | Tir rapide 12 s / Vitesse |
| Récif Modulaire 2035 | Soin / Gardiens figés |
| Kinetic Skin 2036 | Vitesse / Points ×2 15 s |
| Dé Fexora 2037 ❓ | effet **au hasard** (hasard certifié !) |
| Casque Cinétique 2038 | Bouclier / +100 |
| Four à Impulsion 2039 | **Sons surprenants** 15 s / Points ×2 |
| Supra Medical 2040 | Soin |
| Poignée Sans Contact 2041 | Commandes inversées / +100 |
| Sky-Drone Express 2042 | Le drone vous dépose **près de la sortie** |
| Gecko-Grip 2043 | **Traverse-murailles** 5 s |
| Radar de Foule 2044 | Radar : gardiens visibles à travers le brouillard + flèche vers la sortie 12 s |

### Séquences cachées (résumé pour le jury)
Elles s'appuient sur les archives des inventions (inventeurs communs, filiations, chronologie). Chaque séquence trouvée rapporte aussi +150 la première fois.

| Séquence | Effet |
|---|---|
| **Power Shoes** et **Cyclosphere** coup sur coup (même inventeur, G. Frouard) | « Signature Frouard » : +300, vitesse et bouclier 12 s |
| **Power Shoes** puis **Kinetic Skin** (la combinaison est l'évolution des chaussures) | « Évolution » : +15 % de vitesse pour toute la partie |
| **Boîte Octogonale**, **Kinetic Skin**, **Four à Impulsion** dans les 3 dernières portes (famille Tibiano) | Points ×3 pendant 25 s |
| **3 portes de l'Atelier Kosdinor** d'affilée (Parapluie Kosmo, CrosKod III, Scanneur Pro-Info, Poignée Sans Contact) | +500 et flèche vers la sortie 25 s |
| **Futur Bleu** puis **Récif Modulaire** (Collectif Azur) | Gardiens figés 15 s |
| La porte **2020** puis la porte **2044** | Téléportation près de la sortie |
| **4 portes d'affilée dans l'ordre chronologique** | +400 |
| Franchir **Le Cube 3 fois** (« repris à chaque présentation de projet ») | Toutes les portes révèlent leur effet jusqu'à la fin |

## Comment c'est fait

### Arborescence

```
index.html       Structure de la page : barre du haut, écran de chargement, cartel, guide, commandes, HUD
css/style.css    Scène 3D (pierre, parquet, plafond à poutres), podiums, coups, interface « signalétique »
js/museum.js     Point d'entrée : construction du musée, caméra, saut, coups, visite guidée, préchargement
js/data.js       Salles, 53 œuvres, répliques d'Axel, panneaux du hall, anecdotes
js/exhibits.js   13 objets en volume (CSS 3D) et leurs podiums sous vitrine cassable
js/art.js        Illustrations SVG des œuvres et vue de la ville de 2046
js/textures.js   Textures peintes au démarrage : pierre, parquet, bois, pierre de taille
js/breaker.js    Casse-briques joué sur les vrais éléments des murs
js/maze.js       Défi 2 : le Labyrinthe des Inventions
js/audio.js      Bruitages et musique synthétisés (Web Audio)
```

### La 3D
Tout est en CSS 3D : chaque mur, sol ou plafond est un élément HTML transformé ; la caméra est une seule propriété `transform` sur `#rig`. Pas de WebGL, pas de modèle à télécharger.
La boucle d'animation s'arrête dès que la caméra est immobile (0 % CPU à l'arrêt) et repart au moindre mouvement, saut ou coup.

### Les murs vont jusqu'au plafond, et restent visibles de près
Chrome n'affiche plus du tout un calque 3D dont la taille rastérisée dépasse environ 8 000 pixels : en s'approchant d'un grand mur, il disparaissait.
Les grands murs (murs de porte, mur d'entrée) sont donc découpés en panneaux de 700 px au plus, chacun dans son propre calque. Ils montent du sol jusqu'au plafond, sous la corniche.

### Préchargement
Un écran de chargement prépare tout avant la visite, pour qu'il n'y ait plus d'à-coup en marchant :
1. les textures (pierre, parquet, bois, pierre de taille) sont peintes puis **décodées** ; la vue de 2046 aussi ;
2. le module du labyrinthe est téléchargé et évalué ;
3. la caméra passe une fois dans chaque salle sous cinq angles : le navigateur calcule styles, mise en page et images de tout le musée ;
4. la caméra revient dans le hall et le bouton **Entrer** apparaît (ce clic débloque aussi le son).

### Mémoire et fluidité
Limite imposée : 300 Mo. Mesuré : quelques mégaoctets de tas JavaScript (badge « RAM JS » en bas à droite).

| Technique | Effet |
|---|---|
| Seules la salle courante et ses voisines proches sont affichées | moins de calques à composer |
| Plafond, poutres, tapis, fond du sol en aplats de couleur ; parquet texturé en dalles de 720 px affichées à moins de 17 m, avec fondu | grande surface sans mémoire graphique |
| Vitrines lointaines aplaties en une seule image, verre masqué | moins de faces à trier |
| Textures peintes une fois sur de petits canvas, servies en blob et répétées par le GPU | rendu riche pour ≈ 0,5 Mo |
| Ombres franches, pas de flou dans la scène | rastérisation rapide |
| Pools pré-alloués (particules, balles, tirs), aucune allocation dans les boucles de jeu | pas de pause du ramasse-miettes |
| Écouteurs liés à un `AbortController`, canvas ramenés à 0×0 en sortie | aucune fuite après plusieurs parties |
| Pas d'animation infinie au repos (clignement d'Axel par une classe posée 140 ms) | aucune image calculée à l'arrêt |
| Contexte audio suspendu quand l'onglet est caché | thread audio au repos |

## Droits

Tout est produit par le code du projet.
- **Images** : aucune. Œuvres, ville de 2046, poing, basket, portrait d'Axel, textures : SVG, canvas ou CSS.
- **Sons et musique** : synthétisés en direct par la Web Audio API.
- **Polices** : celles déjà installées sur l'appareil.
- **Voix** : synthèse vocale du navigateur, rien n'est enregistré.
- **Textes** : écrits pour le projet. Les faits de 2006 à 2024 sont publics, ceux de 2046 sont de la fiction.
