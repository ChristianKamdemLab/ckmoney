import { isFestive } from './vendredi';

// « La table » (accueil, 21/12) : ce que disent les objets posés dessus. Sans dépendance, testé à part.

/** Où en est le mot du jour : pas commencé, en cours, trouvé, raté. */
export type MotState = 'neuf' | 'encours' | 'trouve' | 'rate';

/** Les six lettres posées sur la table. Jamais le mot du jour lui-même : quelqu'un peut regarder l'écran. */
export const tableLetters = (s: MotState): string[] =>
  (s === 'trouve' ? 'TROUVÉ' : s === 'rate' ? 'DEMAIN' : 'MOT???').split('');

/** La radio : le nombre de recos nouvelles depuis la dernière visite. */
export const radioLine = (fresh: number): string =>
  fresh > 0 ? `${fresh} nouvelle${fresh > 1 ? 's' : ''} reco${fresh > 1 ? 's' : ''}` : 'Les recos de Christian';

const paris = (now: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
  .formatToParts(now).map(p => [p.type, p.value]));

/** La table du soir : le vendredi à partir de 14 h, heure de Paris ; pendant les fêtes, chaque soir de 17 h à 5 h. */
export const isShowNight = (now: Date = new Date()): boolean => {
  const p = paris(now), h = Number(p.hour);
  return (p.weekday === 'Fri' && h >= 14) || (isFestive(now.getTime()) && (h >= 17 || h < 5));
};

/** Les jours de fête, à Paris : ce vœu remplace le bonjour. */
export const feastGreeting = (now: Date = new Date()): string | null => {
  const p = paris(now), day = `${p.month}-${p.day}`;
  return day === '12-25' ? 'Joyeux Noël' : day === '01-01' ? 'Bonne année' : null;
};

/** Le gâteau : mon propre anniversaire (AAAA-MM-JJ) ; né un 29 février, le 28 les autres années. */
export const isBirthday = (birthDate: string | undefined, now: Date = new Date()): boolean => {
  const day = (birthDate || '').slice(5, 10);
  if (!/^\d\d-\d\d$/.test(day)) return false;
  const p = paris(now), y = Number(p.year), today = `${p.month}-${p.day}`;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return today === day || (day === '02-29' && !leap && today === '02-28');
};

/** Le cocktail : combien de proches viennent au Vendredi Show, sans me compter. */
export const friendsComing = (choices: { count: number; me: boolean }[]): number =>
  choices.reduce((n, c) => n + Math.max(0, c.count - (c.me ? 1 : 0)), 0);
