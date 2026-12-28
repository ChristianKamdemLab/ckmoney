import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';

// Agent Articles : publication depuis le dossier Drive (simulé), suivi des fichiers, notifications.

const store = new Map<string, any>();
const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
let auto = 0;
const snapOf = (path: string) => ({ id: path.split('/').pop(), exists: store.has(path), data: () => clone(store.get(path)) });
const docRef = (path: string): any => ({
  id: path.split('/').pop(), path,
  get: async () => snapOf(path),
  set: async (d: any, o?: { merge?: boolean }) => { store.set(path, clone(o?.merge ? { ...store.get(path), ...d } : d)); },
});
const colRef = (name: string) => ({
  doc: (id?: string) => docRef(`${name}/${id || `auto${++auto}`}`),
  get: async () => ({ docs: [...store.keys()].filter(k => k.startsWith(`${name}/`)).map(snapOf) }),
});
const pushed: { uid: string; msg: any }[] = [];
vi.mock('../api/_lib/admin.js', () => ({
  adminDb: { collection: colRef },
  adminAuth: { getUserByEmail: async () => ({ uid: 'chris', displayName: 'Christian' }) },
  authorEmail: () => 'auteur@example.com',
  pushToUser: async (uid: string, msg: any) => { pushed.push({ uid, msg }); return 1; },
}));

const { syncArticles, CLASSIFIER, parseEssentiel, isSettingsDoc, isSpecialDoc, specialId } = await import('../api/_lib/articleSync');
const PDF = 'application/pdf', DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const GDOC = 'application/vnd.google-apps.document';
type F = { id: string; name: string; mimeType: string; modifiedTime: string; fixture?: string; size?: string; text?: string };
const drive = (files: F[]) => ({
  list: async () => files,
  download: async (f: any) => {
    const x = files.find(y => y.id === f.id)!;
    return x.text !== undefined ? { text: x.text } : { data: new Uint8Array(fs.readFileSync(`tests/fixtures/${x.fixture}`)) };
  },
});

beforeEach(() => {
  store.clear(); pushed.length = 0;
  store.set('profiles/chris', { fullName: 'Christian Kamdem' });
  ['chris', 'pm'].forEach(u => store.set(`pushTokens/${u}`, { tokens: ['t'] }));
});

describe('agent Articles : publication', () => {
  it('publie le texte de Christian en entier ; la fiche presse, sans le texte, attend son « L’essentiel »', async () => {
    const files: F[] = [
      { id: 'f1', name: 'mon-texte.pdf', mimeType: PDF, modifiedTime: '2026-11-13T09:00:00Z', fixture: 'ckl-article.pdf' },
      { id: 'f2', name: 'ja.pdf', mimeType: PDF, modifiedTime: '2026-11-13T09:01:00Z', fixture: 'presse-ja.pdf' },
    ];
    const r = await syncArticles(drive(files), new Date('2026-11-13T10:00:00Z'));
    expect(r.done).toEqual({ 'mon-texte.pdf': 'own', 'ja.pdf': "press · en attente de l'essentiel" });
    const own = store.get(`articles/${store.get('articleImports/f1').articleId}`);
    const pressId = store.get('articleImports/f2').articleId;
    expect(own).toMatchObject({ kind: 'own', status: 'published', authorUid: 'chris', authorName: 'Christian Kamdem' });
    expect(own.body.length).toBeGreaterThan(200);
    expect(store.get(`articles/${pressId}`)).toMatchObject({ kind: 'press', status: 'draft', source: 'Jeune Afrique', body: '' });
    expect(store.get(`articles/${pressId}`).excerpt.split(/\s+/).length).toBeLessThanOrEqual(16);
    // Notification « nouvel article » à tous les appareils, une fois ; la fiche en attente : Christian seul
    expect(pushed.filter(p => p.msg.title === 'Nouvel article de Christian').map(p => p.uid).sort()).toEqual(['chris', 'pm']);
    expect(pushed.filter(p => p.msg.title.startsWith('Revue de presse'))).toEqual([]);
    expect(pushed.filter(p => p.msg.title === 'Fiche à compléter · Jeune Afrique').map(p => p.uid)).toEqual(['chris']);
    // Rien de nouveau : rien ne se passe
    pushed.length = 0;
    expect((await syncArticles(drive(files))).done).toEqual({});
    expect(pushed).toEqual([]);

    // « L'essentiel » déposé à côté du PDF : la fiche est publiée avec, et tout le monde est prévenu
    files.push({ id: 'e2', name: "ja · L'essentiel", mimeType: GDOC, modifiedTime: '2026-11-13T11:00:00Z',
      text: "\ufeffAccroche : Une accroche d'essai écrite avec nos mots.\r\n\r\nPremier paragraphe de synthèse d'essai.\r\nDeuxième paragraphe.\r\n" });
    expect((await syncArticles(drive(files))).done).toEqual({ 'ja.pdf': 'press' });
    expect(store.get(`articles/${pressId}`)).toMatchObject({
      status: 'published', body: '', excerpt: "Une accroche d'essai écrite avec nos mots.",
      summary: "Premier paragraphe de synthèse d'essai.\n\nDeuxième paragraphe.",
    });
    expect(store.get('articleImports/e2')).toBeUndefined();
    expect([...store.keys()].filter(k => k.startsWith('articles/'))).toHaveLength(2);
    expect(pushed.filter(p => p.msg.title === 'Revue de presse · Jeune Afrique').map(p => p.uid).sort()).toEqual(['chris', 'pm']);

    // Synthèse corrigée dans le document : la fiche suit, sans nouvelle notification
    pushed.length = 0;
    files[2] = { ...files[2], modifiedTime: '2026-11-13T12:00:00Z', text: 'Synthèse corrigée.' };
    expect((await syncArticles(drive(files))).done).toEqual({ 'ja.pdf': 'press' });
    expect(store.get(`articles/${pressId}`)).toMatchObject({ status: 'published', summary: 'Synthèse corrigée.' });
    expect(pushed).toEqual([]);
    expect((await syncArticles(drive(files))).done).toEqual({});
  }, 60000);

  it('fichier modifié : même article mis à jour, pas de nouvelle notification', async () => {
    const files = [{ id: 'f1', name: 'mon-texte.docx', mimeType: DOCX, modifiedTime: '2026-11-13T09:00:00Z', fixture: 'ckl-article.docx' }];
    await syncArticles(drive(files));
    const id = store.get('articleImports/f1').articleId;
    pushed.length = 0;
    files[0].modifiedTime = '2026-11-13T11:00:00Z';
    await syncArticles(drive(files));
    expect(store.get('articleImports/f1').articleId).toBe(id);
    expect([...store.keys()].filter(k => k.startsWith('articles/'))).toHaveLength(1);
    expect(pushed).toEqual([]);
  }, 60000);

  it('source inconnue : brouillon et message à Christian seul ; format non lu : message à Christian', async () => {
    const r = await syncArticles(drive([
      { id: 'f1', name: 'notes.pdf', mimeType: PDF, modifiedTime: '2026-11-13T09:00:00Z', fixture: 'inconnu.pdf' },
      { id: 'f2', name: 'vieux.doc', mimeType: 'application/msword', modifiedTime: '2026-11-13T09:00:00Z' },
    ]));
    expect(r.done).toEqual({ 'notes.pdf': 'unknown', 'vieux.doc': 'format' });
    expect(store.get(`articles/${store.get('articleImports/f1').articleId}`).status).toBe('draft');
    expect(pushed.map(p => [p.uid, p.msg.title])).toEqual([['chris', 'Article à vérifier'], ['chris', 'Article non lu']]);
  }, 60000);

  it('essai (dry) : lit et classe sans rien écrire ni prévenir', async () => {
    const r = await syncArticles(drive([{ id: 'f2', name: 'ja.pdf', mimeType: PDF, modifiedTime: 'x', fixture: 'presse-ja.pdf' }]), new Date(), { dry: true });
    expect(r.done['ja.pdf']).toMatch(/^press · Jeune Afrique · /);
    expect([...store.keys()].some(k => k.startsWith('articles') || k.startsWith('articleImports'))).toBe(false);
    expect(pushed).toEqual([]);
  }, 60000);
});

describe('agent Articles : relecture et garde-fous', () => {
  const AI_NAME = "Afrique • Un titre d'essai assez long pour la revue de presse - 26_10_2026 - Africa Intelligence.pdf";
  // État laissé par l'ancien tri : un brouillon « à vérifier », jamais touché depuis
  const oldUnknown = (at = '2026-11-13T16:42:00.000Z', draft: object = {}) => {
    store.set('articleImports/f1', { name: AI_NAME, modifiedTime: 'm1', status: 'unknown', articleId: 'a1', at });
    store.set('articles/a1', { kind: 'own', status: 'draft', title: 'Afrique Un titre', body: 'le texte entier du journal', updatedAt: at, publishedAt: at, createdAt: at, ...draft });
  };
  const files = [{ id: 'f1', name: AI_NAME, mimeType: PDF, modifiedTime: 'm1', fixture: 'presse-titre.pdf' }];

  it('un brouillon « à vérifier » intact est relu : il devient une fiche, sans le texte, datée du jour de l’article', async () => {
    oldUnknown();
    const withEss: F[] = [...files, { id: 'e1', name: AI_NAME.replace(/\.pdf$/, " · L'essentiel"), mimeType: GDOC, modifiedTime: 'e', text: 'Une synthèse d’essai.' }];
    const r = await syncArticles(drive(withEss), new Date('2026-11-13T18:00:00Z'));
    expect(r.done).toEqual({ [AI_NAME]: 'press' });
    expect(store.get('articles/a1')).toMatchObject({
      kind: 'press', status: 'published', body: '', source: 'Africa Intelligence', sourceSection: 'Afrique',
      title: 'Un titre d’essai assez long pour la revue de presse', publishedAt: '2026-10-26T09:00:00.000Z', summary: 'Une synthèse d’essai.',
    });
    expect(store.get('articleImports/f1')).toMatchObject({ status: 'press', v: CLASSIFIER, articleId: 'a1', essentiel: 'e' });
    expect(pushed.filter(p => p.msg.title === 'Revue de presse · Africa Intelligence')).toHaveLength(2);
    // Une seule fois
    pushed.length = 0;
    expect((await syncArticles(drive(withEss))).done).toEqual({});
    expect(pushed).toEqual([]);
  }, 60000);

  it('fiche déjà en ligne avec une mauvaise date : « L’essentiel » arrive, la date du journal la remplace, sans nouvelle notification', async () => {
    store.set('articleImports/f1', { name: AI_NAME, modifiedTime: 'm1', status: 'press', articleId: 'a1', at: 't' });
    store.set('articles/a1', { kind: 'press', status: 'published', title: 'x', body: '', publishedAt: '2026-11-13T16:42:00.000Z', notifiedAt: 't' });
    const withEss: F[] = [...files, { id: 'e1', name: AI_NAME.replace(/\.pdf$/, " · L'essentiel"), mimeType: GDOC, modifiedTime: 'e', text: 'Synthèse.' }];
    expect((await syncArticles(drive(withEss))).done).toEqual({ [AI_NAME]: 'press' });
    expect(store.get('articles/a1')).toMatchObject({ status: 'published', summary: 'Synthèse.', publishedAt: '2026-10-26T09:00:00.000Z' });
    expect(pushed).toEqual([]);
  }, 60000);

  it('brouillon déjà retouché par Christian : on n’y touche pas', async () => {
    oldUnknown(undefined, { updatedAt: '2026-11-13T17:00:00.000Z', body: 'mon résumé' });
    expect((await syncArticles(drive(files))).done).toEqual({});
    expect(store.get('articles/a1')).toMatchObject({ kind: 'own', status: 'draft', body: 'mon résumé' });
    expect(store.get('articleImports/f1')).toMatchObject({ status: 'unknown', v: CLASSIFIER });
    expect(pushed).toEqual([]);
  }, 60000);

  it('relu sans plus de succès : reste en brouillon, sans nouveau message', async () => {
    store.set('articleImports/f9', { name: 'notes.pdf', modifiedTime: 'm1', status: 'unknown', articleId: 'a9', at: 't' });
    store.set('articles/a9', { kind: 'own', status: 'draft', title: 'Notes', body: 'x', updatedAt: 't' });
    const r = await syncArticles(drive([{ id: 'f9', name: 'notes.pdf', mimeType: PDF, modifiedTime: 'm1', fixture: 'inconnu.pdf' }]));
    expect(r.done).toEqual({ 'notes.pdf': 'unknown' });
    expect(store.get('articleImports/f9')).toMatchObject({ status: 'unknown', v: CLASSIFIER });
    expect(pushed).toEqual([]);
  }, 60000);

  it('journal entier (par son nom ou ses pages) : pas d’article, un mot à Christian seul', async () => {
    const r = await syncArticles(drive([
      { id: 'j1', name: "L'Équipe du Vendredi 13 Novembre 2026.pdf", mimeType: PDF, modifiedTime: 'm', fixture: 'presse-ja.pdf' },
      { id: 'j2', name: 'gros.pdf', mimeType: PDF, modifiedTime: 'm', fixture: 'long.pdf' },
    ]));
    expect(r.done).toEqual({ "L'Équipe du Vendredi 13 Novembre 2026.pdf": 'journal', 'gros.pdf': 'journal' });
    expect([...store.keys()].some(k => k.startsWith('articles/'))).toBe(false);
    expect(store.get('articleImports/j2')).toMatchObject({ status: 'journal', pages: 21 });
    expect(pushed.map(p => [p.uid, p.msg.title])).toEqual([['chris', 'Pas un article'], ['chris', 'Pas un article']]);
    expect(pushed[1].msg.body).toContain('21 pages');
  }, 60000);

  it('temps compté : on ne commence plus de fichier une fois le délai passé', async () => {
    const r = await syncArticles(drive(files), new Date(), { budgetMs: -1 });
    expect(r.done).toEqual({});
  }, 60000);
});

describe('agent Articles : le document « L’essentiel » peut donner la source et le titre', () => {
  it('lit les lignes d’en-tête (Accroche, Source, Titre, Date, Auteur, Lien), même séparées par des lignes vides', () => {
    expect(parseEssentiel("\ufeffAccroche : Une accroche.\r\n\r\nSource : Reuters\r\nTitre : Un titre d'essai\r\nDate : 12/11/2026\r\nAuteur : Awa Test\r\nLien : https://www.reuters.com/x\r\nRubrique : Monde, Éco\r\n\r\nPremier paragraphe.\r\n\r\nSecond.")).toEqual({
      zones: ['monde', 'eco'],
      teaser: 'Une accroche.', source: 'Reuters', title: "Un titre d'essai", date: '2026-11-12T09:00:00.000Z', author: 'Awa Test',
      link: 'https://www.reuters.com/x', alert: '', summary: 'Premier paragraphe.\n\nSecond.',
    });
    expect(parseEssentiel('Source : Reuters\nAlerte : Breaking News\nTexte.').alert).toBe('Breaking News');
    expect(parseEssentiel('Lien : javascript:alert(1)\nTexte.').link).toBe('');
  });

  it('capture d’écran sans texte : « Pas de texte lisible », puis fiche publiée depuis le document', async () => {
    const files: F[] = [{ id: 'img', name: 'Screenshot_20261114_112933_Chrome.PDF.pdf', mimeType: PDF, modifiedTime: 'm', fixture: 'image-seule.pdf' }];
    expect((await syncArticles(drive(files))).done).toEqual({ 'Screenshot_20261114_112933_Chrome.PDF.pdf': 'erreur' });
    expect(pushed.map(p => [p.uid, p.msg.title])).toEqual([['chris', 'Pas de texte lisible']]);
    pushed.length = 0;
    files.push({ id: 'e', name: "Screenshot_20261114_112933_Chrome.PDF · L'essentiel", mimeType: GDOC, modifiedTime: 'e1',
      text: "Accroche : Une accroche d'essai.\nSource : Reuters\nTitre : Un titre d'essai en anglais\nDate : 12/11/2026\nUne synthèse d'essai avec nos mots." });
    expect((await syncArticles(drive(files))).done).toEqual({ 'Screenshot_20261114_112933_Chrome.PDF.pdf': 'press' });
    const id = store.get('articleImports/img').articleId;
    expect(store.get(`articles/${id}`)).toMatchObject({
      kind: 'press', status: 'published', body: '', source: 'Reuters', sourceUrl: 'https://www.reuters.com',
      title: "Un titre d'essai en anglais", excerpt: "Une accroche d'essai.", summary: "Une synthèse d'essai avec nos mots.", publishedAt: '2026-11-12T09:00:00.000Z',
    });
    expect(pushed.filter(p => p.msg.title === 'Revue de presse · Reuters').map(p => p.uid).sort()).toEqual(['chris', 'pm']);
    pushed.length = 0;
    expect((await syncArticles(drive(files))).done).toEqual({});
  }, 60000);

  it('deux documents « L’essentiel » pour le même article : le plus récent compte', async () => {
    const files: F[] = [
      { id: 'u', name: 'article.pdf', mimeType: PDF, modifiedTime: 'm', fixture: 'inconnu.pdf' },
      { id: 'e2', name: "article · L'essentiel", mimeType: GDOC, modifiedTime: '2026-11-14T13:00:00Z', text: 'Source : Reuters\nTitre : Nouveau\nSynthèse récente.' },
      { id: 'e1', name: "article · L'essentiel", mimeType: GDOC, modifiedTime: '2026-11-14T11:00:00Z', text: 'Synthèse ancienne.' },
    ];
    expect((await syncArticles(drive(files))).done).toEqual({ 'article.pdf': 'press' });
    expect(store.get(`articles/${store.get('articleImports/u').articleId}`)).toMatchObject({ source: 'Reuters', title: 'Nouveau', summary: 'Synthèse récente.' });
  }, 60000);

  it('source introuvable dans le PDF : le document la donne, la fiche est publiée', async () => {
    const files: F[] = [
      { id: 'u', name: 'article.pdf', mimeType: PDF, modifiedTime: 'm', fixture: 'inconnu.pdf' },
      { id: 'e', name: "article · L'essentiel", mimeType: GDOC, modifiedTime: 'e1', text: 'Accroche : Accroche.\nSource : The Washington Post\nSynthèse.' },
    ];
    const asked: string[] = [];
    const deps = { ...drive(files), fetchPage: async (u: string) => { asked.push(u); return '<meta name="theme-color" content="#231f20">'; } };
    expect((await syncArticles(deps)).done).toEqual({ 'article.pdf': 'press' });
    expect(store.get(`articles/${store.get('articleImports/u').articleId}`)).toMatchObject({
      kind: 'press', status: 'published', body: '', source: 'The Washington Post', sourceUrl: 'https://www.washingtonpost.com', summary: 'Synthèse.',
      sourceColor: '#231F20', // nouveau journal : la couleur lue sur son site (27/11)
    });
    expect(asked).toEqual(['https://www.washingtonpost.com/']);
  }, 60000);

  it('fichier resté « à vérifier » : le document arrivé ensuite le publie, sans message en double', async () => {
    store.set('articleImports/u', { name: 'article.pdf', modifiedTime: 'm', status: 'unknown', articleId: 'a', at: 't', v: CLASSIFIER });
    store.set('articles/a', { kind: 'own', status: 'draft', title: 'x', body: 'texte entier', updatedAt: 't' });
    const files: F[] = [
      { id: 'u', name: 'article.pdf', mimeType: PDF, modifiedTime: 'm', fixture: 'inconnu.pdf' },
      { id: 'e', name: "article · L'essentiel", mimeType: GDOC, modifiedTime: 'e1', text: 'Accroche : Accroche.\nSource : Un site inconnu\nTitre : Un titre\nSynthèse.' },
    ];
    expect((await syncArticles(drive(files))).done).toEqual({ 'article.pdf': 'press' });
    expect(store.get('articles/a')).toMatchObject({ kind: 'press', status: 'published', body: '', source: 'Un site inconnu', sourceUrl: '', title: 'Un titre' });
    expect(pushed.filter(p => p.msg.title === 'Article à vérifier')).toEqual([]);
  }, 60000);
});

describe('agent Articles : le document des prononciations', () => {
  it('n’est pas pris pour un article', async () => {
    const f = { id: 'p', name: 'CKMoney · Prononciations', mimeType: GDOC, modifiedTime: 'm', text: 'Tshisekedi = Tchissékédi' };
    expect(isSettingsDoc(f as any)).toBe(true);
    expect((await syncArticles(drive([f]))).done).toEqual({});
    expect(store.get('articleImports/p')).toBeUndefined();
  });

  it('plus de 100 fichiers : un vieux fichier (> recentDays) est sauté sans lecture, un nouveau est lu (30/11)', async () => {
    const files: F[] = [
      { id: 'vieux', name: 'vieux.pdf', mimeType: PDF, modifiedTime: '2026-11-01T09:00:00Z', fixture: 'presse-ja.pdf' },
      { id: 'neuf', name: 'ja.pdf', mimeType: PDF, modifiedTime: '2026-11-30T08:00:00Z', fixture: 'presse-ja.pdf' },
    ];
    const r = await syncArticles(drive(files), new Date('2026-11-30T09:00:00Z'), { recentDays: 10 });
    expect(Object.keys(r.done)).toEqual(['ja.pdf']);
  });
});

describe('hors-série', () => {
  const NAME = 'Hors-série · Sujet inventé 3 mars';
  const text = "\ufeffTitre : Un dossier inventé\r\nÉtat : État des informations au 3 mars 2030\r\nNotification : Texte de la notification\r\nRubrique : Cameroun\r\n\r\nPremier **paragraphe** inventé.\r\n## Sources\r\n---\r\n- [Journal inventé](https://example.com/a)\r\n";
  it('publié au nom de CKMoney, notifié une fois, mis à jour à la même adresse sans nouvelle notification', async () => {
    const files: F[] = [{ id: 'h1', name: NAME, mimeType: GDOC, modifiedTime: '2030-03-03T09:00:00Z', text }];
    const r: any = await syncArticles(drive(files), new Date('2030-03-03T10:00:00Z'));
    expect(r.done).toEqual({ [NAME]: 'hors-serie' });
    const id = specialId(NAME);
    expect(id).toBe('sujet-invente-3-mars');
    expect(store.get(`articles/${id}`)).toMatchObject({ kind: 'own', special: 'hors-serie', authorName: 'CKMoney', status: 'published', title: 'Un dossier inventé', excerpt: 'Premier paragraphe inventé.', infoNote: 'État des informations au 3 mars 2030', zones: ['cameroun', 'afrique'], publishedAt: '2030-03-03T10:00:00.000Z' });
    expect(store.get(`articles/${id}`).body).toBe('Premier **paragraphe** inventé.\n\n## Sources\n\n- [Journal inventé](https://example.com/a)');
    expect(pushed.map(p => [p.uid, p.msg.title, p.msg.body, p.msg.url])).toEqual(['chris', 'pm'].map(u => [u, 'Hors-série', 'Texte de la notification', `/?article=${id}`]));
    pushed.length = 0;
    expect((await syncArticles(drive(files))).done).toEqual({});
    files[0] = { ...files[0], modifiedTime: '2030-03-05T09:00:00Z', text: text.replace('au 3 mars', 'au 5 mars') };
    await syncArticles(drive(files), new Date('2030-03-05T10:00:00Z'));
    expect(store.get(`articles/${id}`)).toMatchObject({ infoNote: 'État des informations au 5 mars 2030', publishedAt: '2030-03-03T10:00:00.000Z' });
    expect(pushed).toEqual([]);
  });
  it('sans titre ou en essai : rien n’est publié', async () => {
    const f: F = { id: 'h2', name: 'Hors-série · vide', mimeType: GDOC, modifiedTime: '2030-03-03T09:00:00Z', text: 'Un texte sans titre' };
    await syncArticles(drive([f]));
    await syncArticles(drive([{ ...f, text }]), new Date(), { dry: true });
    expect([...store.keys()].filter(k => k.startsWith('articles/'))).toEqual([]);
    expect(pushed).toEqual([]);
    expect(isSpecialDoc({ name: 'Mon hors-série', mimeType: GDOC } as any)).toBe(false);
  });
});
