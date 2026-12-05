import { describe, it, expect, vi } from 'vitest';

// Blocage définitif des demandes après 3 relances sans remboursement (choix de Christian, 05/12)
vi.mock('../api/_lib/admin.js', () => ({ adminDb: {}, pushToUser: async () => 0, verifiedEmail: async () => undefined, lenderMailAllowed: () => false }));
vi.mock('../api/_lib/mail.js', () => ({ sendReminderMail: async () => false }));

describe('Relances de retard : avertissement et blocage', () => {
  it('prévient aux relances 1 et 2, annonce la dernière à la 3e, puis dit le blocage', async () => {
    const { overdueWarning, BAN_AFTER } = await import('../api/_lib/reminders');
    expect(BAN_AFTER).toBe(3);
    expect(overdueWarning(1)).toMatch(/après la 3e relance, tu ne pourras plus jamais faire de demande/);
    expect(overdueWarning(2)).toBe(overdueWarning(1));
    expect(overdueWarning(3)).toMatch(/^ Dernière relance/);
    expect(overdueWarning(4)).toMatch(/tu ne peux plus faire de demande de prêt/);
    expect(overdueWarning(9)).toBe(overdueWarning(4));
  });
});
