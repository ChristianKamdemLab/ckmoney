import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

// Audit du 21/12 : garde-fous attendus dans firestore.rules (à publier à la main dans la console Firebase).
const rules = readFileSync('firestore.rules', 'utf8');

describe('Règles Firestore (21/12)', () => {
  it('champs du serveur jamais écrits par le prêteur, ni à la création ni ensuite', () => {
    expect(rules).toContain("return ['overdueSlot', 'overdueRounds', 'overdueMailDay', 'lastManualReminderAt', 'lateFeesWaivedAt'];");
    expect(rules).toContain('keys().hasAny(borrowerSignatureFields().concat(contractFields()).concat(serverFields()))');
    expect(rules).toContain('!changed().hasAny(borrowerSignatureFields().concat(serverFields()))');
  });
  it('paiement : montant positif, date lisible', () => {
    expect(rules).toContain('allow create: if validPayment(request.resource.data)');
    expect(rules).toContain('p.amount is number && p.amount > 0');
  });
  it('signer exige une signature et une date', () => {
    expect(rules).toContain('request.resource.data.borrowerSignature.size() > 0');
    expect(rules).toContain('request.resource.data.borrowerSignedAt is string');
  });
  it('parenthèses et accolades équilibrées', () => {
    const code = rules.replace(/\/\/.*$/gm, '').replace(/'[^']*'/g, '');
    for (const [a, b] of ['()', '{}', '[]']) expect(code.split(a).length).toBe(code.split(b).length);
  });
});
