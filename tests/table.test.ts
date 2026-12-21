import { describe, it, expect } from 'vitest';
import { tableLetters, radioLine } from '../utils/table';

describe('La table (accueil)', () => {
  it('pose toujours six lettres, sans jamais montrer le mot du jour', () => {
    for (const s of ['neuf', 'encours', 'trouve', 'rate'] as const) expect(tableLetters(s)).toHaveLength(6);
    expect(tableLetters('neuf').join('')).toBe('MOT???');
    expect(tableLetters('trouve').join('')).toBe('TROUVÉ');
    expect(tableLetters('rate').join('')).toBe('DEMAIN');
  });

  it('annonce les nouvelles recos', () => {
    expect(radioLine(0)).toBe('Les recos de Christian');
    expect(radioLine(1)).toBe('1 nouvelle reco');
    expect(radioLine(3)).toBe('3 nouvelles recos');
  });
});
