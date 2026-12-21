// « La table » (accueil, 21/12) : ce que disent les objets posés dessus. Sans dépendance, testé à part.

/** Où en est le mot du jour : pas commencé, en cours, trouvé, raté. */
export type MotState = 'neuf' | 'encours' | 'trouve' | 'rate';

/** Les six lettres posées sur la table. Jamais le mot du jour lui-même : quelqu'un peut regarder l'écran. */
export const tableLetters = (s: MotState): string[] =>
  (s === 'trouve' ? 'TROUVÉ' : s === 'rate' ? 'DEMAIN' : 'MOT???').split('');

/** Le billet du Vendredi Show, d'après le jour à Paris (AAAA-MM-JJ). */
export const fridayLine = (parisDay: string): string => {
  const [y, m, d] = parisDay.split('-').map(Number);
  const left = (5 - new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 7) % 7;
  return left === 0 ? 'Ce soir' : left === 1 ? 'Demain soir' : `Dans ${left} jours`;
};

/** La radio : le nombre de recos nouvelles depuis la dernière visite. */
export const radioLine = (fresh: number): string =>
  fresh > 0 ? `${fresh} nouvelle${fresh > 1 ? 's' : ''} reco${fresh > 1 ? 's' : ''}` : 'Les recos de Christian';
