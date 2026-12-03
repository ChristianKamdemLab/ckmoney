import { syncArticles } from './_lib/articleSync.js';
import { listFolder, downloadFile, AGENTS_FOLDER_ID, type DriveFile } from './_lib/drive.js';
import { purgeOld } from './_lib/retention.js';
import { syncInfo } from './_lib/infoSync.js';
import { syncAllowed } from './_lib/syncSecret.js';
import { adminDb } from './_lib/admin.js';
import { takeLock, summarize } from './_lib/syncGuard.js';

// /api/articles-sync : l'agent Articles (voir api/_lib/articleSync.ts). Appelé toutes les heures par
// GitHub Actions ; sans effet s'il n'y a rien de nouveau dans le dossier Drive.
export const config = { maxDuration: 60 };

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).end();
  // Déclenche des lectures Drive et des notifications : réservé au workflow GitHub
  if (!syncAllowed(req)) return res.status(401).json({ error: 'unauthorized' });
  // Route publique tant que le secret n'est pas configuré : un seul passage à la fois, et pas plus
  // d'un toutes les 45 s
  const lockRef = adminDb.collection('settings').doc('syncLock');
  if (!(await takeLock(lockRef, Date.now()).catch(() => false))) return res.status(200).json({ skipped: 'déjà en cours ou passé il y a moins de 45 s' });
  try {
    const dry = String(req.query?.dry || '') === '1';
    const files = await listFolder();
    // Textes de l'agent du matin (l'essentiel du jour) : dossier « CKMoney – Agents », plus l'ancien dossier
    // pendant la transition. Si le nouveau dossier n'est pas lisible (pas encore partagé), on continue sans.
    const agentFiles = await listFolder(AGENTS_FOLDER_ID).catch(() => [] as DriveFile[]);
    const agentDocs = [...agentFiles, ...files];
    // « L'info du jour » d'abord : rapide, et attendue le matin
    const info = dry ? {} : await syncInfo(agentDocs, downloadFile).catch(e => ({ erreur: String(e?.message || e).slice(0, 80) }));
    const out: any = await syncArticles({ list: async () => files, download: downloadFile }, new Date(), { dry, recentDays: 10 });
    out.info = info;
    // Le décryptage audio a été retiré le 03/12 (remplacé par « L'actu en 3 points ») ; purgeOld efface ce qu'il en reste
    if (!dry) {
      const old = await purgeOld().catch(e => ({ erreur: String(e?.message || e).slice(0, 60) }));
      if (Object.values(old).some(v => v)) out.effacés = old;
    }
    await lockRef.set({ until: Date.now() + 45_000 }, { merge: true }).catch(() => undefined);
    // Jamais de noms de fichiers ni de titres dans la réponse : seulement des comptes
    return res.status(200).json(summarize(out));
  } catch (e: any) {
    await lockRef.set({ until: Date.now() + 45_000 }, { merge: true }).catch(() => undefined);
    console.error('articles-sync', e?.message);
    return res.status(500).json({ error: String(e?.message || 'erreur').slice(0, 120) });
  }
}
