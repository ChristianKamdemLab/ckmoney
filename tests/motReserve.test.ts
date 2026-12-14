import { describe, it, expect, vi } from 'vitest';

// Ajouter un paquet de mots ne doit jamais changer les mots des jours déjà prévus
describe('réserve du mot du jour', () => {
  it('un paquet ajouté à la fin ne change pas les jours prévus', async () => {
    const before = await import('../games/mot');
    const words = Array.from({ length: 400 }, (_, k) => before.puzzleFor(k + 1).word);
    vi.resetModules();
    vi.doMock('../games/motWords', async () => {
      const real: any = await vi.importActual('../games/motWords');
      const fr = [...real.FR_WORDS, ...Array.from({ length: 20 }, (_, k) => `MOTFR${String.fromCharCode(65 + k)}`)];
      const local = [...real.LOCAL_WORDS, ...Array.from({ length: 10 }, (_, k) => ({ w: `MOTLO${String.fromCharCode(65 + k)}`, show: 'x', cat: 'plat', def: 'x' }))];
      return { ...real, FR_WORDS: fr, LOCAL_WORDS: local };
    });
    const after = await import('../games/mot');
    const real: any = await vi.importActual('../games/motWords');
    const nLocal = real.LOCAL_WORDS.length, nFr = real.FR_WORDS.length; // la réserve grandit chaque mois (01/12)
    const localDays = Array.from({ length: 1200 }, (_, k) => k + 1).filter(n => after.isLocalDay(n));
    // Tous les jours déjà prévus (avec les listes actuelles) restent identiques
    const firstLocal = localDays.slice(0, nLocal).filter(n => n <= 400);
    for (const n of firstLocal) expect(after.puzzleFor(n).word).toBe(words[n - 1]);
    const frDays = Array.from({ length: 400 }, (_, k) => k + 1).filter(n => !after.isLocalDay(n)).slice(0, nFr);
    for (const n of frDays) expect(after.puzzleFor(n).word).toBe(words[n - 1]);
    // Le premier jour du 237 après la réserve actuelle prend un mot du nouveau paquet
    expect(after.puzzleFor(localDays[nLocal]).word.startsWith('MOTLO')).toBe(true);
    vi.doUnmock('../games/motWords');
  });
});
