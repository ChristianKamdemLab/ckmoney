import { adminAuth, adminDb, pushToUser, verifiedEmail, lenderMailAllowed } from './_lib/admin.js';
import { sendReminderMail } from './_lib/mail.js';
import { computeSituation } from '../utils/schedule.js';
import { LEGAL_INTEREST_RATE } from '../config/legal.js';
import { checkRequest, requestNotice, canSeeLenderIban, MAX_PENDING, MAX_PER_DAY } from './_lib/loanRequest.js';
import { acceptedDelay } from './_lib/delay.js';
import { isRequestBanned } from './_lib/reminders.js';
import { FieldValue } from 'firebase-admin/firestore';

// POST /api/remind { loanId } — le prêteur envoie tout de suite un rappel (notification + e-mail)
// à son proche. Un rappel manuel par prêt et par jour au plus.
// Corrections du prêteur sur son prêt (les règles Firestore ne permettent pas de toucher un paiement confirmé) :
//  { action: 'cancelPayment', loanId, paymentId }  paiement confirmé par erreur → « annulé » (gardé dans l'historique)
//  { action: 'waiveFees', loanId }                 renoncer aux frais de retard (pénalité et intérêts de retard)
//  { action: 'acceptDelay', loanId, keepLateInterest, delayRate? }  accepter le report demandé par l'ami : le
//                                                  nouvel échéancier est calculé ici (audit du 30/11)
// Pour l'ami :
//  { action: 'request', loan }                     créer une demande de prêt (vérifiée et limitée ici, audit du 30/11)
const eur = (n: number, c = 'EUR') => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c === 'EUR' ? '€' : c}`;
const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
const first = (s?: string) => (s || '').trim().split(/\s+/)[0] || '';
const payUrl = (link: string | undefined, amount: number, currency = 'EUR') => {
  if (!link) return null;
  const url = link.startsWith('http') ? link : `https://${link}`;
  const pp = url.match(/^https?:\/\/(?:www\.)?paypal\.me\/([^/?#]+)/i);
  return pp ? `https://paypal.me/${pp[1]}/${amount.toFixed(2)}${currency}` : url;
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const caller = await adminAuth.verifyIdToken((req.headers.authorization || '').replace(/^Bearer /, ''));
    const input = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});

    // Demande de l'ami : forme vérifiée, 3 demandes en attente et 5 par jour au plus
    if (input.action === 'request') {
      if (caller.firebase?.sign_in_provider === 'anonymous') return res.status(403).json({ error: 'forbidden' });
      const now = new Date().toISOString();
      const checked = checkRequest(input.loan, caller.uid, now);
      if ('error' in checked) return res.status(400).json({ error: checked.error });
      const lenderUid = String(checked.doc.lenderUid);
      if (!(await adminDb.collection('lenders').doc(lenderUid).get()).exists) return res.status(404).json({ error: 'preteur' });
      // Blocage définitif après 3 relances sans remboursement (05/12)
      if (await isRequestBanned(caller.uid)) return res.status(403).json({ error: 'bloque' });
      const pending = await adminDb.collection('loans').where('borrowerUid', '==', caller.uid).where('status', '==', 'requested').limit(MAX_PENDING).get();
      if (pending.size >= MAX_PENDING) return res.status(429).json({ error: 'trop_en_attente' });
      const day = now.slice(0, 10);
      const lim = adminDb.collection('requestLimits').doc(caller.uid);
      const ok = await adminDb.runTransaction(async (tx: any) => {
        const l = (await tx.get(lim)).data();
        const n = l?.day === day ? l.n || 0 : 0;
        if (n >= MAX_PER_DAY) return false;
        tx.set(lim, { day, n: n + 1 });
        return true;
      });
      if (!ok) return res.status(429).json({ error: 'trop_aujourdhui' });
      const created = await adminDb.collection('loans').add(checked.doc);
      const notice = requestNotice(checked.doc);
      await adminDb.collection('notifications').add({ userId: lenderUid, loanId: created.id, type: 'action_required', ...notice, date: now, read: false, pushedAt: now });
      await pushToUser(lenderUid, { title: notice.title, body: notice.message, url: `/?loan=${created.id}`, tag: created.id }).catch(() => 0);
      return res.status(200).json({ id: created.id });
    }

    const ref = adminDb.collection('loans').doc(String(input.loanId || ''));
    const snap = await ref.get();
    const loan: any = snap.exists ? { id: snap.id, ...snap.data() } : null;
    // IBAN actuel du prêteur, pour l'emprunteur de ce prêt seulement (30/11) : utile aux prêts créés
    // avant que le prêteur renseigne son IBAN. Jamais exposé à d'autres membres, ni sur une simple demande
    // pas encore acceptée (audit du 07/12 : tout compte peut créer une demande vers n'importe quel prêteur).
    if (input.action === 'lenderIban') {
      if (!canSeeLenderIban(loan, caller.uid) || caller.firebase?.sign_in_provider === 'anonymous') return res.status(403).end();
      const p = (await adminDb.collection('profiles').doc(loan.lenderUid).get()).data();
      return res.status(200).json({ iban: String(p?.iban || loan.lenderIban || '').trim(), holder: String(p?.fullName || loan.lenderName || '') });
    }
    if (!loan || loan.lenderUid !== caller.uid || caller.firebase?.sign_in_provider === 'anonymous') return res.status(403).end();

    // Report accepté : échéancier recalculé ici, à partir de la date demandée par l'ami
    if (input.action === 'acceptDelay') {
      if (loan.status !== 'delay_requested' || !loan.delayProposedDate) return res.status(409).json({ error: 'pas_de_demande' });
      const payments = (await ref.collection('payments').get()).docs.map(p => p.data());
      const card = (await adminDb.collection('lenders').doc(loan.lenderUid).get()).data();
      const now = new Date().toISOString();
      const out = acceptedDelay(loan, payments, {
        keepLateInterest: input.keepLateInterest !== false,
        delayRate: typeof input.delayRate === 'number' ? input.delayRate : undefined,
        cardDelayRate: typeof card?.delayRate === 'number' ? card.delayRate : undefined,
        now,
      });
      if (!out) return res.status(409).json({ error: 'date' });
      await ref.update({ ...out.updates, delayProposedDate: FieldValue.delete(), delayRequestDate: FieldValue.delete() });
      if (loan.borrowerUid) {
        const message = `Report accepté au ${new Date(out.newDate).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}${out.keep ? ', les intérêts de retard continuent de courir' : ''}.`;
        await adminDb.collection('notifications').add({ userId: loan.borrowerUid, loanId: loan.id, type: 'success', title: 'Délai accepté', message, date: now, read: false, pushedAt: now });
        await pushToUser(loan.borrowerUid, { title: 'Délai accepté', body: message, url: `/?loan=${loan.id}`, tag: loan.id }).catch(() => 0);
      }
      return res.status(200).json({ ok: true });
    }

    // Les autres actions : prêteur avec une adresse e-mail vérifiée
    if (caller.email_verified !== true) return res.status(403).end();
    if (input.action === 'cancelPayment') {
      const pref = ref.collection('payments').doc(String(input.paymentId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || '-');
      const p = (await pref.get()).data();
      if (!p || p.status !== 'confirmed') return res.status(409).json({ error: 'pas_confirme' });
      await pref.set({ status: 'cancelled', cancelledAt: new Date().toISOString() }, { merge: true });
      return res.status(200).json({ ok: true });
    }
    if (input.action === 'waiveFees') {
      await ref.set({ lateFeesWaivedAt: new Date().toISOString() }, { merge: true });
      return res.status(200).json({ ok: true });
    }
    if (!loan.borrowerUid || !['active', 'delay_requested'].includes(loan.status)) return res.status(409).json({ error: 'pas_signe' });
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    if ((loan.lastManualReminderAt || '').slice(0, 10) === today) return res.status(429).json({ error: 'deja_relance' });

    loan.payments = (await ref.collection('payments').get()).docs.map(p => ({ id: p.id, ...p.data() }));
    const s = computeSituation(loan, LEGAL_INTEREST_RATE, new Date(today + 'T12:00:00'));
    if (s.isFullyPaid) return res.status(409).json({ error: 'rembourse' });
    // La limite est tenue dans une collection fermée : le prêteur peut écrire sur son prêt, donc effacer
    // lastManualReminderAt (audit du 21/12). La transaction arrête aussi deux envois simultanés.
    const lim = adminDb.collection('remindLimits').doc(loan.id);
    const free = await adminDb.runTransaction(async (tx: any) => {
      if ((await tx.get(lim)).data()?.day === today) return false;
      tx.set(lim, { day: today });
      return true;
    });
    if (!free) return res.status(429).json({ error: 'deja_relance' });
    const lender = first(loan.lenderName);
    const card = (await adminDb.collection('lenders').doc(loan.lenderUid).get()).data();
    let title: string, body: string, amount: number;
    if (s.isOverdue) {
      const oldest = s.schedule.find(i => i.isOverdue)!;
      amount = Math.round((s.overdueAmount + s.lateInterest + s.penalty) * 100) / 100;
      title = 'Rappel de remboursement';
      body = `${eur(s.overdueAmount, loan.currency)} dus à ${lender} depuis le ${fmtDate(oldest.dueDate)}.${s.penalty > 0 ? ` Pénalité de retard : ${eur(s.penalty, loan.currency)}.` : ''}${s.lateInterest > 0 ? ` Intérêts de retard à ce jour : ${eur(s.lateInterest, loan.currency)}.` : ''} Rembourse dès que possible depuis CKMoney.`;
    } else {
      const n = s.nextInstallment!;
      amount = Math.round((n.outstanding + s.lateInterest + s.penalty) * 100) / 100;
      title = 'Petit rappel';
      body = `Prochaine échéance : ${eur(amount, loan.currency)} à rembourser à ${lender} le ${fmtDate(n.dueDate)}.`;
    }
    await adminDb.collection('notifications').add({ userId: loan.borrowerUid, loanId: loan.id, type: s.isOverdue ? 'danger' : 'info', title, message: body, date: new Date().toISOString(), read: false, pushedAt: new Date().toISOString() });
    const pushed = await pushToUser(loan.borrowerUid, { title, body, url: `/?loan=${loan.id}`, tag: `${loan.id}-rappel` }).catch(() => 0);
    // E-mail si l'envoi est permis pour ce prêteur (roles.ts) ; sinon notification seulement
    const to = lenderMailAllowed(caller.email) ? await verifiedEmail(loan.borrowerUid) : undefined;
    const mailed = to ? await sendReminderMail({
      to, replyTo: caller.email, fromName: lender || 'CKMoney', subject: `CKMoney · ${title}`, title, body, loanId: loan.id,
      payUrl: payUrl(card?.paymentLink || loan.lenderPaymentLink, amount, loan.currency), payLabel: 'Payer maintenant',
    }) : false;
    await ref.set({ lastManualReminderAt: new Date().toISOString() }, { merge: true });
    return res.status(200).json({ pushed, mailed });
  } catch (e: any) {
    console.error('remind', e?.message);
    return res.status(401).json({ error: 'unauthorized' });
  }
}
