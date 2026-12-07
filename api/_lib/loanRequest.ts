// Demande de prêt de l'ami (audit du 30/11) : elle passe par le serveur (/api/remind, action « request »)
// au lieu d'être écrite directement dans Firestore par le téléphone. Le serveur vérifie la forme de la
// demande et limite le nombre de demandes : un compte ne peut plus inonder un prêteur de demandes ni de
// notifications. Les règles Firestore n'autorisent plus la création d'une demande par le client.

/** Champs qu'une demande peut contenir (ce que services/loanService.ts envoie, rien d'autre). */
export const REQUEST_FIELDS = [
  'amount', 'currency', 'loanDate', 'schedule', 'repaymentDate', 'repaymentType', 'installmentsCount',
  'interestRate', 'lateRateMode', 'lateInterestRate', 'penaltyRate', 'delayRate', 'termsHash',
  'lenderUid', 'lenderName', 'borrowerEmail', 'borrowerNickname',
  'borrowerName', 'borrowerCivility', 'borrowerBirthDate', 'borrowerBirthPlace', 'borrowerAddress', 'borrowerCountry',
  'borrowerAmountWords', 'borrowerSignedName', 'borrowerSignature', 'borrowerSignedAt', 'borrowerSignedUserAgent',
  'amountInWords', 'requestNote', 'borrowerReceive', 'borrowerPaymentLink',
] as const;

export const MAX_PENDING = 3;        // demandes en attente (tous prêteurs confondus) par compte
export const MAX_PER_DAY = 5;        // demandes créées par jour et par compte
const MAX_BYTES = 400_000;           // la signature est une image (data URL)
const MAX_AMOUNT = 1_000_000;

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;

/** Vérifie la demande envoyée par le téléphone. Renvoie le document à écrire, ou une erreur. */
export const checkRequest = (input: any, uid: string, now: string): { doc: Record<string, unknown> } | { error: string } => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'invalid' };
  if (JSON.stringify(input).length > MAX_BYTES) return { error: 'trop_gros' };
  const extra = Object.keys(input).filter(k => !(REQUEST_FIELDS as readonly string[]).includes(k));
  if (extra.length) return { error: 'champ_interdit' };
  if (!isStr(input.lenderUid, 128) || !/^[A-Za-z0-9_-]{1,128}$/.test(input.lenderUid) || input.lenderUid === uid) return { error: 'preteur' };
  if (!isNum(input.amount) || input.amount <= 0 || input.amount > MAX_AMOUNT) return { error: 'montant' };
  if (!isStr(input.currency, 8)) return { error: 'devise' };
  if (!Array.isArray(input.schedule) || input.schedule.length < 1 || input.schedule.length > 120) return { error: 'echeancier' };
  if (input.schedule.some((i: any) => !i || typeof i !== 'object' || !isNum(i.amount) || i.amount < 0 || !isStr(i.dueDate, 10))) return { error: 'echeancier' };
  for (const k of ['interestRate', 'lateInterestRate', 'penaltyRate', 'delayRate', 'installmentsCount'] as const) {
    if (input[k] !== undefined && (!isNum(input[k]) || input[k] < 0 || input[k] > 1000)) return { error: k };
  }
  if (!isStr(input.borrowerSignature, MAX_BYTES) || !input.borrowerSignature) return { error: 'signature' };
  for (const k of REQUEST_FIELDS) {
    if (['schedule', 'borrowerReceive', 'borrowerSignature'].includes(k)) continue;
    const v = input[k];
    if (v !== undefined && v !== null && !isNum(v) && !isStr(v, 4000)) return { error: k };
  }
  if (input.borrowerReceive !== undefined && (typeof input.borrowerReceive !== 'object' || JSON.stringify(input.borrowerReceive).length > 2000)) return { error: 'receive' };
  return {
    doc: {
      ...input,
      borrowerUid: uid,                 // toujours l'appelant, jamais une valeur envoyée
      borrowerSignedAt: isStr(input.borrowerSignedAt, 40) ? input.borrowerSignedAt : now,
      status: 'requested',
      initiatedBy: 'borrower',
      createdAt: now,
    },
  };
};

/** Texte de la notification envoyée au prêteur (le prénom vient de la demande : on le nettoie). */
export const requestNotice = (doc: Record<string, unknown>) => {
  const name = String(doc.borrowerName || doc.borrowerNickname || '').trim().split(/\s+/)[0].replace(/[<>]/g, '').slice(0, 30) || 'Un proche';
  return { title: 'Nouvelle demande', message: `${name} te demande ${doc.amount} ${String(doc.currency).replace(/[<>]/g, '')}.` };
};

/** L'emprunteur peut-il recevoir l'IBAN et le nom du prêteur (/api/remind, action « lenderIban ») ?
 *  Oui pour une offre du prêteur. Pour une demande de l'ami, seulement une fois acceptée par le prêteur
 *  (signature ou contrat écrits) : une simple demande, que n'importe quel compte peut créer vers n'importe
 *  quel prêteur, ne donne pas accès à son IBAN (audit du 07/12). */
export const canSeeLenderIban = (loan: any, uid: string) => {
  if (!loan || !uid || loan.borrowerUid !== uid) return false;
  if (loan.initiatedBy !== 'borrower') return true;
  return !!loan.lenderSignature || !!loan.contractHash;
};
