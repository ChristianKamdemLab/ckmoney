import { adminDb } from './admin.js';
import { pushAll } from './articleSync.js';
import type { DriveFile } from './drive.js';
import { infoDate, parseInfo } from '../../utils/infoDuJour.js';

// Publie « L'info du jour » à partir des documents « Info du jour · AAAA-MM-JJ » du dossier Drive.
// Relu seulement quand le document a changé ; les 3 plus récents au plus. L'essentiel du jour (03/12) :
// une notification à tous, une seule fois, quand celui du jour est publié (« L'actu en 3 points »).

export const isInfoDoc = (f: DriveFile) => !!infoDate(f.name) && f.mimeType !== 'application/pdf';

const parisToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export const syncInfo = async (files: DriveFile[], download: (f: DriveFile) => Promise<{ data?: Uint8Array; text?: string }>, today = parisToday()) => {
  const docs = files.filter(isInfoDoc).sort((a, b) => infoDate(b.name)!.localeCompare(infoDate(a.name)!) || b.modifiedTime.localeCompare(a.modifiedTime));
  const seen = new Set<string>();
  const out: Record<string, number> = {};
  for (const f of docs) {
    const date = infoDate(f.name)!;
    if (seen.has(date) || seen.size >= 3) continue;
    seen.add(date);
    const ref = adminDb.collection('daily').doc(date);
    const prev = (await ref.get()).data();
    if (prev?.docModified === f.modifiedTime) continue;
    const c = await download(f);
    const items = parseInfo(c.text ?? new TextDecoder().decode(c.data!));
    await ref.set({ date, items, docModified: f.modifiedTime, updatedAt: new Date().toISOString(), ...(prev?.notifiedAt ? { notifiedAt: prev.notifiedAt } : {}) });
    out[date] = items.length;
    if (date === today && items.length && !prev?.notifiedAt) {
      const first = items[0];
      await ref.set({ notifiedAt: new Date().toISOString() }, { merge: true });
      out[`${date} notifiés`] = await pushAll({ title: 'L’actu en 3 points est là', body: first.brief || first.title, url: '/?info', tag: `info-${date}` }).catch(() => 0);
    }
  }
  return out;
};
