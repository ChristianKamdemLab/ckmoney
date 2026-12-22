import { flushSync } from 'react-dom';
import { lastPopstate } from './backNav';

// Le papier qui s'ouvre (22/12) : ce qu'on touche (coupure, prêt, photo de film ou de lieu, reco) grandit et
// devient la page ; au retour, il reprend sa place. L'objet touché porte data-paper="id", ce qu'il devient
// la classe ck-page (un seul par écran). Fait par le téléphone lui-même (View Transitions : Chrome Android, iOS 18 et plus), sans rien à
// télécharger. Ailleurs, ou si la personne a réduit les animations, la page s'ouvre d'un coup, comme avant.
// Règles : 0,3 s au plus, les boutons répondent pendant le mouvement (index.css), jamais deux gestes à la fois.

const NAME = 'ck-paper';
type Doc = Document & { startViewTransition?: (f: () => Promise<void> | void) => { finished: Promise<void>; ready: Promise<void>; skipTransition: () => void } };

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const calm = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };
const paperOf = (id: string) => document.querySelector<HTMLElement>(`[data-paper="${CSS.escape(id)}"]`);
const visible = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
const railOf = (el: HTMLElement | null) => el?.closest<HTMLElement>('[data-rail]') || null;

/** Attend un élément sans dépendre de l'affichage, suspendu pendant la préparation du mouvement. */
const until = async <T,>(f: () => T | null, ms: number): Promise<T | null> => {
  for (let t = 0; ; t += 10) { const x = f(); if (x || t >= ms) return x; await new Promise(r => setTimeout(r, 10)); }
};

const rails = new Map<string, number>();

const run = (change: () => Promise<void>, clean: () => void) => {
  const t = (document as Doc).startViewTransition!(change);
  t.ready.catch(() => undefined); // mouvement abandonné (autre geste, onglet caché) : la page a changé quand même
  t.finished.then(clean, clean);
};

export const openPaper = (id: string, update: () => void) => {
  const el = paperOf(id), rail = railOf(el);
  if (rail) rails.set(id, rail.scrollLeft);
  const top = () => { const page = document.querySelector<HTMLElement>('.ck-page'); page?.dataset.scroll !== undefined ? page.scrollIntoView({ block: 'center' }) : window.scrollTo(0, 0); };
  if (!el || calm() || !(document as Doc).startViewTransition) { flushSync(update); top(); return; }
  el.style.setProperty('view-transition-name', NAME);
  run(async () => {
    flushSync(update);
    await until(() => document.querySelector('.ck-page'), 250);
    top();
  }, () => el.style.removeProperty('view-transition-name'));
};

export const closePaper = (id: string | undefined, update: () => void, y: number) => {
  if (!id) return update();
  let el: HTMLElement | null = null;
  const settle = () => {
    window.scrollTo(0, y);
    el = paperOf(id);
    const rail = railOf(el);
    if (rail) rail.scrollLeft = rails.get(id) || 0;
  };
  // Dans Safari, le glissement du bord a déjà fait bouger la page : pas de deuxième animation
  if (calm() || !(document as Doc).startViewTransition || (ios() && Date.now() - lastPopstate() < 150)) { flushSync(update); settle(); return; }
  run(async () => {
    flushSync(update);
    await until(() => paperOf(id), 100);
    settle();
    if (el && visible(el)) (el as HTMLElement).style.setProperty('view-transition-name', NAME);
  }, () => el?.style.removeProperty('view-transition-name'));
};

/** Petite vibration sous le doigt (Android ; l'iPhone ne la propose pas aux applis web). */
export const tick = () => { try { if (!calm()) navigator.vibrate?.(12); } catch { /* ignore */ } };
