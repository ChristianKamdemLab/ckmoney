import type { Profile } from '../types';

/** Ce qui manque dans une identité avant de l'enregistrer : le libellé à afficher et l'identifiant du champ
 *  (revue UX 21/12). La civilité figure au contrat : elle doit être choisie, jamais supposée. */
export const missingIdentity = (p: Partial<Profile>): { id: string; label: string }[] => [
  !p.civility && { id: 'pf-civility', label: 'civilité (M. ou Mme)' },
  !p.fullName?.trim() && { id: 'pf-name', label: 'prénom et nom' },
  !p.birthDate && { id: 'pf-birth', label: 'date de naissance' },
  (p.birthPlace || '').trim().length < 2 && { id: 'pf-city', label: 'ville de naissance' },
  (p.address || '').trim().length < 5 && { id: 'pf-addr', label: 'adresse' },
].filter(Boolean) as { id: string; label: string }[];
