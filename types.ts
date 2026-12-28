
export interface Loan {
  id: string;
  /** Demande refusée retirée de la liste du prêteur (27/11). */
  lenderHidden?: boolean;
  // Lender Details
  lenderName: string;
  lenderEmail: string;
  lenderCivility: 'M.' | 'Mme';
  lenderBirthDate: string;
  lenderBirthPlace: string;
  lenderAddress: string;
  lenderSignature: string;
  
  // Payment Preferences
  lenderIban?: string;
  lenderPaymentLink?: string;

  // Borrower Details (Remplis par le prêteur désormais)
  borrowerName: string;
  borrowerCivility: 'M.' | 'Mme';
  borrowerBirthDate: string;
  borrowerBirthPlace: string;
  borrowerAddress: string;
  borrowerEmail?: string; 
  borrowerPhone?: string; // Format international sans +, ex: 33612345678
  
  // La signature emprunteur est désormais sur le document papier uploadé
  borrowerSignature?: string; 

  // Loan Details
  amount: number;
  currency: string;
  loanDate: string;
  repaymentDate: string; // date de la dernière échéance

  // Intérêts conventionnels et échéancier
  interestRate?: number;                         // % annuel, 0 = prêt gratuit
  repaymentType?: 'in_fine' | 'monthly';
  installmentsCount?: number;
  schedule?: import('./utils/schedule').Installment[];
  payments?: Payment[];

  // Intérêts de retard : aucun, taux légal, ou taux convenu (plafonné)
  lateRateMode?: 'none' | 'legal' | 'custom';

  // Attestation du prêteur (prêt occasionnel, non professionnel)
  lenderAttestation?: string;

  // Contrat figé et signature électronique de l'emprunteur
  contractVersion?: string;
  acknowledgmentText?: string;      // reconnaissance de dette
  contractHash?: string;            // SHA-256 du contrat + reconnaissance
  amendments?: { type: string; newDate: string; acceptedAt: string; requestedAt?: string; lateInterestKept?: boolean; lateRate?: number }[];
  amountInWords?: string;           // montant en lettres attendu
  borrowerAmountWords?: string;     // mention saisie par l'emprunteur (art. 1376)
  borrowerSignedName?: string;
  borrowerSignedAt?: string;
  borrowerSignedHash?: string;      // empreinte du texte au moment de la signature
  borrowerSignedUserAgent?: string;
  borrowerUid?: string;
  lenderUid?: string;

  // Status
  // requested : demande faite par l'ami, en attente du prêteur ; declined : refusée
  status: 'requested' | 'declined' | 'pending_borrower' | 'active' | 'repayment_pending' | 'paid' | 'delay_requested';

  // Parcours par lien personnel (v2)
  borrowerNickname?: string;   // prénom ou surnom donné par le prêteur
  inviteToken?: string;        // jeton du lien envoyé sur WhatsApp
  claimToken?: string;         // jeton utilisé par l'ami pour se relier au prêt
  termsHash?: string;          // empreinte des conditions (offre)
  requestNote?: string;
  fundsSentAt?: string;
  contractCheck?: 'ok' | 'mismatch'; // contrôle du texte signé par l'emprunteur, fait par le prêteur
  contractCheckedAt?: string;
  counterOf?: string;
  knownVia?: string;                // prêt ou demande déjà échangés avec cet ami (offre adressée directement à son compte)
  penaltyRate?: number;         // clause pénale : % des sommes impayées à l'échéance, dû une fois
  lateFeesWaivedAt?: string;    // le prêteur a renoncé aux frais de retard (pénalité et intérêts de retard)
  delayRate?: number;           // taux de report convenu au contrat (% par an)           // contre-proposition à la demande n°…         // le prêteur a envoyé l'argent
  borrowerPaymentLink?: string;
  borrowerReceive?: ReceiveInfo; // où l'ami veut recevoir l'argent (PayPal.me, Lydia, Revolut, IBAN…)        // message de l'ami avec sa demande
  initiatedBy?: 'lender' | 'borrower';
  lateInterestRate?: number;
  
  // Contract Data
  contractText?: string;
  city?: string;
  country?: string; // Pays du prêteur (contexte signature)
  
  // Champs spécifiques pour l'automatisation
  lenderCountry?: string;
  borrowerCountry?: string;

  signedDate?: string;
  signedContractUrl?: string; // URL/Base64 du contrat scanné

  // Repayment Data
  repaymentDeclaredDate?: string;
  repaymentMethod?: string;
  repaymentProof?: string;

  // Delay / Amendment Request
  delayProposedDate?: string; 
  delayRequestDate?: string; 

  createdAt: string;
}

export interface Payment {
  id: string;
  date: string;            // date du paiement (YYYY-MM-DD)
  amount: number;
  method: string;
  status: 'declared' | 'confirmed' | 'rejected' | 'cancelled'; // cancelled : confirmé par erreur, annulé ensuite par le prêteur
  declaredBy: 'borrower' | 'lender';
  cancelledAt?: string;
  declaredAt: string;
  confirmedAt?: string;
  proof?: string;          // capture (data URL), optionnelle
}

export interface Notification {
  id: string;
  userId: string;
  loanId: string;
  type: 'info' | 'warning' | 'danger' | 'success' | 'action_required';
  title: string;
  message: string;
  date: string;
  read: boolean;
  actionType?: 'review_delay' | 'review_payment';
}

export interface CalculationResult {
  daysLate: number;
  interestAmount: number;
  totalDue: number;
  isOverdue: boolean;
  daysRemaining: number;
  dailyCost: number; // Coût par jour
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

/** Profil du prêteur, saisi une seule fois (collection profiles/{uid}). */
export interface Profile {
  civility: 'M.' | 'Mme';
  fullName: string;
  birthDate: string;
  birthPlace: string;   // « Ville, Pays »
  address: string;
  iban?: string;
  paymentLink?: string;
  receive?: ReceiveInfo;     // où l'ami reçoit l'argent qu'on lui prête
  delayRate?: number;        // prêteur : taux de retard appliqué quand un proche demande un report (% par an)
  penaltyRate?: number;      // prêteur : pénalité forfaitaire par défaut en cas de retard (% des sommes impayées)
  signature?: string;   // signature dessinée, réutilisable
  lender?: boolean;     // a choisi de prêter à ses proches (« Prêter à mes proches »)
  viaLenders?: string[]; // prêteurs dont il a ouvert le lien de demande : il peut leur refaire une demande
  updatedAt?: string;
}

/** Identité suffisante pour figurer dans un contrat (prêteur ou emprunteur). */
export const isIdentityComplete = (p: Partial<Profile> | null | undefined): boolean =>
  !!p && !!p.fullName && !!p.birthDate && !!p.birthPlace && p.birthPlace.trim().length >= 2 && !!p.address && p.address.trim().length >= 5;

/** Résumé public d'une invitation (lisible avec le seul jeton, avant connexion). */
export interface Invite {
  loanId: string;
  lenderUid: string;
  lenderFirstName: string;
  borrowerNickname: string;
  amount: number;
  currency: string;
  scheduleSummary: string;
  firstDueDate: string;
  interestRate: number;
  lateRateMode: 'none' | 'legal' | 'custom';
  createdAt: string;
  claimedBy: string | null;
}

export const isProfileComplete = (p: Profile | null | undefined): p is Profile =>
  !!p && !!p.fullName && !!p.birthDate && !!p.birthPlace && p.birthPlace.trim().length >= 2 && !!p.address && p.address.trim().length >= 5;

/** Comment un proche reçoit l'argent prêté : PayPal, virement instantané (RIB) ou lien de paiement. */
export interface ReceiveInfo {
  method: 'paypal' | 'virement' | 'lien';
  value: string;      // lien PayPal.me ou e-mail PayPal · IBAN · lien Lydia/Revolut…
  holder?: string;    // titulaire du compte (virement)
  bic?: string;
}

/** Contrôle de l'IBAN (clé ISO 13616, modulo 97). */
export const isValidIban = (raw: string) => {
  const iban = (raw || '').replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
};
export const formatIban = (raw: string) => (raw || '').replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();

/** Article de l'auteur (collection articles/{id}), lisible par les comptes connectés une fois publié. */
export interface Article {
  id: string;
  title: string;
  body: string;            // format de utils/articleText (## intertitre, - puce, une ligne = un paragraphe)
  excerpt: string;
  readMinutes: number;
  status: 'published' | 'draft';
  publishedAt?: string;    // ISO
  updatedAt: string;       // ISO
  authorUid: string;
  authorName: string;
  kind?: 'own' | 'press';  // press : fiche « revue de presse » d'un autre média (jamais le texte entier)
  source?: string;         // nom du média
  sourceUrl?: string;      // lien vers l'article original
  sourceColor?: string;    // couleur du journal lue sur son site (theme-color), '' si aucune
  sourceAuthor?: string;
  sourceSection?: string;  // rubrique (« Grande enquête », « Cameroun · Énergies »…)
  summary?: string;        // presse : « L'essentiel », synthèse écrite avec nos mots (jamais le texte du journal)
  audio?: boolean;         // presse : « L'essentiel » lu (voix de Christian, ElevenLabs)
  special?: 'hors-serie';  // dossier de la rédaction CKMoney, avec ses sources (pas un texte de Christian)
  infoNote?: string;       // hors-série : « État des informations au … »
  zones?: ('cameroun' | 'afrique' | 'monde' | 'eco')[]; // presse : rubriques du fil Actu, écrites par l'agent
}
