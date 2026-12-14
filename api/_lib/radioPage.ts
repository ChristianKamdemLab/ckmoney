import { escapeHtml } from '../../utils/events.js';
import { frTypo } from '../../utils/articleText.js';
import { OPEN_APP_HINT } from './openAppHint.js';

// Page publique d'une reco Radio CK (/r/ID, 29/11) : ce qu'on partage par lien. Le titre, l'émission,
// l'image, « Pourquoi Christian le recommande » et le bouton vers la plateforme (Spotify, YouTube…).
// Les réactions et les commentaires des amis restent dans l'appli. Aperçu WhatsApp : titre, émission, image.

const PLATFORM: Record<string, string> = { spotify: 'Spotify', youtube: 'YouTube', apple: 'Apple Podcasts', deezer: 'Deezer' };

export const radioPage = (origin: string, id: string, d: any | null): string => {
  const e = escapeHtml;
  const ok = !!d && /^https:\/\//.test(String(d.url || ''));
  const title = ok ? frTypo(String(d.title || 'Une recommandation')) : 'Recommandation introuvable';
  const show = ok ? String(d.show || '') : '';
  const video = ok && d.kind === 'video';
  const by = ok ? String(d.authorName || 'Christian').split(' ')[0] : '';
  const desc = ok ? `${video ? 'Vidéo' : 'Podcast'}${show ? ` · ${show}` : ''} · recommandé par ${by} sur Radio CK` : "Cette recommandation n'est plus en ligne.";
  const img = ok && /^https:\/\//.test(String(d.thumbnail || '')) ? String(d.thumbnail) : `${origin}/og/evenement.png`;
  const where = ok ? PLATFORM[String(d.platform || '')] || 'la plateforme' : '';
  const paras = ok ? String(d.comment || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(t => `<p>${e(frTypo(t))}</p>`).join('') : '';
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · Radio CK</title>
<meta name="description" content="${e(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="CKMoney · Radio CK">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(`${origin}/r/${encodeURIComponent(id)}`)}">
<meta property="og:image" content="${e(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E1533">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap" rel="stylesheet">
<style>
  :root { --ink:#0E1533; --text:#22263A; --mute:#6E748C; --ochre:#F2A71B; --ochreText:#7A4A00; --bg:#F5F3EE; --cream:#FFF1D6; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:'Manrope', system-ui, sans-serif; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:640px; margin:0 auto; padding:max(env(safe-area-inset-top),20px) 24px 0; }
  .brand { display:flex; align-items:center; justify-content:space-between; padding:6px 0 18px; }
  .brand b { font-weight:800; letter-spacing:.06em; font-size:15px; }
  .brand b i { color:var(--ochre); font-style:normal; }
  .brand a { color:var(--ochreText); font-weight:700; font-size:14px; text-decoration:none; display:inline-flex; align-items:center; min-height:44px; padding:0 0 0 12px; }
  .cover { position:relative; border-radius:20px; overflow:hidden; aspect-ratio:16/9; background:var(--ink); }
  .cover .bg { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:blur(14px); transform:scale(1.2); opacity:.7; }
  .cover .fg { position:relative; display:block; height:100%; margin:0 auto; ${video ? 'width:100%; object-fit:cover;' : 'aspect-ratio:1/1; object-fit:cover;'} }
  .kicker { color:var(--ochreText); font-size:12.5px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; margin-top:20px; }
  h1 { font-size:${title.length > 70 ? 23 : 26}px; line-height:1.25; font-weight:800; margin:8px 0 0; }
  .show { color:var(--mute); font-size:15px; margin-top:8px; }
  .listen { display:flex; align-items:center; justify-content:center; gap:10px; height:54px; border-radius:16px; background:var(--ochre); color:var(--ink); font-weight:800; font-size:16.5px; text-decoration:none; margin-top:20px; }
  .why { background:var(--cream); border-radius:20px; padding:20px; margin:22px 0 26px; }
  .why .label { color:var(--ochreText); font-size:12px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; margin-bottom:10px; }
  .why p { margin:0 0 12px; font-size:16.5px; line-height:1.65; color:var(--text); }
  .why p:last-child { margin:0; }
  .cta { background:var(--ink); color:#fff; border-radius:18px; padding:22px 20px; margin-bottom:max(env(safe-area-inset-bottom),28px); }
  .cta h3 { margin:0; font-size:18px; line-height:1.3; font-weight:800; }
  .cta p { margin:8px 0 18px; color:rgba(255,255,255,.75); font-size:14.5px; line-height:1.55; }
  .btn { display:flex; align-items:center; justify-content:center; height:52px; border-radius:14px; background:var(--ochre); color:var(--ink); font-weight:800; font-size:16px; text-decoration:none; }
  .note { text-align:center; color:rgba(255,255,255,.6); font-size:12.5px; margin-top:10px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="brand"><b>CK<i>·</i>MONEY</b><a id="open-app" href="${ok ? e(`/?radio=${encodeURIComponent(id)}`) : '/'}">Ouvrir l'appli</a></div>
  ${ok ? `<div class="cover"><img class="bg" src="${e(img)}" alt="" aria-hidden="true"><img class="fg" src="${e(img)}" alt=""></div>` : ''}
  <div class="kicker">Radio CK${ok ? ` · ${video ? 'Vidéo' : 'Podcast'}` : ''}</div>
  <h1>${e(title)}</h1>
  ${show ? `<div class="show">${e(show)}</div>` : ''}
  ${ok ? `<a class="listen" href="${e(String(d.url))}" rel="noopener noreferrer">${video ? 'Regarder' : 'Écouter'} sur ${e(where)}</a>` : `<div class="show">${e(desc)}</div>`}
  ${paras ? `<div class="why"><div class="label">Pourquoi ${e(by)} le recommande</div>${paras}</div>` : '<div style="height:26px"></div>'}
  <div class="cta">
    <h3>D’autres recos t’attendent sur CKMoney</h3>
    <p>Radio CK, les articles CKLabs, la revue de presse, l’actu en 3 points, le mot du jour et les sorties entre amis.</p>
    <a class="btn" href="/">Rejoindre CKMoney</a>
    <div class="note">Gratuit · connexion avec Google ou un e-mail</div>
  </div>
</div>
${OPEN_APP_HINT('la reco t’attend dans Podcasts')}
</body>
</html>`;
};
