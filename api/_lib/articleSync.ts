import { parseRubrique } from '../../utils/rubrique.js';
import { adminAuth, adminDb, authorEmail, pushToUser } from './admin.js';
import { infoDate } from '../../utils/infoDuJour.js';
import { DriveFile } from './drive.js';
import { classify, readDocx, readPdf, readText, isIssueName, findDate, norm, MEDIA, Ingested, Hints } from './articleIngest.js';
import { PdfTooLong } from '../../utils/pdfLines.js';
import { excerptOf, readMinutes, parseBody, plainInline } from '../../utils/articleText.js';
import { knownBrand, themeColorIn } from '../../utils/pressBrand.js';

// Agent Articles : chaque fichier nouveau ou modifié du dossier Drive devient un article.
// Texte de Christian : publié tout de suite (son choix), notification « nouvel article » à tous les
// appareils (pas d'e-mail). Article d'un journal : la fiche attend son « L'essentiel » (synthèse avec nos
// mots), écrit dans un document à côté du PDF, nommé « <nom du PDF> · L'essentiel » ; elle est publiée,
// avec la notification, quand ce document existe, et mise à jour quand il change. Un fichier dont on ne
// sait pas dire d'où il vient reste en brouillon et Christian est prévenu.
// Suivi dans Firestore : articleImports/{id du fichier}.

const TYPES: Record<string, 'pdf' | 'docx' | 'gdoc' | 'txt'> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.google-apps.document': 'gdoc',
  'text/plain': 'txt',
};
const MAX_PER_RUN = 5;
/** Version du tri. Quand elle augmente, les fichiers restés « à vérifier » (ou illisibles) sont relus une
 *  fois, sauf si Christian a déjà touché au brouillon. */
export const CLASSIFIER = 2;
/** On ne commence plus de fichier après ce délai : la fonction a 60 s en tout. */
const TIME_BUDGET_MS = 35_000;
const MAX_BYTES = 20 * 1024 * 1024;

export interface SyncDeps {
  list: () => Promise<DriveFile[]>;
  download: (f: DriveFile) => Promise<{ data?: Uint8Array; text?: string }>;
  /** Page d'accueil d'un journal (pour sa couleur) ; par défaut, fetch avec 5 s au plus. */
  fetchPage?: (url: string) => Promise<string>;
}

const fetchPage = async (url: string) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'Mozilla/5.0 (CKMoney)', Accept: 'text/html' } });
  if (!r.ok) return '';
  return (await r.text()).slice(0, 400_000);
};

/** Couleur d'un journal absent de la liste (utils/pressBrand.ts) : la balise theme-color de son site. */
const colorCache = new Map<string, string>();
const sourceColorOf = async (source: string, sourceUrl: string | undefined, deps: SyncDeps): Promise<string> => {
  if (!source || knownBrand(source)) return '';
  if (process.env.VITEST && !deps.fetchPage) return ''; // jamais de réseau pendant les tests
  const m = MEDIA.find(x => norm(x.name) === norm(source));
  let host = m?.domains[0]?.split('/')[0] || '';
  if (!host && sourceUrl) { try { host = new URL(sourceUrl).hostname.replace(/^www\./, ''); } catch { /* rien */ } }
  if (!host || /(^|\.)google\./.test(host)) return '';
  if (colorCache.has(host)) return colorCache.get(host)!;
  const c = themeColorIn(await (deps.fetchPage || fetchPage)(`https://www.${host}/`).catch(() => '')) || '';
  colorCache.set(host, c);
  return c;
};

const author = async () => {
  const u = await adminAuth.getUserByEmail(authorEmail());
  const profile = (await adminDb.collection('profiles').doc(u.uid).get()).data();
  const name = String(profile?.fullName || u.displayName || 'Christian');
  return { uid: u.uid, name, first: name.split(/\s+/)[0] };
};

export const pushAll = async (msg: { title: string; body: string; url: string; tag: string }) => {
  const uids = (await adminDb.collection('pushTokens').get()).docs.map((d: any) => d.id);
  const sent = await Promise.all(uids.map((u: string) => pushToUser(u, msg).catch(() => 0)));
  return sent.filter((n: number) => n > 0).length;
};

/** « Nouvel article » : une seule fois par article. */
export const notifyNewArticle = async (id: string, a: { title: string; kind?: string; source?: string; authorFirst?: string; alert?: string }) => {
  const ref = adminDb.collection('articles').doc(id);
  const snap = await ref.get();
  if (snap.data()?.notifiedAt) return -1; // déjà envoyée
  await ref.set({ notifiedAt: new Date().toISOString() }, { merge: true });
  return pushAll({
    title: a.alert ? a.alert : a.kind === 'press' ? `Revue de presse · ${a.source}` : `Nouvel article${a.authorFirst ? ` de ${a.authorFirst}` : ''}`,
    body: a.alert && a.source ? `${a.source} · ${a.title}` : a.title, url: `/?article=${id}`, tag: `article-${id}`,
  });
};

const read = async (f: DriveFile, deps: SyncDeps): Promise<{ title: string; blocks: any[]; hints: Hints }> => {
  const type = TYPES[f.mimeType];
  const c = await deps.download(f);
  if (type === 'pdf') {
    const r = await readPdf(c.data!);
    return { title: r.title, blocks: r.blocks, hints: { fileName: f.name, docTitle: r.docTitle, links: r.links, created: r.created } };
  }
  const r = type === 'docx' ? await readDocx(c.data!) : readText(c.text ?? new TextDecoder().decode(c.data!));
  return { ...r, hints: { fileName: f.name } };
};

/** Un numéro entier de journal, ou un fichier démesuré : pas un article. */
const notAnArticle = (f: DriveFile) => isIssueName(f.name) || Number(f.size || 0) > MAX_BYTES;
/** Le document « CKMoney · Prononciations » du dossier : réglages de la voix, pas un article. */
/** Les textes du « Décryptage du jour » (et leurs anciennes versions) ne sont pas des articles. */
export const isDecryptageName = (name: string) => /^d[ée]cryptage\s*[·.\-–]/i.test(name.normalize('NFC').trim());
export const isSettingsDoc = (f: DriveFile) => /prononciations?\s*$/i.test(f.name.replace(/\.[a-z0-9]{2,5}$/i, ''));

// ---------- « L'essentiel » : un document à côté du PDF

export const ESSENTIEL = "L'essentiel";
const baseName = (n: string) => n.replace(/\.(pdf|docx?|txt)$/i, '').trim();
const ESSENTIEL_RE = /\s*[·•|_-]\s*L['’]essentiel\s*$/i;
const keyOf = (n: string) => baseName(n).replace(ESSENTIEL_RE, '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** « <nom du PDF> · L'essentiel » (Google Doc, Word ou texte). */
export const isEssentielDoc = (f: DriveFile) => !!TYPES[f.mimeType] && TYPES[f.mimeType] !== 'pdf' && ESSENTIEL_RE.test(baseName(f.name));
export const MAX_SUMMARY = 4000;

/** Le document : en tête, des lignes facultatives « Accroche : … », « Source : … » (le journal),
 *  « Titre : … », « Date : 12/11/2026 », « Auteur : … », « Lien : https://… » ; puis la synthèse, un
 *  paragraphe par ligne. La source et le titre permettent de publier la fiche même quand le PDF ne dit
 *  pas d'où il vient ou ne se lit pas (capture d'écran). */
export const parseEssentiel = (raw: string) => {
  const lines = raw.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const head: Record<string, string> = {};
  while (lines.length) {
    const m = lines[0].match(/^(accroche|source|journal|titre|date|auteur|lien|alerte|rubrique|rubriques)\s*:\s*(.*)$/i);
    if (!m) break;
    head[m[1].toLowerCase()] = m[2].replace(/[<>]/g, '').trim();
    lines.shift();
  }
  const link = /^https:\/\/[^\s"'<>]+$/.test(head.lien || '') ? head.lien : '';
  return {
    teaser: (head.accroche || '').slice(0, 200),
    source: (head.source || head.journal || '').slice(0, 80),
    title: (head.titre || '').slice(0, 200),
    date: head.date ? findDate(head.date.replace(/\./g, '/')) : undefined,
    author: (head.auteur || '').slice(0, 120),
    link,
    // « Alerte : Breaking News » : titre de la notification à la place de « Revue de presse · … »
    alert: (head.alerte || '').slice(0, 40),
    // « Rubrique : Cameroun, Éco » : la rubrique du fil Actu, choisie par l'agent (26/11)
    zones: parseRubrique(head.rubrique || head.rubriques || ''),
    summary: lines.join('\n\n').replace(/[<>]/g, '').slice(0, MAX_SUMMARY).trim(),
  };
};
type Essentiel = ReturnType<typeof parseEssentiel>;

/** La fiche décrite par le document « L'essentiel » seul (source et titre donnés). */
const pressFromEssentiel = (e: Essentiel, fallbackTitle = ''): Ingested | null => {
  const title = e.title || fallbackTitle;
  if (!e.source || !title || !e.summary) return null;
  const media = MEDIA.find(m => norm(m.name) === norm(e.source));
  return {
    kind: 'press', title, source: media?.name || e.source, excerpt: e.teaser,
    sourceUrl: e.link || (media ? `https://www.${media.domains[0].split('/')[0]}` : ''),
    author: e.author || undefined, publishedAt: e.date,
  };
};

const readEssentiel = async (f: DriveFile, deps: SyncDeps) => {
  const c = await deps.download(f);
  if (TYPES[f.mimeType] === 'docx') {
    const d = await readDocx(c.data!);
    return parseEssentiel([d.title, ...d.blocks.map(b => b.text)].join('\n'));
  }
  return parseEssentiel(c.text ?? new TextDecoder().decode(c.data!));
};

// ---------- « Hors-série · Sujet » (28/12) : un dossier de la rédaction, avec ses sources

export const isSpecialDoc = (f: DriveFile) => /^hors[- ]s[ée]rie\s*[·.–-]\s*\S/i.test(f.name.normalize('NFC').trim()) && ['gdoc', 'txt'].includes(TYPES[f.mimeType]);
/** Identifiant fixe, tiré du nom du document : le lien ne change pas quand le dossier est mis à jour. */
export const specialId = (name: string) => baseName(name).normalize('NFC').replace(/^hors[- ]s[ée]rie\s*[·.–-]\s*/i, '')
  .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
/** En tête : « Titre : », « Accroche : », « État : » (sous le titre), « Notification : », « Rubrique : » ; puis le texte. */
export const parseSpecial = (raw: string) => {
  const lines = raw.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()).filter(l => l && !/^-{3,}$/.test(l));
  const head: Record<string, string> = {};
  while (lines.length) {
    const m = lines[0].match(/^(titre|accroche|[ée]tat|notification|rubrique)\s*:\s*(.+)$/i);
    if (!m) break;
    head[m[1].toLowerCase().replace('é', 'e')] = m[2];
    lines.shift();
  }
  const body = lines.join('\n\n').trim();
  if (!head.titre || !body) return null;
  const plain = parseBody(body).map(b => (b.t === 'h' ? `## ${b.text}` : plainInline(b.text))).join('\n');
  return {
    title: head.titre.slice(0, 200), body, excerpt: (head.accroche || excerptOf(plain)).slice(0, 200), readMinutes: readMinutes(plain),
    infoNote: (head.etat || '').slice(0, 120), notification: (head.notification || head.titre).slice(0, 170), zones: parseRubrique(head.rubrique || ''),
  };
};

export const syncArticles = async (deps: SyncDeps, now = new Date(), opts: { dry?: boolean; budgetMs?: number; recentDays?: number } = {}) => {
  const iso = now.toISOString();
  const t0 = Date.now();
  const files = await deps.list();
  const imports = adminDb.collection('articleImports');
  const articles = adminDb.collection('articles');
  const done: Record<string, string> = {};
  const notifs: number[] = [];
  let me: Awaited<ReturnType<typeof author>> | null = null;
  let handled = 0;
  // Un document par article ; s'il y en a deux du même nom, le plus récent compte
  const essentiels = new Map<string, DriveFile>();
  for (const d of files.filter(isEssentielDoc)) {
    const cur = essentiels.get(keyOf(d.name));
    if (!cur || d.modifiedTime > cur.modifiedTime) essentiels.set(keyOf(d.name), d);
  }
  for (const f of files.filter(x => !isEssentielDoc(x) && !isSettingsDoc(x) && !infoDate(x.name) && !isDecryptageName(x.name))) {
    if (handled >= MAX_PER_RUN || Date.now() - t0 > (opts.budgetMs ?? TIME_BUDGET_MS)) break;
    // Fichier ni déposé ni modifié depuis recentDays jours : déjà lu (ou effacé au bout de 7 jours), pas de lecture inutile
    if (opts.recentDays && f.modifiedTime && Date.parse(f.modifiedTime) < now.getTime() - opts.recentDays * 86400_000) continue;
    const state = (await imports.doc(f.id).get()).data();
    if (isSpecialDoc(f)) {
      if (state?.modifiedTime === f.modifiedTime) continue;
      handled++;
      const c = await deps.download(f).catch(() => null);
      const sp = c && parseSpecial(c.text ?? new TextDecoder().decode(c.data!));
      done[f.name] = sp ? 'hors-serie' : 'erreur';
      if (!sp || opts.dry) continue; // incomplet : rien n'est publié, on relira au prochain passage
      me = me || await author();
      const { notification, zones, ...fields } = sp;
      const ref = articles.doc(specialId(f.name));
      const prev = (await ref.get()).data();
      await ref.set({
        ...fields, ...(zones?.length ? { zones } : {}), kind: 'own', special: 'hors-serie', authorUid: me.uid, authorName: 'CKMoney', importedFrom: f.id,
        status: 'published', source: '', sourceUrl: '', sourceSection: '', publishedAt: prev?.publishedAt || iso, updatedAt: iso, ...(prev ? {} : { createdAt: iso }),
      }, { merge: true });
      await imports.doc(f.id).set({ name: f.name, modifiedTime: f.modifiedTime, status: 'hors-serie', at: iso, v: CLASSIFIER, articleId: ref.id });
      const n = await notifyNewArticle(ref.id, { title: notification, alert: 'Hors-série' });
      if (n >= 0) notifs.push(n);
      continue;
    }
    // Fiche de presse effacée après 7 jours (api/_lib/retention.ts) : jamais réimportée
    if (state?.status === 'expired') continue;
    const ess = essentiels.get(keyOf(f.name));
    let notified = -1;
    // Déjà lu, dans cette version : rien à faire. Resté « à vérifier » ou illisible avec un tri plus
    // ancien : on le relit une fois, si le brouillon n'a pas été touché depuis. Fiche de presse dont
    // « L'essentiel » est arrivé ou a changé : on la reprend.
    const retry = !!state && state.modifiedTime === f.modifiedTime && ['unknown', 'erreur'].includes(state.status) && (state.v || 1) < CLASSIFIER;
    const essChanged = !!state && ['press', 'unknown', 'erreur'].includes(state.status) && (state.essentiel || '') !== (ess?.modifiedTime || '');
    if (state && state.modifiedTime === f.modifiedTime && !retry && !essChanged) continue;
    if ((retry || essChanged) && state!.status === 'unknown') {
      const draft = state!.articleId ? (await articles.doc(state!.articleId).get()).data() : undefined;
      if (!draft || draft.status !== 'draft' || draft.updatedAt !== state!.at) {
        if (!opts.dry) await imports.doc(f.id).set({ ...state, v: CLASSIFIER }, { merge: true });
        continue;
      }
    }
    handled++;
    if (opts.dry) {
      // Essai : on lit et on classe, sans rien publier ni prévenir
      try {
        if (!TYPES[f.mimeType]) { done[f.name] = 'format'; continue; }
        if (notAnArticle(f)) { done[f.name] = 'journal'; continue; }
        const e = ess ? await readEssentiel(ess, deps) : null;
        let r: Ingested;
        try {
          const { title, blocks, hints } = await read(f, deps);
          if (!title && !blocks.length) throw new Error('vide');
          r = classify(title || f.name, blocks, hints);
        } catch (err) {
          const fromDoc = !(err instanceof PdfTooLong) && e ? pressFromEssentiel(e) : null;
          if (!fromDoc) throw err;
          r = fromDoc;
        }
        if (r.kind === 'unknown' && e) r = pressFromEssentiel(e, r.title) || r;
        done[f.name] = `${r.kind} · ${r.kind === 'press' ? `${r.source} · ${e?.summary ? 'avec' : 'sans'} l'essentiel · ` : ''}${r.title.slice(0, 80)}`;
      } catch (e: any) { done[f.name] = e instanceof PdfTooLong ? 'journal' : `erreur ${String(e?.message || e).slice(0, 80)}`; }
      continue;
    }
    me = me || await author();
    const track = (status: string, extra: object = {}) =>
      imports.doc(f.id).set({ name: f.name, modifiedTime: f.modifiedTime, status, at: iso, v: CLASSIFIER, ...extra });
    const tooLong = async (pages?: number) => {
      await track('journal', pages ? { pages } : {});
      await pushToUser(me!.uid, {
        title: 'Pas un article',
        body: `« ${f.name} »${pages ? ` fait ${pages} pages` : ''} : on dirait un journal entier. Dépose plutôt l'article seul, enregistré en PDF depuis sa page.`,
        url: '/', tag: `import-${f.id}`,
      }).catch(() => 0);
      done[f.name] = 'journal';
    };
    if (!TYPES[f.mimeType]) {
      await track('format');
      await pushToUser(me.uid, { title: 'Article non lu', body: `« ${f.name} » : enregistre-le en PDF ou en Word (.docx).`, url: '/', tag: `import-${f.id}` }).catch(() => 0);
      done[f.name] = 'format';
      continue;
    }
    if (notAnArticle(f)) { await tooLong(); continue; }
    try {
      const e = ess ? await readEssentiel(ess, deps) : null;
      let r: Ingested;
      try {
        const { title, blocks, hints } = await read(f, deps);
        if (!title && !blocks.length) throw new Error('vide');
        r = classify(title || f.name.replace(/\.[a-z0-9]+$/i, ''), blocks, hints);
      } catch (err) {
        // Illisible (capture d'écran sans texte…) : la fiche peut venir du document seul
        const fromDoc = !(err instanceof PdfTooLong) && e ? pressFromEssentiel(e) : null;
        if (!fromDoc) throw err;
        r = fromDoc;
      }
      if (r.kind === 'unknown' && e) r = pressFromEssentiel(e, r.title) || r;
      else if (r.kind === 'press' && e) {
        r = { ...r, title: e.title || r.title, publishedAt: e.date || r.publishedAt, // la date écrite dans « L'essentiel » l'emporte sur celle devinée dans le PDF
           author: r.author || e.author || undefined, sourceUrl: e.link || r.sourceUrl };
      }
      const ref = state?.articleId ? articles.doc(state.articleId) : articles.doc();
      const prev = (await ref.get()).data();
      // La date d'un article déjà en ligne ne bouge pas ; celle d'un brouillon, si
      const kept = prev?.status === 'published' ? prev.publishedAt : undefined;
      const base = {
        authorUid: me.uid, authorName: me.name, updatedAt: iso, importedFrom: f.id, ...(prev ? {} : { createdAt: iso }),
      };
      let live = r.kind === 'own';
      if (r.kind === 'press') {
        // Publiée seulement avec « L'essentiel » (ou si elle l'était déjà) ; jamais le texte du journal
        live = !!e?.summary || (prev?.kind === 'press' && prev?.status === 'published');
        await ref.set({
          ...base, kind: 'press', title: r.title, body: '', excerpt: e?.teaser || r.excerpt, readMinutes: 1, status: live ? 'published' : 'draft',
          ...(e?.summary ? { summary: e.summary } : {}),
          ...(e?.zones?.length ? { zones: e.zones } : {}),
          // La date d'une fiche est celle du journal quand on la connaît (elle ne change pas d'une lecture à l'autre)
          source: r.source, sourceUrl: r.sourceUrl, sourceSection: r.section || '', sourceAuthor: r.author || '', publishedAt: r.publishedAt || kept || iso,
        }, { merge: true });
        // Couleur du journal pour l'étiquette des cartes, cherchée une fois (27/11)
        if (prev?.sourceColor === undefined && !opts.dry) {
          await ref.set({ sourceColor: await sourceColorOf(r.source || '', r.sourceUrl, deps).catch(() => '') }, { merge: true });
        }
      } else {
        await ref.set({
          ...base, kind: 'own', title: r.title, body: r.body, excerpt: excerptOf(r.body), readMinutes: readMinutes(r.body),
          status: r.kind === 'own' ? 'published' : 'draft', source: '', sourceUrl: '', sourceSection: '',
          publishedAt: kept || (r.kind === 'own' ? r.publishedAt : undefined) || iso,
        }, { merge: true });
      }
      await track(r.kind, { articleId: ref.id, essentiel: ess?.modifiedTime || '' });
      if (r.kind === 'unknown') {
        // Relu sans plus de succès : Christian a déjà été prévenu la première fois
        if (!retry && !essChanged) await pushToUser(me.uid, { title: 'Article à vérifier', body: `« ${r.title} » : je n'ai pas reconnu sa source. Il t'attend en brouillon.`, url: `/?article=${ref.id}`, tag: `import-${f.id}` }).catch(() => 0);
      } else if (live) {
        notified = await notifyNewArticle(ref.id, { title: r.title, kind: r.kind, source: r.kind === 'press' ? r.source : undefined, authorFirst: me.first, alert: r.kind === 'press' ? e?.alert || undefined : undefined });
      } else if (r.kind === 'press' && state?.status !== 'press') {
        // Fiche reconnue, en attente de sa synthèse : Christian seul est prévenu, une fois
        await pushToUser(me.uid, { title: `Fiche à compléter · ${r.source}`, body: `« ${r.title} » attend son « L'essentiel » avant d'être publiée.`, url: `/?article=${ref.id}`, tag: `import-${f.id}` }).catch(() => 0);
      }
      done[f.name] = r.kind === 'press' ? (live ? 'press' : "press · en attente de l'essentiel") : r.kind;
      // Le nombre de personnes prévenues figure dans le compte rendu (27/11 : notifications non reçues)
      if (notified >= 0) notifs.push(notified);
    } catch (e: any) {
      if (e instanceof PdfTooLong) { await tooLong(e.pages); continue; }
      await track('erreur', { error: String(e?.message || e).slice(0, 200), essentiel: ess?.modifiedTime || '', ...(state?.articleId ? { articleId: state.articleId } : {}) });
      const empty = String(e?.message || '') === 'vide';
      if (!retry && !essChanged) await pushToUser(me.uid, empty
        ? { title: 'Pas de texte lisible', body: `« ${f.name} » est une image (capture d'écran ?). La fiche sera publiée avec son « L'essentiel ».`, url: '/', tag: `import-${f.id}` }
        : { title: 'Article non lu', body: `« ${f.name} » n'a pas pu être lu. Essaie de l'enregistrer à nouveau en PDF.`, url: '/', tag: `import-${f.id}` }).catch(() => 0);
      done[f.name] = 'erreur';
    }
  }
  return { files: files.length, done, ...(notifs.length ? { notifs } : {}) };
};
