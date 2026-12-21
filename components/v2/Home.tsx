import { pressCover, CK_COVER, BrandTag } from './pressLook';
import { guessZones } from '../../utils/rubrique';
import React, { useEffect, useMemo, useState } from 'react';
import { Article, Loan, Notification, Profile, User } from '../../types';
import { C, Icon, IconName, Avatar, Card, Screen, TopBar, Button, Note, firstName, dateFr, MainTab } from './ui';
import CKLogo from '../brand/CKLogo';
import PushCard from './PushCard';
import FiscalPanel from '../FiscalPanel';
import { InstallCard, InstallButton } from './Install';
import { InviteCard, MotTile } from './Discover';
import VendrediShow from './VendrediShow';
import TableTop, { TableGuard } from './TableTop';
import { useTable, TableBand, Paper, Tape, PaperRoll, Plates, PlayingCard, Photo, CLOTH, PAPER, SHADOW } from './tableLook';
import { MotState, fridayLine, radioLine } from '../../utils/table';
import { listRadio } from '../../services/radioService';
import { RadioItem } from '../../utils/radio';
import { seenAt, isNewSince } from '../../utils/seen';
import { listArticles } from '../../services/articleService';
import { listInfo } from '../../services/infoService';
import { listFilms } from '../../services/filmService';
import { listPlaces } from '../../services/vendrediService';
import { Place } from '../../utils/vendredi';
import { listEvents } from '../../services/eventService';
import { getUserNotifications, markNotificationAsRead } from '../../services/notificationService';
import { AppEvent, sortUpcoming, isLive, dayBlock } from '../../utils/events';
import { Film, trailerImage, KIND_LABEL as FILM_KIND } from '../../utils/films';
import { InfoDay, InfoItem, InfoScope, SCOPE_LABEL, infoTitle } from '../../utils/infoDuJour';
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
  onRadio: () => void; onVendredi: () => void; onAdresses: () => void; onFilms: () => void;
}

const SCOPE_DOT: Record<InfoScope, string> = { cameroun: C.teal, afrique: C.mango, monde: C.coral };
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
const slimArticles = (l: Article[]) => l.filter(a => a.status === 'published').map(a => ({ id: a.id, kind: a.kind, status: a.status, title: a.title, readMinutes: a.readMinutes, publishedAt: a.publishedAt, updatedAt: a.updatedAt, source: a.source, excerpt: '', body: '', summary: '' } as any));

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

const Rail: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex gap-3 overflow-x-auto px-5 pb-1" style={{ scrollbarWidth: 'none' }}>{children}</div>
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
const loanAlert = (loans: Loan[], uid: string, isLender: boolean): string | null => {
  const mineL = loans.filter(l => l.lenderUid === uid);
  const toHandle = mineL.filter(l => l.status === 'requested' || l.status === 'delay_requested' || (l.payments || []).some(p => p.status === 'declared')).length;
  const late = mineL.filter(l => ['active', 'delay_requested'].includes(l.status) && computeSituation(l, LEGAL_INTEREST_RATE).isOverdue).length;
  const parts: string[] = [];
  if (isLender && toHandle) parts.push(`${toHandle} à traiter`);
  if (isLender && late) parts.push(`${late} en retard`);
  const borrowed = loans.filter(l => l.borrowerUid === uid && ['active', 'delay_requested', 'pending_borrower'].includes(l.status));
  if (borrowed.some(l => l.status === 'pending_borrower')) parts.push('un contrat à signer');
  const dueSoon = borrowed.map(l => computeSituation(l, LEGAL_INTEREST_RATE)).find(s => s.isOverdue || (s.nextInstallment && s.nextInstallment.dueDate <= parisDay(new Date(Date.now() + 2 * 86_400_000))));
  if (dueSoon) parts.push(dueSoon.isOverdue ? 'un remboursement en retard' : 'un remboursement à faire bientôt');
  return parts.length ? parts.join(' · ') : null;
};

// ───────────────────────── Sur la table ─────────────────────────

/** Un article découpé dans le journal ; les textes CKLabs sur papier nuit. */
const Clipping: React.FC<{ a: Article; tilt: number; onClick: () => void }> = ({ a, tilt, onClick }) => {
  const press = a.kind === 'press';
  return (
    <button onClick={onClick} className="ck-obj shrink-0 w-[236px] text-left" style={{ transform: `rotate(${tilt}deg)`, filter: `drop-shadow(6px 7px 0 ${SHADOW})` }}>
      <span className="flex flex-col h-[168px] px-4 pt-4 pb-6" style={{ background: press ? PAPER : C.night, color: press ? C.ink : C.nightText, clipPath: 'polygon(0 0, 100% 0, 100% 96%, 92% 100%, 84% 96%, 76% 100%, 68% 96%, 60% 100%, 52% 96%, 44% 100%, 36% 96%, 28% 100%, 20% 96%, 12% 100%, 4% 96%, 0 99%)' }}>
        <span className="flex min-w-0">{press ? <BrandTag a={a} /> : <span className="text-[12px] font-extrabold tracking-[.06em] uppercase" style={{ color: C.mango }}>CKLabs</span>}</span>
        <span className="mt-2.5 text-[16px] font-extrabold leading-[1.3] line-clamp-4">{frTypo(a.title)}</span>
        {!press && <span className="mt-auto text-[12.5px] font-semibold" style={{ color: C.nightMute }}>{a.readMinutes} min de lecture</span>}
      </span>
    </button>
  );
};

const Games: React.FC<{ nav: Nav }> = ({ nav }) => <>
  <PlayingCard letter="J" label="Jambo" color={C.ink} tilt={-4} onClick={nav.onJambo} />
  <PlayingCard letter="B" label="Petit bac" color={C.green} tilt={2} onClick={nav.onBac} />
  <PlayingCard letter="W" label="Wiseman" color={C.red} tilt={-1.5} onClick={nav.onWiseman} />
</>;

// ───────────────────────── Accueil ─────────────────────────

/** Le haut de l'accueil en « table » (21/12) : charge les recos en plus, seulement quand elle est affichée. */
const Table: React.FC<{ name: string; avatar: string; unread: number; day?: InfoDay; ready: boolean; alert: string | null; film?: Film; nav: Nav }> = ({ name, avatar, unread, day, ready, alert, film, nav }) => {
  const [radio] = useCached(() => listRadio().then(r => r.items), [] as RadioItem[], 'radio', l => l.slice(0, 10));
  const fresh = radio.filter(r => isNewSince(r.publishedAt, seenAt('radio'))).length;
  const date = day?.date || parisDay();
  return (
    <TableTop name={name} avatar={<Avatar name={avatar} size={44} />} unread={unread} day={day} ready={ready} alert={alert} film={film}
      dateLabel={`${day && day.date !== parisDay() ? "L'édition d'hier, " : ''}${dateFr(date, { weekday: 'long', day: 'numeric', month: 'long' })}`}
      mot={{ state: motState(), line: motLine() }} radio={radioLine(fresh)} friday={fridayLine(parisDay())}
      onActivity={nav.onActivity} onProfile={() => nav.onTab('profile')} onLoans={() => nav.onTab('loans')} onInfo={nav.onInfo} onActu={() => nav.onTab('actu')}
      onMot={nav.onMot} onRadio={() => nav.onTab('podcasts')} onFriday={nav.onVendredi} onFilms={nav.onFilms} />
  );
};

/** Séries et films (27/11) : l'image entière de la bande-annonce, sur l'accueil et dans Entre amis. */
const FilmsRail: React.FC<{ films: Film[]; onOpen: () => void }> = ({ films: recos, onOpen }) => useTable() ? (!recos.length ? null : (
  <>
    <Section title="Mes séries et films" action="Tout voir" onAction={onOpen} />
    <div className="flex gap-4 overflow-x-auto px-5 pt-1 pb-3" style={{ scrollbarWidth: 'none' }}>
      {recos.map((f, i) => <Photo key={f.id} img={f.poster || (f.trailer ? trailerImage(f.trailer, 'hq') : '') || undefined} title={f.title} sub={FILM_KIND[f.kind]} tilt={i % 2 ? 1 : -1} onClick={onOpen}
        badge={<span className="shrink-0 px-2 py-[2px] rounded-full text-[12px] font-extrabold" style={{ background: C.mango }}>{String(f.rating).replace('.', ',')}/10</span>} />)}
    </div>
  </>
)) : !recos.length ? null : (
  <>
    <Section title="Mes séries et films" action="Tout voir" onAction={onOpen} />
          <Rail>
            {recos.map(f => {
              const img = f.poster || (f.trailer ? trailerImage(f.trailer, 'hq') : '');
              return (
                <button key={f.id} onClick={onOpen} className="shrink-0 w-[220px] text-left">
                  {/* Image entière de la bande-annonce (27/11) : le titre écrit dessus reste lisible */}
                  <span className="relative overflow-hidden block aspect-video rounded-xl" style={{ background: C.nightCard }}>
                    {img && <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />}
                    <span aria-hidden="true" className="absolute right-2 bottom-2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(14,21,51,.72)', color: '#fff' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>
                    </span>
                  </span>
                  <span className="flex items-center gap-2 mt-2">
                    <span className="text-[15px] font-extrabold leading-[1.25] truncate">{f.title}</span>
                    <span className="shrink-0 flex items-center gap-[3px] px-[7px] py-[2px] rounded-full text-[12px] font-extrabold" style={{ background: C.mango, color: C.ink }}>
                      <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor" /></svg>
                      {String(f.rating).replace('.', ',')}
                    </span>
                  </span>
                  <span className="block text-[12.5px]" style={{ color: C.mute }}>{FILM_KIND[f.kind]}</span>
                </button>
              );
            })}
          </Rail>
  </>
);

/** Mes adresses (27/11) : la photo du lieu, son nom et le budget, comme le Vendredi Show. */
const PlacesRail: React.FC<{ places: Place[]; onOpen: () => void }> = ({ places, onOpen }) => useTable() ? (!places.length ? null : (
  <>
    <Section title="Mes adresses" action="Tout voir" onAction={onOpen} />
    <div className="flex gap-4 overflow-x-auto px-5 pt-1 pb-3" style={{ scrollbarWidth: 'none' }}>
      {places.map((p, i) => <Photo key={p.id} img={p.image || undefined} icon="pin" title={p.name} sub={p.budget || p.address} tilt={i % 2 ? -1 : 1} onClick={onOpen} />)}
    </div>
  </>
)) : !places.length ? null : (
  <>
    <Section title="Mes adresses" action="Tout voir" onAction={onOpen} />
    <Rail>
      {places.map(p => (
        <button key={p.id} onClick={onOpen} className="shrink-0 w-[220px] text-left">
          <span className="relative overflow-hidden block aspect-video rounded-xl" style={{ background: C.night, color: C.mango }}>
            {p.image
              ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
              : <span className="absolute inset-0 flex items-center justify-center"><Icon name="pin" size={30} /></span>}
          </span>
          <span className="block text-[15px] font-extrabold leading-[1.25] mt-2 truncate">{p.name}</span>
          <span className="block text-[12.5px] truncate" style={{ color: C.mute }}>{p.budget || p.address}</span>
        </button>
      ))}
    </Rail>
  </>
);

export const HomeTab: React.FC<{ user: User; profile: Profile | null; loans: Loan[]; isLender: boolean; nav: Nav; table?: boolean; onTable?: (on: boolean) => void }> = ({ user, profile, loans, isLender, nav, table, onTable }) => {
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
  const alert = loanAlert(loans, user.id, isLender);
  const name = firstName(profile?.fullName || user.name);

  const classic = (
    <>
      <div className="px-5 pt-[max(env(safe-area-inset-top),18px)] pb-2 flex items-center justify-between">
        <button onClick={nav.onActivity} aria-label={unread ? `Notifications, ${unread} nouvelles` : 'Notifications'} className="relative w-11 h-11 rounded-full flex items-center justify-center" style={{ background: C.card, color: C.ink }}>
          <Icon name="bell" size={21} />
          {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[12px] font-extrabold flex items-center justify-center" style={{ background: C.coral, color: '#fff' }}>{unread > 9 ? '9+' : unread}</span>}
        </button>
        <CKLogo size="sm" />
        <button onClick={() => nav.onTab('profile')} aria-label="Mon profil" className="rounded-full"><Avatar name={profile?.fullName || user.name} size={44} /></button>
      </div>

      <div className="px-5">
        <div className="text-[13px] font-bold" style={{ color: C.mute }}>{(d => d.charAt(0).toUpperCase() + d.slice(1))(dateFr(parisDay(), { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
        <h1 className="display text-[26px] leading-tight mt-0.5 mb-3.5">Bonjour {name}</h1>

        {alert && (
          <button onClick={() => nav.onTab('loans')} className="w-full mb-3 rounded-2xl px-4 py-3 flex items-center gap-3 text-left" style={{ background: C.redSoft, color: C.red }}>
            <Icon name="alert" size={20} />
            <span className="flex-1 text-[14px] font-bold">Prêts : {alert}</span>
            <Icon name="chevron" size={18} />
          </button>
        )}

        {day?.items.length ? (
          // « L'actu en 3 points » (03/12, remplace la carte du décryptage) : un titre par sujet, toute la carte ouvre l'essentiel du jour
          <div className="relative overflow-hidden rounded-[20px] px-4 pt-3.5 pb-3" style={{ background: C.night, color: C.nightText }}>
            <span aria-hidden="true" className="absolute rounded-full" style={{ width: 96, height: 96, background: C.mango, top: -58, right: -34 }} />
            <div className="relative z-[1] flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: C.coral }} /><span className="text-[12px] font-extrabold uppercase tracking-wide" style={{ color: C.mango }}>{infoTitle(day.items.length)}{day.date === parisDay() ? '' : ' · hier'}</span></div>
            <div className="relative z-[1] mt-1.5 flex flex-col">
              {day.items.map((it, i) => (
                <button key={it.scope} onClick={() => nav.onInfo(it.scope)} className="text-left py-2 flex items-start gap-2.5" style={{ borderTop: i ? '1px solid rgba(255,255,255,.12)' : undefined }}>
                  <span className="mt-[3px] shrink-0 w-[22px] h-[22px] rounded-full flex items-center justify-center text-[12px] font-extrabold" style={{ background: SCOPE_DOT[it.scope], color: C.ink }}>{i + 1}</span>
                  <span className="min-w-0 flex flex-col">
                    <span className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'rgba(255,255,255,.6)' }}>{SCOPE_LABEL[it.scope]}</span>
                    <span className="text-[15px] leading-[1.3] font-extrabold line-clamp-2">{frTypo(it.title)}</span>
                  </span>
                </button>
              ))}
            </div>
            <button onClick={() => nav.onInfo()} className="relative z-[1] mt-1 w-full h-[52px] rounded-xl text-[16px] font-extrabold flex items-center justify-center gap-1.5" style={{ background: C.mango, color: C.ink }}>
              Tout lire <Icon name="chevron" size={16} />
            </button>
          </div>
        ) : !infoReady ? <div className="h-[230px] rounded-[20px] animate-pulse" style={{ background: C.soft }} /> : null}

        <div className="grid grid-cols-2 gap-2.5 mt-3">
          <button onClick={nav.onMot} className="rounded-2xl px-3 py-3 flex items-center gap-2.5 text-left" style={{ background: C.card }}>
            <span className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center display text-[12px]" style={{ background: C.ochreSoft, color: C.ochreText }}>M</span>
            <span className="min-w-0"><span className="block text-[12.5px] whitespace-nowrap" style={{ color: C.mute }}>Le mot du jour</span><span className="block text-[14px] font-extrabold leading-[1.3]">{motLine()}</span></span>
          </button>
          {/* Radio CK (revue UX 03/12 : l'ancienne tuile répétait les sujets du bloc au-dessus) */}
          <button onClick={() => nav.onTab('podcasts')} className="rounded-2xl px-3 py-3 flex items-center gap-2.5 text-left" style={{ background: C.card }}>
            <span className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center" style={{ background: C.greenSoft, color: C.green }}><Icon name="headphones" size={17} /></span>
            <span className="min-w-0"><span className="block text-[12.5px] whitespace-nowrap" style={{ color: C.mute }}>Radio CK</span><span className="block text-[14px] font-extrabold leading-[1.3]">Les recos</span></span>
          </button>
        </div>
      </div>
    </>
  );

  // Tout l'accueil sur la table (21/12) : les films, le Vendredi Show et le mot du jour sont déjà des objets
  // du haut, ils ne reviennent pas plus bas ; restent les coupures de presse, les cartes et la carte postale.
  if (table) return (
    <Screen bottomPad bg={C.mango}>
      <TableGuard fallback={classic}><Table name={name} avatar={profile?.fullName || user.name} unread={unread} day={day?.items.length ? day : undefined} ready={infoReady} alert={alert} film={recos[0]} nav={nav} /></TableGuard>
      <div className="px-5"><PushCard uid={user.id} text="Reçois les demandes de tes proches, leurs paiements et l’actu en 3 points chaque matin." /></div>
      {own.length > 0 && (
        <>
          <Section title="Coupures de presse" action="Tout voir" onAction={() => nav.onArticles()} />
          <div className="flex gap-4 overflow-x-auto px-5 pt-1 pb-3" style={{ scrollbarWidth: 'none' }}>
            {own.map((a, i) => <Clipping key={a.id} a={a} tilt={[-1.5, 1, -0.6, 1.4][i % 4]} onClick={() => nav.onArticles(a.id)} />)}
          </div>
        </>
      )}
      <Section title="On joue ?" />
      <div className="grid grid-cols-3 gap-4 px-6"><Games nav={nav} /></div>
      <InviteCard />
      <InstallCard slot="end" />
      {onTable && <div className="px-5 pt-9"><Button variant="secondary" onClick={() => { onTable(false); window.scrollTo(0, 0); }}>Revenir à l'appli classique</Button></div>}
    </Screen>
  );

  return (
    <Screen bottomPad>
      {classic}

      <div className="px-5 pt-3"><PushCard uid={user.id} text={isLender ? "Reçois les demandes de tes proches, leurs paiements et l’actu en 3 points chaque matin." : "L’actu en 3 points, le mot du jour et tes rappels d'échéance, dès qu'ils arrivent."} /></div>

      {own.length > 0 && (
        <>
          <Section title="Les articles" action="Tout voir" onAction={() => nav.onArticles()} />
          <Rail>
            {own.map((a, i) => {
              const press = a.kind === 'press';
              const c = press ? pressCover(a) : CK_COVER;
              return (
                <button key={a.id} onClick={() => nav.onArticles(a.id)} className="shrink-0 w-[252px] self-start text-left">
                  {/* Carte compacte (27/11) : la source et le titre en haut, sans vide au milieu */}
                  <span className="relative overflow-hidden flex flex-col gap-2 h-[132px] rounded-2xl px-3.5 pt-3 pb-3" style={{ background: c.bg, color: c.fg }}>
                    {c.deco}
                    {press
                      // Version « mélange » (27/11) : le journal dans une étiquette à sa couleur, la rubrique à côté
                      ? <span className="relative pr-10 flex items-center gap-2 min-w-0"><BrandTag a={a} /><span className="min-w-0 truncate text-[12px] font-extrabold tracking-[.06em] uppercase" style={{ color: c.tag }}>{c.label}</span></span>
                      : <span className="relative pr-10 text-[12px] font-extrabold tracking-[.06em] uppercase truncate" style={{ color: c.tag }}>CKLabs</span>}
                    <span className="relative text-[15px] font-extrabold leading-[1.3] line-clamp-4">{frTypo(a.title)}</span>
                  </span>
                  <span className="text-[12.5px] leading-[1.35] mt-1.5 line-clamp-2" style={{ color: C.mute }}>{a.excerpt ? frTypo(a.excerpt) : press ? 'Revue de presse' : `${a.readMinutes} min de lecture`}</span>
                </button>
              );
            })}
          </Rail>
        </>
      )}

      <FilmsRail films={recos} onOpen={nav.onFilms} />

      <VendrediShow />

      <Section title="Jouer entre amis" action="Tout voir" onAction={() => nav.onTab('amis')} />
      <div className="grid grid-cols-4 gap-2 px-5">
        {([
          ['M', 'Mot du jour', C.ochreSoft, C.ochreText, nav.onMot],
          ['J', 'Jambo', '#16204A', C.mango, nav.onJambo],
          ['B', 'Petit bac', C.greenSoft, C.green, nav.onBac],
          ['W', 'Wiseman', C.redSoft, C.red, nav.onWiseman],
        ] as const).map(([l, label, bg, fg, fn]) => (
          <button key={label} onClick={fn} className="flex flex-col items-center gap-2">
            <span className="w-[62px] h-[62px] rounded-full flex items-center justify-center display text-[18px]" style={{ background: bg, color: fg }}>{l}</span>
            <span className="text-[14px] font-extrabold leading-[1.3] text-center">{label}</span>
          </button>
        ))}
      </div>

      <InviteCard />
      <InstallCard slot="end" />
      {/* Essai réservé à Christian (21/12) : passer de la table à l'accueil classique, et retour */}
      {onTable && <div className="px-5 pt-4"><Button variant="secondary" onClick={() => { onTable(true); window.scrollTo(0, 0); }}>Essayer la table</Button></div>}
    </Screen>
  );
};

// ───────────────────────── Actu ─────────────────────────

type Zone = RZone | 'cklabs';
const ZONES: [Zone | 'tout', string][] = [['tout', 'Tout'], ['cameroun', 'Cameroun'], ['afrique', 'Afrique'], ['monde', 'Monde'], ['eco', 'Éco'], ['cklabs', 'CKLabs']];
const zonesOf = (text: string, source = ''): Zone[] => guessZones(text, source);

interface FeedItem { key: string; at: string; kind: 'L’actu en 3 points' | 'Revue de presse' | 'CKLabs'; source: string; title: string; zones: Zone[]; top: boolean; open: () => void; press?: Article; points?: InfoItem[] }
const KIND_STYLE: Record<FeedItem['kind'], React.CSSProperties> = {
  'L’actu en 3 points': { background: C.night, color: C.mango },
  'Revue de presse': { background: C.soft, color: C.text2 },
  'CKLabs': { background: C.ochreSoft, color: C.ochreText },
};

export const ActuTab: React.FC<{ user: User; nav: Nav }> = ({ user, nav }) => {
  const table = useTable();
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
      else out.push({ key: a.id, at, kind: 'CKLabs', source: 'Christian', title: a.title, zones: ['cklabs', ...zonesOf(`${a.title} ${a.excerpt}`).filter(z => z === 'eco')], top: true, open: () => nav.onArticles(a.id) });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [info, articles]);
  const shown = feed.filter(i => (zone === 'tout' || i.zones.includes(zone)) && (!essentiel || i.top)).slice(0, 60);

  // Sur la table : un jour par bout de ruban, l'actu en 3 points en journal, les articles sur papier
  if (table) return (
    <Screen bottomPad bg={CLOTH}>
      <TableBand title="Actu" object={<PaperRoll />}>
        <button onClick={() => setEssentiel(!essentiel)} role="switch" aria-checked={essentiel} className="-mt-9 min-h-[44px] flex items-center gap-2.5 text-[14px] font-extrabold">
          À la une
          <span className="relative inline-block w-11 h-[26px] rounded-full transition-colors" style={{ background: essentiel ? C.green : 'rgba(122,74,0,.35)' }}>
            <span className="absolute top-[3px] w-5 h-5 rounded-full bg-white transition-all" style={{ left: essentiel ? 21 : 3 }} />
          </span>
        </button>
        <div className="-mx-5 px-5 mt-3 flex gap-2 overflow-x-auto" role="tablist" aria-label="Rubriques" style={{ scrollbarWidth: 'none' }}>
          {ZONES.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={zone === id} onClick={() => setZone(id)} className="shrink-0 h-11 px-4 rounded-full text-[15px] font-extrabold"
              style={zone === id ? { background: C.ink, color: C.mango } : { background: C.card, color: C.ink }}>{label}</button>
          ))}
        </div>
      </TableBand>
      <div className="px-5 flex flex-col gap-4">
        {shown.map((it, i) => (
          <React.Fragment key={it.key}>
            {(!i || dayLabel(shown[i - 1].at) !== dayLabel(it.at)) && <div className={i ? 'pt-3' : 'pt-1'}><Tape>{dayLabel(it.at)}</Tape></div>}
            <Paper className="mr-1" style={it.kind === 'CKLabs' ? { background: C.night, color: C.nightText } : it.points ? { background: PAPER } : undefined}>
              <button onClick={it.open} className="w-full text-left px-4 pt-4 pb-4">
                {it.points ? (
                  <>
                    <span className="display block text-[18px] leading-tight pb-2" style={{ borderBottom: `3px solid ${C.ink}` }}>{it.title}</span>
                    {it.points.map((p, n) => (
                      <span key={p.scope} className="flex items-stretch gap-3 py-2.5 last:pb-0" style={{ borderTop: n ? `1px solid ${C.border}` : undefined }}>
                        <span aria-hidden="true" className="w-1.5 shrink-0" style={{ background: SCOPE_DOT[p.scope] }} />
                        <span className="text-[15.5px] leading-[1.35] font-extrabold">{frTypo(p.title)}</span>
                      </span>
                    ))}
                  </>
                ) : (
                  <>
                    <span className="flex min-w-0">{it.press ? <BrandTag a={it.press} /> : <span className="text-[12px] font-extrabold tracking-[.06em] uppercase" style={{ color: C.mango }}>CKLabs · {it.source}</span>}</span>
                    <span className="block mt-2.5 text-[16.5px] leading-[1.35] font-extrabold">{frTypo(it.title)}</span>
                  </>
                )}
              </button>
            </Paper>
          </React.Fragment>
        ))}
        {!shown.length && <div className="text-center text-[14px] py-10" style={{ color: C.mute }}>{feed.length ? 'Rien dans cette rubrique pour l’instant.' : 'Chargement…'}</div>}
      </div>
    </Screen>
  );

  return (
    <Screen bottomPad>
      <div className="px-5 pt-[max(env(safe-area-inset-top),22px)] pb-3.5 flex items-end justify-between">
        <h1 className="display text-[26px]">Actu</h1>
        <button onClick={() => setEssentiel(!essentiel)} role="switch" aria-checked={essentiel} className="flex items-center gap-2.5 py-2 text-[14px] font-bold">
          À la une
          <span className="relative inline-block w-11 h-[26px] rounded-full transition-colors" style={{ background: essentiel ? C.green : C.border }}>
            <span className="absolute top-[3px] w-5 h-5 rounded-full bg-white transition-all" style={{ left: essentiel ? 21 : 3 }} />
          </span>
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto px-5" role="tablist" aria-label="Rubriques" style={{ scrollbarWidth: 'none' }}>
        {ZONES.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={zone === id} onClick={() => setZone(id)} className="shrink-0 h-11 px-4 rounded-full text-[15px] font-semibold"
            style={zone === id ? { background: C.ink, color: '#fff', fontWeight: 800 } : { background: C.card, color: C.ink, border: `1px solid ${C.border}`, fontWeight: 700 }}>{label}</button>
        ))}
      </div>
      <div className="px-5 pt-4 flex flex-col gap-2.5">
        {shown.map(it => {
          return (
            <div key={it.key} className="rounded-2xl px-4 pt-3.5 pb-4" style={{ background: C.card }}>
              <button onClick={it.open} className="w-full text-left">
                <span className="flex items-center gap-2 text-[12px] font-bold" style={{ color: C.mute }}>
                  <span className="shrink-0 whitespace-nowrap first-letter:uppercase">{dayLabel(it.at)}</span><span aria-hidden="true">·</span>
                  {/* Revue de presse : le journal dans son étiquette de couleur, comme sur l'accueil et dans
                      Articles ; il dit à lui seul que c'est de la presse (revue UX 30/11) */}
                  {it.press ? <span className="flex min-w-0"><BrandTag a={it.press} /></span> : <>
                    <span className="shrink-0 whitespace-nowrap px-2 py-[2px] rounded-full" style={KIND_STYLE[it.kind]}>{it.kind}</span>
                    <span className="ml-auto truncate max-w-[40%]" style={{ color: C.ochreText }}>{it.source}</span>
                  </>}
                </span>
                {it.points ? (
                  <span className="flex flex-col gap-2 mt-2.5">
                    {it.points.map(p => (
                      <span key={p.scope} className="flex items-start gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full mt-[6px] shrink-0" style={{ background: SCOPE_DOT[p.scope] }} />
                        <span className="text-[15.5px] leading-[1.35] font-extrabold line-clamp-2">{frTypo(p.title)}</span>
                      </span>
                    ))}
                  </span>
                ) : <span className="block mt-2 text-[16.5px] leading-[1.35] font-extrabold">{frTypo(it.title)}</span>}
              </button>
            </div>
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
  const table = useTable();
  const List = table ? Paper : Card;
  // Dernière version gardée sur le téléphone : pas de saut à l'ouverture (27/11)
  const [events] = useCached(() => listEvents(), [] as AppEvent[], 'events', l => sortUpcoming(l).slice(0, 3));
  const [films] = useCached(() => listFilms().then(r => r.films), [] as Film[], 'films', l => l.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 10));
  const [places] = useCached(() => listPlaces().then(r => r.places), [] as Place[], 'places', l => l.slice(0, 10));
  const next = sortUpcoming(events).slice(0, 3);
  const games: [string, string, string, string, string, () => void][] = [
    ['J', 'Jambo', 'Fap Fap, seul ou à plusieurs', '#16204A', C.mango, nav.onJambo],
    ['B', 'Petit bac', 'Sans feuille ni stylo', C.card, C.green, nav.onBac],
    ['W', 'Le Wiseman', "Trouve l'intrus", C.card, C.red, nav.onWiseman],
  ];
  return (
    <Screen bottomPad bg={table ? CLOTH : undefined}>
      {table ? <TableBand title="Entre amis" sub="Jouer et sortir ensemble" object={<Plates />} /> : <div className="px-5 pt-[max(env(safe-area-inset-top),22px)] pb-3.5">
        <h1 className="display text-[26px]">Entre amis</h1>
        <div className="text-[14px] mt-1" style={{ color: C.mute }}>Jouer et sortir ensemble</div>
      </div>}
      <VendrediShow standalone />

      <Section title="Jouer" />
      {/* Trois jeux sur une ligne (27/11) : plus de case seule sur la dernière ligne */}
      <div className={`px-5 grid grid-cols-3 ${table ? 'gap-4' : 'gap-2.5'}`}>
        <MotTile onClick={nav.onMot} />
        {table ? <Games nav={nav} /> : games.map(([l, title, sub, bg, fg, fn]) => (
          <button key={title} onClick={fn} className="rounded-[18px] p-3 flex flex-col gap-2.5 text-left" style={{ background: bg, color: bg === C.card ? C.ink : '#fff' }}>
            <span className="w-10 h-10 rounded-xl flex items-center justify-center display text-[16px]" style={{ background: bg === C.card ? C.soft : 'rgba(255,255,255,.12)', color: fg }}>{l}</span>
            <span><span className="block text-[14.5px] font-extrabold leading-tight">{title}</span><span className="block text-[12px] leading-snug mt-0.5" style={{ color: bg === C.card ? C.mute : C.nightMute }}>{sub}</span></span>
          </button>
        ))}
      </div>

      <Section title="Sorties à venir" action="Tout voir" onAction={() => nav.onEvents()} />
      <div className="px-5">
        {next.length ? (
          <List>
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
          </List>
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
    <Screen bottomPad>
      <div className="px-5 pt-[max(env(safe-area-inset-top),22px)]"><h1 className="display text-[26px]">Profil</h1></div>
      <div className="px-5 pt-5 flex items-center gap-3.5">
        <Avatar name={p.profile?.fullName || p.user.name} size={56} />
        <div className="min-w-0">
          <div className="text-[17px] font-bold truncate">{p.profile?.fullName || p.user.name}</div>
          <div className="text-sm truncate" style={{ color: C.mute }}>{p.user.email}</div>
        </div>
      </div>
      <div className="px-5 pt-6 flex flex-col gap-3">
        <Card>
          <ListRow first icon="user" title="Mes informations" onClick={p.onEditIdentity} />
          {contract && <ListRow icon="file" title="Mon dernier contrat" onClick={() => p.onOpenContract(contract)} />}
          <ListRow icon="bell" title="Mes notifications" onClick={p.nav.onActivity} />
        </Card>
        <Card>
          <ListRow first icon="pin" title="Mes adresses" onClick={p.nav.onAdresses} />
          <ListRow icon="glass" title="Films et séries" onClick={p.nav.onFilms} />
        </Card>
        <div className="rounded-2xl p-4" style={{ background: C.ochreSoft }}>
          <div className="text-[15px] font-bold">Toi aussi, prête à tes proches</div>
          <div className="text-[13.5px] leading-snug mt-1" style={{ color: C.text2 }}>Contrat signé avec le doigt, rappels automatiques, suivi des remboursements.</div>
          <Button className="mt-3" onClick={p.onBecomeLender}>Prêter à mes proches</Button>
        </div>
        <Card>
          <ListRow first icon="file" title="Conditions d'utilisation" onClick={() => p.onLegal('cgu')} />
          <ListRow icon="lock" title="Confidentialité" onClick={() => p.onLegal('privacy')} />
        </Card>
        <InstallButton className="w-full" />
        <Button variant="danger" onClick={p.onLogout}><Icon name="logout" size={20} /> Se déconnecter</Button>
        <Note>CKMoney est un outil personnel de suivi de prêts entre proches. Il ne détient aucun fonds.</Note>
      </div>
    </Screen>
  );
};
