import { describe, it, expect } from 'vitest';
import { cleanPlace, nextFriday, showDate, showWhen, isFestive } from '../utils/vendredi';

describe('Mes adresses et prochain vendredi', () => {
  it('prochain vendredi, à Paris', () => {
    expect(nextFriday(Date.UTC(2026, 10, 18, 12))).toBe('2026-11-20'); // mercredi
    expect(nextFriday(Date.UTC(2026, 10, 20, 22))).toBe('2026-11-20'); // vendredi 23 h
    expect(nextFriday(Date.UTC(2026, 10, 21, 10))).toBe('2026-11-27'); // samedi
  });
  it('Vendredi Show : chaque soir pendant les fêtes, puis de nouveau le vendredi', () => {
    const at = (iso: string) => Date.parse(iso);
    expect(showDate(at('2026-12-27T20:00:00Z'))).toBe('2027-01-01'); // dimanche, avant les fêtes
    expect(showDate(at('2026-12-28T18:00:00Z'))).toBe('2026-12-28');
    expect(showDate(at('2026-12-29T01:30:00Z'))).toBe('2026-12-28'); // 2 h 30 : la même soirée
    expect(showDate(at('2026-12-29T05:00:00Z'))).toBe('2026-12-29');
    expect(showDate(at('2027-01-03T22:00:00Z'))).toBe('2027-01-03');
    expect(isFestive(at('2027-01-04T04:30:00Z'))).toBe(false);
    expect(showDate(at('2027-01-04T10:00:00Z'))).toBe('2027-01-08');
    expect(showWhen('2026-12-28', at('2026-12-28T18:00:00Z'))).toBe('ce soir');
    expect(showWhen('2027-01-08', at('2027-01-04T10:00:00Z'))).toBe('vendredi');
    expect(showWhen('2027-01-08', at('2027-01-08T10:00:00Z'))).toBe('ce soir');
  });
  it('adresse : un nom et un avis, lien https seulement', () => {
    expect(cleanPlace({ name: 'X' })).toBeNull();
    expect(cleanPlace({ name: 'X', review: 'Bien', url: 'javascript:alert(1)' })!.url).toBe('');
  });
});
