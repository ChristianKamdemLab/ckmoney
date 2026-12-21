import { adminDb, pushToUser, verifiedEmail, lenderMailAllowed } from './admin.js';
import { sendReminderMail } from './mail.js';
import { computeSituation } from '../../utils/schedule.js';
import { LEGAL_INTEREST_RATE } from '../../config/legal.js';

// Rappels de prêts, partagés par la tâche quotidienne (api/cron/reminders.ts) et les relances de retard
// (sendOverdueRounds, appelée par /api/annonces à chaque passage).

export const parisToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
export const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
export const eur = (n: number, c = 'EUR') => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c === 'EUR' ? '€' : c}`;
export const first = (s?: string) => (s || '').trim().split(/\s+/)[0] || '';

/** Lien PayPal.me avec le montant, sinon le lien tel quel. */
export const payUrl = (link: string | undefined, amount: number, currency = 'EUR') => {
  if (!link) return null;
  const url = link.startsWith('http') ? link : `https://${link}`;
  const pp = url.match(/^https?:\/\/(?:www\.)?paypal\.me\/([^/?#]+)/i);
  return pp ? `https://paypal.me/${pp[1]}/${amount.toFixed(2)}${currency}` : url;
};

const lenderCards = new Map<string, any>();
export const lenderCard = async (uid: string) => {
  if (!lenderCards.has(uid)) lenderCards.set(uid, (await adminDb.collection('lenders').doc(uid).get()).data() || null);
  return lenderCards.get(uid);
};

export const notify = async (userId: string, loanId: string, type: string, title: string, message: string,
  mail?: { to?: string; replyTo?: string; fromName: string; payUrl?: string | null }) => {
  await adminDb.collection('notifications').add({ userId, loanId, type, title, message, date: new Date().toISOString(), read: false, pushedAt: new Date().toISOString() });
  const pushed = await pushToUser(userId, { title, body: message, url: `/?loan=${loanId}`, tag: `${loanId}-rappel` }).catch(() => 0);
  const mailed = mail?.to ? await sendReminderMail({ to: mail.to, replyTo: mail.replyTo, fromName: mail.fromName, subject: `CKMoney · ${title}`, title, body: message, loanId, payUrl: mail.payUrl, payLabel: 'Payer maintenant' }) : false;
  return pushed + (mailed ? 1 : 0);
};


/** Le créneau de relance du jour (heure de Paris) : une relance par jour, au premier passage entre 8 h
 *  et 21 h ; aucune la nuit. (26/11 au soir : Christian est revenu de quatre à une par jour.) */
export const overdueSlot = (now = new Date()) => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(now));
  return h >= 8 && h < 21 ? `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now)}-0` : null;
};

/** Avertissement des relances (choix de Christian le 05/12) : après 3 relances sans remboursement, le
 *  proche ne peut plus JAMAIS faire de demande de prêt (blocage définitif, même s'il rembourse ensuite).
 *  Le blocage est posé au 4e jour de relance, s'il n'a toujours ni payé, ni déclaré son paiement, ni
 *  demandé un délai (les demandes de délai ont été retirées le 08/12) : il a donc eu trois avertissements. Le prêteur peut toujours lui proposer un prêt. */
export const BAN_AFTER = 3;
export const overdueWarning = (round: number) =>
  round < BAN_AFTER ? ` Attention : sans remboursement après la ${BAN_AFTER}e relance, tu ne pourras plus jamais faire de demande de prêt sur CKMoney.`
  : round === BAN_AFTER ? ` Dernière relance : sans remboursement d'ici demain, tu ne pourras plus jamais faire de demande de prêt sur CKMoney.`
  : ` Faute de remboursement après ${BAN_AFTER} relances, tu ne peux plus faire de demande de prêt sur CKMoney.`;

/** Proche bloqué définitivement pour les demandes de prêt (document requestBans/{uid}, écrit par le serveur seul). */
export const isRequestBanned = async (uid: string) => (await adminDb.collection('requestBans').doc(uid).get()).exists;

/** Relances de retard : une par jour dès le premier jour de retard (notification et e-mail), tant que
 *  le proche n'a ni payé ni déclaré son paiement ni demandé un délai. Le jour envoyé est noté sur le
 *  prêt (overdueSlot), si bien que les passages suivants de la journée ne renvoient rien. */
export const sendOverdueRounds = async (now = new Date()) => {
  const slot = overdueSlot(now);
  if (!slot) return { slot: null, sent: 0 };
  const today = parisToday();
  const snap = await adminDb.collection('loans').where('status', '==', 'active').get();
  let sent = 0;
  for (const d of snap.docs) {
    // Un prêt en erreur (données écrites hors de l'appli) ne bloque pas les relances des autres (audit du 21/12)
    try {
    const loan: any = { id: d.id, ...d.data() };
    if (!loan.borrowerUid || loan.overdueSlot === slot) continue;
    const pay = await d.ref.collection('payments').get();
    loan.payments = pay.docs.map(p => ({ id: p.id, ...p.data() }));
    const s = computeSituation(loan, LEGAL_INTEREST_RATE, new Date(today + 'T12:00:00'));
    if (s.isFullyPaid || !s.isOverdue || s.pendingDeclared >= s.overdueAmount) continue;
    const round = (Number(loan.overdueRounds) || 0) + 1;
    await d.ref.update({ overdueSlot: slot, overdueRounds: round });
    if (round > BAN_AFTER && !(await isRequestBanned(loan.borrowerUid))) {
      await adminDb.collection('requestBans').doc(loan.borrowerUid).set({ since: new Date().toISOString(), loanId: loan.id, lenderUid: loan.lenderUid || null, rounds: BAN_AFTER });
      if (loan.lenderUid) await notify(loan.lenderUid, loan.id, 'warning', `${first(loan.borrowerNickname || loan.borrowerName) || 'Ton proche'} ne peut plus faire de demande`,
        `Pas de remboursement après ${BAN_AFTER} relances : ses demandes de prêt sur CKMoney sont bloquées définitivement. Tu peux toujours lui proposer un prêt toi-même.`).catch(() => 0);
    }
    const lender = first(loan.lenderName);
    const oldest = s.schedule.find(i => i.isOverdue)!;
    const firstToday = !String(loan.overdueMailDay || '').startsWith(today);
    let borrowerMail: string | undefined;
    let lenderMail: string | undefined;
    if (firstToday) {
      lenderMail = await verifiedEmail(loan.lenderUid);
      borrowerMail = lenderMailAllowed(lenderMail) ? await verifiedEmail(loan.borrowerUid) : undefined;
      await d.ref.update({ overdueMailDay: today });
    }
    const card = loan.lenderUid ? await lenderCard(loan.lenderUid) : null;
    const total = Math.round((s.overdueAmount + s.lateInterest + s.penalty) * 100) / 100;
    const interest = (s.penalty > 0 ? ` Pénalité de retard : ${eur(s.penalty, loan.currency)}.` : '') + (s.lateInterest > 0 ? ` Intérêts de retard à ce jour : ${eur(s.lateInterest, loan.currency)}.` : '');
    sent += await notify(loan.borrowerUid, loan.id, 'danger', `Remboursement en retard de ${s.daysLate} jour${s.daysLate > 1 ? 's' : ''}`,
      `${eur(s.overdueAmount, loan.currency)} dus à ${lender} depuis le ${fmtDate(oldest.dueDate)}.${interest} Rembourse dès que possible depuis CKMoney.${overdueWarning(round)}`,
      borrowerMail ? { to: borrowerMail, replyTo: lenderMail, fromName: lender || 'CKMoney', payUrl: payUrl(card?.paymentLink || loan.lenderPaymentLink, total, loan.currency) } : undefined);
    } catch (e: any) { console.error('relance', d.id, e?.message); }
  }
  return { slot, sent };
};
