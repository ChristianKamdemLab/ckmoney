import { Loan, Payment } from '../types';
import { LEGAL_INTEREST_RATE } from '../config/legal';
import { computeSituation, toISODate } from './schedule';

// « L'ardoise » (accueil « La table », règle validée par Christian le 21/12) : pas de dette, pas d'ardoise ;
// elle apparaît une semaine avant l'échéance ; en retard, elle est bordée de rouge ; une seule ardoise, avec
// le total ; un proche dit avoir payé : « Reçu » ou « Pas reçu ».

export type Slate =
  | { kind: 'declared'; loan: Loan; payment: Payment; before: number; after: number; settled: boolean }
  | { kind: 'due'; side: 'owe' | 'owed'; total: number; late: number; currency: string; loans: Loan[]; nextDate: string };

const WEEK = 7;
const round2 = (n: number) => Math.round(n * 100) / 100;
const running = (l: Loan) => ['active', 'delay_requested', 'repayment_pending'].includes(l.status);

/** Ce qui est dû dans la semaine (retard et frais compris) sur un prêt ; null si rien. */
const dueSoon = (l: Loan, today: Date, owe: boolean) => {
  const s = computeSituation(l, LEGAL_INTEREST_RATE, today);
  const limit = toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + WEEK));
  const parts = s.schedule.filter(i => i.outstanding > 0.004 && i.dueDate <= limit);
  const fees = s.lateInterest + s.penalty;
  if (s.isFullyPaid || (!parts.length && fees <= 0.004)) return null;
  // Ce que l'emprunteur a déjà déclaré, en attente de confirmation, ne lui est pas redemandé
  const amount = round2(parts.reduce((t, i) => t + i.outstanding, 0) + fees - (owe ? s.pendingDeclared : 0));
  if (amount <= 0.004) return null;
  return { loan: l, amount, late: round2(Math.min(amount, s.overdueAmount + fees)), date: parts[0]?.dueDate || toISODate(today) };
};

export const slateFor = (loans: Loan[], uid: string, today: Date = new Date()): Slate | null => {
  // 1. Un proche dit avoir payé : c'est à moi de répondre
  for (const loan of loans.filter(l => l.lenderUid === uid && running(l))) {
    const payment = (loan.payments || []).find(p => p.status === 'declared');
    if (!payment) continue;
    const done = { ...loan, payments: (loan.payments || []).map(p => p.id === payment.id ? { ...p, status: 'confirmed' as const } : p) };
    const after = computeSituation(done, LEGAL_INTEREST_RATE, today);
    return { kind: 'declared', loan, payment, before: computeSituation(loan, LEGAL_INTEREST_RATE, today).totalDueNow, after: after.totalDueNow, settled: after.isFullyPaid };
  }
  // 2. Ce que je dois, puis ce qu'on me doit
  for (const side of ['owe', 'owed'] as const) {
    const list = loans.filter(l => running(l) && (side === 'owe' ? l.borrowerUid : l.lenderUid) === uid)
      .map(l => dueSoon(l, today, side === 'owe')).filter((d): d is NonNullable<typeof d> => !!d)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) continue;
    const same = list.filter(d => d.loan.currency === list[0].loan.currency); // jamais de total entre deux monnaies
    return { kind: 'due', side, currency: list[0].loan.currency, loans: same.map(d => d.loan), nextDate: list[0].date,
      total: round2(same.reduce((t, d) => t + d.amount, 0)), late: round2(same.reduce((t, d) => t + d.late, 0)) };
  }
  return null;
};

/** Un prêt vu sur l'ardoise et remboursé depuis : l'ardoise se déchire une fois. */
export const settledSince = (loans: Loan[], seen: string[]): Loan | null =>
  loans.find(l => seen.includes(l.id) && (l.status === 'paid' || computeSituation(l, LEGAL_INTEREST_RATE).isFullyPaid)) || null;
