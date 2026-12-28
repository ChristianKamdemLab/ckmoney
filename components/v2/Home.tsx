import { BrandTag, ZoneTag, ZONE_COLOR, ownLabel } from './pressLook';
import { guessZones } from '../../utils/rubrique';
import React, { useEffect, useMemo, useState } from 'react';
import { Article, Loan, Notification, Profile, User } from '../../types';
import { C, Icon, IconName, Avatar, Card, Screen, TopBar, Button, Note, firstName, dateFr, MainTab } from './ui';
import PushCard from './PushCard';
import FiscalPanel from '../FiscalPanel';
import { InstallCard, InstallButton } from './Install';
import { InviteCard, MotTile } from './Discover';
import VendrediShow from './VendrediShow';
import TableTop, { TableGuard } from './TableTop';
import { TableBand, Paper, PaperRoll, Plates, PlayingCard, Photo, CLOTH, PAPER, SHADOW, NIGHT_SHADOW } from './tableLook';
import { MotState, radioLine, isShowNight, isBirthday, friendsComing } from '../../utils/table';
import { slateFor } from '../../utils/ardoise';
import { Ardoise } from './Ardoise';
import type { Show } from '../../utils/vendrediShow';
import { listRadio } from '../../services/radioService';
import { RadioItem } from '../../utils/radio';
import { seenAt, isNewSince } from '../../utils/seen';
import { listArticles } from '../../services/articleService';
import { listInfo } from '../../services/infoService';
import { listFilms } from '../../services/filmService';
import { listPlaces } from '../../services/vendrediService';
import { Place, isFestive, showDate, showWhen } from '../../utils/vendredi';
import { listEvents } from '../../services/eventService';
import { getUserNotifications, markNotificationAsRead } from '../../services/notificationService';
import { AppEvent, sortUpcoming, isLive, dayBlock } from '../../utils/events';
import { Film, trailerImage, KIND_LABEL as FILM_KIND } from '../../utils/films';
import { InfoDay, InfoItem, InfoScope, infoTitle } from '../../utils/infoDuJour';
import { frTypo } from '../../utils/articleText';
import type { Zone as RZone } from '../../utils/rubrique';
import { dayNumber, puzzleFor, isOver, isWon, MAX_TRIES } from '../../games/mot';
import { computeSituation } from '../../utils/schedule';
import { LEGAL_INTEREST_RATE } from '../../config/legal';

// Nouvelle interface (26/11, maquette validée par Christian) : Accueil, Actu, Entre amis, l'activité
// (la cloche) et le profil d'un proche qui ne prête pas. Les onglets Prêts et le profil du prêteur
// restent dans LenderTabs et FriendFlows.

export interface Nav {
  onTab: (t: MainTab) => void;
  onActivity: () => void;
  onArticles: (id?: string) => void;
  onInfo: (scope?: InfoScope) => void;
  onEvents: (id?: string) => void;
  onMot: () => void; onJambo: () => void; onBac: () => void; onWiseman: () => void;
  onRadio: () => void; onVendredi: () => void; onAdresses: (id?: string) => void; onFilms: (id?: string) => void;
}

const parisDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
const yesterday = () => parisDay(new Date(Date.now() - 86_400_000));

/** « Aujourd'hui », « Hier », sinon « lundi 23 ». */
const dayLabel = (iso: string) => {
  const d = iso.slice(0, 10);
  if (d === parisDay()) return "Aujourd'hui";
  if (d === yesterday()) return 'Hier';
  return dateFr(d, { weekday: 'long', day: 'numeric' });
};

const useLoad = <T,>(f: () => Promise<T>, init: T): T => useCached(f, init)[0];

/** Chargement avec la dernière version gardée sur le téléphone (27/11) : l'écran s'affiche tout de suite
 *  à sa taille finale, puis se met à jour ; plus de « saut » quand les données arrivent. */
const useCached = <T,>(f: () => Promise<T>, init: T, key?: string, slim?: (v: T) => T): [T, boolean] => {
  const [v, setV] = useState<T>(() => { if (!key) return init; try { const c = localStorage.getItem(`ck_c_${key}`); return c ? JSON.parse(c) : init; } catch { return init; } });
  const [ready, setReady] = useState(() => { try { return !!key && localStorage.getItem(`ck_c_${key}`) !== null; } catch { return false; } });
  useEffect(() => {
    let on = true;
    f().then(x => {
      if (!on) return;
      setV(x); setReady(true);
      if (key) try { localStorage.setItem(`ck_c_${key}`, JSON.stringify(slim ? slim(x) : x)); } catch { /* stockage plein ou indisponible */ }
    }).catch(() => on && setReady(true));
    return () => { on = false; };
  }, []);
  return [v, ready];
};
const slimArticles = (l: Article[]) => l.filter(a => a.status === 'published').map(a => ({ id: a.id, kind: a.kind, special: a.special, status: a.status, title: a.title, readMinutes: a.readMinutes, publishedAt: a.publishedAt, updatedAt: a.updatedAt, source: a.source, excerpt: '', body: '', summary: '' } as any));

const useUnread = (uid: string) => {
  const [n, setN] = useState(0);
  useEffect(() => { let on = true; getUserNotifications(uid).then(l => on && setN(l.filter(x => !x.read).length)).catch(() => undefined); return () => { on = false; }; }, [uid]);
  return n;
};

const Section: React.FC<{ title: string; action?: string; onAction?: () => void }> = ({ title, action, onAction }) => (
  <div className="px-5 pt-7 pb-3 flex items-center justify-between">
    <h2 className="text-[18px] font-extrabold">{title}</h2>
    {/* Zone tactile de 44 px (revue UX 07/12), sans changer la hauteur de la ligne */}
    {action && onAction && <button onClick={onAction} className="text-[14px] font-bold min-h-[44px] -my-3 pl-3 -mr-1 pr-1 flex items-center" style={{ color: C.ochreText }}>{action}</button>}
  </div>
);

const Rail: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => (
  <div data-rail className={`flex overflow-x-auto px-5 ${wide ? 'gap-4 pt-1 pb-3' : 'gap-3 pb-1'}`} style={{ scrollbarWidth: 'none' }}>{children}</div>
);

const motState = (): MotState => {
  const n = dayNumber(), p = puzzleFor(n);
  let g: string[] = [];
  try { g = (JSON.parse(localStorage.getItem('ck_mot') || '{}').h || {})[n] || []; } catch { /* stockage indisponible */ }
  return isOver(g, p.word) ? (isWon(g, p.word) ? 'trouve' : 'rate') : g.length ? 'encours' : 'neuf';
};

const motLine = () => {
  const n = dayNumber(), p = puzzleFor(n);
  let h: Record<string, string[]> = {};
  try { h = JSON.parse(localStorage.getItem('ck_mot') || '{}').h || {}; } catch { /* stockage indisponible */ }
  const g = h[n] || [];
  if (isOver(g, p.word)) return isWon(g, p.word) ? `Trouvé en ${g.length}/${MAX_TRIES}` : 'Raté, à demain';
  return g.length ? `${g.length}/${MAX_TRIES} essais · à finir` : 'À toi de jouer';
};

/** Ce qui demande une action dans les prêts : une ligne en haut de l'accueil. */
const loanAlert = (loans: Loan[], uid: string, isLender: boolean, onSlate?: 'declared' | 'owe' | 'owed'): string | null => {
  const mineL = loans.filter(l => l.lenderUid === uid);
  const toHandle = mineL.filter(l => l.status === 'requested' || l.status === 'delay_requested' || (l.payments || []).some(p => p.status === 'declared')).length - (onSlate === 'declared' ? 1 : 0); // déjà sur l'ardoise
  const late = mineL.filter(l => ['active', 'delay_requested'].includes(l.status) && computeSituation(l, LEGAL_INTEREST_RATE).isOverdue).length;
  const parts: string[] = [];
  if (isLender && toHandle) parts.push(`${toHandle} à traiter`);
  if (isLender && late && onSlate !== 'owed') parts.push(`${late} en retard`);
  const borrowed = loans.filter(l => l.borrowerUid === uid && ['active', 'delay_requested', 'pending_borrower'].includes(l.status));
  if (borrowed.some(l => l.status === 'pending_borrower')) parts.push('un contrat à signer');
  const dueSoon = borrowed.map(l => computeSituation(l, LEGAL_INTEREST_RATE)).find(s => s.isOverdue || (s.nextInstallment && s.nextInstallment.dueDate <= parisDay(new Date(Date.now() + 2 * 86_400_000))));
  if (dueSoon && onSlate !== 'owe') parts.push(dueSoon.isOverdue ? 'un remboursement en retard' : 'un remboursement à faire bientôt');
  return parts.length ? parts.join(' · ') : null;
};

// ───────────────────────── Sur la table ─────────────────────────

/** Un article découpé dans le journal (même contenu que la carte classique) ; les textes CKLabs sur papier nuit. */
const Clipping: React.FC<{ a: Article; tilt: number; onClick: () => void }> = ({ a, tilt, onClick }) => {
  const press = a.kind === 'press';
  const label = 'text-[12px] font-extrabold tracking-[.06em] uppercase truncate';
  return (
    <button onClick={onClick} className="shrink-0 w-[252px] self-start text-left">
      <span data-paper={a.id} className="ck-obj block" style={{ transform: `rotate(${tilt}deg)`, filter: `drop-shadow(6px 7px 0 ${SHADOW})` }}>
        <span className="flex flex-col h-[152px] px-4 pt-4 pb-5" style={{ background: press ? PAPER : C.night, color: press ? C.ink : C.nightText, clipPath: 'polygon(0 0, 100% 0, 100% 96%, 92% 100%, 84% 96%, 76% 100%, 68% 96%, 60% 100%, 52% 96%, 44% 100%, 36% 96%, 28% 100%, 20% 96%, 12% 100%, 4% 96%, 0 99%)' }}>
          {press ? <span className="flex items-center gap-2 min-w-0"><BrandTag a={a} /><ZoneTag a={a} /></span> : <span className={label} style={{ color: C.mango }}>{ownLabel(a)}</span>}
          <span className="mt-2 text-[15px] font-extrabold leading-[1.3] line-clamp-4">{frTypo(a.title)}</span>
        </span>
      </span>
      <span className="text-[12.5px] leading-[1.35] mt-3.5 line-clamp-2" style={{ color: C.mute }}>{a.excerpt ? frTypo(a.excerpt) : press ? 'Revue de presse' : `${a.readMinutes} min de lecture`}</span>
    </button>
  );
};

const Games: React.FC<{ nav: Nav; small?: boolean }> = ({ nav, small }) => <>
  <PlayingCard small={small} letter="J" label="Jambo" sub="Fap Fap, seul ou à plusieurs" color={C.ink} tilt={small ? 1.5 : -2} onClick={nav.onJambo} />
  <PlayingCard small={small} letter="B" label="Petit bac" sub="Sans feuille ni stylo" color={C.green} tilt={small ? -1 : 1.5} onClick={nav.onBac} />
  <PlayingCard small={small} letter="W" label="Le Wiseman" sub="Trouve l'intrus" color={C.red} tilt={small ? 2 : -1} onClick={nav.onWiseman} />
</>;

// ───────────────────────── Accueil ─────────────────────────

/** Le haut de l'accueil en « table » (21/12) : charge les recos en plus, seulement quand elle est affichée. */
const Table: React.FC<{ name: string; avatar: string; unread: number; day?: InfoDay; ready: boolean; alert: string | null; nav: Nav; night: boolean; birthday: boolean; coming: number; when: string; snow?: boolean; slate?: React.ReactNode; friday?: React.ReactNode }> = ({ name, avatar, unread, day, ready, alert, nav, ...rest }) => {
  const [radio] = useCached(() => listRadio().then(r => r.items), [] as RadioItem[], 'radio', l => l.slice(0, 10));
  const fresh = radio.filter(r => isNewSince(r.publishedAt, seenAt('radio'))).length;
  const date = day?.date || parisDay();
  return (
    <TableTop {...rest} name={name} avatar={<Avatar name={avatar} size={44} />} unread={unread} day={day} ready={ready} alert={alert}
      dateLabel={`${day && day.date !== parisDay() ? "L'édition d'hier, " : ''}${dateFr(date, { weekday: 'long', day: 'numeric', month: 'long' })}`}
      mot={{ state: motState(), line: motLine() }} radio={radioLine(fresh)}
      onActivity={nav.onActivity} onProfile={() => nav.onTab('profile')} onLoans={() => nav.onTab('loans')} onInfo={nav.onInfo} onActu={() => nav.onTab('actu')}
      onMot={nav.onMot} onRadio={() => nav.onTab('podcasts')} onFriday={nav.onVendredi} />
  );
};

/** Séries et films (27/11) : l'image entière de la bande-annonce, sur l'accueil et dans Entre amis. */
const FilmsRail: React.FC<{ films: Film[]; onOpen: (id?: string) => void }> = ({ films: recos, onOpen }) => (!recos.length ? null : (
  <>
    <Section title="Mes séries et films" action="Tout voir" onAction={() => onOpen()} />
    <Rail wide>
      {recos.map((f, i) => <Photo key={f.id} img={f.poster || (f.trailer ? trailerImage(f.trailer, 'hq') : '') || undefined} title={f.title} sub={FILM_KIND[f.kind]} tilt={i % 2 ? 1 : -1} paper={f.id} onClick={() => onOpen(f.id)}
        badge={<span className="shrink-0 px-2 py-[2px] rounded-full text-[12px] font-extrabold" style={{ background: C.mango }}>{String(f.rating).replace('.', ',')}/10</span>} />)}
    </Rail>
  </>
));

/** Mes adresses (27/11) : la photo du lieu, son nom et le budget, comme le Vendredi Show. */
const PlacesRail: React.FC<{ places: Place[]; onOpen: (id?: string) => void }> = ({ places, onOpen }) => (!places.length ? null : (
  <>
    <Section title="Mes adresses" action="Tout voir" onAction={() => onOpen()} />
    <Rail wide>
      {places.map((p, i) => <Photo key={p.id} img={p.image || undefined} icon="pin" title={p.name} sub={p.budget || p.address} tilt={i % 2 ? -1 : 1} paper={p.id} onClick={() => onOpen(p.id)} />)}
    </Rail>
  </>
));

export const HomeTab: React.FC<{ user: User; profile: Profile | null; loans: Loan[]; isLender: boolean; nav: Nav; canPreview?: boolean; onOpenLoan?: (l: Loan) => void; onLoansChanged?: () => void; fridayNight?: boolean }> = ({ user, profile, loans, isLender, nav, canPreview, onOpenLoan, onLoansChanged, fridayNight }) => {
  const unread = useUnread(user.id);
  const [info, infoReady] = useCached(listInfo, [] as InfoDay[], 'info', l => l.slice(0, 1));
  const [articles] = useCached(() => listArticles(user.id, false), [] as Article[], 'articles', slimArticles);
  const [films] = useCached(() => listFilms().then(r => r.films), [] as Film[], 'films', l => l.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 10));

  // L'actu en 3 points (03/12) : celle du jour, ou d'hier tant que celle du jour n'est pas là
  const day = info[0] && info[0].date >= yesterday() ? info[0] : undefined;
  // Les articles (27/11) : tous les textes CKLabs (ils restent) et la revue de presse récente, du plus récent au plus ancien
  const own = [...articles.filter(a => a.status === 'published' && a.kind !== 'press'), ...articles.filter(a => a.status === 'published' && a.kind === 'press').slice(0, 8)]
    .sort((a, b) => (b.publishedAt || b.updatedAt || '').localeCompare(a.publishedAt || a.updatedAt || ''));
  const recos = films.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 10);
  const name = firstName(profile?.fullName || user.name);
  // La table : l'ardoise, le cocktail et la lampe du vendredi soir
  const [tryNight, setTryNight] = useState(!!fridayNight);
  const night = tryNight || isShowNight();
  const slate = slateFor(loans, user.id);
  const [show, setShow] = useState<Show | null>(() => { try { return JSON.parse(localStorage.getItem('ck_c_show') || 'null'); } catch { return null; } });
  const coming = show && show.date === showDate() ? friendsComing(show.choices) : 0;

  // Si la table casse : un haut d'accueil tout simple, jamais d'écran blanc
  const plain = <TableBand title={`Bonjour ${name}`} right={<button onClick={() => nav.onTab('profile')} aria-label="Mon profil" className="rounded-full"><Avatar name={profile?.fullName || user.name} size={44} /></button>} />;

  // Ordre des blocs voulu par Christian (21/12) : le style change, pas la structure
  return (
    <Screen bottomPad bg={CLOTH}>
      <TableGuard fallback={plain}><Table name={name} avatar={profile?.fullName || user.name} unread={unread} day={day?.items.length ? day : undefined} ready={infoReady} nav={nav}
        alert={loanAlert(loans, user.id, isLender, slate ? slate.kind === 'due' ? slate.side : 'declared' : undefined)}
        night={night} birthday={isBirthday(profile?.birthDate)} coming={coming} when={showWhen(showDate())} snow={isFestive()} friday={night ? <VendrediShow night onShow={setShow} /> : undefined}
        slate={<Ardoise loans={loans} uid={user.id} night={night} shadow={night ? NIGHT_SHADOW : SHADOW} onOpen={l => onOpenLoan ? onOpenLoan(l) : nav.onTab('loans')} onAll={() => nav.onTab('loans')} onChanged={onLoansChanged} />} /></TableGuard>

      <div className="px-5 pt-3"><PushCard uid={user.id} text={isLender ? "Reçois les demandes de tes proches, leurs paiements et l’actu en 3 points chaque matin." : "L’actu en 3 points, le mot du jour et tes rappels d'échéance, dès qu'ils arrivent."} /></div>

      {own.length > 0 && (
        <>
          <Section title="Les articles" action="Tout voir" onAction={() => nav.onArticles()} />
          <Rail wide>
            {own.map((a, i) => <Clipping key={a.id} a={a} tilt={[-1.5, 1, -0.6, 1.4][i % 4]} onClick={() => nav.onArticles(a.id)} />)}
          </Rail>
        </>
      )}

      <FilmsRail films={recos} onOpen={nav.onFilms} />

      {/* Le soir du Show, il est déjà en haut, sous la lampe */}
      {!night && <VendrediShow onShow={setShow} />}

      <Section title="Jouer entre amis" action="Tout voir" onAction={() => nav.onTab('amis')} />
      <div className="grid grid-cols-4 gap-3 px-5"><PlayingCard small letter="M" label="Mot du jour" color={C.ochreText} tilt={-2} onClick={nav.onMot} /><Games nav={nav} small /></div>

      <InviteCard />
      <InstallCard />
      {/* Christian seul : voir la table du vendredi soir sans attendre */}
      {canPreview && !isShowNight() && <div className="px-5 pt-9"><Button variant="secondary" onClick={() => { setTryNight(!tryNight); window.scrollTo(0, 0); }}>{tryNight ? 'Revenir à la table du jour' : 'Voir la table du vendredi soir'}</Button></div>}
    </Screen>
  );
};

// ───────────────────────── Actu ─────────────────────────

type Zone = RZone | 'cklabs';
const ZONES: [Zone | 'tout', string][] = [['tout', 'Tout'], ['cameroun', 'Cameroun'], ['afrique', 'Afrique'], ['monde', 'Monde'], ['eco', 'Éco'], ['cklabs', 'CKLabs']];
const zonesOf = (text: string, source = ''): Zone[] => guessZones(text, source);

interface FeedItem { key: string; at: string; kind: 'L’actu en 3 points' | 'Revue de presse' | 'CKLabs' | 'Hors-série'; source: string; title: string; zones: Zone[]; top: boolean; open: () => void; press?: Article; points?: InfoItem[] }
const KIND_STYLE: Record<FeedItem['kind'], React.CSSProperties> = {
  'L’actu en 3 points': { background: C.night, color: C.mango },
  'Revue de presse': { background: C.soft, color: C.text2 },
  'CKLabs': { background: C.ochreSoft, color: C.ochreText },
  'Hors-série': { background: C.ochreSoft, color: C.ochreText },
};

export const ActuTab: React.FC<{ user: User; nav: Nav }> = ({ user, nav }) => {
  const info = useLoad(listInfo, [] as InfoDay[]);
  const articles = useLoad(() => listArticles(user.id, false), [] as Article[]);
  const [zone, setZone] = useState<Zone | 'tout'>(() => { try { return (sessionStorage.getItem('ck_actu_zone') as Zone) || 'tout'; } catch { return 'tout'; } });
  const [essentiel, setEssentiel] = useState(() => { try { return localStorage.getItem('ck_actu_essentiel') === '1'; } catch { return false; } });
  useEffect(() => { try { sessionStorage.setItem('ck_actu_zone', zone); } catch { /* rien */ } }, [zone]);
  useEffect(() => { try { localStorage.setItem('ck_actu_essentiel', essentiel ? '1' : '0'); } catch { /* rien */ } }, [essentiel]);

  const feed = useMemo(() => {
    const out: FeedItem[] = [];
    const recent = new Date(Date.now() - 36 * 3600_000).toISOString();
    // Une carte par jour (revue UX 03/12) : les trois titres dedans ; elle apparaît dans chaque rubrique qu'elle couvre
    for (const day of info) {
      if (!day.items.length) continue;
      const zones = [...new Set(day.items.flatMap(it => (it.zones?.length ? it.zones : it.scope === 'cameroun' ? ['cameroun', 'afrique'] : [it.scope]) as Zone[]))];
      out.push({ key: `i-${day.date}`, at: `${day.date}T07:45`, kind: 'L’actu en 3 points', source: '', title: infoTitle(day.items.length), zones, top: true, open: () => nav.onInfo(), points: day.items });
    }
    for (const a of articles) {
      if (a.status !== 'published') continue;
      const at = a.publishedAt || a.updatedAt;
      if (a.kind === 'press') out.push({ key: a.id, at, kind: 'Revue de presse', source: a.source || '', title: a.title, zones: a.zones?.length ? a.zones : zonesOf(`${a.title} ${a.sourceSection || ''} ${a.excerpt}`, a.source), top: at >= recent, open: () => nav.onArticles(a.id), press: a });
      else if (a.special) out.push({ key: a.id, at, kind: 'Hors-série', source: 'CKMoney', title: a.title, zones: a.zones?.length ? a.zones : zonesOf(`${a.title} ${a.excerpt}`), top: true, open: () => nav.onArticles(a.id) });
      else out.push({ key: a.id, at, kind: 'CKLabs', source: 'Christian', title: a.title, zones: ['cklabs', ...zonesOf(`${a.title} ${a.excerpt}`).filter(z => z === 'eco')], top: true, open: () => nav.onArticles(a.id) });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [info, articles]);
  const shown = feed.filter(i => (zone === 'tout' || i.zones.includes(zone)) && (!essentiel || i.top)).slice(0, 60);

  const switchBtn = (
    <button onClick={() => setEssentiel(!essentiel)} role="switch" aria-checked={essentiel} className="min-h-[44px] flex items-center gap-2.5 text-[14px] font-bold">
      À la une
      <span className="relative inline-block w-11 h-[26px] rounded-full transition-colors" style={{ background: essentiel ? C.green : 'rgba(122,74,0,.35)' }}>
        <span className="absolute top-[3px] w-5 h-5 rounded-full bg-white transition-all" style={{ left: essentiel ? 21 : 3 }} />
      </span>
    </button>
  );
  const tabs = (
    <div className="flex gap-2 max-[379px]:gap-1.5 overflow-x-auto px-5 -mx-5 mt-3" role="tablist" aria-label="Rubriques" style={{ scrollbarWidth: 'none' }}>
      {ZONES.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={zone === id} onClick={() => setZone(id)} className="shrink-0 h-11 px-3 max-[379px]:px-2.5 rounded-full text-[15px] max-[379px]:text-[14px]"
          style={zone === id ? { background: C.ink, color: C.mango, fontWeight: 800 } : { background: C.card, color: C.ink, border: `1px solid ${C.card}`, fontWeight: 700 }}>{label}</button>
      ))}
    </div>
  );
  // Sur la table, la carte est un papier ; l'actu en 3 points, une page de journal ; un texte CKLabs, du papier nuit
  const sheet = ({ it, children }: { it: FeedItem; children: React.ReactNode }) => <Paper paper={it.points ? undefined : it.key} style={it.kind === 'CKLabs' || it.kind === 'Hors-série' ? { background: C.night, color: C.nightText } : it.points ? { background: PAPER } : undefined}>{children}</Paper>;

  return (
    <Screen bottomPad bg={CLOTH}>
      <TableBand title="Actu" object={<PaperRoll />}><div className="-mt-9 w-fit">{switchBtn}</div>{tabs}</TableBand>
      <div className="px-5 flex flex-col gap-4">
        {shown.map(it => {
          const night = it.kind === 'CKLabs' || it.kind === 'Hors-série';
          return (
            <React.Fragment key={it.key}>{sheet({ it, children: (
              <button onClick={it.open} className="w-full text-left px-4 pt-3.5 pb-4">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px] font-bold" style={{ color: night ? C.nightMute : C.mute }}>
                  <span className="shrink-0 whitespace-nowrap first-letter:uppercase">{dayLabel(it.at)}</span><span aria-hidden="true">·</span>
                  {/* Revue de presse : le journal dans son étiquette de couleur, comme sur l'accueil et dans
                      Articles ; il dit à lui seul que c'est de la presse (revue UX 30/11) */}
                  {it.press ? <><span className="flex min-w-0"><BrandTag a={it.press} /></span><ZoneTag a={it.press} className="ml-auto shrink-0" /></> : <>
                    <span className="shrink-0 whitespace-nowrap px-2 py-[2px] rounded-full" style={KIND_STYLE[it.kind]}>{it.kind}</span>
                    <span className="ml-auto truncate max-w-[40%]" style={{ color: night ? C.mango : C.ochreText }}>{it.source}</span>
                  </>}
                </span>
                {it.points ? (
                  <span className="flex flex-col mt-2.5" style={{ borderTop: `3px solid ${C.ink}` }}>
                    {it.points.map((p, n) => (
                      <span key={p.scope} className="flex items-stretch gap-3 py-2.5 last:pb-0" style={{ borderTop: n ? `1px solid ${C.border}` : undefined }}>
                        <span aria-hidden="true" className="w-1.5 shrink-0" style={{ background: ZONE_COLOR[p.scope] }} />
                        <span className="text-[15.5px] leading-[1.35] font-extrabold">{frTypo(p.title)}</span>
                      </span>
                    ))}
                  </span>
                ) : <span className="block mt-2 text-[16.5px] leading-[1.35] font-extrabold">{frTypo(it.title)}</span>}
              </button>
            ) })}</React.Fragment>
          );
        })}
        {!shown.length && <div className="text-center text-[14px] py-10" style={{ color: C.mute }}>{feed.length ? 'Rien dans cette rubrique pour l’instant.' : 'Chargement…'}</div>}
      </div>
    </Screen>
  );
};

// ───────────────────────── Entre amis ─────────────────────────

const ListRow: React.FC<{ icon: IconName; title: string; sub?: string; onClick: () => void; first?: boolean }> = ({ icon, title, sub, onClick, first }) => (
  <button onClick={onClick} className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left" style={{ borderTop: first ? undefined : `1px solid ${C.line}` }}>
    <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: C.night, color: C.mango }}><Icon name={icon} size={19} /></span>
    <span className="flex-1 min-w-0"><span className="block text-[15px] font-bold">{title}</span>{sub && <span className="block text-[13px]" style={{ color: C.mute }}>{sub}</span>}</span>
    <span style={{ color: C.mute }}><Icon name="chevron" size={18} /></span>
  </button>
);

export const AmisTab: React.FC<{ nav: Nav }> = ({ nav }) => {
  // Dernière version gardée sur le téléphone : pas de saut à l'ouverture (27/11)
  const [events] = useCached(() => listEvents(), [] as AppEvent[], 'events', l => sortUpcoming(l).slice(0, 3));
  const [films] = useCached(() => listFilms().then(r => r.films), [] as Film[], 'films', l => l.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 10));
  const [places] = useCached(() => listPlaces().then(r => r.places), [] as Place[], 'places', l => l.slice(0, 10));
  const next = sortUpcoming(events).slice(0, 3);
  return (
    <Screen bottomPad bg={CLOTH}>
      <TableBand title="Entre amis" sub="Jouer et sortir ensemble" object={<Plates />} />
      <VendrediShow standalone />

      <Section title="Jouer" />
      {/* Trois jeux sur une ligne (27/11) : plus de case seule sur la dernière ligne */}
      <div className="px-5 grid grid-cols-3 gap-4">
        <MotTile onClick={nav.onMot} />
        <Games nav={nav} />
      </div>

      <Section title="Sorties à venir" action="Tout voir" onAction={() => nav.onEvents()} />
      <div className="px-5">
        {next.length ? (
          <Paper>
            {next.map((e, i) => (
              <button key={e.id} onClick={() => nav.onEvents(e.id)} className="w-full flex items-center gap-3.5 px-3.5 py-3 text-left" style={{ borderTop: i ? `1px solid ${C.line}` : undefined }}>
                <span className="w-12 h-[52px] rounded-xl flex flex-col items-center justify-center shrink-0 leading-none" style={{ background: C.night, color: C.nightText }}>
                  <span className="text-[18px] font-extrabold">{dayBlock(e.startsAt).day}</span>
                  <span className="text-[12px] font-extrabold uppercase mt-1" style={{ color: C.mango }}>{dayBlock(e.startsAt).month}</span>
                </span>
                <span className="flex-1 min-w-0"><span className="block text-[15px] font-extrabold truncate">{e.title}</span><span className="block text-[13px] truncate" style={{ color: C.mute }}>{isLive(e) ? 'En cours' : e.venue || ''}</span></span>
                <span style={{ color: C.mute }}><Icon name="chevron" size={18} /></span>
              </button>
            ))}
          </Paper>
        ) : <button onClick={() => nav.onEvents()} className="text-[14px] font-bold" style={{ color: C.ochreText }}>Voir l'agenda</button>}
      </div>

      <PlacesRail places={places} onOpen={nav.onAdresses} />
      <FilmsRail films={films.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 10)} onOpen={nav.onFilms} />
      <InviteCard />
    </Screen>
  );
};

// ───────────────────────── Activité (la cloche) ─────────────────────────

export const ActivityScreen: React.FC<{ user: User; loans: Loan[]; isLender: boolean; onBack: () => void; onOpenLoan: (l: Loan) => void }> = ({ user, loans, isLender, onBack, onOpenLoan }) => {
  const [notifs, setNotifs] = useState<Notification[] | null>(null);
  useEffect(() => { getUserNotifications(user.id).then(setNotifs).catch(() => setNotifs([])); }, [user.id]);
  return (
    <Screen>
      <TopBar onBack={onBack} title="Notifications" />
      <div className="px-5 pt-2">
        {notifs === null ? <div className="text-sm" style={{ color: C.mute }}>Chargement…</div> : notifs.length ? (
          <Card>
            {notifs.slice(0, 40).map((n, i) => (
              <button key={n.id} onClick={() => { markNotificationAsRead(n.id); setNotifs(l => (l || []).map(x => x.id === n.id ? { ...x, read: true } : x)); const l = loans.find(x => x.id === n.loanId); if (l) onOpenLoan(l); }}
                className="w-full text-left flex gap-3 px-4 py-3.5" style={{ borderTop: i ? `1px solid ${C.line}` : undefined }}>
                <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ background: n.read ? 'transparent' : C.ochre }} />
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">{n.title}</span>
                  <span className="block text-[13px]" style={{ color: C.mute }}>{n.message}</span>
                </span>
                <span className="text-xs shrink-0" style={{ color: C.mute }}>{dateFr(n.date, { day: 'numeric', month: 'short' })}</span>
              </button>
            ))}
          </Card>
        ) : <div className="text-sm" style={{ color: C.mute }}>Rien de nouveau pour l'instant.</div>}
      </div>
      {isLender && (
        <>
          <div className="px-5 pt-8 pb-3 text-[17px] font-bold">Impôts et obligations</div>
          <div className="px-5 pb-10"><FiscalPanel loans={loans} lenderUid={user.id} /></div>
        </>
      )}
    </Screen>
  );
};

// ───────────────────────── Profil d'un proche (qui ne prête pas) ─────────────────────────

export const FriendProfile: React.FC<{
  user: User; profile: Profile | null; loans: Loan[];
  onEditIdentity: () => void; onOpenContract: (l: Loan) => void; onBecomeLender: () => void;
  onLegal: (v: 'cgu' | 'privacy') => void; onLogout: () => void; nav: Nav;
}> = (p) => {
  const contract = p.loans.filter(l => l.borrowerUid === p.user.id && l.contractText)[0];
  return (
    <Screen bottomPad bg={CLOTH}>
      <TableBand title="Profil" />
      <div className="px-5 pt-5 flex items-center gap-3.5">
        <Avatar name={p.profile?.fullName || p.user.name} size={56} />
        <div className="min-w-0">
          <div className="text-[17px] font-bold truncate">{p.profile?.fullName || p.user.name}</div>
          <div className="text-sm truncate" style={{ color: C.mute }}>{p.user.email}</div>
        </div>
      </div>
      <div className="px-5 pt-6 flex flex-col gap-3">
        <Paper>
          <ListRow first icon="user" title="Mes informations" onClick={p.onEditIdentity} />
          {contract && <ListRow icon="file" title="Mon dernier contrat" onClick={() => p.onOpenContract(contract)} />}
          <ListRow icon="bell" title="Mes notifications" onClick={p.nav.onActivity} />
        </Paper>
        <Paper>
          <ListRow first icon="pin" title="Mes adresses" onClick={p.nav.onAdresses} />
          <ListRow icon="glass" title="Films et séries" onClick={() => p.nav.onFilms()} />
        </Paper>
        <Paper className="p-4">
          <div className="text-[15px] font-bold">Toi aussi, prête à tes proches</div>
          <div className="text-[13.5px] leading-snug mt-1" style={{ color: C.text2 }}>Contrat signé avec le doigt, rappels automatiques, suivi des remboursements.</div>
          <Button className="mt-3" onClick={p.onBecomeLender}>Prêter à mes proches</Button>
        </Paper>
        <Paper>
          <ListRow first icon="file" title="Conditions d'utilisation" onClick={() => p.onLegal('cgu')} />
          <ListRow icon="lock" title="Confidentialité" onClick={() => p.onLegal('privacy')} />
        </Paper>
        <InstallButton className="w-full" />
        <Button variant="danger" onClick={p.onLogout}><Icon name="logout" size={20} /> Se déconnecter</Button>
        <Note>CKMoney est un outil personnel de suivi de prêts entre proches. Il ne détient aucun fonds.</Note>
      </div>
    </Screen>
  );
};
