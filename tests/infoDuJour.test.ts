import { describe, it, expect, vi } from 'vitest';
import { parseInfo, infoDate, normalizeItems, infoTitle } from '../utils/infoDuJour';

const LONG = 'Un paragraphe de résumé suffisamment long pour être publié, avec des faits, des chiffres et des noms vérifiés.';
const DOC = `Info du jour · 2026-11-21

## Monde
Titre : Un sujet mondial inventé pour le test
Pourquoi on en parle : en tête des recherches en France et aux États-Unis
Source : Média A | https://exemple-a.test/article
Source : Média B | https://exemple-b.test/article
${LONG}
Deuxième paragraphe.

## Cameroun et Afrique
Titre : Un sujet africain inventé
Source : Média C | https://exemple-c.test/x
${LONG}
`;

describe("L'info du jour", () => {
  it('reconnaît le nom du document', () => {
    expect(infoDate('Info du jour · 2026-11-21')).toBe('2026-11-21');
    expect(infoDate('CKMoney · Info du jour · 2026-11-21')).toBe('2026-11-21');
    expect(infoDate('Info du jour - 2026-11-21.docx')).toBe('2026-11-21');
    expect(infoDate('Le Monde · L’info du jour')).toBeNull();
    expect(infoDate('Article sur l’info du jour 2026-11-21.pdf')).toBeNull();
  });

  it('lit les deux infos, et écarte celle qui a moins de deux sources', () => {
    const items = parseInfo(DOC);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ scope: 'monde', title: 'Un sujet mondial inventé pour le test', why: 'en tête des recherches en France et aux États-Unis' });
    expect(items[0].sources.map(s => s.name)).toEqual(['Média A', 'Média B']);
    expect(items[0].summary.split('\n\n')).toHaveLength(2);
    const both = parseInfo(DOC.replace('Source : Média C | https://exemple-c.test/x', 'Source : Média C | https://exemple-c.test/x\nSource : Média D | https://exemple-d.test/y'));
    expect(both.map(i => i.scope)).toEqual(['afrique', 'monde']);
  });

  it('lit le format « L’actu en 3 points » : Cameroun, Afrique, Monde, En bref et À retenir, dans cet ordre', () => {
    const src = 'Source : Média A | https://a.test/1\nSource : Média B | https://b.test/2';
    const doc = ['Monde', 'Afrique', 'Cameroun'].map(s => `## ${s}\nTitre : Sujet ${s}\nEn bref : Une phrase ${s}.\n**À retenir :** Ce qu'il faut garder ${s}.\n${src}\n${LONG}`).join('\n\n');
    const items = parseInfo(doc);
    expect(items.map(i => i.scope)).toEqual(['cameroun', 'afrique', 'monde']);
    expect(items[0]).toMatchObject({ title: 'Sujet Cameroun', brief: 'Une phrase Cameroun.', keep: "Ce qu'il faut garder Cameroun." });
    expect(items[0].summary).toBe(LONG);
  });

  it('range un sujet camerounais de l’ancien format en « Cameroun », dans l’ordre Cameroun, Afrique, Monde', () => {
    const src = [{ name: 'A', url: 'https://a.test' }, { name: 'B', url: 'https://b.test' }];
    const old = [{ scope: 'monde' as const, title: 'M', why: '', summary: LONG, sources: src }, { scope: 'afrique' as const, title: 'C', why: '', summary: LONG, sources: src, zones: ['cameroun' as const, 'afrique' as const] }];
    expect(normalizeItems(old).map(i => i.scope)).toEqual(['cameroun', 'monde']);
    expect(normalizeItems([{ ...old[1], zones: ['afrique' as const] }])[0].scope).toBe('afrique');
    expect(infoTitle(2)).toBe('L’actu du jour');
    expect(infoTitle(3)).toBe('L’actu en 3 points');
  });

  it('refuse les liens non https, le HTML et les résumés vides', () => {
    expect(parseInfo(DOC.replace('https://exemple-a.test/article', 'http://exemple-a.test/article'))).toHaveLength(0);
    const x = parseInfo(DOC.replace('Un sujet mondial', '<b>Un sujet</b> mondial'));
    expect(x[0].title).not.toMatch(/[<>]/);
    expect(parseInfo('## Monde\nTitre : X\nSource : A | https://a.test\nSource : B | https://b.test\nCourt.')).toHaveLength(0);
  });
});

const store: Record<string, any> = {};
vi.mock('../api/_lib/admin.js', () => ({
  adminDb: { collection: () => ({ doc: (id: string) => ({ get: async () => ({ data: () => store[id] }), set: async (v: any, o?: any) => { store[id] = o?.merge ? { ...store[id], ...v } : v; } }) }) },
}));
const pushAll = vi.fn(async (_m: any) => 2);
vi.mock('../api/_lib/articleSync.js', () => ({ pushAll: (m: any) => pushAll(m) }));

describe('Publication depuis Drive', () => {
  it('publie quand le document change, pas sinon', async () => {
    const { syncInfo } = await import('../api/_lib/infoSync');
    const f = { id: '1', name: 'Info du jour · 2026-11-21', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-11-21T07:00:00Z' };
    const dl = vi.fn(async () => ({ text: DOC }));
    expect(await syncInfo([f, { ...f, id: '2', name: 'Autre.pdf', mimeType: 'application/pdf' }], dl)).toEqual({ '2026-11-21': 1 });
    expect(store['2026-11-21'].items[0].scope).toBe('monde');
    expect(await syncInfo([f], dl)).toEqual({});
    expect(dl).toHaveBeenCalledTimes(1);
    expect(await syncInfo([{ ...f, modifiedTime: '2026-11-21T08:00:00Z' }], dl)).toEqual({ '2026-11-21': 1 });
    expect(pushAll).not.toHaveBeenCalled(); // pas le document du jour : aucune notification
  });

  it('prévient tout le monde une seule fois quand l’essentiel du jour arrive', async () => {
    const { syncInfo } = await import('../api/_lib/infoSync');
    const f = { id: '3', name: 'Info du jour · 2026-12-04', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-04T06:40:00Z' };
    const dl = vi.fn(async () => ({ text: DOC }));
    expect(await syncInfo([f], dl, '2026-12-04')).toEqual({ '2026-12-04': 1, '2026-12-04 notifiés': 2 });
    expect(pushAll).toHaveBeenCalledWith(expect.objectContaining({ title: 'L’actu en 3 points est là', url: '/?info' }));
    // Le document est corrigé dans la matinée : republié, sans nouvelle notification
    expect(await syncInfo([{ ...f, modifiedTime: '2026-12-04T07:10:00Z' }], dl, '2026-12-04')).toEqual({ '2026-12-04': 1 });
    expect(pushAll).toHaveBeenCalledTimes(1);
    expect(store['2026-12-04'].notifiedAt).toBeTruthy();
  });
});
