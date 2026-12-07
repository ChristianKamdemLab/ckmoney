import { describe, it, expect } from 'vitest';
import { canSeeLenderIban, checkRequest } from '../api/_lib/loanRequest';

// Audit du 07/12 : l'IBAN du prêteur n'est donné qu'à l'emprunteur d'un prêt que le prêteur a signé.

describe("IBAN du prêteur : seulement après la signature du prêteur", () => {
  it('refuse une demande pas encore acceptée (créée par n’importe quel compte)', () => {
    const r = checkRequest({ lenderUid: 'L1', amount: 50, currency: 'EUR', schedule: [{ amount: 50, dueDate: '2027-01-01' }], borrowerSignature: 'data:x' }, 'B1', '2026-12-07T08:00:00Z');
    expect('doc' in r).toBe(true);
    const loan = { id: 'x', ...(r as any).doc };
    expect(canSeeLenderIban(loan, 'B1')).toBe(false);
    expect(canSeeLenderIban({ ...loan, status: 'declined' }, 'B1')).toBe(false);
  });
  it('accepte l’emprunteur d’une offre ou d’une demande signée par le prêteur', () => {
    expect(canSeeLenderIban({ borrowerUid: 'B1', lenderUid: 'L1', status: 'active', initiatedBy: 'borrower', lenderSignature: 'data:sig', contractHash: 'h' }, 'B1')).toBe(true);
    expect(canSeeLenderIban({ borrowerUid: 'B1', lenderUid: 'L1', status: 'pending_borrower', initiatedBy: 'lender', lenderSignature: 'data:sig' }, 'B1')).toBe(true);
    expect(canSeeLenderIban({ borrowerUid: 'B1', lenderUid: 'L1', status: 'paid' }, 'B1')).toBe(true); // ancien prêt du prêteur
  });
  it('refuse tout autre compte', () => {
    expect(canSeeLenderIban({ borrowerUid: 'B1', lenderSignature: 'data:sig' }, 'B2')).toBe(false);
    expect(canSeeLenderIban(null, 'B1')).toBe(false);
  });
  it('une demande ne peut pas contenir la signature du prêteur', () => {
    const r = checkRequest({ lenderUid: 'L1', amount: 50, currency: 'EUR', schedule: [{ amount: 50, dueDate: '2027-01-01' }], borrowerSignature: 'data:x', lenderSignature: 'data:faux' }, 'B1', 'now');
    expect('error' in r).toBe(true);
  });
});
