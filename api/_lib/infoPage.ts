import { escapeHtml } from '../../utils/events.js';
import { frTypo } from '../../utils/articleText.js';
import { OPEN_APP_HINT } from './openAppHint.js';
import { InfoItem, SCOPE_LABEL, infoTitle } from '../../utils/infoDuJour.js';

// Page publique de « L'actu en 3 points » (/i/AAAA-MM-JJ, 03/12) : ce qu'on partage par lien. Les trois
// sujets (Cameroun, Afrique, Monde), écrits avec nos mots, et leurs sources. Aperçu WhatsApp : « L'actu en
// 3 points » et les trois titres. Remplace la page /d/ du décryptage audio (redirigée ici).

const COLOR: Record<string, string> = { cameroun: '#1FB5A6', afrique: '#FFC23D', monde: '#FF5C7A' };

const dateFr = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export const infoPage = (origin: string, date: string, items: InfoItem[] | null): string => {
  const e = escapeHtml;
  const ok = !!items && items.length > 0;
  const when = /^\d{4}-\d{2}-\d{2}$/.test(date) ? dateFr(date) : '';
  const name = infoTitle(ok ? items!.length : 3);
  const title = ok ? `${name} · ${when}` : name;
  const desc = ok ? items!.map(i => `${SCOPE_LABEL[i.scope]} : ${frTypo(i.title)}`).join(' · ') : "Cette actu n'est plus en ligne.";
  const topic = (it: InfoItem, n: number) => {
    const paras = it.summary.split(/\n+/).map(x => x.trim()).filter(Boolean).map(t => `<p>${e(frTypo(t))}</p>`).join('');
    const keep = it.keep || it.why;
    return `<section class="topic" style="--c:${COLOR[it.scope] || '#F2A71B'}">
    <div class="kick"><span class="num">${n}</span>${e(SCOPE_LABEL[it.scope])}</div>
    <h2>${e(frTypo(it.title))}</h2>
    ${it.brief ? `<p class="brief">${e(frTypo(it.brief))}</p>` : ''}
    ${paras}
    ${keep ? `<div class="keep"><b>À retenir</b><span>${e(frTypo(keep.charAt(0).toUpperCase() + keep.slice(1)))}</span></div>` : ''}
    ${it.sources.length ? `<div class="src"><b>Sources</b><div>${it.sources.map(s => /^https:\/\//.test(s.url) ? `<a href="${e(s.url)}" rel="noopener noreferrer">${e(s.name)} →</a>` : `<span>${e(s.name)}</span>`).join('')}</div></div>` : ''}
  </section>`;
  };
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · CKMoney</title>
<meta name="description" content="${e(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="CKMoney">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(`${origin}/i/${date}`)}">
<meta property="og:image" content="${e(`${origin}/og/evenement.png`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E1533">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&family=Newsreader:opsz,wght@6..72,400..600&display=swap" rel="stylesheet">
<style>
  :root { --ink:#0E1533; --text:#22263A; --mute:#6E748C; --ochre:#F2A71B; --ochreText:#7A4A00; --bg:#F5F3EE; --cream:#FFF1D6; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:'Manrope', system-ui, sans-serif; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:640px; margin:0 auto; padding:max(env(safe-area-inset-top),20px) 20px 0; }
  .brand { display:flex; align-items:center; justify-content:space-between; padding:6px 0 14px; }
  .brand b { font-weight:800; letter-spacing:.06em; font-size:15px; }
  .brand b i { color:var(--ochre); font-style:normal; }
  .brand a { color:var(--ochreText); font-weight:700; font-size:14px; text-decoration:none; display:inline-flex; align-items:center; min-height:44px; padding:0 0 0 12px; }
  .head { background:var(--ink); color:#fff; border-radius:20px; padding:20px; position:relative; overflow:hidden; }
  .head:after { content:''; position:absolute; width:110px; height:110px; border-radius:50%; background:var(--ochre); top:-62px; right:-36px; }
  .head .k { color:var(--ochre); font-size:12px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; }
  .head h1 { margin:6px 0 0; font-size:25px; line-height:1.2; font-weight:800; }
  .head .d { color:rgba(255,255,255,.7); font-size:14.5px; margin-top:4px; }
  .topic { background:#fff; border-radius:20px; padding:20px 20px 20px 26px; margin-top:14px; position:relative; overflow:hidden; }
  .topic:before { content:''; position:absolute; left:0; top:0; bottom:0; width:6px; background:var(--c); }
  .kick { display:flex; align-items:center; gap:8px; font-size:12px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; }
  .num { width:24px; height:24px; border-radius:50%; background:var(--c); display:inline-flex; align-items:center; justify-content:center; }
  h2 { font-family:'Newsreader', Georgia, serif; font-size:23px; line-height:1.2; font-weight:600; margin:10px 0 0; }
  .brief { font-weight:700; font-size:16px; line-height:1.5; margin:12px 0 0; }
  .topic p { font-family:'Newsreader', Georgia, serif; font-size:17px; line-height:1.65; color:var(--text); margin:12px 0 0; }
  .topic p.brief { font-family:inherit; color:var(--ink); }
  .keep { background:var(--cream); border-radius:12px; padding:12px 14px; margin-top:16px; }
  .keep b { display:block; color:var(--ochreText); font-size:12px; letter-spacing:.06em; text-transform:uppercase; }
  .keep span { display:block; font-size:15px; line-height:1.45; margin-top:4px; font-weight:600; }
  .src { margin-top:16px; }
  .src b { display:block; color:var(--mute); font-size:12.5px; font-weight:700; }
  .src div { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
  .src a, .src span { display:inline-flex; align-items:center; min-height:40px; padding:0 14px; border-radius:999px; background:#EEECE6; color:var(--ink); font-size:13.5px; font-weight:700; text-decoration:none; }
  .cta { background:var(--ink); color:#fff; border-radius:18px; padding:22px 20px; margin:22px 0 max(env(safe-area-inset-bottom),28px); }
  .cta h3 { margin:0; font-size:18px; line-height:1.3; font-weight:800; }
  .cta p { margin:8px 0 18px; color:rgba(255,255,255,.75); font-size:14.5px; line-height:1.55; }
  .btn { display:flex; align-items:center; justify-content:center; height:52px; border-radius:14px; background:var(--ochre); color:var(--ink); font-weight:800; font-size:16px; text-decoration:none; }
  .note { text-align:center; color:rgba(255,255,255,.6); font-size:12.5px; margin-top:10px; }
  .empty { color:var(--mute); font-size:15px; margin:18px 4px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="brand"><b>CK<i>·</i>MONEY</b><a id="open-app" href="/?info">Ouvrir l'appli</a></div>
  <div class="head"><div class="k">CKMoney · chaque matin</div><h1>${e(name)}</h1>${when ? `<div class="d">${e(when.charAt(0).toUpperCase() + when.slice(1))}</div>` : ''}</div>
  ${ok ? items!.map((it, i) => topic(it, i + 1)).join('') : `<p class="empty">${e(desc)}</p>`}
  <div class="cta">
    <h3>Chaque matin, l’actu en 3 points sur CKMoney</h3>
    <p>Cameroun, Afrique, Monde : trois sujets résumés avec nos mots, à partir d’au moins deux médias. Et aussi la revue de presse, les articles CKLabs, Radio CK et le mot du jour.</p>
    <a class="btn" href="/">Rejoindre CKMoney</a>
    <div class="note">Gratuit · connexion avec Google ou un e-mail</div>
  </div>
</div>
${OPEN_APP_HINT('l’actu en 3 points t’attend dans l’appli')}
</body>
</html>`;
};
