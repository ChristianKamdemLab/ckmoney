import { describe, it, expect, vi } from 'vitest';

// Audit de sécurité du 21/12, point M3 : sur une demande acceptée, l'ami vérifie le texte écrit par le prêteur
vi.mock('../services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => new Proxy({}, { get: (_t, k) => (k === 'then' || k === '__esModule' ? undefined : vi.fn(async () => undefined)) }));
vi.mock('../services/notificationService', () => ({ sendNotification: vi.fn() }));
vi.mock('../services/push', () => ({ callApi: vi.fn() }));

describe('Contrat d’une demande acceptée (M3)', () => {
  it('signale un texte modifié et accepte le texte du modèle', async () => {
    const { verifyContractForBorrower, previewTexts } = await import('../services/loanService');
    const { CONTRACT_VERSION } = await import('../utils/contract');
    const base: any = {
      id: 'x', initiatedBy: 'borrower', contractVersion: CONTRACT_VERSION, lenderSignature: 'sig', amount: 150, currency: 'EUR',
      lenderName: 'Prêteur Inventé', lenderAddress: '1 rue Imaginaire, 75000 Paris', borrowerName: 'Ami Inventé', borrowerCivility: 'M.',
      borrowerBirthDate: '1990-01-01', borrowerBirthPlace: 'Yaoundé', borrowerAddress: '2 rue Imaginaire, 75000 Paris',
      schedule: [{ dueDate: '2027-01-15', amount: 150 }], createdAt: '2026-12-01T10:00:00.000Z', interestRate: 0, lateRateMode: 'legal', penaltyRate: 10,
    };
    const t = await previewTexts(base, { civility: 'M.', fullName: base.borrowerName, birthDate: base.borrowerBirthDate, birthPlace: base.borrowerBirthPlace, address: base.borrowerAddress } as any);
    expect(await verifyContractForBorrower({ ...base, ...t })).toBe('ok');
    expect(await verifyContractForBorrower({ ...base, ...t, contractText: t.contractText.replace('150', '1 500') })).toBe('mismatch');
    expect(await verifyContractForBorrower({ ...base, ...t, initiatedBy: 'lender' })).toBeNull();
  });
});
