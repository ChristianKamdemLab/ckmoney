import { describe, it, expect } from 'vitest';
import { filmPage, filmImage } from '../api/_lib/filmPage';

const film = { kind: 'film', title: 'Un film inventé', season: '', by: 'Une réalisatrice', where: 'Au cinéma', rating: 7.5, teaser: 'Une phrase.', review: 'Premier <b>avis</b>.\n\nSecond.', spoilerText: 'Le majordome est coupable.', spoilers: false, trailer: 'abcdefghijk', poster: '' };
const O = 'https://ck-money.vercel.app';

describe('Page publique d’un film ou d’une série (/f/ID)', () => {
  it('titre et note en aperçu, avis, bande-annonce, retour vers la fiche dans l’appli', () => {
    const h = filmPage(O, 'f1', film);
    expect(h).toMatch(/og:title" content="Un film inventé.: 7,5\/10"/);
    expect(h).toContain('og:image" content="https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"');
    expect(h).toContain('watch?v=abcdefghijk');
    expect(h).toContain('<p>Second.</p>');
    expect(h).toContain('href="/?films=f1"');
    expect(h).not.toContain('<b>avis'); // le texte est échappé
  });
  it('ne contient jamais les spoilers, ancien format compris', () => {
    expect(filmPage(O, 'f1', film)).not.toContain('majordome');
    expect(filmPage(O, 'f1', film)).toContain('avec spoilers, est dans l’appli');
    expect(filmPage(O, 'f1', { ...film, spoilerText: '', spoilers: true, review: 'Le majordome est coupable.' })).not.toContain('majordome');
  });
  it('avis retiré : page propre, sans bande-annonce', () => {
    const h = filmPage(O, 'x', null);
    expect(h).toContain('Avis introuvable');
    expect(h).not.toContain('class="listen"');
    expect(filmImage(null)).toBe('');
  });
});
