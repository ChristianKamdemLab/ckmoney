import { effectiveLateRate } from '../../utils/schedule.js';
import { LEGAL_INTEREST_RATE, rateCapFor } from '../../config/legal.js';

// Report d'échéance accepté par le prêteur (audit du 30/11) : le nouvel échéancier est calculé ici,
// par le serveur, à partir du prêt signé et de la date demandée par l'ami. Le téléphone du prêteur ne
// peut plus réécrire l'échéancier lui-même (les règles Firestore n'acceptent plus que le refus).

/** Taux de report le plus élevé que le prêteur peut appliquer : celui annoncé à l'ami (contrat, sinon
 *  carte du prêteur), jamais au-delà du plafond légal, et au moins le taux de retard du contrat. */
export const maxDelayRate = (loan: any, cardDelayRate?: number) => {
  const lateRate = effectiveLateRate(loan, LEGAL_INTEREST_RATE);
  return Math.min(rateCapFor(loan.amount, loan.currency), Math.max(lateRate, loan.delayRate || cardDelayRate || 0));
};

/** Les modifications à écrire sur le prêt quand le report est accepté. */
export const acceptedDelay = (loan: any, payments: any[], opts: { keepLateInterest: boolean; delayRate?: number; cardDelayRate?: number; now: string }) => {
  const newDate = String(loan.delayProposedDate || '');
  if (!/^\d{4}-\d{2}-\d{2}/.test(newDate)) return null;
  const lateRate = effectiveLateRate(loan, LEGAL_INTEREST_RATE);
  // Taux de report : seulement s'il dépasse le taux de retard, et jamais au-delà de ce qui a été annoncé
  const cap = maxDelayRate(loan, opts.cardDelayRate);
  const rate = typeof opts.delayRate === 'number' && opts.delayRate > lateRate ? Math.min(opts.delayRate, cap) : 0;
  const keep = opts.keepLateInterest && (lateRate > 0 || rate > 0);
  const paidTotal = payments.filter(p => p.status === 'confirmed').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  let covered = paidTotal;
  const schedule = (loan.schedule || []).map((inst: any) => {
    const fullyPaid = covered >= inst.amount - 0.004;
    covered = Math.max(0, covered - inst.amount);
    if (fullyPaid || inst.dueDate >= newDate) return inst;
    const withRate = rate > 0 ? { lateRate: rate } : {};
    return keep ? { ...inst, ...withRate, dueDate: newDate, lateFrom: inst.lateFrom || inst.dueDate } : { ...inst, ...withRate, dueDate: newDate };
  });
  const last = schedule.length ? schedule[schedule.length - 1].dueDate : newDate;
  return {
    newDate,
    keep,
    updates: {
      status: 'active',
      schedule,
      repaymentDate: last > newDate ? last : newDate,
      amendments: [...(loan.amendments || []),
        { type: 'report_echeance', newDate, acceptedAt: opts.now, requestedAt: loan.delayRequestDate, lateInterestKept: keep, ...(rate ? { lateRate: rate } : {}) }],
    },
  };
};
