import { describe, it, expect } from 'vitest';
import { slateFor, settledSince } from '../utils/ardoise';
import { isShowNight, feastGreeting, isBirthday, friendsComing } from '../utils/table';
import { buildSchedule } from '../utils/schedule';

const today = new Date(2026, 11, 21, 12);
const loan = (id: string, due: string, x: any = {}) => ({ id, status: 'active', lenderUid: 'moi', borrowerUid: 'ami', amount: 100, currency: 'EUR', loanDate: '2026-11-01', repaymentDate: due, lateRateMode: 'none', payments: [],
  schedule: buildSchedule({ amount: x.amount || 100, annualRate: 0, loanDate: '2026-11-01', repaymentType: 'in_fine', repaymentDate: due }), ...x }) as any;
const pay = (amount: number, status = 'declared') => ({ id: 'p', amount, status, date: '2026-12-20', method: 'PayPal', declaredBy: 'borrower', declaredAt: '2026-12-20' });

describe("L'ardoise", () => {
  it('pas de dette, ou échéance à plus d’une semaine : pas d’ardoise', () => {
    expect(slateFor([], 'moi', today)).toBeNull();
    expect(slateFor([loan('a', '2026-12-29')], 'moi', today)).toBeNull();
    expect(slateFor([loan('a', '2026-12-22', { status: 'requested' })], 'moi', today)).toBeNull();
  });
  it('apparaît une semaine avant, pour le prêteur comme pour l’emprunteur', () => {
    expect(slateFor([loan('a', '2026-12-28')], 'moi', today)).toMatchObject({ kind: 'due', side: 'owed', total: 100, late: 0 });
    expect(slateFor([loan('a', '2026-12-28')], 'ami', today)).toMatchObject({ kind: 'due', side: 'owe', total: 100 });
    expect(slateFor([loan('a', '2026-12-28')], 'autre', today)).toBeNull();
  });
  it('une seule ardoise avec le total et la part en retard, sans mélanger les monnaies', () => {
    const s = slateFor([loan('a', '2026-12-10', { amount: 150 }), loan('b', '2026-12-24'), loan('c', '2026-12-24', { currency: 'XAF', amount: 5000 })], 'moi', today);
    expect(s).toMatchObject({ total: 250, late: 150, currency: 'EUR', nextDate: '2026-12-10' });
  });
  it('un paiement déclaré passe devant ; complet, il solde le prêt ; partiel, il reste quelque chose', () => {
    expect(slateFor([loan('a', '2026-12-28', { payments: [pay(100)] })], 'moi', today)).toMatchObject({ kind: 'declared', settled: true, after: 0 });
    expect(slateFor([loan('a', '2026-12-28', { payments: [pay(40)] })], 'moi', today)).toMatchObject({ kind: 'declared', settled: false, before: 100, after: 60 });
    // L'emprunteur a tout déclaré : on ne lui redemande pas
    expect(slateFor([loan('a', '2026-12-28', { payments: [pay(100)] })], 'ami', today)).toBeNull();
    // Déclaré en partie : seul le reste est à payer
    expect(slateFor([loan('a', '2026-12-28', { payments: [pay(40)] })], 'ami', today)).toMatchObject({ side: 'owe', total: 60 });
  });
  it('se déchire seulement pour un prêt vu sur l’ardoise puis remboursé', () => {
    const done = loan('a', '2026-12-28', { status: 'paid', payments: [pay(100, 'confirmed')] });
    expect(settledSince([done], ['a'])?.id).toBe('a');
    expect(settledSince([done], [])).toBeNull();
    expect(settledSince([loan('b', '2026-12-28')], ['b'])).toBeNull();
  });
});

describe('Vendredi soir, gâteau, cocktail', () => {
  it('pendant les fêtes, la lampe s’allume chaque soir de 17 h à 5 h', () => {
    expect(isShowNight(new Date('2026-12-28T15:59:00Z'))).toBe(false);
    expect(isShowNight(new Date('2026-12-28T16:00:00Z'))).toBe(true);  // lundi 17 h
    expect(isShowNight(new Date('2027-01-01T01:00:00Z'))).toBe(true);  // réveillon, 2 h du matin
    expect(isShowNight(new Date('2027-01-01T13:00:00Z'))).toBe(true);  // le vendredi garde ses 14 h
    expect(isShowNight(new Date('2027-01-03T20:00:00Z'))).toBe(true);  // dimanche 21 h
    expect(isShowNight(new Date('2027-01-04T17:00:00Z'))).toBe(false); // c'est fini
  });
  it('la lampe s’allume le vendredi à 14 h, heure de Paris', () => {
    expect(isShowNight(new Date('2026-12-25T12:59:00Z'))).toBe(false);
    expect(isShowNight(new Date('2026-12-25T13:00:00Z'))).toBe(true);
    expect(isShowNight(new Date('2026-12-25T23:30:00Z'))).toBe(false); // samedi 0 h 30
    expect(isShowNight(new Date('2026-07-03T12:00:00Z'))).toBe(true);  // heure d'été
  });
  it('souhaite Noël et la bonne année le jour même seulement, heure de Paris', () => {
    expect(feastGreeting(new Date('2026-12-24T22:59:00Z'))).toBeNull();
    expect(feastGreeting(new Date('2026-12-24T23:00:00Z'))).toBe('Joyeux Noël');
    expect(feastGreeting(new Date('2026-12-25T23:00:00Z'))).toBeNull();
    expect(feastGreeting(new Date('2026-12-31T23:00:00Z'))).toBe('Bonne année');
    expect(feastGreeting(new Date('2027-01-01T23:00:00Z'))).toBeNull();
  });
  it('le gâteau sort le bon jour', () => {
    expect(isBirthday('1990-12-21', today)).toBe(true);
    expect(isBirthday('1990-12-22', today)).toBe(false);
    expect(isBirthday(undefined, today)).toBe(false);
    expect(isBirthday('1992-02-29', new Date('2027-02-28T12:00:00Z'))).toBe(true);
    expect(isBirthday('1992-02-29', new Date('2028-02-28T12:00:00Z'))).toBe(false);
  });
  it('compte les proches sans me compter', () => {
    expect(friendsComing([{ count: 2, me: true }, { count: 1, me: false }])).toBe(2);
    expect(friendsComing([{ count: 1, me: true }])).toBe(0);
  });
});
