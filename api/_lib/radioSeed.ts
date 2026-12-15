import { adminAuth, adminDb, isAdmin } from './admin.js';
import { fetchMeta } from './radioMeta.js';
import { cleanReco, MAX_RECO_COMMENT } from '../../utils/radio.js';

// Recos Radio CK publiées d'un coup au nom de Christian (quand il envoie des liens dans la conversation),
// sans notification individuelle : l'annonce qui les publie envoie une seule notification.
// Identifiant fixe : une reco déjà là (ou supprimée ensuite par Christian) n'est pas recréée.

export interface RadioSeed { id: string; url: string; title?: string; show?: string; comment?: string }

export const importRadio = async (list: RadioSeed[], now = Date.now()) => {
  const users = (await adminAuth.listUsers(1000)).users;
  const author = users.find((u: any) => isAdmin(u.email, u.emailVerified === true));
  if (!author) throw new Error('auteur introuvable');
  const profile = (await adminDb.collection('profiles').doc(author.uid).get()).data();
  const authorName = String(profile?.fullName || author.displayName || '').trim().split(/\s+/)[0] || 'Christian';
  let added = 0, already = 0, invalid = 0;
  // Le premier de la liste est le plus récent (en tête de Radio CK)
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const ref = adminDb.collection('radio').doc(`seed-${s.id}`.slice(0, 40));
    if ((await ref.get()).exists) { already++; continue; }
    // Même lien déjà recommandé (dans l'appli ou par une autre annonce) : pas de doublon (27/11)
    if (!(await adminDb.collection('radio').where('url', '==', s.url).limit(1).get()).empty) { already++; continue; }
    const meta = await fetchMeta(s.url).catch(() => null);
    const e = cleanReco({ url: s.url, kind: meta?.kind, title: s.title || meta?.title, show: s.show || meta?.show, thumbnail: meta?.thumbnail, comment: s.comment || '' });
    if (!e) { invalid++; continue; }
    const at = new Date(now - i * 1000).toISOString();
    await ref.set({ ...e, authorUid: author.uid, authorName, publishedAt: at, updatedAt: at, notifiedAt: at, reactions: {}, commentCount: 0 });
    added++;
  }
  return { added, already, invalid };
};

/** Complète « pourquoi je le recommande » d'une reco déjà publiée, seulement s'il est encore vide
 *  (une modification faite par Christian dans l'appli n'est jamais écrasée). */
export const fillRadioComments = async (list: { id: string; comment: string; replace?: boolean }[]) => {
  let filled = 0, kept = 0, missing = 0;
  for (const c of list) {
    const ref = adminDb.collection('radio').doc(`seed-${c.id}`.slice(0, 40));
    const d = (await ref.get()).data();
    if (!d) { missing++; continue; }
    // replace : remplacer un commentaire coupé (validé par Christian), sinon on ne touche jamais à un commentaire existant
    if (!c.replace && String(d.comment || '').trim()) { kept++; continue; }
    await ref.set({ comment: String(c.comment).slice(0, MAX_RECO_COMMENT), updatedAt: new Date().toISOString() }, { merge: true });
    filled++;
  }
  return { filled, kept, missing };
};

/** Raison donnée par Christian à 14 h 39 pour L'Heure du Monde. */
export const HEURE_DU_MONDE_POURQUOI = "Le matin, sur le chemin du travail, c’est mon rendez-vous avec l’actualité. Pour s’informer en France, L’Heure du Monde est à mes yeux le meilleur podcast, parce qu’il traite tous les sujets sans prisme de droite ou de gauche (et, sur un sujet comme le programme d’un parti, c’est précisément ce que l’on cherche).\n\nÉcoutez, et dites-moi si vous trouvez qu’ils penchent d’un côté.";

/** Liens envoyés par Christian le 13/11/2026 pour lancer Radio CK. « Pourquoi je le recommande » rédigé dans sa voix à partir
 *  de ce qu'il a dit (méritocratie, monogamie) ; rien pour L'Heure du Monde, dont il n'a pas donné la raison. */
export const RADIO_LANCEMENT: RadioSeed[] = [
  { id: 'nectar-markovits', url: 'https://open.spotify.com/episode/5dWGmuYROwG8m31JcOX9PV', title: '007 | The Meritocracy Trap - Daniel Markovits', show: 'Le Nectar',
    comment: "Au moment où j’écris ces quelques lignes, on continue de nous vendre l’idée que si l’on travaille assez dur, on finit forcément par réussir, comme si nous partions tous de la même ligne de départ. Daniel Markovits, professeur de droit à Yale (donc, si l’on suit le mythe, un pur produit de la méritocratie), casse justement cette histoire : on ne naît pas tous avec les mêmes avantages, et le mérite que l’on célèbre ressemble souvent à un héritage qui ne dit pas son nom.\n\nEst-ce que celui qui a grandi avec des parents diplômés, un carnet d’adresses et des cours particuliers a vraiment le même mérite que celui qui a tout appris seul ? Écoutez, et dites-moi ce que vous en pensez." },
  { id: 'heure-du-monde-lfi', url: 'https://open.spotify.com/episode/5jcKC7qE3mmpiwIV0b1fHN', title: 'L’avenir selon La France insoumise : l’analyse du programme de Jean-Luc Mélenchon', show: "L'Heure du Monde" },
  { id: 'yt-TiQDz7-irPo', url: 'https://youtu.be/TiQDz7-irPo',
    comment: "Je sais qu’en lisant le sujet, certains vont lever les sourcils, mais suivez-moi. L’idée est simple : biologiquement, rien ne prouverait que l’homme ou la femme soit fait pour la monogamie, et la fidélité serait avant tout une conception de la société, qui d’ailleurs varie selon les régions du monde.\n\nPareil pour le mariage qui, à la base, servait surtout à réunir des familles, à conserver un héritage ou un rang social, voire à s’enrichir (l’amour ne serait arrivé que bien plus tard dans l’équation). Est-ce que cela veut dire qu’il faut tout jeter ? La question mérite au moins d’être posée, et je compte sur vos commentaires." },
];

/** Trois épisodes de L'Heure du Monde envoyés par Christian le 19/11/2026 (le plus récent en tête).
 *  « Pourquoi je le recommande » proposé dans sa voix et validé par lui à 14 h 40. */
export const RADIO_2026_11_19: RadioSeed[] = [
  { id: 'hdm-medias-extreme-droite', url: 'https://open.spotify.com/episode/03R28baSoTskT1ZlLgMYw7', title: 'Médias et extrême droite : histoire d’un glissement ?', show: "L'Heure du Monde",
    comment: "Au moment où l’on se demande qui fixe encore les limites de ce qui peut se dire à l’antenne, cet épisode revient sur les dérapages de plusieurs chaînes après les mobilisations d’octobre 2025, jusqu’à la lettre de l’Arcom du 22 octobre leur rappelant leur devoir d’informer de façon exacte. Est-ce que les plateaux suivent l’opinion, ou est-ce qu’ils la fabriquent ? Écoutez, et dites-moi ce que vous en pensez." },
  { id: 'hdm-gta-vi', url: 'https://open.spotify.com/episode/2ykPZzdnSIVt2pQAGBPIVT', title: 'Comment « GTA VI » est-il devenu le produit culturel le plus attendu de la décennie ?', show: "L'Heure du Monde",
    comment: "Un jeu vidéo qui rapporte plus d’un milliard de dollars avant même sa sortie, ça mérite qu’on s’y arrête, même quand on n’a jamais tenu une manette. L’épisode explique comment une série née en Écosse il y a trente ans a fini par faire de l’ombre à Hollywood (et, pour ceux qui veulent les chiffres, la synthèse du Monde est aussi dans la revue de presse)." },
  { id: 'hdm-inside-deutsche-bank', url: 'https://open.spotify.com/episode/6Eh82LUo8VJ6gCetCIS7EM', title: '« Inside Deutsche Bank » : plongée dans la banque aux mille scandales', show: "L'Heure du Monde",
    comment: "15,6 millions de documents et environ 230 journalistes pour raconter comment une des plus grandes banques du monde contournerait ses propres engagements, entre soupçons de blanchiment et clients sous sanctions. Pour qui s’intéresse à l’argent et à ceux qui le gardent, c’est une enquête à écouter jusqu’au bout. La question que je me pose : qui contrôle vraiment les banques ?" },
];

/** Envoyé par Christian le 19/11/2026 à 18 h 21, sans « pourquoi je le recommande » pour l'instant. */
export const RADIO_2026_11_19_SOIR: RadioSeed[] = [
  { id: 'cesoir-logement-2027', url: 'https://open.spotify.com/episode/0WGw8y4fDxfvkwwNnuh4Ax', title: 'Logement : la bombe sociale de 2027 ?', show: 'C ce soir' },
];

/** Vidéo envoyée par Christian le 20/11 à 20 h 30 : documentaire ARTE sur l'IA. */
export const RADIO_2026_11_20_ARTE: RadioSeed[] = [
  { id: 'arte-ia-ultime-invention', url: 'https://www.youtube.com/watch?v=U13RJUCAcxI', title: 'Intelligence artificielle : l’ultime invention humaine ?', show: 'ARTE' },
];

/** Podcast envoyé par Christian le 21/11 à 2 h 11, avec permission d'écrire le commentaire : faits
 *  vérifiés (Arcom : lettre aux chaînes du 22/10, signalement au parquet annoncé le 3/11 ; propos tenus
 *  le 18/10 sur LCI, BFMTV et CNews). Commentaire factuel, sans opinion prêtée à Christian. */
export const RADIO_2026_11_21_MEDIAS: RadioSeed[] = [
  {
    id: 'heure-du-monde-medias-extreme-droite', url: 'https://open.spotify.com/episode/03R28baSoTskT1ZlLgMYw7',
    title: 'Médias et extrême droite : histoire d’un glissement ?', show: 'L’Heure du Monde',
    comment: "Au moment où la présidentielle se prépare, L’Heure du Monde pose une question qui ne date pas d’hier : certaines chaînes d’info françaises auraient-elles glissé, sans trop s’en rendre compte, vers les thèmes de l’extrême droite ? Le point de départ, ce sont les mobilisations du 17 octobre et surtout le lendemain, où Éric Zemmour a fait le tour des plateaux (LCI, BFMTV puis CNews) avec des propos, dont un appel à la « remigration », que l’Arcom a fini par signaler à la justice début novembre.\n\nEntre-temps, le gendarme de l’audiovisuel avait déjà dû écrire aux chaînes le 22 octobre pour leur rappeler leur devoir d’information rigoureuse, après plusieurs erreurs à l’antenne. Alors, glissement de fond ou simple emballement d’un moment ? Vingt minutes pour vous faire votre idée, et dites-moi ce que vous en pensez.",
  },
];

/** « Pourquoi je le recommande » du podcast C ce soir sur le logement, d'après Christian (19/11, 18 h 29),
 *  vérifié (ANIL : titre de séjour valide et plafonds de revenus, pas de condition d'emploi ni de durée)
 *  et validé par lui à 18 h 32. */
export const LOGEMENT_POURQUOI = "Au moment où la campagne de 2027 se prépare, le logement s’annonce comme la prochaine bombe sociale, et C ce soir met les cartes sur la table, face à Frédéric Falcon, le monsieur logement du RN. On y voit tomber une idée qui a la vie dure : les logements sociaux seraient d’abord pour les étrangers, comme s’il suffisait de poser le pied en France pour décrocher un HLM. Dans les faits, il faut un titre de séjour en règle, des revenus sous les plafonds, et beaucoup de patience sur des listes d’attente qui se comptent en années.\n\nEt quand on parle d’« étrangers », suivez mon regard : ce ne sont ni les Italiens ni les Espagnols qui sont visés. Écoutez, et dites-moi ce que vous en pensez.";

/** Envoyé par Christian le 27/11/2026 à 13 h 40, sans « pourquoi je le recommande » (sujet politique :
 *  aucun avis ne lui est prêté). Titre et émission tels que publiés par Le Monde. */
export const RADIO_2026_11_27_HDM: RadioSeed[] = [
  { id: 'hdm-bardella-messages', url: 'https://open.spotify.com/episode/7uS3cnULel5k3EtuFn2QWJ', title: 'De nouveaux messages antisémites de Jordan Bardella révélés par « Le Monde »', show: "L'Heure du Monde" },
];

/** Recommandé par Christian le 29/11 (texte corrigé et validé par lui), avec notification. */
export const RADIO_2026_11_29_JOLY: RadioSeed[] = [
  { id: 'hdm-joly-extreme-droite', url: 'https://open.spotify.com/episode/2okFd5yoUtl49R4X6cN0xb', title: "Présidentielle 2027 : l'extrême droite française a-t-elle vraiment changé ?", show: "L'Heure du Monde",
    comment: "Pour ceux qui veulent comprendre ce qu'est réellement l'extrême droite, l'historien Laurent Joly retrace dans cet échange d'une cinquantaine de minutes le cheminement de ce mouvement. Il montre comment les idées autour du déclin de la France et de la menace de l'immigration, théorisées dès la fin du XIXe siècle par Maurice Barrès, ont fait leur chemin. Il revient sur les élites d'extrême droite qui finançaient les médias, à l'image de François Coty, ce qui permet de faire un parallèle avec Bolloré de nos jours. Il va jusqu'à Nicolas Sarkozy et la légitimation des idées du RN, pour finir avec Emmanuel Macron, qui s'est volontairement rapproché de Philippe de Villiers dès le début de son mandat.\n\nEn ces temps de tensions politiques, il est bon d'écouter ce podcast pour sensibiliser son entourage aux dangers que représente l'extrême droite. Comme il le rappelle si bien, Laurent Joly, c'est vingt-cinq ans de recherches sur la droite et plus spécialement sur l'extrême droite. Et même si Marine Le Pen essaie de présenter un visage d'ange derrière le RN, c'est une forme de mensonge sur qui ils sont réellement. Mais comme il le dit, la vérité finit toujours par triompher.\n\nEt bien évidemment, pour s'informer davantage sur le sujet, il y a son livre « Le Piège », disponible en librairie. Ce sera un bon cadeau de Noël pour les amoureux de la lecture." },
];

export const RADIO_2026_12_15_COLORISME: RadioSeed[] = [
  { id: 'brut-colorisme-femme-claire', url: 'https://www.youtube.com/watch?v=T_-v2z2QlMs', title: "« Femme claire, mon combat » : elles brisent le tabou", show: 'Brut Afrique',
    comment: "Un début de conversation sur le colorisme au sein de la communauté afro, et plus précisément sur l'essentialisation de la peau blanche dans les communautés noires d'Afrique subsaharienne (les intervenantes sont originaires de cette partie du continent). Au fil de l'échange, on comprend que les préférences physiques de certains sont construites, et que cette construction est certainement liée à la colonisation. Comment déconstruire la perception que certains hommes ont de la peau blanche ? Malheureusement, il n'y avait pas d'homme sur le plateau pour expliquer les causes de cette préférence chez les jeunes hommes.\n\nPour ma part, chez les millennials (ma génération), cette préconstruction mentale vient de la pornographie et des clips américains dans lesquels nous avons baigné pendant l'adolescence. La femme blanche y était essentialisée, notamment à travers les métisses à la peau claire. Comment déconstruire cela, ou du moins sensibiliser ? L'intervenante gabonaise aborde le sujet en prenant l'exemple de son petit frère, qu'elle a essayé de faire réfléchir sur son raisonnement et ses préférences.\n\nLe sujet aurait mérité d'être approfondi, avec des références ou des essais sociologiques. Pour aller plus loin : Frantz Fanon, « Peau noire, masques blancs » (1952), en particulier les chapitres « La femme de couleur et le Blanc » et « L'homme de couleur et la Blanche ». Je recommande cette vidéo pour l'éveil sur le sujet. Nos préférences sont préconstruites, et il faut en être conscient." },
];
