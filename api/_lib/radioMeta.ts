import { parseMedia, ogTags, showFromDescription, Platform } from '../../utils/radio.js';

// Titre, émission et image d'un lien de podcast ou de vidéo, lus chez la plateforme (oEmbed, sinon
// balises d'aperçu de la page). Aucune clé d'API. Seul l'auteur s'en sert (api/radio, action « preview »).

const OEMBED: Partial<Record<Platform, (u: string) => string>> = {
  youtube: u => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`,
  spotify: u => `https://open.spotify.com/oembed?url=${encodeURIComponent(u)}`,
  deezer: u => `https://api.deezer.com/oembed?format=json&url=${encodeURIComponent(u)}`,
};

/** Pas d'adresse privée ni de serveur local (le serveur ne va chercher que des pages publiques). */
export const publicHost = (u: string) => {
  try {
    const h = new URL(u).hostname.toLowerCase();
    return !(h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^[\d.]+$/.test(h) || h.includes(':') || h === 'metadata.google.internal');
  } catch { return false; }
};

/** Adresse IP privée, locale ou réservée (IPv4 ou IPv6) : jamais visitée par le serveur. */
export const privateIp = (ip: string): boolean => {
  const a = ip.toLowerCase().replace(/^\[|\]$/g, '');
  const v4 = a.startsWith('::ffff:') ? a.slice(7) : a;
  const m = v4.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    return x === 0 || x === 10 || x === 127 || x >= 224 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31)
      || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127) || (x === 192 && y === 0) || (x === 198 && (y === 18 || y === 19));
  }
  if (!a.includes(':')) return true;                     // ni IPv4 ni IPv6 : refusé
  return a === '::' || a === '::1' || /^f[cd]/.test(a) || /^fe[89ab]/.test(a) || /^ff/.test(a) || a.startsWith('64:ff9b:') || a.startsWith('2001:db8');
};

/** Lien qu'on peut visiter : https, nom public, et toutes ses adresses IP publiques (30/11 : un nom
 *  qui pointe vers une adresse interne ne passe plus). */
const safeTarget = async (u: string): Promise<boolean> => {
  if (!/^https:\/\//i.test(u) || !publicHost(u)) return false;
  try {
    const { lookup } = await import('node:dns/promises');
    const addrs = await lookup(new URL(u).hostname, { all: true });
    return addrs.length > 0 && addrs.every(x => !privateIp(x.address));
  } catch { return false; }
};

const MAX_HOPS = 3;

/** Lit une page publique. Les redirections sont suivies une par une (3 au plus), chaque étape
 *  revérifiée : une page ne peut plus renvoyer le serveur vers une adresse interne (audit du 30/11). */
export const get = async (url: string, accept: string) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    let current = url;
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      if (!(await safeTarget(current))) return null;
      const r = await fetch(current, { signal: ctrl.signal, redirect: 'manual', headers: { accept, 'accept-language': 'fr-FR,fr;q=0.9', 'user-agent': 'Mozilla/5.0 (compatible; CKMoney/1.0; +https://ck-money.vercel.app)' } });
      if (r.status >= 300 && r.status < 400) {
        const loc = r.headers.get('location');
        if (!loc) return null;
        current = new URL(loc, current).toString();
        continue;
      }
      if (!r.ok) return null;
      return (await r.text()).slice(0, 600_000);
    }
    return null;
  } catch { return null; } finally { clearTimeout(t); }
};

export const fetchMeta = async (raw: string) => {
  const media = parseMedia(raw);
  if (!media || !publicHost(media.url)) return null;
  let title = '', show = '', thumbnail = media.thumbnail || '';
  const o = OEMBED[media.platform];
  if (o) {
    const txt = await get(o(media.url), 'application/json');
    try {
      const j = txt ? JSON.parse(txt) : null;
      if (j) { title = j.title || ''; show = j.author_name || ''; thumbnail = j.thumbnail_url || thumbnail; }
    } catch { /* page ci-dessous */ }
  }
  if (!title || !show || !thumbnail) {
    const html = await get(media.url, 'text/html');
    if (html) {
      const og = ogTags(html);
      title ||= og.title;
      thumbnail ||= og.image;
      // Spotify, Apple : le nom de l'émission est dans la description de la page
      show ||= showFromDescription(og.description) || (og.site && !/spotify|apple|youtube|deezer/i.test(og.site) ? og.site : '');
    }
  }
  title = title.replace(/\s+[-|·]\s+(YouTube|Apple Podcasts|Spotify|Deezer)$/i, '').trim();
  return { ...media, title: title.slice(0, 200), show: show.slice(0, 120), thumbnail: /^https:\/\//i.test(thumbnail) ? thumbnail : media.thumbnail || '' };
};

/** Le visuel d'une page (og:image), en https : pour les sorties (affiche ou visuel de l'organisateur). */
export const pageImage = async (page: string): Promise<string> => {
  if (!/^https:\/\//i.test(page) || !publicHost(page)) return '';
  const html = await get(page, 'text/html');
  if (!html) return '';
  let img = ogTags(html).image;
  try { img = img ? new URL(img, page).toString() : ''; } catch { img = ''; }
  // Le logo générique d'un réseau social n'est pas la photo du lieu (Instagram renvoie son logo, 27/11)
  if (/static\.cdninstagram\.com|instagram\.com\/static|\/rsrc\.php|facebook\.com\/images|abs\.twimg\.com/i.test(img)) return '';
  return /^https:\/\//i.test(img) && img.length <= 600 ? img : '';
};
