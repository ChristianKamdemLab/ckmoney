import React, { useEffect, useState } from 'react';
import { C, Icon } from './ui';
import { InfoDay, InfoScope, SCOPE_LABEL, infoTitle } from '../../utils/infoDuJour';
import { frTypo } from '../../utils/articleText';
import { MotState, tableLetters, feastGreeting } from '../../utils/table';
import { SHADOW, NIGHT_SHADOW, PAPER } from './tableLook';
import { ZONE_COLOR } from './pressLook';

// « La table » (21/12, maquette F choisie par Christian) : le haut de l'accueil est une table vue d'en haut,
// chaque rubrique est un objet à toucher. Le vendredi à partir de 14 h (chaque soir pendant les fêtes), la même table sous la lampe, avec le
// Vendredi Show en premier. L'ardoise des prêts est dans Ardoise.tsx.

/** Les objets se posent un par un à l'ouverture de l'appli, pas à chaque retour sur l'accueil. */
let alreadySet = false;

interface Props {
  name: string; dateLabel: string; unread: number; avatar: React.ReactNode;
  day?: InfoDay; ready: boolean;
  alert: string | null;
  mot: { state: MotState; line: string };
  radio: string;
  onActivity: () => void; onProfile: () => void; onLoans: () => void; onInfo: (s?: InfoScope) => void; onActu: () => void;
  onMot: () => void; onRadio: () => void;
  night?: boolean; birthday?: boolean; coming: number; when: string; snow?: boolean; onFriday: () => void;
  slate?: React.ReactNode; friday?: React.ReactNode;
}

const Coffee: React.FC<{ night?: boolean }> = ({ night }) => (
  <svg aria-hidden="true" width="136" height="144" viewBox="0 0 170 180" className="absolute pointer-events-none z-[2]" style={{ right: -34, top: -26 }}>
    <g transform="rotate(14 92 88)">
      <rect x="34" y="42" width="116" height="116" fill={C.ochreText} opacity=".28" /><rect x="26" y="32" width="116" height="116" fill={night ? C.teal : C.night} />
      <path d="M34 40H134V140H34ZM84 40 134 90 84 140 34 90Z" fill="none" stroke={C.nightText} strokeWidth="2.5" strokeDasharray="5 4" />
    </g>
    <circle cx="96" cy="98" r="50" fill={C.night} opacity=".35" /><circle cx="90" cy="90" r="50" fill="#fff" /><circle cx="90" cy="90" r="42" fill={C.soft} />
    <rect x="28" y="106" width="34" height="16" rx="8" transform="rotate(-38 45 114)" fill={C.coral} />
    <circle cx="90" cy="90" r="34" fill={C.coral} /><circle cx="90" cy="90" r="27" fill="#4A2412" />
    <path d="M72 84A19 19 0 0 1 92 71" fill="none" stroke="#B07A50" strokeWidth="4" strokeLinecap="round" />
    <path className="ck-steam" d="M80 84c-8-9 8-15 0-25M98 80c-8-9 8-15 0-25" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".6" />
  </svg>
);

/** La neige des fêtes (28/12) : derrière les objets, sans jamais prendre le doigt. Chaque flocon est au bas d'une
 *  colonne aussi haute que la table ; seule la colonne glisse (transform), donc rien n'est recalculé. */
const Snow = () => (
  <span aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
    {Array.from({ length: 20 }, (_, i) => {
      const size = [9, 14, 11, 18][i % 4], time = 11 + (i * 5) % 8;
      return (
        <span key={i} className="ck-flake absolute top-0 h-full flex items-end" style={{ left: `${(i * 37 + 4) % 97}%`, width: size, animationDuration: `${time}s`, animationDelay: `${-((i * 3.7) % time)}s` }}>
          <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" style={{ opacity: [.9, .7, .8, .6][i % 4] }}><path d="M10 1V19M2.200 5.500 17.800 14.500M17.800 5.500 2.200 14.500" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" /></svg>
        </span>
      );
    })}
  </span>
);

/** Le cocktail (choix de Christian, 21/12) : des proches sortent vendredi (ou ce soir). Le nombre seulement, jamais de prénom. */
const Cocktail: React.FC<{ n: number; when: string; onClick: () => void }> = ({ n, when, onClick }) => (
  <button onClick={onClick} aria-label={`${n} ${n > 1 ? 'proches viennent' : 'proche vient'} ${when}, voir le Vendredi Show`} className="ck-obj absolute z-[2] flex flex-col items-end" style={{ right: -22, bottom: -34 }}>
    <svg aria-hidden="true" width="69" height="80" viewBox="0 0 84 98" className="mr-3">
      <ellipse cx="46" cy="91" rx="24" ry="5" fill={C.night} opacity=".3" />
      <path d="M58 26 70 4" stroke={C.teal} strokeWidth="4" strokeLinecap="round" />
      <path d="M8 20H76L42 58Z" fill="#fff" stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M17 28H67L42 55Z" fill={C.coral} />
      <path d="M42 58V86" stroke={C.ink} strokeWidth="4" /><path d="M24 88H60" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      <circle cx="16" cy="19" r="13" fill={C.mango} stroke={C.ink} strokeWidth="2.5" /><circle cx="16" cy="19" r="8.5" fill="#FFF1D1" /><path d="M16 10.500V27.500M8.600 14.700 23.400 23.300M8.600 23.300 23.400 14.700" stroke={C.mango} strokeWidth="2.2" />
      <circle cx="36" cy="37" r="2.500" fill="#fff" opacity=".8" /><circle cx="46" cy="42" r="2" fill="#fff" opacity=".8" />
    </svg>
    <span className="mt-2.5 px-2.5 py-[3px] rounded-full text-[12px] font-extrabold whitespace-nowrap" style={{ background: C.ink, color: '#fff' }}>{n} {n > 1 ? 'viennent' : 'vient'} {when}</span>
  </button>
);

/** Le gâteau : le jour de mon anniversaire. */
const Cake = () => (
  <svg aria-hidden="true" width="92" height="84" viewBox="0 0 92 84" className="shrink-0">
    <ellipse cx="50" cy="74" rx="40" ry="9" fill={C.night} opacity=".3" /><ellipse cx="46" cy="70" rx="42" ry="9" fill="#fff" />
    <path d="M14 40H78V66a32 7 0 0 1-64 0Z" fill={C.coral} /><path d="M14 52H78" stroke={PAPER} strokeWidth="5" />
    <path d="M12 40a34 9 0 0 1 68 0c0 8-9 9-10 3-1 9-12 9-13 1-2 9-13 9-14 0-2 8-12 8-14 0-2 6-17 6-17-4Z" fill={PAPER} />
    {[28, 46, 64].map((x, i) => <g key={x}><rect x={x - 2.5} y={i === 1 ? 14 : 18} width="5" height="19" rx="2" fill={i === 1 ? C.mango : C.teal} stroke={C.ink} strokeWidth="1" /><path d={`M${x} ${i === 1 ? 2 : 6}c5 6 3 10 0 10s-5-4 0-10Z`} fill={C.coral} stroke={C.ink} strokeWidth="1" /></g>)}
  </svg>
);

export const RadioFace: React.FC<{ wide?: boolean; station?: number }> = ({ wide, station = 0 }) => {
  const w = wide ? 322 : 150;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 54`} className="block w-full">
      <rect width={w} height="54" rx="8" fill={C.night} />
      {wide && <><path d="M118 27H262" stroke={C.nightMute} strokeWidth="2" />{[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${124 + i * 22} ${i % 3 ? 22 : 17}V27`} stroke={C.nightMute} strokeWidth="2" />)}{/* L'aiguille va à la station choisie ; le bouton tourne avec elle */}<path className="ck-needle" d="M146 11V43" stroke={C.mango} strokeWidth="4" strokeLinecap="round" style={{ transform: `translateX(${station * 29}px)` }} /></>}
      <path d={['13', '22', '31', '40'].map(y => `M14 ${y}H${wide ? 96 : 76}`).join('')} stroke={C.coral} strokeWidth="4" strokeLinecap="round" />
      <circle cx={w - 36} cy="27" r="19" fill={C.nightText} /><path className="ck-needle" d={`M${w - 36} 27 ${w - 26} 15`} stroke={C.ink} strokeWidth="4" strokeLinecap="round" style={{ transformOrigin: `${w - 36}px 27px`, transform: `rotate(${station * 50}deg)` }} />
    </svg>
  );
};

const TableTop: React.FC<Props> = p => {
  const [setting] = useState(() => !alreadySet);
  useEffect(() => { alreadySet = true; }, []);
  // Un mot d'accueil, une seule fois : il part au premier objet touché
  const [note, setNote] = useState(() => { try { return !localStorage.getItem('ck_table_note'); } catch { return false; } });
  const touched = (e: React.MouseEvent) => { if (!note || !(e.target as HTMLElement).closest('button, a')) return; setTimeout(() => setNote(false), 0); try { localStorage.setItem('ck_table_note', '1'); } catch { /* stockage indisponible */ } };
  // L'objet n° i : posé un peu après le précédent, légèrement de travers
  const obj = (i: number, tilt: number, cls = '', style: React.CSSProperties = {}) => ({
    className: `ck-obj${setting ? ' ck-set' : ''} ${cls}`,
    style: { transform: `rotate(${tilt}deg)`, animationDelay: `${i * 0.05}s`, ...style },
  });
  const feast = feastGreeting();
  const night = !!p.night, shadow = night ? NIGHT_SHADOW : SHADOW;
  const letters = tableLetters(p.mot.state);
  const found = p.mot.state === 'trouve';

  return (
    <div onClickCapture={touched} className="relative overflow-hidden px-[18px] pb-8" style={{ background: night ? C.night : C.mango, color: night ? C.nightText : C.ink }}>
      {/* Le soleil sur le bois ; le vendredi soir, la lampe au-dessus de la table */}
      {night ? <span aria-hidden="true" className="absolute left-1/2 top-[330px]">
        {([[660, '#151E45'], [510, '#202B5C'], [360, '#2F3C78']] as const).map(([d, bg]) => <span key={d} className={`absolute rounded-full ${d === 360 ? 'ck-lamp' : ''}`} style={{ width: d, height: d, left: -d / 2, top: -d / 2, background: bg }} />)}
      </span> : <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(155deg, #FFD06A 0 38%, transparent 38.1%)' }} />}
      {p.snow && <Snow />}
      <div className="relative">
        <div className="flex items-start justify-between pt-[max(env(safe-area-inset-top),18px)]">
          <div className="min-w-0 pr-3">
            <h1 className="display text-[24px] leading-[30px] break-words">{feast ? <>{feast}<br />{p.name} !</> : night ? <>On sort<br />ce soir ?</> : <>Bonjour<br />{p.name}</>}</h1>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={p.onActivity} aria-label={p.unread ? `Notifications, ${p.unread} nouvelles` : 'Notifications'} className="relative w-11 h-11 rounded-full flex items-center justify-center" style={{ background: C.card, color: C.ink }}>
              <Icon name="bell" size={21} />
              {p.unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[12px] font-extrabold flex items-center justify-center" style={{ background: C.red, color: '#fff' }}>{p.unread > 9 ? '9+' : p.unread}</span>}
            </button>
            <button onClick={p.onProfile} aria-label="Mon profil" className="rounded-full">{p.avatar}</button>
          </div>
        </div>

        {note && (
          <div className="mt-4 mx-1 pl-4 pr-1.5 py-1 flex items-center gap-2" style={{ background: C.teal, color: C.ink, transform: 'rotate(.6deg)', boxShadow: `5px 6px 0 ${shadow}` }}>
            <span className="flex-1 py-1.5 text-[14.5px] leading-snug font-bold">Bienvenue à table ! Touche les objets pour les ouvrir.</span>
            <button aria-label="Fermer ce mot" className="w-11 h-11 shrink-0 flex items-center justify-center"><Icon name="close" size={18} /></button>
          </div>
        )}

        {p.birthday && <div {...obj(0, 0, 'mt-4 flex items-center gap-3')}><Cake /><span className="display text-[18px] leading-[24px]">Joyeux anniversaire {p.name} !</span></div>}

        {p.slate}

        {/* Ce que l'ardoise ne dit pas : une demande à traiter, un contrat à signer */}
        {p.alert && (
          <button onClick={p.onLoans} {...obj(0, 0.6, 'mt-4 w-full min-h-[48px] px-4 py-2.5 flex items-center gap-3 text-left', { boxShadow: `6px 7px 0 ${shadow}`, background: C.card, color: C.red, border: `2px solid ${C.red}` })}>
            <span className="shrink-0"><Icon name="alert" size={20} /></span>
            <span className="flex-1 text-[14px] font-extrabold leading-snug">Prêts : {p.alert}</span>
            <span className="shrink-0"><Icon name="chevron" size={18} /></span>
          </button>
        )}

        {p.friday && <div className="-mx-[18px]">{p.friday}</div>}

        {/* Le journal, et le café sur son sous-verre */}
        <div className="relative mt-6 mr-5">
          <Coffee night={night} />
          <div {...obj(1, -2, '', { background: PAPER, color: C.ink, boxShadow: `10px 12px 0 ${shadow}` })}>
            <div className="px-[18px] pt-[18px] pb-1">
              <h2 className="display text-[22px] leading-[27px] pr-[72px]">{p.day ? infoTitle(p.day.items.length).replace(/ en (\d+) /, ' en\u00a0$1\u00a0') : 'Le journal'}</h2>
              <div className="mt-2 py-1 text-[12px] font-semibold first-letter:uppercase" style={{ borderTop: `3px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}` }}>{p.dateLabel}</div>
              {p.day ? p.day.items.map((it, i) => (
                <button key={it.scope} onClick={() => p.onInfo(it.scope)} aria-label={`${SCOPE_LABEL[it.scope]} : ${it.title}`} className="w-full min-h-[44px] py-2.5 flex items-stretch gap-3 text-left" style={{ borderTop: i ? `1px solid ${C.border}` : undefined }}>
                  <span aria-hidden="true" className="w-2 shrink-0" style={{ background: ZONE_COLOR[it.scope] }} />
                  <span className="min-w-0 text-[16px] leading-[21px] font-extrabold line-clamp-3">{frTypo(it.title)}</span>
                </button>
              )) : p.ready
                ? <p className="py-4 text-[15px] leading-relaxed font-semibold" style={{ color: C.text2 }}>L'édition du jour n'est pas encore arrivée.</p>
                : <div aria-hidden="true" className="py-3 flex flex-col gap-4 animate-pulse">{[0, 1, 2].map(i => <span key={i} className="block h-[42px]" style={{ background: C.soft }} />)}</div>}
              <button onClick={() => p.day ? p.onInfo() : p.onActu()} className={`min-h-[44px] pr-4 text-[15px] font-extrabold ${p.coming ? 'mt-7' : ''}`} style={{ color: C.ochreText }}>{p.day ? 'Ouvrir le journal' : 'Voir les dernières nouvelles'}</button>
            </div>
          </div>
          {p.coming > 0 && <Cocktail n={p.coming} when={p.when} onClick={p.onFriday} />}
        </div>

        <div className={`${p.coming ? 'mt-12' : 'mt-8'} grid grid-cols-2 gap-x-5 gap-y-7 items-start`}>
          {/* Le mot du jour */}
          <button onClick={p.onMot} {...obj(2, 1.5, 'text-left')}>
            <span aria-hidden="true" className="grid grid-cols-3 gap-2 max-w-[156px]">
              {letters.map((l, i) => (
                <span key={i} className="display aspect-square rounded-lg flex items-center justify-center text-[19px]"
                  style={{ transform: `rotate(${[-5, 3, -2, 4, -4, 6][i]}deg)`, boxShadow: `5px 6px 0 ${shadow}`, ...(found ? { background: C.teal, color: C.ink } : l === '?' ? (night ? { background: C.mango, color: C.ink } : { background: C.night, color: C.mango }) : { background: C.card, color: C.ink }) }}>{l}</span>
              ))}
            </span>
            <span className="block mt-3.5 text-[16px] font-extrabold leading-[21px]">Le mot du jour</span>
            <span className="block text-[13px] font-semibold leading-[18px]">{p.mot.line}</span>
          </button>

          {/* Radio CK */}
          <button onClick={p.onRadio} {...obj(3, 3, 'rounded-[18px] p-3.5 text-left', { background: C.coral, color: C.ink, boxShadow: `9px 11px 0 ${shadow}` })}>
            <RadioFace />
            <span className="block mt-1.5 text-[16px] font-extrabold leading-[21px]">Radio CK</span>
            <span className="block text-[13px] font-semibold leading-[18px]">{p.radio}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/** Si la table casse, un haut d'accueil tout simple prend sa place : jamais d'écran blanc. */
export class TableGuard extends React.Component<{ fallback: React.ReactNode; children?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('La table', e); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default TableTop;
