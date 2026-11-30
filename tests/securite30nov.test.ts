import { describe, it, expect } from 'vitest';
import { privateIp, publicHost } from '../api/_lib/radioMeta';
import { checkRequest, requestNotice } from '../api/_lib/loanRequest';
import { acceptedDelay, maxDelayRate } from '../api/_lib/delay';
import { readFileSync } from 'node:fs';

// Audit du 30/11 : lecture des pages par le serveur, demandes et reports passés par le serveur.

describe('Pages lues par le serveur : jamais une adresse interne', () => {
  it('refuse les adresses privées, locales et réservées', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '224.0.0.1'])
      expect(privateIp(ip), ip).toBe(true);
  });
  it('accepte les adresses publiques', () => {
    for (const ip of ['8.8.8.8', '151.101.1.69', '172.32.0.1', '2a00:1450:4007:80c::200e'])
      expect(privateIp(ip), ip).toBe(false);
  });
  it('refuse les noms locaux et les adresses écrites en chiffres', () => {
    expect(publicHost('https://localhost/x')).toBe(false);
    expect(publicHost('https://127.0.0.1/x')).toBe(false);
    expect(publicHost('https://[::1]/x')).toBe(false);
    expect(publicHost('https://exemple.fr/x')).toBe(true);
  });
  it('ne suit plus les redirections automatiquement', () => {
    const src = readFileSync('api/_lib/radioMeta.ts', 'utf8');
    expect(src).toContain("redirect: 'manual'");
    expect(src).not.toContain("redirect: 'follow'");
  });
});

const demande = (over: Record<string, unknown> = {}) => ({
  amount: 200, currency: 'EUR', loanDate: '2026-11-30', schedule: [{ index: 1, dueDate: '2027-01-15', amount: 200, principal: 200, interest: 0 }],
  repaymentDate: '2027-01-15', repaymentType: 'in_fine', installmentsCount: 1, interestRate: 0, lateRateMode: 'legal', lateInterestRate: 0,
  penaltyRate: 0, delayRate: 0, termsHash: 'abc', lenderUid: 'preteur1', lenderName: 'Paul', borrowerNickname: 'Aya',
  borrowerName: 'Aya Test', borrowerAmountWords: 'deux cents euros', borrowerSignedName: 'Aya Test', borrowerSignature: 'data:image/png;base64,xx',
  borrowerSignedAt: '2026-11-30T10:00:00.000Z', amountInWords: 'deux cents euros', ...over,
});

describe('Demande de prêt créée par le serveur', () => {
  const now = '2026-11-30T10:00:00.000Z';
  it('accepte une demande normale et force l’emprunteur, le statut et l’origine', () => {
    const r = checkRequest(demande(), 'ami1', now);
    expect('doc' in r).toBe(true);
    const d = (r as any).doc;
    expect(d.borrowerUid).toBe('ami1');
    expect(d.status).toBe('requested');
    expect(d.initiatedBy).toBe('borrower');
  });
  it('refuse la signature du prêteur, un texte de contrat ou un statut choisi', () => {
    for (const k of ['lenderSignature', 'lenderAttestation', 'contractText', 'contractHash', 'status', 'borrowerUid', 'contractCheck'])
      expect(checkRequest(demande({ [k]: 'x' }), 'ami1', now)).toEqual({ error: 'champ_interdit' });
  });
  it('refuse une demande à soi-même, sans montant ou sans signature', () => {
    expect(checkRequest(demande({ lenderUid: 'ami1' }), 'ami1', now)).toEqual({ error: 'preteur' });
    expect(checkRequest(demande({ amount: 0 }), 'ami1', now)).toEqual({ error: 'montant' });
    expect(checkRequest(demande({ amount: '200' }), 'ami1', now)).toEqual({ error: 'montant' });
    expect(checkRequest(demande({ borrowerSignature: '' }), 'ami1', now)).toEqual({ error: 'signature' });
    expect(checkRequest(demande({ schedule: [] }), 'ami1', now)).toEqual({ error: 'echeancier' });
  });
  it('nettoie le texte de la notification', () => {
    const n = requestNotice({ borrowerName: '<b>Aya</b> Test', amount: 200, currency: 'EUR' });
    expect(n.message).toBe('bAya/b te demande 200 EUR.');
  });
});

describe('Report accepté : échéancier calculé par le serveur', () => {
  const loan = {
    amount: 300, currency: 'EUR', lateRateMode: 'legal', lateInterestRate: 0, delayRate: 0,
    delayProposedDate: '2027-02-01', delayRequestDate: '2026-11-29T10:00:00.000Z', amendments: [],
    schedule: [
      { index: 1, dueDate: '2026-10-15', amount: 100, principal: 100, interest: 0 },
      { index: 2, dueDate: '2026-11-15', amount: 100, principal: 100, interest: 0 },
      { index: 3, dueDate: '2027-03-15', amount: 100, principal: 100, interest: 0 },
    ],
  };
  const now = '2026-11-30T10:00:00.000Z';
  it('reporte seulement les échéances impayées antérieures à la date demandée, montants inchangés', () => {
    const out = acceptedDelay(loan, [{ status: 'confirmed', amount: 100 }], { keepLateInterest: true, now })!;
    const s = out.updates.schedule;
    expect(s.map((i: any) => i.amount)).toEqual([100, 100, 100]);
    expect(s[0].dueDate).toBe('2026-10-15');            // payée
    expect(s[1].dueDate).toBe('2027-02-01');            // reportée
    expect(s[1].lateFrom).toBe('2026-11-15');
    expect(s[2].dueDate).toBe('2027-03-15');            // après la date demandée
    expect(out.updates.amendments).toHaveLength(1);
    expect(out.updates.repaymentDate).toBe('2027-03-15');
  });
  it('ne dépasse jamais le taux de report annoncé', () => {
    const cap = maxDelayRate(loan, 5);
    const out = acceptedDelay(loan, [], { keepLateInterest: true, delayRate: 99, cardDelayRate: 5, now })!;
    const rates = out.updates.schedule.filter((i: any) => i.lateRate).map((i: any) => i.lateRate);
    expect(rates.length).toBeGreaterThan(0);
    rates.forEach((r: number) => expect(r).toBeLessThanOrEqual(cap));
  });
  it('sans date demandée, rien', () => {
    expect(acceptedDelay({ ...loan, delayProposedDate: undefined }, [], { keepLateInterest: true, now })).toBeNull();
  });
});

describe('Règles Firestore (30/11)', () => {
  const rules = readFileSync('firestore.rules', 'utf8');
  it('plus de création de demande par le téléphone', () => {
    expect(rules).not.toContain("request.resource.data.initiatedBy == 'borrower'");
  });
  it('le prêteur ne réécrit plus l’échéancier lors d’un report', () => {
    expect(rules).not.toContain("'schedule', 'repaymentDate', 'amendments'])");
  });
  it('textes des notifications limités', () => {
    expect(rules).toContain('request.resource.data.message.size() <= 400');
  });
});
