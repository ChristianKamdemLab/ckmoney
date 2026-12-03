import { parseRubrique, Zone } from './rubrique.js';
// « L'essentiel du jour » (« L'actu en 3 points » sur l'accueil, depuis le 03/12, à la place du décryptage
// audio) : chaque matin, un sujet Cameroun, un sujet Afrique et un sujet Monde, résumés avec nos mots.
// Écrits par la tâche planifiée « Info du jour CKMoney » dans un document Google du dossier Drive des
// articles, nommé « Info du jour · AAAA-MM-JJ » :
//
//   ## Cameroun                          (puis ## Afrique, ## Monde ; « ## Cameroun et Afrique » = afrique)
//   Titre : …
//   En bref : une phrase (l'accueil)
//   À retenir : une phrase
//   Pourquoi on en parle : …            (facultatif)
//   Rubrique : Cameroun, Éco            (facultatif)
//   Source : Nom du média | https://…    (au moins deux lignes Source)
//   Un paragraphe par ligne…
// Une info sans titre, sans texte ou avec moins de deux sources valides n'est pas publiée.

export type InfoScope = 'cameroun' | 'afrique' | 'monde';
export interface InfoSource { name: string; url: string }
export interface InfoItem { scope: InfoScope; title: string; why: string; summary: string; sources: InfoSource[]; zones?: Zone[]; brief?: string; keep?: string }
export interface InfoDay { date: string; items: InfoItem[]; updatedAt?: string }

export const INFO_RE = /^(?:ckmoney\s*[·•|-]\s*)?info du jour\s*[·•|_-]\s*(\d{4}-\d{2}-\d{2})\s*(?:\.(?:txt|docx?))?$/i;
/** Date du document « Info du jour · AAAA-MM-JJ », ou null. */
export const infoDate = (name: string) => name.trim().match(INFO_RE)?.[1] ?? null;

export const SCOPE_LABEL: Record<InfoScope, string> = { cameroun: 'Cameroun', afrique: 'Afrique', monde: 'Monde' };
const ORDER: InfoScope[] = ['cameroun', 'afrique', 'monde'];
const MAX_SUMMARY = 1500;

const clean = (s: string) => s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();

/** Ordre Cameroun, Afrique, Monde ; un sujet de l'ancienne section « Cameroun et Afrique » dont la rubrique
 *  est le Cameroun passe en « Cameroun » (s'il n'y en a pas déjà un). Appliqué à la lecture. */
export const normalizeItems = (items: InfoItem[]): InfoItem[] => {
  const out = items.map(i => ({ ...i }));
  const a = out.find(i => i.scope === 'afrique');
  if (a && !out.some(i => i.scope === 'cameroun') && (a.zones || []).includes('cameroun' as Zone)) a.scope = 'cameroun';
  return out.sort((x, y) => ORDER.indexOf(x.scope) - ORDER.indexOf(y.scope));
};

/** « L'actu en 3 points », ou « L'actu du jour » quand il y a moins de 3 sujets. */
export const infoTitle = (n: number) => (n === 3 ? 'L’actu en 3 points' : 'L’actu du jour');

export const parseInfo = (raw: string): InfoItem[] => {
  const items: InfoItem[] = [];
  let cur: { scope: InfoScope; head: Record<string, string>; sources: InfoSource[]; lines: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const title = (cur.head.titre || '').slice(0, 160);
    const summary = cur.lines.join('\n\n').slice(0, MAX_SUMMARY).trim();
    const sources = cur.sources.filter((s, i, a) => a.findIndex(x => x.url === s.url) === i).slice(0, 6);
    if (title && summary.length >= 80 && sources.length >= 2 && !items.some(x => x.scope === cur!.scope))
      items.push({ scope: cur.scope, title, why: (cur.head['pourquoi on en parle'] || '').slice(0, 200), summary, sources,
        ...(cur.head.rubrique ? { zones: parseRubrique(cur.head.rubrique) } : {}),
        ...(cur.head['en bref'] ? { brief: cur.head['en bref'].slice(0, 220) } : {}),
        ...(cur.head['a retenir'] ? { keep: cur.head['a retenir'].slice(0, 260) } : {}) });
    cur = null;
  };
  for (const rawLine of raw.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = clean(rawLine.replace(/^[*_]+|[*_]+$/g, ''));
    if (!line) continue;
    const sec = line.match(/^#{1,3}\s*(.+)$/);
    if (sec) {
      flush();
      const n = sec[1].normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      const scope: InfoScope | null = /monde/.test(n) ? 'monde' : /afrique/.test(n) ? 'afrique' : /cameroun/.test(n) ? 'cameroun' : null;
      cur = scope ? { scope, head: {}, sources: [], lines: [] } : null;
      continue;
    }
    if (!cur) continue;
    const src = line.match(/^sources?\s*:\s*(.+?)\s*\|\s*(https:\/\/\S+)$/i);
    if (src) { cur.sources.push({ name: src[1].slice(0, 60), url: src[2].slice(0, 500) }); continue; }
    // « **À retenir :** … » : le gras de Google Docs autour de l'en-tête est retiré
    const h = line.match(/^(titre|pourquoi on en parle|rubrique|en bref|[àa] retenir)\s*:\s*(?:[*_]+\s*)?(.*)$/i);
    if (h && !cur.lines.length) { cur.head[h[1].toLowerCase().replace('à', 'a')] = h[2]; continue; }
    cur.lines.push(line);
  }
  flush();
  return items.sort((a, b) => ORDER.indexOf(a.scope) - ORDER.indexOf(b.scope));
};
