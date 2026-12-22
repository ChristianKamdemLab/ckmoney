import { escapeHtml } from '../../utils/events.js';
import { frTypo } from '../../utils/articleText.js';
import { KIND_LABEL, ratingLabel, trailerImage, youtubeId } from '../../utils/films.js';
import { OPEN_APP_HINT } from './openAppHint.js';

// Page publique d'un film ou d'une série (/f/ID, 22/12) : ce qu'on partage par lien. L'image, la note,
// l'avis de Christian et la bande-annonce. Les spoilers n'y sont jamais, pas même dans le code de la page.

/** L'image d'aperçu : l'affiche, sinon l'image de la bande-annonce. */
export const filmImage = (d: any, size: 'max' | 'hq' = 'hq'): string =>
  /^https:\/\//.test(String(d?.poster || '')) ? String(d.poster) : youtubeId(d?.trailer) ? trailerImage(youtubeId(d.trailer), size) : '';

export const filmPage = (origin: string, id: string, d: any | null, image = filmImage(d)): string => {
  const e = escapeHtml;
  const ok = !!d && !!d.title;
  const kind = d?.kind === 'film' ? 'film' as const : 'serie' as const;
  const name = ok ? frTypo([d.title, d.season].filter(Boolean).join(' · ')) : 'Avis introuvable';
  const rate = ok ? ratingLabel(Number(d.rating) || 0) : '';
  const title = ok ? `${name} : ${rate}` : name;
  const meta = ok ? [KIND_LABEL[kind], d.by, d.where].filter(Boolean).join(' · ') : '';
  const desc = ok ? String(d.teaser || '') || `${KIND_LABEL[kind]} · l'avis de Christian` : "Cet avis n'est plus en ligne.";
  const img = image || `${origin}/og/evenement.png`;
  const trailer = ok ? youtubeId(d.trailer) : '';
  const allSpoiler = ok && !!d.spoilers && !d.spoilerText; // ancien format : tout l'avis dévoile l'intrigue
  const paras = ok && !allSpoiler ? String(d.review || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(t => `<p>${e(frTypo(t))}</p>`).join('') : '';
  const more = ok && (allSpoiler || !!d.spoilerText);
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · CKMoney</title>
<meta name="description" content="${e(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="CKMoney · Films et séries">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(`${origin}/f/${encodeURIComponent(id)}`)}">
<meta property="og:image" content="${e(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E1533">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap" rel="stylesheet">
<style>
  :root { --ink:#0E1533; --text:#22263A; --mute:#6E748C; --ochre:#F2A71B; --ochreText:#7A4A00; --bg:#F5F3EE; --cream:#FFF1D6; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:'Manrope', system-ui, sans-serif; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:640px; margin:0 auto; padding:max(env(safe-area-inset-top),20px) 20px 0; }
  .brand { display:flex; align-items:center; justify-content:space-between; padding:6px 0 18px; }
  .brand b { font-weight:800; letter-spacing:.06em; font-size:15px; }
  .brand b i { color:var(--ochre); font-style:normal; }
  .brand a { color:var(--ochreText); font-weight:700; font-size:14px; text-decoration:none; display:inline-flex; align-items:center; min-height:44px; padding:0 0 0 12px; }
  .cover { position:relative; border-radius:20px; overflow:hidden; aspect-ratio:16/9; background:var(--ink); }
  .cover img { display:block; width:100%; height:100%; object-fit:cover; }
  .cover .rate { position:absolute; top:12px; right:12px; background:#FFC23D; color:var(--ink); border-radius:8px; padding:6px 12px; font-weight:800; font-size:22px; }
  .teaser { font-size:17px; line-height:1.55; font-weight:600; color:var(--text); margin:14px 0 0; }
  .kicker { color:var(--ochreText); font-size:12.5px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; margin-top:20px; }
  h1 { font-size:${title.length > 40 ? 23 : 28}px; line-height:1.25; font-weight:800; margin:8px 0 0; }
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
  <div class="brand"><b>CK<i>·</i>MONEY</b><a id="open-app" href="${ok ? e(`/?films=${encodeURIComponent(id)}`) : '/'}">Ouvrir l'appli</a></div>
  ${ok ? `<div class="cover">${image ? `<img src="${e(image)}" alt="">` : ''}<span class="rate">${e(rate)}</span></div>` : ''}
  <div class="kicker">${ok ? e(meta) : 'Films et séries'}</div>
  <h1>${e(name)}</h1>
  ${ok && d.teaser ? `<p class="teaser">${e(frTypo(String(d.teaser)))}</p>` : ok ? '' : `<div class="show">${e(desc)}</div>`}
  ${trailer ? `<a class="listen" href="https://www.youtube.com/watch?v=${trailer}" rel="noopener noreferrer">Voir la bande-annonce</a>` : ''}
  ${paras ? `<div class="why"><div class="label">L’avis de Christian</div>${paras}</div>` : '<div style="height:26px"></div>'}
  <div class="cta">
    <h3>${more ? 'La suite de l’avis, avec spoilers, est dans l’appli' : 'D’autres avis t’attendent sur CKMoney'}</h3>
    <p>Films et séries, Radio CK, les articles CKLabs, l’actu en 3 points, le mot du jour et les sorties entre amis.</p>
    <a class="btn" href="/">Rejoindre CKMoney</a>
    <div class="note">Gratuit · connexion avec Google ou un e-mail</div>
  </div>
</div>
${OPEN_APP_HINT('l’avis t’attend dans Films et séries')}
</body>
</html>`;
};
