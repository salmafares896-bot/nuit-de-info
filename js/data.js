/**
 * data.js — Base de données du Musée des Réussites de l'Humanité (2006 → 2046)
 * ---------------------------------------------------------------------------
 * Données 100 % statiques, gelées (Object.freeze) : aucune mutation pendant la
 * visite, aucune croissance mémoire. Les illustrations ne sont PAS des images :
 * le champ `art` désigne un motif SVG procédural généré par museum.js.
 *
 * kind :
 *   - "fait"         → événement historique réel (2006 → 2026)
 *   - "relique"      → objet du quotidien numérique d'époque
 *   - "anticipation" → récit prospectif raconté depuis 2046 (fiction assumée)
 *   - "invention"    → lauréat du Concours des inventions (2020 → 2044), d'après
 *                      les archives du forum ; `theme` = thème de l'année, `by` = inventeur
 */

export const ROOMS = Object.freeze([
  {
    id: 'climat',
    // Inscriptions des murs, une phrase complète par travée : gauche 1, gauche 2, droite 1, droite 2.
    friezes: ['SALLE 1 · CLIMAT', 'ON A RÉPARÉ LA PLANÈTE', 'DES OCÉANS QUI RESPIRENT', "DES VILLES PLEINES D'ARBRES"],
    motto: 'RÉPARER LA MAISON',
    num: 1,
    title: 'Climat et Régénération du Vivant',
    short: 'Climat',
    hue: 170,
    icon: 'globe',
    intro:
      "Ici on parle de réparer la planète. Les océans, l'énergie, les villes pleines d'arbres. Ça a pris du temps, mais on y est arrivé, en partie.",
  },
  {
    id: 'sante',
    // Inscriptions des murs, une phrase complète par travée : gauche 1, gauche 2, droite 1, droite 2.
    friezes: ['SALLE 2 · SANTÉ', 'SOIGNER CHACUN', 'DES VACCINS POUR TOUS', 'VIVRE MIEUX ET PLUS LONGTEMPS'],
    motto: 'SOIGNER CHACUN',
    num: 2,
    title: 'Santé et Longévité',
    short: 'Santé',
    hue: 350,
    icon: 'dna',
    intro:
      "Les vaccins, les cellules qu'on répare, les gens qui retrouvent la parole. Quarante ans de médecine, et des millions de vies qui ont changé.",
  },
  {
    id: 'espace',
    // Inscriptions des murs, une phrase complète par travée : gauche 1, gauche 2, droite 1, droite 2.
    friezes: ['SALLE 3 · ESPACE', 'VISER PLUS HAUT', "DE LA LUNE JUSQU'À MARS", 'UN CIEL ENFIN PROPRE'],
    motto: 'VISER PLUS HAUT',
    num: 3,
    title: 'Horizon Spatial',
    short: 'Espace',
    hue: 265,
    icon: 'moon',
    intro:
      "De Mars à la Lune, en passant par le grand ménage autour de la Terre. L'espace, mais cette fois en faisant attention.",
  },
  {
    id: 'cabinet',
    // Inscriptions des murs, une phrase complète par travée : gauche 1, gauche 2, droite 1, droite 2.
    friezes: ['SALLE 4 · CABINET', 'CURIOSITÉS ET BUGS', 'NOS VIEUX OBJETS DE 2006', 'LES BUGS QUI ONT TOUT SAUVÉ'],
    motto: 'CURIOSITÉS ET BUGS',
    num: 4,
    title: 'Cabinet des Collections Insolites et Expositions Éphémères',
    short: 'Cabinet',
    hue: 40,
    icon: 'bug',
    intro:
      "Le bazar du musée, et c'est là que je passe le plus de temps. Des vieux objets de 2006, les bugs qui ont sauvé le monde, et des trucs de 2046.",
  },
]);

export const KIND_LABELS = Object.freeze({
  fait: 'Fait historique',
  relique: 'Relique numérique',
  anticipation: 'Récit de 2046',
  invention: 'Invention primée',
});

export const DECADES = Object.freeze([
  { id: 'all', label: 'Toutes' },
  { id: '2000', label: 'Années 2000' },
  { id: '2010', label: 'Années 2010' },
  { id: '2020', label: 'Années 2020' },
  { id: '2030', label: 'Années 2030' },
  { id: '2040', label: 'Années 2040' },
]);

export const WORKS = Object.freeze([
  /* ───────────────────────── Salle 1 : Climat ───────────────────────── */
  {
    id: 'paris-2015', room: 'climat', year: 2015, kind: 'fait', art: 'globe',
    title: "L'Accord de Paris",
    cartel:
      "Lors de la COP21, près de 200 pays adoptent un accord universel visant à contenir le réchauffement nettement sous 2 °C.",
    guide:
      "Le globe, là. Décembre 2015, presque tous les pays signent le même papier. Bon, signer c'est pas faire, mais pour une fois tout le monde était autour de la table.",
    secret:
      "En 2046, la salle de conférence de la COP21 est devenue une école de diplomatie climatique ouverte à tous les adolescents.",
  },
  {
    id: 'ozone-2016', room: 'climat', year: 2016, kind: 'fait', art: 'ozone',
    title: "La couche d'ozone cicatrise",
    cartel:
      "Des chercheurs publient les premiers signes nets de guérison du trou de la couche d'ozone antarctique, fruit du protocole de Montréal de 1987.",
    guide:
      "Ce bouclier à trous, c'est mon préféré de la salle. On a arrêté certains gaz, et le trou s'est refermé tout seul. Ça prouve qu'on peut y arriver quand on s'y met tous.",
    secret:
      "Le trou de la couche d'ozone a officiellement été déclaré refermé lors d'une fête planétaire… organisée en plein air, évidemment.",
  },
  {
    id: 'fusion-2022', room: 'climat', year: 2022, kind: 'fait', art: 'atom',
    title: 'Le premier gain net de fusion',
    cartel:
      "Au laboratoire Lawrence Livermore, une expérience de fusion libère pour la première fois plus d'énergie que celle déposée par les lasers sur la cible.",
    guide:
      "Une petite étoile allumée pendant même pas une seconde. Les chercheurs ont sabré le champagne quand même. Ils avaient raison, c'était énorme.",
    secret:
      "Les 192 lasers de l'expérience historique sont aujourd'hui exposés… dans une salle qu'ils pourraient encore éclairer pendant un siècle.",
  },
  {
    id: 'hautemer-2023', room: 'climat', year: 2023, kind: 'fait', art: 'wave',
    title: 'Le traité de la haute mer',
    cartel:
      "Les Nations unies adoptent l'accord BBNJ, premier traité protégeant la biodiversité marine au-delà des eaux nationales.",
    guide:
      "La haute mer, en gros, c'était à personne. Donc personne ne s'en occupait. Avec ce traité, elle a enfin eu des gardiens.",
    secret:
      "Les baleines bleues ont retrouvé en 2046 des routes migratoires oubliées depuis deux siècles.",
  },
  {
    id: 'villeforet-2031', room: 'climat', year: 2031, kind: 'anticipation', art: 'city',
    title: 'La première ville-forêt certifiée',
    cartel:
      "Une métropole atteint 50 % de canopée : rues ombragées, toits nourriciers et îlots de chaleur effacés.",
    guide:
      "Des arbres hauts comme des immeubles de dix étages, en pleine ville. Les gens du quartier racontent qu'on entendait les oiseaux plus fort que les trottinettes.",
    secret:
      "Dans les villes-forêts, chaque nouveau-né reçoit un arbre à son nom… et un écureuil parrain non officiel.",
  },
  {
    id: 'recif-2035', room: 'climat', year: 2035, kind: 'invention', art: 'reef',
    by: 'Collectif Azur', theme: "l'habitat marin",
    title: 'Le Récif Modulaire',
    cartel:
      "Un habitat marin qui se monte comme des briques, pensé comme refuge pour les animaux blessés. Lauréat 2035, thème « l'habitat marin ».",
    guide:
      "Avant, il y avait les récifs replantés à cet endroit. Le Collectif Azur a fait mieux : des briques sous-marines qu'on empile comme des Lego. Les poissons blessés viennent s'y cacher.",
  },
  {
    id: 'reseaufusion-2044', room: 'climat', year: 2044, kind: 'anticipation', art: 'sun',
    title: 'Le réseau des soleils compacts',
    cartel:
      "Des centrales à fusion compactes fournissent une part majeure de l'électricité mondiale, sans déchets à vie longue.",
    guide:
      "Vingt-deux ans après la petite étoile de 2022, on en a fait un vrai réseau. Du soleil fabriqué sur Terre, et qui s'allume à l'heure.",
    secret:
      "La première facture d'électricité « fusion » a été encadrée et accrochée au-dessus de la machine à café du musée.",
  },

  /* ───────────────────────── Salle 2 : Santé ───────────────────────── */
  {
    id: 'hpv-2006', room: 'sante', year: 2006, kind: 'fait', art: 'shield',
    title: 'Le vaccin contre les papillomavirus',
    cartel:
      "Premier vaccin contre les papillomavirus humains, ouvrant la voie à la prévention d'une grande partie des cancers du col de l'utérus.",
    guide:
      "La plus vieille pièce de la salle. Un vaccin qui a fait reculer un cancer dans des pays entiers. Pas mal pour une piqûre.",
    secret:
      "Plusieurs pays fêtent désormais la « Journée sans cancer du col », devenue un jour de pique-nique national.",
  },
  {
    id: 'crispr-2012', room: 'sante', year: 2012, kind: 'fait', art: 'dna',
    title: 'Les ciseaux génétiques CRISPR',
    cartel:
      "Emmanuelle Charpentier et Jennifer Doudna décrivent l'outil CRISPR-Cas9, récompensé par le prix Nobel de chimie en 2020.",
    guide:
      "Regardez la double hélice, elle est coupée net. L'outil vient des bactéries. Les biologistes s'en servent comme d'un correcteur sur un texte.",
    secret:
      "Le premier cours de génétique en réalité augmentée de 2046 commence toujours par : « Il était une fois une bactérie qui se défendait. »",
  },
  {
    id: 'arnm-2020', room: 'sante', year: 2020, kind: 'fait', art: 'vial',
    title: 'Les vaccins à ARN messager',
    cartel:
      "Moins d'un an après l'identification du SARS-CoV-2, les premiers vaccins à ARN messager sont autorisés.",
    guide:
      "Un petit flacon, mais derrière il y a trente ans de recherche dont personne ne parlait. Le jour où on en a eu besoin, c'était prêt.",
    secret:
      "La plateforme ARN messager a depuis servi à concevoir plus de quarante vaccins, dont certains pour les animaux des zoos.",
  },
  {
    id: 'drepanocytose-2023', room: 'sante', year: 2023, kind: 'fait', art: 'cell',
    title: 'La première thérapie CRISPR approuvée',
    cartel:
      "Le Royaume-Uni autorise la première thérapie fondée sur CRISPR, destinée à la drépanocytose et à la bêta-thalassémie.",
    guide:
      "Des globules rouges bien ronds, comme ils devraient l'être. Onze ans entre la découverte et le premier traitement. En médecine, c'est rapide, croyez-moi.",
    secret:
      "Une patiente de l'essai clinique de 2023 est aujourd'hui… conservatrice honoraire de cette salle.",
  },
  {
    id: 'grippe-2029', room: 'sante', year: 2029, kind: 'anticipation', art: 'virus',
    title: 'Le vaccin universel contre la grippe',
    cartel:
      "Un vaccin cible les régions stables du virus grippal : une injection protège plusieurs années contre toutes les souches connues.",
    guide:
      "Plus besoin de se refaire vacciner tous les hivers. Le virus peut changer de déguisement, on le reconnaît quand même.",
    secret:
      "Les mouchoirs en papier sont devenus un objet de collection. Il y en a un, encadré, dans le Cabinet des curiosités.",
  },
  {
    id: 'reparation-2035', room: 'sante', year: 2035, kind: 'anticipation', art: 'cell',
    title: 'La réparation cellulaire',
    cartel:
      "Des thérapies régénératives réparent cartilages, rétines et muscles cardiaques à partir des propres cellules des patients.",
    guide:
      "Ici on ne change plus les pièces du corps une par une. On lui réapprend à se réparer tout seul. Les médecins appellent ça du jardinage.",
    secret:
      "Le premier genou entièrement régénéré appartenait à un marathonien de 81 ans, qui a fini son marathon suivant en dansant.",
  },
  {
    id: 'neuro-2041', room: 'sante', year: 2041, kind: 'anticipation', art: 'brain',
    title: 'Les interfaces neuronales de parole',
    cartel:
      "Des implants légers rendent une voix fluide aux personnes privées de parole, avec leur timbre d'origine reconstitué.",
    guide:
      "Ces petits circuits transforment une pensée en voix. Le premier mot du premier patient, c'était « merci ». J'ai toujours un frisson quand je le raconte.",
    secret:
      "Les interfaces de 2041 fonctionnent avec moins d'énergie qu'une ampoule de 2006 en veille.",
  },

  /* ───────────────────────── Salle 3 : Espace ───────────────────────── */
  {
    id: 'curiosity-2012', room: 'espace', year: 2012, kind: 'fait', art: 'rover',
    title: 'Curiosity se pose sur Mars',
    cartel:
      "Le rover Curiosity atterrit dans le cratère Gale grâce à une audacieuse « grue céleste » suspendue sous des rétrofusées.",
    guide:
      "Un robot de la taille d'une voiture, posé sur Mars au bout de câbles. Les ingénieurs ont appelé la descente « les sept minutes de terreur ». On les comprend.",
    secret:
      "Les traces de roues de Curiosity sont classées « patrimoine martien » et protégées par une petite clôture symbolique.",
  },
  {
    id: 'reutilisable-2015', room: 'espace', year: 2015, kind: 'fait', art: 'rocket',
    title: 'Le premier étage qui revient',
    cartel:
      "Pour la première fois, le premier étage d'un lanceur orbital revient se poser à la verticale après avoir envoyé sa charge vers l'orbite.",
    guide:
      "Avant, une fusée, ça servait une fois et poubelle. Cette nuit-là, elle est revenue se poser toute seule. Toute l'équipe hurlait dans la salle de contrôle.",
    secret:
      "En 2046, les lanceurs sont réutilisés en moyenne 300 fois. Le record est détenu par un étage surnommé « Boomerang ».",
  },
  {
    id: 'webb-2021', room: 'espace', year: 2021, kind: 'fait', art: 'hex',
    title: 'Le télescope James Webb',
    cartel:
      "Lancé le 25 décembre 2021, le télescope James Webb révèle des galaxies dont la lumière a voyagé plus de 13 milliards d'années.",
    guide:
      "Ce nid d'abeilles doré, c'est un miroir de six mètres et demi. Avec lui on voit l'Univers quand il était tout jeune.",
    secret:
      "Les élèves de 2046 ont le droit de proposer une cible d'observation par classe et par an aux grands télescopes.",
  },
  {
    id: 'dart-2022', room: 'espace', year: 2022, kind: 'fait', art: 'asteroid',
    title: 'DART dévie un astéroïde',
    cartel:
      "La sonde DART percute l'astéroïde Dimorphos et raccourcit son orbite d'une trentaine de minutes : première démonstration de défense planétaire.",
    guide:
      "On a envoyé une sonde taper dans un astéroïde, exprès. Pas pour le casser, juste pour le pousser un peu. Et ça a marché.",
    secret:
      "Dimorphos possède désormais un petit fan-club, qui lui souhaite son anniversaire chaque 26 septembre.",
  },
  {
    id: 'orbite-2032', room: 'espace', year: 2032, kind: 'anticipation', art: 'orbit',
    title: "Le grand nettoyage de l'orbite basse",
    cartel:
      "Une flotte internationale de remorqueurs capture et désorbite des milliers de débris, rendant l'orbite basse sûre et durable.",
    guide:
      "Tous ces points, ce sont des vieux débris. Pendant dix ans, des équipes ont fait le ménage là-haut. Un boulot ingrat, mais il fallait quelqu'un.",
    secret:
      "Le plus vieux débris récupéré était un gant d'astronaute perdu en 1965. Il est exposé, très fier, dans le Cabinet.",
  },
  {
    id: 'lune-2036', room: 'espace', year: 2036, kind: 'anticipation', art: 'moon',
    title: 'La base lunaire permanente',
    cartel:
      "Une base au pôle Sud lunaire accueille des équipages internationaux en continu, alimentée au soleil et à la glace locale.",
    guide:
      "Le premier village où des gens vivent toute l'année hors de la Terre. Et leurs tomates sont meilleures que les miennes, c'est vexant.",
    secret:
      "La toute première lettre postée depuis la base lunaire a mis trois jours à arriver… à cause d'une erreur de code postal terrestre.",
  },
  {
    id: 'voile-2045', room: 'espace', year: 2045, kind: 'anticipation', art: 'sail',
    title: 'La propulsion propre interplanétaire',
    cartel:
      "Des voiles photoniques poussées par la lumière transportent du fret entre la Terre et Mars sans brûler une goutte de carburant.",
    guide:
      "Une voile, comme sur un vieux bateau, sauf que c'est la lumière du Soleil qui la pousse. Pas de moteur, pas de bruit.",
    secret:
      "Les équipages des voiles photoniques ont relancé une tradition de marins : écrire des chansons… en apesanteur.",
  },

  /* ───────────────────── Salle 4 : Cabinet des curiosités ───────────────────── */
  {
    id: 'usb-2006', room: 'cabinet', year: 2006, kind: 'relique', art: 'usb',
    title: 'La clé USB de 1 Go',
    cartel:
      "Relique numérique : en 2006, un gigaoctet tenant dans une poche était une petite merveille qu'on prêtait avec précaution.",
    guide:
      "Un giga. Quelques centaines de chansons. À l'époque on l'accrochait à ses clés comme un trésor, j'en avais une rouge.",
    secret:
      "Un objet de 2046 tient l'équivalent d'un million de ces clés… et on l'égare tout aussi souvent.",
  },
  {
    id: 'clapet-2007', room: 'cabinet', year: 2007, kind: 'relique', art: 'phone',
    title: 'Le téléphone à clapet',
    cartel:
      "Relique numérique : un clapet qui claque pour raccrocher et des SMS limités à 160 caractères, rédigés à coups de pouce.",
    guide:
      "Fermer un clapet d'un coup sec pour raccrocher, c'était le meilleur moment de la conversation. Les enfants me demandent tout le temps où est l'écran tactile.",
    secret:
      "Le son du clapet est l'un des bruitages les plus demandés de la sonothèque du musée.",
  },
  {
    id: 'cdrom-2008', room: 'cabinet', year: 2008, kind: 'relique', art: 'disc',
    title: 'Le CD gravé « Vacances 2008 »',
    cartel:
      "Relique numérique : des photos de famille gravées sur disque, avec un titre écrit au feutre, souvent illisible.",
    guide:
      "Le reflet arc-en-ciel derrière, ça fascine les gamins. Et oui, des fois il fallait souffler dessus pour que ça marche.",
    secret:
      "Les archivistes ont réussi à lire 98 % des CD donnés au musée. Les 2 % restants contenaient surtout des coups de feutre.",
  },
  {
    id: 'heartbleed-2014', room: 'cabinet', year: 2014, kind: 'fait', art: 'heart', ephemeral: true,
    title: 'Heartbleed, la faille qui a réveillé tout le monde',
    cartel:
      "Exposition éphémère « Les bugs qui ont sauvé le monde » : la découverte d'une faille dans une bibliothèque de chiffrement omniprésente pousse l'industrie à financer enfin les logiciels libres critiques.",
    guide:
      "Un petit cœur qui saigne. Cette faille a montré qu'une bonne partie d'Internet tenait grâce à quelques bénévoles. Après ça, on a commencé à les aider.",
    secret:
      "Depuis 2040, chaque grande entreprise du numérique parraine au moins une bibliothèque libre, comme on parraine un banc public.",
  },
  {
    id: 'xz-2024', room: 'cabinet', year: 2024, kind: 'fait', art: 'bug', ephemeral: true,
    title: "La demi-seconde qui a tout sauvé",
    cartel:
      "Exposition éphémère : intrigué par une connexion à peine plus lente que d'habitude, un développeur découvre une porte dérobée cachée dans un outil de compression, juste avant sa diffusion massive.",
    guide:
      "Une demi-seconde de trop, et un type curieux qui a voulu savoir pourquoi. Il a évité une catastrophe. Moralité : un bug bizarre, on creuse.",
    secret:
      "Dans les écoles d'ingénieurs de 2046, « faire une Freund » signifie : enquêter sur une lenteur que tout le monde ignore.",
  },
  {
    id: 'y2038-2038', room: 'cabinet', year: 2038, kind: 'anticipation', art: 'clock', ephemeral: true,
    title: "Le bug de l'an 2038 qui n'a pas eu lieu",
    cartel:
      "Exposition éphémère : le 19 janvier 2038 à 03:14:07 UTC, les horloges 32 bits auraient dû déborder. Grâce à des années de corrections discrètes, il ne s'est… rien passé.",
    guide:
      "Il ne s'est rien passé. C'est justement ça la victoire : des milliers de gens ont bossé pour que personne ne remarque rien. L'horloge est restée à l'heure.",
    secret:
      "Le 19 janvier, les informaticiens se souhaitent « bon non-anniversaire » à 03:14:07 précises.",
  },
  {
    id: 'poignee-2041', room: 'cabinet', year: 2041, kind: 'invention', art: 'handle',
    by: 'Atelier Kosdinor', theme: 'la maison réactive',
    title: 'La Poignée Sans Contact',
    cartel:
      "La porte s'ouvre quand on la regarde et la lumière s'allume quand on entre, grâce à des capteurs capacitifs et infrarouges. Lauréat 2041, thème « la maison réactive ».",
    guide:
      "Vous la regardez, la porte s'ouvre. Encore l'Atelier Kosdinor, c'est leur quatrième trophée ici. Les autres sont dans le musée, cherchez-les.",
  },
  {
    id: 'gourde-2046', room: 'cabinet', year: 2046, kind: 'anticipation', art: 'drop',
    title: 'La gourde à rosée',
    cartel:
      "Objet du quotidien de 2046 : une gourde qui condense l'humidité de l'air pendant la nuit et offre un verre d'eau fraîche au réveil.",
    guide:
      "Rien de compliqué : on la laisse dormir à la fenêtre et le matin elle est pleine. Dans les régions sèches, ça a tout changé.",
    secret:
      "Les gourdes à rosée chantent une petite note quand elles sont pleines. La note varie selon la ville.",
  },
  {
    id: 'lunettes-2046', room: 'cabinet', year: 2046, kind: 'anticipation', art: 'glasses',
    title: 'Les lunettes sous-titreuses',
    cartel:
      "Objet du quotidien de 2046 : des lunettes qui sous-titrent et traduisent les conversations en direct, pour les personnes sourdes, malentendantes ou voyageuses.",
    guide:
      "Avec ces lunettes, ce que les gens disent s'affiche devant vos yeux. Une conversation à table, enfin pour tout le monde.",
    secret:
      "Le sous-titrage des lunettes signale aussi poliment les blagues, par un petit « (rires) » discret.",
  },

  /* ─────────── Concours des inventions 2020 → 2044 (archives du forum) ─────────── */
  {
    id: 'kosmo-2020', room: 'cabinet', year: 2020, kind: 'invention', art: 'umbrella',
    by: "Atelier Kosdinor", theme: "réinventer un objet du quotidien",
    title: "Le Parapluie Kosmo",
    cartel:
      "Premier lauréat du concours. Les archives du forum ne disent pas ce qu'il fait : seul son nom est parvenu jusqu'à nous. Lauréat 2020, thème « réinventer un objet du quotidien ».",
    guide:
      "Un parapluie. Qui fait quoi ? Personne ne l'a jamais écrit. C'est le plus grand mystère de la maison, et le premier trophée de l'Atelier Kosdinor.",
  },
  {
    id: 'cube-2021', room: 'cabinet', year: 2021, kind: 'invention', art: 'cube',
    by: "J. Prototype", theme: "l'artisanat du futur",
    title: "Le Cube",
    cartel:
      "Aucune description n'a survécu. Son inventeur affirmait que l'invention serait reprise pour toutes les présentations de projet à venir. Lauréat 2021, thème « l'artisanat du futur ».",
    guide:
      "Un cube. Juste un cube. Son inventeur jurait qu'on le reverrait à chaque présentation. Gardez un œil ouvert.",
  },
  {
    id: 'octo-2022', room: 'cabinet', year: 2022, kind: 'invention', art: 'octobox',
    by: "G. Tibiano", theme: "l'emballage et la livraison",
    title: "La Boîte Octogonale",
    cartel:
      "Une boîte à pizza à huit côtés : huit parts, mieux rangée dans un sac thermique rond. Meilleure note sur les quatre critères du jury : usage, fabrication, coût, pertinence. Elle demande quatre secondes de plus à empiler. Lauréat 2022, thème « l'emballage et la livraison ».",
    guide:
      "Huit côtés, huit parts. Quelqu'un sur le forum a chronométré quatre secondes de plus pour l'empiler. Le jury s'en fichait : meilleure note partout.",
  },
  {
    id: 'croskod-2023', room: 'sante', year: 2023, kind: 'invention', art: 'pulse',
    by: "Atelier Kosdinor", theme: "la santé à domicile",
    title: "Le CrosKod III",
    cartel:
      "Il mesure pouls, température et respiration depuis le salon. Les versions I et II étaient de simples thermomètres connectés. Il ne transmet rien sans l'accord de son propriétaire. Lauréat 2023, thème « la santé à domicile ».",
    guide:
      "Troisième version, et cette fois c'est la bonne. Ce qui me plaît, c'est qu'il ne partage rien sans vous demander.",
  },
  {
    id: 'futurbleu-2024', room: 'climat', year: 2024, kind: 'invention', art: 'net',
    by: "Collectif Azur", theme: "l'écologie sous-marine",
    title: "Futur Bleu",
    cartel:
      "Un petit robot qui retire les filets de pêche abandonnés sans blesser les animaux. Lauréat 2024, thème « l'écologie sous-marine ».",
    guide:
      "Ce petit robot défait les filets abandonnés en mer, nœud par nœud. Onze ans après, le même collectif sortira le Récif Modulaire.",
  },
  {
    id: 'brasleep-2025', room: 'sante', year: 2025, kind: 'invention', art: 'band',
    by: "Léon Sommeil", theme: "l'optimisation du repos",
    title: "Le BraSleep",
    cartel:
      "Un bracelet qui mesure le sommeil. Un utilisateur du forum raconte qu'il lui a annoncé 14 heures de sommeil au lieu de 2. Lauréat 2025, thème « l'optimisation du repos ».",
    guide:
      "Quatorze heures de sommeil au lieu de deux, d'après le bracelet. Il était peut-être un peu optimiste. On le garde pour se rappeler qu'une mesure, ça se vérifie.",
  },
  {
    id: 'anime-2026', room: 'cabinet', year: 2026, kind: 'invention', art: 'fight',
    by: "Otaku-Tech Industries", theme: "le divertissement immersif",
    title: "Ultime Anime Fight",
    cartel:
      "Un jeu de combat en réalité augmentée où l'on sent les coups. Lauréat 2026, thème « le divertissement immersif ».",
    guide:
      "Un jeu de combat où on sent vraiment les coups. Moi je préfère le casse-briques, au moins c'est les murs qui prennent.",
  },
  {
    id: 'shoes-2027', room: 'espace', year: 2027, kind: 'invention', art: 'shoe',
    by: "G. Frouard et W. Pinaud", theme: "la mobilité augmentée",
    title: "Les Power Shoes",
    cartel:
      "Des chaussures cinétiques qui rendent l'énergie à chaque foulée. Première note de 20/20 de l'histoire du concours, à l'unanimité. Lauréat 2027, thème « la mobilité augmentée ».",
    guide:
      "Le seul 20 sur 20 de l'histoire ! Chaque pas recharge la chaussure. Neuf ans après, la Kinetic Skin prendra la suite.",
  },
  {
    id: 'park-2028', room: 'climat', year: 2028, kind: 'invention', art: 'house',
    by: "Urban Modular Co.", theme: "l'architecture nomade",
    title: "Le Park",
    cartel:
      "Une habitation qui se déplie en dix minutes, avec une salle de bains pliable. Lauréat 2028, thème « l'architecture nomade ».",
    guide:
      "Dix minutes pour déplier une maison complète, salle de bains comprise. J'ai mis plus longtemps à monter mon armoire.",
  },
  {
    id: 'cyclo-2029', room: 'espace', year: 2029, kind: 'invention', art: 'cyclo',
    by: "G. Frouard", theme: "la sécurité absolue",
    title: "La Cyclosphere",
    cartel:
      "Une coque et une IA conçues pour qu'un crash ne blesse personne. Note de 18,5/20, devant l'IA anti-crash d'Aloïs Barraud (18/20). Lauréat 2029, thème « la sécurité absolue ».",
    guide:
      "Deuxième trophée pour G. Frouard, deux ans après les Power Shoes. Il a gagné d'un demi-point, ça s'est joué à rien.",
  },
  {
    id: 'flexirail-2030', room: 'espace', year: 2030, kind: 'invention', art: 'rail',
    by: "S. Akerbon", theme: "voyager autrement",
    title: "Le Flexi Rail",
    cartel:
      "Un train qui change de largeur de voie en roulant. L'inventeur était absent à la remise du prix : un avocat a récupéré le trophée. Lauréat 2030, thème « voyager autrement ».",
    guide:
      "Un train qui passe sur toutes les voies sans s'arrêter. Par contre l'inventeur n'est jamais venu chercher son prix. On l'attend toujours.",
  },
  {
    id: 'scanneur-2031', room: 'cabinet', year: 2031, kind: 'invention', art: 'scan',
    by: "Atelier Kosdinor", theme: "le savoir pour tous",
    title: "Le Scanneur Pro-Info",
    cartel:
      "Il scanne n'importe quel objet et en donne l'origine, grâce à une lumière rasante et plusieurs capteurs. Lauréat 2031, thème « le savoir pour tous ».",
    guide:
      "Vous le pointez sur un objet et il vous raconte d'où il vient. En gros, il fait mon travail. Je le surveille.",
  },
  {
    id: 'trampo-2032', room: 'cabinet', year: 2032, kind: 'invention', art: 'tramp',
    by: "Urban Modular Co.", theme: "les loisirs en famille",
    title: "Le Trampo-Zbouing",
    cartel:
      "Le forum n'a aucun fil de discussion à son sujet : on ne connaît que son nom… et son inventeur, déjà primé pour Le Park. Lauréat 2032, thème « les loisirs en famille ».",
    guide:
      "Zbouing. Personne n'en a parlé sur le forum, mais avec un nom pareil, ça doit rebondir haut.",
  },
  {
    id: 'cybercrunch-2033', room: 'climat', year: 2033, kind: 'invention', art: 'melon',
    by: "Melon Musk", theme: "l'agriculture high-tech",
    title: "Le Cyber-Crunch",
    cartel:
      "Un melon. Derrière lui, d'après la chronologie, le monopole européen de son inventeur. Lauréat 2033, thème « l'agriculture high-tech ».",
    guide:
      "Oui, c'est un melon. Un melon primé, avec toute une entreprise derrière. L'agriculture, ça surprend.",
  },
  {
    id: 'algofuel-2034', room: 'climat', year: 2034, kind: 'invention', art: 'algae',
    by: "Verdalga", theme: "l'énergie propre",
    title: "L’Algo-Fuel",
    cartel:
      "Un carburant à base d'algues. Il a fait polémique sur le forum, et certains l'imaginaient déjà dans la UltimeSpeed. Lauréat 2034, thème « l'énergie propre ».",
    guide:
      "Un carburant fait avec des algues. Ça a énervé quelques personnes sur le forum, et ça a fait rêver les fans de vitesse.",
  },
  {
    id: 'kineticskin-2036', room: 'sante', year: 2036, kind: 'invention', art: 'skin',
    by: "B. Tibiano", theme: "le corps augmenté",
    title: "La Kinetic Skin",
    cartel:
      "Une combinaison qui réduit la transpiration pendant un marathon. C'est l'évolution des Power Shoes. Lauréat 2036, thème « le corps augmenté ».",
    guide:
      "Après les chaussures, la combinaison entière. Et un deuxième Tibiano au palmarès, après la Boîte Octogonale.",
  },
  {
    id: 'fexora-2037', room: 'cabinet', year: 2037, kind: 'invention', art: 'dice',
    by: "Sikopla Entertainment", theme: "un jeu de hasard",
    title: "Le Dé Fexora",
    cartel:
      "Un dé électronique dont chaque lancer est certifié non truqué : un hasard que l'on peut vérifier. Lauréat 2037, thème « un jeu de hasard ».",
    guide:
      "Un dé qui prouve qu'il ne triche pas. Dans le labyrinthe, il est resté un peu imprévisible quand même.",
  },
  {
    id: 'casque-2038', room: 'sante', year: 2038, kind: 'invention', art: 'helmet',
    by: "Valmont Science Lab", theme: "protéger l'humain",
    title: "Le Casque Cinétique",
    cartel:
      "Un casque que le Royal Valmont RC devait tester à l'entraînement la saison suivante. Lauréat 2038, thème « protéger l'humain ».",
    guide:
      "Un casque fait pour protéger les joueurs. Une équipe de rugby devait le tester dès la saison d'après.",
  },
  {
    id: 'four-2039', room: 'climat', year: 2039, kind: 'invention', art: 'oven',
    by: "R. Tibiano", theme: "l'alimentation du futur",
    title: "Le Four à Impulsion",
    cartel:
      "Un four qui cuit sans flamme. Lauréat 2039, thème « l'alimentation du futur ».",
    guide:
      "Cuire sans flamme. Troisième trophée pour la famille Tibiano, eux ils ne s'arrêtent jamais.",
  },
  {
    id: 'supra-2040', room: 'sante', year: 2040, kind: 'invention', art: 'muscle',
    by: "PS Heal", theme: "réparer le corps",
    title: "Supra Medical",
    cartel:
      "Un dispositif de rééducation qui stimule les muscles, porté par Jeseph Orton-Marbigel. Lauréat 2040, thème « réparer le corps ».",
    guide:
      "Après une blessure, ce truc réveille les muscles en douceur. Les kinés l'adorent.",
  },
  {
    id: 'skydrone-2042', room: 'espace', year: 2042, kind: 'invention', art: 'drone',
    by: "K. Lehman", theme: "le ciel partagé",
    title: "Le Sky-Drone Express",
    cartel:
      "Le forum n'a aucun fil de discussion à son sujet. Lauréat 2042, thème « le ciel partagé ».",
    guide:
      "Un drone de livraison, sûrement. Sur le forum, silence total. On n'en saura pas plus.",
  },
  {
    id: 'gecko-2043', room: 'espace', year: 2043, kind: 'invention', art: 'gecko',
    by: "Studio Gloups", theme: "le biomimétisme",
    title: "Les Gecko-Grip",
    cartel:
      "Des gants qui collent aux murs et se détachent d'une légère torsion, inspirés des pattes du gecko. Lauréat 2043, thème « le biomimétisme ».",
    guide:
      "Comme un gecko : on grimpe au mur, et un petit tour de poignet pour se décrocher. La nature avait trouvé avant nous.",
  },
  {
    id: 'radar-2044', room: 'cabinet', year: 2044, kind: 'invention', art: 'radar',
    by: "S. Bilcord", theme: "la détection",
    title: "Le Radar de Foule Millimétrique",
    cartel:
      "Il compte les personnes dans une salle sans caméra ni visage et reconnaît à peu près les gens. Il porte à quelques mètres, mais pas à travers un mur épais. Lauréat 2044, thème « la détection ».",
    guide:
      "Il compte les visiteurs sans les filmer. Pratique dans un musée. Par contre un mur épais, et il ne voit plus rien.",
  },
]);

/** Script de la visite guidée chronologique (intro / outro). */
export const TOUR = Object.freeze({
  intro:
    "Salut, moi c'est Axel, je m'occupe du musée. On va faire ça dans l'ordre, de 2006 à 2046. Appuyez sur « Suivant » quand vous voulez, ou mettez la lecture auto et laissez-vous porter.",
  outro:
    "Voilà, on a fait le tour. Merci d'être venu. Maintenant vous pouvez vous balader comme vous voulez. Et si l'envie vous prend de casser un mur, le bouton rouge est en haut. Je n'ai rien dit.",
  welcome:
    "Salut, moi c'est Axel, je m'occupe du musée. Promenez-vous avec ZQSD ou les flèches, Espace pour sauter. Cliquez sur un tableau pour le voir de près, ou lancez la visite et je vous emmène. Ah, et il y a un tableau qui brille quelque part. Entrez dedans, vous verrez.",
});

/** Hall d'accueil : panneaux accrochés aux murs (mêmes mécaniques que les œuvres). */
export const LOBBY = Object.freeze({
  title: "Hall d'accueil",
  hue: 205,
  friezeLeft: ['BIENVENUE EN 2046', 'QUARANTE ANS DE PROGRÈS'],
  friezeRight: ['DE 2006 À 2046', 'LE MUSÉE EST À VOUS'],
  panels: [
    {
      id: 'bienvenue', side: 'L', art: 'clock', title: 'Bienvenue en 2046',
      text: "Vous revenez d'un voyage dans le futur. Ce musée raconte quarante ans de réussites humaines, de 2006 à 2046, en quatre salles reliées par ce couloir.",
    },
    {
      id: 'mode-emploi', side: 'L', art: 'orbit', title: 'Comment visiter',
      text: "Z ou ↑ pour avancer, S ou ↓ pour reculer, Q D ou ← → pour tourner, Maj pour courir, Espace pour sauter, X pour faire demi-tour. F et G pour frapper une vitrine. À la souris : glissez pour tourner et avancer. Cliquez sur une œuvre pour vous en approcher.",
    },
    {
      id: 'acces', side: 'R', art: 'glasses', title: 'Ouvert à toutes et tous',
      text: "Contraste élevé, taille du texte, audioguide vocal, navigation 100 % clavier et plan accessible : tout est dans les menus « Accessibilité » et « Plan », en haut à droite.",
    },
    {
      id: 'fragile', side: 'R', art: 'bug', title: 'Attention : musée fragile',
      text: "Chaque mur peut être démoli en casse-briques : le cordon de sécurité devient votre raquette. Pas d'inquiétude, la ligne temporelle se restaure d'un clic.",
    },
  ],
});

/** Anecdotes secrètes de 2046, libérées au hasard par les briques détruites. */
export const ANECDOTES = Object.freeze([
  "En 2046, les musées sont ouverts la nuit une fois par mois, éclairés uniquement par des lucioles bioluminescentes.",
  "Le mot de l'année 2044 était « réparabilité ». Il a battu « téléportation » de seulement trois voix.",
  "Les distributeurs de billets de 2006 ont été recyclés en boîtes à livres partagées.",
  "Le premier concert donné sur la Lune a duré 4 minutes 33 secondes, en hommage à une célèbre œuvre silencieuse.",
  "En 2046, on dit « rembobiner » pour revenir en arrière… même si plus personne n'a vu de cassette.",
  "Le record du monde de vitesse en vélo-cargo électrique est détenu par une boulangère de 70 ans.",
  "Les pigeons voyageurs ont été réhabilités : ils transportent des graines pour reboiser les falaises.",
  "Le musée a été entièrement démoli 12 408 fois par des visiteurs… et restauré 12 408 fois.",
  "Les mots de passe « 123456 » ont été officiellement classés monument historique en 2039.",
  "Chaque nouvelle salle du musée est inaugurée en coupant… un câble USB de 2006.",
  "Les adolescents de 2046 trouvent la sonnerie des vieux modems « étrangement relaxante ».",
  "Le jeu le plus populaire des cours de récréation de 2046 s'appelle « Chat orbital ».",
  "La première ville-forêt a dû installer des panneaux « Attention, chute de noisettes ».",
  "Axel, le gardien du musée, a déjà recollé le même vase quarante-sept fois. Il ne veut pas en parler.",
]);
