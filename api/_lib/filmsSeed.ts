import type { Film } from '../../utils/films.js';

// Avis envoyés par Christian le 21/11 à 10 h 02, restructurés le même jour à sa demande (10 h 24 :
// « tu peux remplacer direct ») : de quoi ça parle, ce qui marche, ses questions, son verdict ; ses
// mots et ses expressions gardés. Faits vérifiés : MobLand saison 2 (Paramount+, Frankie Cooper,
// Kat McAllister), WAR (HBO Max, octobre 2026), Hope (Na Hong-jin, Cannes 2026 ; Ma'veyyo, Hope Harbor).
// Bandes-annonces des chaînes officielles (Paramount Plus, HBO Max, NEON).
export const FILMS_2026_11_21: (Omit<Film, 'updatedAt'>)[] = [
  {
    id: 'mobland-s2', kind: 'serie', title: 'MobLand', season: 'Saison 2', by: '', where: 'Paramount+', rating: 8, spoilers: false,
    trailer: 'VvYl1a1Px5Y', poster: '',
    teaser: 'Harry, toujours loyal aux Harrigan, pris dans la guerre que leur déclare Frankie Cooper.',
    review: "MobLand, c'est l'histoire de Harry, l'homme de confiance des Harrigan, ce clan criminel londonien qu'il sert avec un sang-froid légendaire. Dans cette saison 2, sa loyauté envers la famille Harrigan finit par mettre en danger sa propre famille : Frankie Cooper, l'autre chef de gang de la ville, veut récupérer le trône des Harrigan, et toute la saison repose sur cet affrontement, qui atteint son paroxysme à l'épisode 10.\n\nCe qui fait la force de la série, ce sont ses personnages. Derrière Frankie, il y a Kat, l'ambassadrice des États-Unis à Londres, un personnage magnifique qui décide de la vie ou de la mort des barons locaux. Chez les Harrigan, on a Eddie, qu'on aime détester tellement il est psychopathe, Maeve, qui est totalement folle (son union avec Conrad est dingue et part dans tous les sens), et Seraphina, considérée comme la plus intelligente de la fratrie, qui essaie tant bien que mal de se défaire de l'emprise de son père mais finit toujours par revenir au bercail.\n\nBref, une saison qui tient en haleine jusqu'au bout et qui donne déjà envie de voir la suite. Un 8/10.",
    spoilerText: "Côté secrets de famille, on sait depuis la saison 1 que Kevin n'est pas le père d'Eddie : sa femme avait couché avec Conrad, et Eddie serait en fait le fils de Conrad.\n\nL'épisode 10 nous donne un aperçu de ce qui nous attend dans la saison 3 : le fils de la Pieuvre (condamné plusieurs fois pour meurtre) sera aux trousses d'Eddie. Mais la vraie question, c'est Harry. Comment va-t-il faire face à la famille Harrigan ? Va-t-il rester éternellement fidèle, même après la disparition de sa femme, à cause d'Eddie qui avait piégé sa voiture ? Et quelle relation aura-t-il désormais avec Maeve, qui a commandité son meurtre via Eddie ?",
  },
  {
    id: 'war-s1', kind: 'serie', title: 'WAR', season: 'Saison 1', by: '', where: 'HBO Max', rating: 7, spoilers: false,
    trailer: 'ZybkHGaoPvQ', poster: '',
    teaser: "Le divorce d'un couple milliardaire, deux cabinets d'avocats, et presque tous les coups permis.",
    review: "WAR nous plonge dans l'univers du divorce au sein d'un couple milliardaire : deux cabinets d'avocats s'affrontent, et presque tous les coups sont permis.\n\nEt c'est là que la série est forte, parce qu'au fur et à mesure des épisodes, on ne sait plus quel camp choisir, celui de la femme ou celui de l'homme. Qui est réellement le fautif dans ce mariage ? Le fait qu'il était infidèle justifie-t-il qu'elle ait demandé à son amie de tester son mari ? A-t-elle le droit de réclamer des parts de la société qu'il a créée, même si elle ne participait pas à son fonctionnement au quotidien ?\n\nBref, une très bonne série, assez enivrante. Un 7/10.",
    spoilerText: '',
  },
  {
    id: 'hope-na-hong-jin', kind: 'film', title: 'Hope', season: '', by: 'Na Hong-jin', where: 'Au cinéma', rating: 9, spoilers: false,
    trailer: 'R5jcEBVBEbQ', poster: '',
    teaser: 'Des extraterrestres face aux humains autour de Hope Harbor : une claque visuelle.',
    review: "Hope, c'est l'affrontement entre des extraterrestres et les humains, dans la petite ville de Hope et dans la forêt qui l'entoure, signé du réalisateur coréen Na Hong-jin. Au début, on ne comprend pas pourquoi les extraterrestres s'en prennent aux humains, mais à mesure que le film avance, on commence à comprendre d'où tout est parti, et pourquoi.\n\nEn termes d'images, on en ressort bouche bée. On prend une claque avec les scènes de poursuite dans la ville et dans la forêt, les scènes de combat sont époustouflantes, et les poursuites de Ma'veyyo dans la forêt font baver tellement elles sont bien filmées. Ajoutez à ça les acteurs et l'humour noir.\n\nJe ne peux pas trop spoiler, mais à la fin du film, on se dit qu'il reste de l'espoir des deux côtés, pour les humains comme pour les extraterrestres. Un chef-d'œuvre cinématographique : 9/10.",
    spoilerText: '',
  },
];

// Avis envoyé par Christian le 21/12 à 23 h 53 : orthographe corrigée et texte réagencé à sa demande, ses mots gardés. Faits
// vérifiés : Nathan Fielder et Lance Oppenheim, sortie en France le 30/12/2026 (AlloCiné, Metropolitan Films).
// La présence d'Amanda Seyfried est présentée comme une surprise du film : elle est dans la partie masquée.
export const FILMS_2026_12_21_HOLMES: (Omit<Film, 'updatedAt'>)[] = [
  {
    id: 'you-can-see-everything', kind: 'film', title: 'You Can See Everything', season: '', by: 'Nathan Fielder et Lance Oppenheim', where: 'Au cinéma le 30 décembre', rating: 9, spoilers: false,
    trailer: 'IHB75dGUVHo', poster: '',
    teaser: 'À 34 jours de la prison, Elizabeth Holmes, la fondatrice de Theranos, se laisse filmer au quotidien.',
    review: "You Can See Everything, c'est l'histoire d'Elizabeth Holmes, la fondatrice déchue de Theranos, qui laisse une équipe de tournage filmer son quotidien 34 jours avant d'entrer en prison. Sur le papier, c'est un documentaire, sauf qu'il se transforme en drame, sur fond de thriller psychologique.\n\nEt c'est là que le film est fort, parce qu'en tant que spectateur, on essaie de savoir qui on a en face de nous : est-ce qu'Elizabeth Holmes est une manipulatrice, ou est-ce qu'elle vit dans un monde parallèle ?\n\nLa manière dont Nathan Fielder, le réalisateur, filme les personnages y est pour beaucoup : il zoome sur leurs visages et, derrière notre écran, on est directement captivé, car on arrive à ressentir leurs émotions.\n\nBref, un vrai chef-d'œuvre, en salle à partir du 30 décembre, à voir absolument. Un 9/10.",
    spoilerText: "Et puis il y a l'arrivée d'Amanda Seyfried, qui nous met dans une ambiance d'enquête : en tant que spectateur, on essaie d'aller chercher la vérité.",
  },
];

// Avis envoyé par Christian le 27/12 à 7 h 21, réagencé à sa demande, ses mots gardés. Faits vérifiés : HBO Max, deux premiers
// épisodes le 25/12/2026 ; Janet McTeer (Minerva) et Johnny Flynn (Lucius) jouent dans MobLand. Bande-annonce finale officielle de HBO Max, en VO (choix de Christian : VOSTFR sinon VO, la meilleure qualité, jamais de VF).
export const FILMS_2026_12_27_HARRY_POTTER: (Omit<Film, 'updatedAt'>)[] = [
  {
    id: 'harry-potter-s1', kind: 'serie', title: 'Harry Potter à l’école des sorciers', season: 'Saison 1', by: 'Francesca Gardiner', where: 'HBO Max', rating: 9, spoilers: false,
    trailer: '5wUzpKCAD6k', poster: '',
    teaser: 'Harry, Hermione et Ron font leur entrée à l’école des sorciers, version série HBO.',
    review: "Harry Potter version HBO, j'ai regardé les deux premiers épisodes et c'est déjà un 9/10.\n\nCe qui marche d'abord, c'est la manière dont les histoires sont amenées : celle d'Harry avec sa tante, son oncle et son cousin, celle d'Hermione, la surdouée, ou encore celle de Ron avec sa fratrie. Et que dire de l'arrivée à l'école des sorciers, avec le choix des maisons fait par le chapeau ? Les décors sont incroyables.\n\nLes acteurs sont impressionnants, que ce soit Dumbledore, Hagrid, Minerva ou Lucius Malfoy (ces deux derniers sont joués par Janet McTeer et Johnny Flynn, deux acteurs incroyables dans MobLand). On s'attend déjà à une interprétation magnifique de Lucius par Johnny Flynn. Et que dire de Severus, joué par Paapa Essiedu, talent incontesté dans Gangs of London ou The Capture ?\n\nBref, un must à regarder. HBO ne déçoit jamais, je pense que la série sera meilleure que la saga des films, et les nostalgiques vont se régaler !",
    spoilerText: '',
  },
];

// Avis dicté par Christian le 28/12 à 23 h 26, réagencé à sa demande et validé à 23 h 31. Faits vérifiés : sortie en France le
// 16/12/2026 (AlloCiné) ; Edric, navigateur de la Guilde (voix de Dave Whitehead) ; Alia, Anya Taylor-Joy ; Irulan, Florence Pugh.
// Note : celle de Hope moins un demi-point. Bande-annonce finale officielle de Warner Bros. France, en VOST.
export const FILMS_2026_12_28_DUNE: (Omit<Film, 'updatedAt'>)[] = [
  {
    id: 'dune-troisieme-partie', kind: 'film', title: 'Dune : Troisième partie', season: '', by: 'Denis Villeneuve', where: 'Au cinéma', rating: 8.5, spoilers: false,
    trailer: 'kGQj0Bq7QJI', poster: '',
    teaser: 'Paul Atréides est empereur. Dans l’ombre, on complote pour le faire tomber.',
    review: "Une barrière invisible, et des combattants qui doivent la transpercer coûte que coûte. Dune 3 commence à peine et on est déjà scotché à son siège, tellement c'est bien filmé. Et ce n'est que l'entrée.\n\nPrès de vingt ans ont passé. Paul Atréides règne sur l'Empire, et certains ont juré sa perte. Parmi eux, il y a Edric, enfermé dans sa capsule. On ne voit pas son visage, mais on entend sa voix, et cette voix est absolument incroyable.\n\nAutour de Paul, le casting est à la hauteur. Timothée Chalamet, Zendaya et Jason Momoa jouent très bien, tout comme Florence Pugh (oui, celle d'Avengers) en Irulan, sa femme. Et que dire d'Anya Taylor-Joy, la joueuse d'échecs du Jeu de la dame ? En Alia, la sœur de Paul, elle est d'un talent fou.\n\nEt puis il y a le ver. Quand il sort de terre, on comprend pourquoi ce film se regarde sur un très grand écran.\n\nDenis Villeneuve termine sa trilogie avec du vrai sci-fi et des images époustouflantes, un des meilleurs films du genre de ces deux dernières années. Et pour mes lecteurs qui hésitent encore devant l'affiche : « Dune 3 tabasse totalement Avengers, de long en large. »\n\nChez moi, Hope reste devant, mais d'un demi-point seulement. Un 8,5/10.",
    spoilerText: '',
  },
];
