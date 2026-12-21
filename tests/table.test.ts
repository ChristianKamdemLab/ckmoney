import { describe, it, expect } from 'vitest';
import { tableLetters, fridayLine, radioLine } from '../utils/table';

describe('La table (accueil)', () => {
  it('pose toujours six lettres, sans jamais montrer le mot du jour', () => {
    for (const s of ['neuf', 'encours', 'trouve', 'rate'] as const) expect(tableLetters(s)).toHaveLength(6);
    expect(tableLetters('neuf').join('')).toBe('MOT???');
    expect(tableLetters('trouve').join('')).toBe('TROUVÉ');
    expect(tableLetters('rate').join('')).toBe('DEMAIN');
  });

  it('compte les jours jusqu’au vendredi', () => {
    expect(fridayLine('2026-12-21')).toBe('Dans 4 jours'); // lundi
    expect(fridayLine('2026-12-24')).toBe('Demain soir');
    expect(fridayLine('2026-12-25')).toBe('Ce soir');
    expect(fridayLine('2026-12-26')).toBe('Dans 6 jours');
    expect(fridayLine('2026-12-31')).toBe('Demain soir');  // le vendredi est l'année suivante
  });

  it('annonce les nouvelles recos', () => {
    expect(radioLine(0)).toBe('Les recos de Christian');
    expect(radioLine(1)).toBe('1 nouvelle reco');
    expect(radioLine(3)).toBe('3 nouvelles recos');
  });
});
