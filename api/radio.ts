import { adminAuth, adminDb, isAdmin, pushToUser } from './_lib/admin.js';
import { fetchMeta } from './_lib/radioMeta.js';
import { radioPage } from './_lib/radioPage.js';
import { cleanReco, cleanComment, isReaction, RadioItem, RadioComment, RadioMember } from '../utils/radio.js';

// /api/radio — Radio CK : les podcasts et vidéos que Christian recommande. GET ?page=ID : page publique (/r/ID). Sinon comptes CKMoney seulement
// (pas les invités des jeux). La collection Firestore « radio » reste fermée : tout passe par ici.
//  list                          les recos, du plus récent au plus ancien, avec les réactions
//  get {id}                      une reco et ses commentaires
//  react {id, emoji|null}        une réaction par personne (on peut la changer ou l'enlever)
//  comment {id, text, parentId?, mentions?}  commenter ou répondre (30 par jour au plus) ; Christian, l'auteur du
//                                commentaire auquel on répond et les personnes identifiées (@prénom) sont prévenus
//  uncomment {id, commentId}     retirer son commentaire et ses réponses (Christian peut retirer n'importe lequel)
//  like {id, commentId}          aimer un commentaire (ou ne plus l'aimer) ; seul le nombre est montré
//  members                       prénoms des membres, pour les suggestions @ : Christian seulement
// Anonymat (choix de Christian, 29/11) : les amis voient « Membre 1, 2… » (numérotés par reco, dans l'ordre
// d'arrivée) ; seul Christian voit les prénoms. L'auteur de la reco apparaît sous son prénom.
//  preview {url} · save {item, notify} · delete {id}      Christian seulement

const col = () => adminDb.collection('radio');
const cleanId = (v: unknown) => String(v || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
const firstName = (s: unknown) => String(s || '').trim().split(/\s+/)[0].replace(/[<>]/g, '').slice(0, 30);
const MAX_PER_DAY = 30;
const MAX_MENTIONS = 5;

/** Nom affiché d'un commentaire : le prénom pour Christian (ou pour soi), « Membre n » pour les autres. */
const commentLabels = (docs: any[], recoAuthor: string) => {
  const order: string[] = [];
  docs.forEach(c => { const u = c.data().uid; if (u !== recoAuthor && !order.includes(u)) order.push(u); });
  return (uid: string) => uid === recoAuthor ? null : `Membre ${order.indexOf(uid) + 1}`;
};

const toItem = (id: string, d: any, uid: string, author: boolean): RadioItem => {
  const reactions: Record<string, number> = {};
  Object.values(d.reactions || {}).forEach((e: any) => { reactions[e] = (reactions[e] || 0) + 1; });
  return {
    id, url: d.url, platform: d.platform, kind: d.kind, embedUrl: d.embedUrl || '', title: d.title, show: d.show || '', thumbnail: d.thumbnail || '',
    comment: d.comment || '', publishedAt: d.publishedAt, updatedAt: d.updatedAt, by: d.authorName || '',
    reactions, myReaction: (d.reactions || {})[uid] || null, commentCount: d.commentCount || 0,
    ...(author ? { notified: !!d.notifiedAt } : {}),
  };
};

const pushAll = async (msg: { title: string; body: string; url: string; tag: string }, except: string) => {
  const uids = (await adminDb.collection('pushTokens').get()).docs.map((d: any) => d.id).filter((u: string) => u !== except);
  const sent = await Promise.all(uids.map((u: string) => pushToUser(u, msg).catch(() => 0)));
  return sent.filter((n: number) => n > 0).length;
};

export default async function handler(req: any, res: any) {
  // Page publique d'une reco (/r/ID, 29/11) : sans connexion, pour le partage par lien
  if (req.method === 'GET' && req.query?.page) {
    const id = String(req.query.page).slice(0, 80);
    const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host || 'ck-money.vercel.app'}`;
    const snap = /^[\w-]+$/.test(id) ? await col().doc(id).get().catch(() => null) : null;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(snap?.exists ? 200 : 404).send(radioPage(origin, id, snap?.exists ? snap.data() : null));
  }
  if (req.method !== 'POST') return res.status(405).end();
  let who: any;
  try { who = await adminAuth.verifyIdToken((req.headers.authorization || '').replace(/^Bearer /, '')); }
  catch { return res.status(401).json({ error: 'unauthorized' }); }
  if (who.firebase?.sign_in_provider === 'anonymous') return res.status(403).json({ error: 'forbidden' });
  const author = isAdmin(who.email, who.email_verified === true);

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const now = new Date().toISOString();

    if (body.action === 'list') {
      const snap = await col().orderBy('publishedAt', 'desc').limit(100).get();
      return res.status(200).json({ items: snap.docs.map((d: any) => toItem(d.id, d.data(), who.uid, author)), author });
    }

    if (body.action === 'members') {
      if (!author) return res.status(403).json({ error: 'not_author' }); // la liste des membres : Christian seulement (29/11)
      const snap = await adminDb.collection('profiles').get();
      const members: RadioMember[] = snap.docs.filter((p: any) => p.id !== who.uid)
        .map((p: any) => ({ uid: p.id, name: firstName(p.data().fullName) })).filter((m: RadioMember) => m.name)
        .sort((a: RadioMember, b: RadioMember) => a.name.localeCompare(b.name, 'fr'));
      return res.status(200).json({ members });
    }

    const id = cleanId(body.id);
    const ref = id ? col().doc(id) : null;

    if (body.action === 'get') {
      const d = ref ? (await ref.get()).data() : null;
      if (!d) return res.status(404).json({ error: 'introuvable' });
      const cs = await ref!.collection('comments').orderBy('at', 'asc').limit(300).get();
      const alias = commentLabels(cs.docs, d.authorUid);
      const comments: RadioComment[] = cs.docs.map((c: any) => {
        const x = c.data();
        const name = author || x.uid === who.uid ? x.name : alias(x.uid) || x.name;
        const likes: string[] = x.likes || [];
        return { id: c.id, name, text: x.text, at: x.at, mine: x.uid === who.uid, canDelete: x.uid === who.uid || author, likes: likes.length, liked: likes.includes(who.uid),
          ...(x.parentId ? { parentId: x.parentId } : {}), ...(author && x.mentions?.length ? { mentions: x.mentions } : {}) };
      });
      return res.status(200).json({ item: toItem(id, d, who.uid, author), comments });
    }

    if (body.action === 'react') {
      if (!ref) return res.status(400).json({ error: 'id' });
      const emoji = body.emoji === null ? null : isReaction(body.emoji) ? body.emoji : undefined;
      if (emoji === undefined) return res.status(400).json({ error: 'emoji' });
      const out = await adminDb.runTransaction(async (tx: any) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const reactions = { ...(snap.data().reactions || {}) };
        if (emoji) reactions[who.uid] = emoji; else delete reactions[who.uid];
        tx.update(ref, { reactions });
        return toItem(id, { ...snap.data(), reactions }, who.uid, author);
      });
      return out ? res.status(200).json({ item: out }) : res.status(404).json({ error: 'introuvable' });
    }

    if (body.action === 'comment') {
      const text = cleanComment(body.text);
      if (!ref || !text) return res.status(400).json({ error: 'texte' });
      const d = (await ref.get()).data();
      if (!d) return res.status(404).json({ error: 'introuvable' });
      // Garde-fou : 30 commentaires par jour et par compte
      const day = now.slice(0, 10);
      const lim = adminDb.collection('radioLimits').doc(who.uid);
      const ok = await adminDb.runTransaction(async (tx: any) => {
        const l = (await tx.get(lim)).data();
        const n = l?.day === day ? l.n || 0 : 0;
        if (n >= MAX_PER_DAY) return false;
        tx.set(lim, { day, n: n + 1 });
        return true;
      });
      if (!ok) return res.status(429).json({ error: 'trop' });
      const profile = (await adminDb.collection('profiles').doc(who.uid).get()).data();
      const name = firstName(profile?.fullName) || firstName(who.name) || 'Un proche';
      // Réponse : rattachée au commentaire de départ (un seul niveau de fil)
      let parent: any = null, parentId = '';
      if (body.parentId) {
        const p = await ref.collection('comments').doc(cleanId(body.parentId)).get();
        if (!p.exists) return res.status(404).json({ error: 'parent' });
        parentId = p.data().parentId || p.id;
        parent = parentId === p.id ? p.data() : (await ref.collection('comments').doc(parentId).get()).data();
        if (!parent) return res.status(404).json({ error: 'parent' });
      }
      // Identifications (29/11) : la liste des membres reste secrète (anonymat) ; on tape le @prénom exact et il
      // n'est reconnu que s'il désigne un seul membre. Rien ne montre à l'ami si le prénom a été reconnu :
      // tous les @mots s'affichent pareil et la réponse ne le dit pas. Christian choisit dans les suggestions.
      const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const typed = [...new Set([...text.matchAll(/@([\p{L}-]{2,30})/gu)].map(m => norm(m[1])))];
      const mentions: RadioMember[] = [];
      if (typed.length || (author && Array.isArray(body.mentions))) {
        const people = (await adminDb.collection('profiles').get()).docs.map((p: any) => ({ uid: p.id, name: firstName(p.data().fullName) })).filter((m: RadioMember) => m.name && m.uid !== who.uid);
        for (const t of typed) {
          const same = people.filter((m: RadioMember) => norm(m.name) === t);
          if (same.length === 1) mentions.push(same[0]);
        }
        if (author) for (const u of body.mentions.map(cleanId)) {
          const m = people.find((x: RadioMember) => x.uid === u);
          if (m && text.includes(`@${m.name}`) && !mentions.some(x => x.uid === u)) mentions.push(m);
        }
        mentions.splice(MAX_MENTIONS);
      }
      const cref = await ref.collection('comments').add({ uid: who.uid, name, text, at: now, ...(parentId ? { parentId } : {}), ...(mentions.length ? { mentions } : {}) });
      await adminDb.runTransaction(async (tx: any) => {
        const snap = await tx.get(ref);
        tx.update(ref, { commentCount: (snap.data()?.commentCount || 0) + 1 });
      });
      const told = new Set<string>([who.uid]);
      const tell = async (uid: string | undefined, title: string) => {
        if (!uid || told.has(uid)) return;
        told.add(uid);
        await pushToUser(uid, { title, body: `« ${text.slice(0, 120)} » · ${d.title}`.slice(0, 170), url: `/?radio=${id}`, tag: `radio-${id}-c` }).catch(() => 0);
      };
      await tell(d.authorUid, `${name} sur Radio CK`);                         // Christian voit les prénoms
      for (const m of mentions) await tell(m.uid, 'Quelqu’un t’a cité dans Radio CK');
      if (parent) await tell(parent.uid, 'Quelqu’un a répondu à ton commentaire');
      // Qui a été reconnu n'est dit qu'à Christian : un ami ne peut pas savoir si un prénom tapé est inscrit (29/11)
      const c: RadioComment = { id: cref.id, name, text, at: now, mine: true, canDelete: true, likes: 0, liked: false, ...(parentId ? { parentId } : {}), ...(author && mentions.length ? { mentions } : {}) };
      return res.status(200).json({ comment: c });
    }

    // « J'aime » sur un commentaire (30/11) : un par personne ; on ne montre que le nombre, jamais qui
    if (body.action === 'like') {
      const cid = cleanId(body.commentId);
      if (!ref || !cid) return res.status(400).json({ error: 'id' });
      const cref = ref.collection('comments').doc(cid);
      const out = await adminDb.runTransaction(async (tx: any) => {
        const snap = await tx.get(cref);
        if (!snap.exists) return null;
        const likes: string[] = snap.data().likes || [];
        const next = likes.includes(who.uid) ? likes.filter(u => u !== who.uid) : [...likes, who.uid];
        tx.update(cref, { likes: next });
        return { likes: next.length, liked: next.includes(who.uid) };
      });
      return out ? res.status(200).json(out) : res.status(404).json({ error: 'introuvable' });
    }

    if (body.action === 'uncomment') {
      const cid = cleanId(body.commentId);
      if (!ref || !cid) return res.status(400).json({ error: 'id' });
      const cref = ref.collection('comments').doc(cid);
      const c = (await cref.get()).data();
      if (!c || !(c.uid === who.uid || author)) return res.status(404).json({ error: 'introuvable' });
      // Un commentaire de départ part avec ses réponses
      const replies = c.parentId ? [] : (await ref.collection('comments').where('parentId', '==', cid).get()).docs;
      for (const r of replies) await r.ref.delete();
      await cref.delete();
      await adminDb.runTransaction(async (tx: any) => {
        const snap = await tx.get(ref);
        tx.update(ref, { commentCount: Math.max(0, (snap.data()?.commentCount || 0) - 1 - replies.length) });
      });
      return res.status(200).json({ ok: true });
    }

    // Écriture : Christian seulement
    if (!author) return res.status(403).json({ error: 'not_author' });

    if (body.action === 'preview') {
      const meta = await fetchMeta(String(body.url || ''));
      return meta ? res.status(200).json({ meta }) : res.status(400).json({ error: 'lien' });
    }

    if (body.action === 'save') {
      const e = cleanReco(body.item);
      if (!e) return res.status(400).json({ error: 'invalid' });
      const eid = cleanId(body.item?.id);
      const r = eid ? col().doc(eid) : col().doc();
      const prev = eid ? (await r.get()).data() : null;
      if (eid && !prev) return res.status(404).json({ error: 'introuvable' });
      // Pas de doublon : le même lien ne peut être recommandé qu'une fois (27/11)
      if (!eid && !(await col().where('url', '==', e.url).limit(1).get()).empty) return res.status(409).json({ error: 'deja' });
      const profile = (await adminDb.collection('profiles').doc(who.uid).get()).data();
      const notifyNow = !!body.notify && !prev?.notifiedAt;
      await r.set({
        ...e, authorUid: who.uid, authorName: firstName(profile?.fullName) || firstName(who.name), updatedAt: now,
        ...(prev ? {} : { publishedAt: now, reactions: {}, commentCount: 0 }), ...(notifyNow ? { notifiedAt: now } : {}),
      }, { merge: true });
      const notified = notifyNow
        ? await pushAll({ title: `Radio CK · ${e.kind === 'video' ? 'nouvelle vidéo' : e.kind === 'musique' ? 'nouveau son' : 'nouveau podcast'}`, body: [e.title, e.show].filter(Boolean).join(' · ').slice(0, 170), url: `/?radio=${r.id}`, tag: `radio-${r.id}` }, who.uid)
        : 0;
      return res.status(200).json({ id: r.id, notified });
    }

    if (body.action === 'delete') {
      if (!ref) return res.status(400).json({ error: 'id' });
      await adminDb.recursiveDelete(ref);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'action' });
  } catch (e: any) {
    console.error('radio', e?.message);
    return res.status(500).json({ error: 'erreur' });
  }
}
