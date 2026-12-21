import { describe, it, expect, vi, beforeEach } from 'vitest';
import { computeSituation, cleanPayments } from '../utils/schedule';

// Audit du 21/12 : un paiement mal formé (écrit hors de l'appli) ne doit ni bloquer les relances des autres
// prêts, ni gonfler une dette ; la relance manuelle est limitée par un compteur que le prêteur ne peut pas effacer.

const schedule = [{ index: 1, dueDate: '2026-12-10', amount: 100, principal: 100, interest: 0, remainingPrincipal: 0 }];
const loan = (id: string, extra: any = {}) => ({
  lenderUid: 'L', borrowerUid: `B-${id}`, lenderName: 'Lina Test', borrowerName: 'Bo Test', amount: 100, currency: 'EUR', status: 'active',
  loanDate: '2026-11-10', schedule, interestRate: 0, lateRateMode: 'none', lateInterestRate: 0, penaltyRate: 0, ...extra,
});
const p = (x: any) => ({ id: 'x', method: 'Virement', declaredBy: 'borrower', declaredAt: '2026-12-15T10:00:00.000Z', status: 'confirmed', date: '2026-12-15', amount: 10, ...x });

const store = new Map<string, any>();
const notified: string[] = [];
let badPush = '';
const children = (path: string) => [...store.keys()].filter(k => k.startsWith(`${path}/`) && k.split('/').length === path.split('/').length + 1);
const ref = (path: string): any => ({
  path, id: path.split('/').pop(),
  get: async () => ({ exists: store.has(path), id: path.split('/').pop(), data: () => store.get(path) }),
  set: async (d: any, o?: any) => { store.set(path, o?.merge ? { ...store.get(path), ...d } : d); },
  update: async (d: any) => { store.set(path, { ...store.get(path), ...d }); },
  collection: (c: string) => col(`${path}/${c}`),
});
const col = (path: string): any => ({
  doc: (id: string) => ref(`${path}/${id}`),
  add: async (d: any) => { if (path === 'notifications') notified.push(d.userId); return { id: 'n' }; },
  where: () => col(path),
  get: async () => ({ docs: children(path).map(k => ({ id: k.split('/').pop(), ref: ref(k), data: () => store.get(k) })), size: children(path).length }),
});
vi.mock('../api/_lib/admin.js', () => ({
  adminAuth: { verifyIdToken: async () => ({ uid: 'L', email: 'l@example.com', email_verified: true, firebase: { sign_in_provider: 'password' } }) },
  adminDb: { collection: (c: string) => col(c), runTransaction: async (f: any) => f({ get: (r: any) => r.get(), set: (r: any, d: any) => { store.set(r.path, d); } }) },
  pushToUser: async (uid: string) => { if (uid === badPush) throw new Error('jetons invalides'); return 1; },
  verifiedEmail: async () => undefined, lenderMailAllowed: () => false,
}));
vi.mock('../api/_lib/mail.js', () => ({ sendReminderMail: async () => false }));
vi.mock('../api/_lib/monthly.js', () => ({ runMonthly: async () => 0 }));
vi.mock('../api/_lib/annonces.js', () => ({ sendDueAnnouncements: async () => ({}) }));
vi.mock('../api/_lib/motPush.js', () => ({ sendDailyMot: async () => null }));

const call = async (handler: any, req: any) => {
  let status = 0, json: any = null;
  const res: any = { status: (n: number) => { status = n; return res; }, json: (j: any) => { json = j; return res; }, end: () => res };
  await handler({ method: 'POST', headers: { authorization: 'Bearer x' }, ...req }, res);
  return { status, json };
};

describe('paiements mal formés', () => {
  it('sans date ni montant : ignorés, sans erreur', () => {
    const payments = [p({ date: undefined, declaredAt: undefined, status: 'declared' }), p({ amount: 'beaucoup' }), p({ amount: NaN }), p({})] as any;
    const s = computeSituation({ id: 'a', ...loan('a'), payments } as any, 6, new Date('2026-12-21T12:00:00'));
    expect(s.confirmedPaid).toBe(10);
    expect(s.pendingDeclared).toBe(0);
  });
  it('un montant négatif ne gonfle pas la dette', () => {
    const s = computeSituation({ id: 'a', ...loan('a'), payments: [p({ amount: -1000, declaredBy: 'lender' })] } as any, 6, new Date('2026-12-21T12:00:00'));
    expect(s.totalDueNow).toBe(100);
  });
  it('un paiement réel sans date garde la date de sa déclaration ; les autres sont inchangés', () => {
    const ok = p({ id: 'ok' });
    expect(cleanPayments([ok, p({ id: 'vide', date: '' })] as any).map(x => [x.id, x.date])).toEqual([['ok', '2026-12-15'], ['vide', '2026-12-15']]);
    expect(cleanPayments([ok] as any)[0]).toBe(ok);
  });
});

describe('relances : un prêt en erreur ne bloque pas les autres', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T09:00:00Z') });
    store.clear(); notified.length = 0; badPush = '';
    store.set('loans/a', loan('a', { schedule: [{ index: 1, dueDate: 5, amount: 100 }] }));   // échéancier illisible
    store.set('loans/b', loan('b'));
    store.set('loans/b/payments/1', { status: 'declared', amount: 1 });
    store.set('loans/b/payments/2', { status: 'declared', amount: 1 });
    store.set('loans/c', loan('c'));
    return () => { vi.useRealTimers(); };
  });
  it('relance quotidienne', async () => {
    const { sendOverdueRounds } = await import('../api/_lib/reminders');
    badPush = 'B-b';
    await sendOverdueRounds(new Date());
    expect(notified).toContain('B-b');
    expect(notified).toContain('B-c');
  });
  it('tâche du matin', async () => {
    process.env.CRON_SECRET = 'test';
    const handler = (await import('../api/cron/reminders')).default;
    const r = await call(handler, { headers: { authorization: 'Bearer test' } });
    expect(r.status).toBe(200);
    expect(notified).toContain('B-c');
  });
  it('relance manuelle : une par jour, même si le prêteur efface la date notée sur le prêt', async () => {
    const handler = (await import('../api/remind')).default;
    expect((await call(handler, { body: { loanId: 'c' } })).status).toBe(200);
    const { lastManualReminderAt, ...rest } = store.get('loans/c');
    expect(lastManualReminderAt).toBeTruthy();
    store.set('loans/c', rest);
    expect((await call(handler, { body: { loanId: 'c' } })).status).toBe(429);
    expect(notified.filter(u => u === 'B-c')).toHaveLength(1);
    vi.setSystemTime(new Date('2026-12-22T09:00:00Z'));
    expect((await call(handler, { body: { loanId: 'c' } })).status).toBe(200);
  });
});
