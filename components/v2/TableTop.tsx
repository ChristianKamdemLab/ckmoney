import React, { useEffect, useState } from 'react';
import { C, Icon } from './ui';
import { InfoDay, InfoScope, SCOPE_LABEL, infoTitle } from '../../utils/infoDuJour';
import { frTypo } from '../../utils/articleText';
import { Film } from '../../utils/films';
import { MotState, tableLetters } from '../../utils/table';
import { SHADOW } from './tableLook';

// « La table » (21/12, maquette F choisie par Christian) : le haut de l'accueil est une table vue d'en haut,
// chaque rubrique est un objet à toucher. Étape 1 : la table du matin, visible par Christian seul.
// À venir : l'ardoise des prêts (étape 2) et la table du vendredi soir (étape 3).

const DOT: Record<InfoScope, string> = { cameroun: C.teal, afrique: C.ochre, monde: C.coral };

/** Les objets se posent un par un à l'ouverture de l'appli, pas à chaque retour sur l'accueil. */
let alreadySet = false;

interface Props {
  name: string; dateLabel: string; unread: number; avatar: React.ReactNode;
  day?: InfoDay; ready: boolean;
  alert: string | null;
  mot: { state: MotState; line: string };
  radio: string; friday: string; film?: Film;
  onActivity: () => void; onProfile: () => void; onLoans: () => void; onInfo: (s?: InfoScope) => void; onActu: () => void;
  onMot: () => void; onRadio: () => void; onFriday: () => void; onFilms: () => void;
}

const Coffee = () => (
  <svg aria-hidden="true" width="136" height="144" viewBox="0 0 170 180" className="absolute pointer-events-none z-[2]" style={{ right: -34, top: -26 }}>
    <g transform="rotate(14 92 88)">
      <rect x="34" y="42" width="116" height="116" fill={C.ochreText} opacity=".28" /><rect x="26" y="32" width="116" height="116" fill={C.night} />
      <path d="M34 40H134V140H34ZM84 40 134 90 84 140 34 90Z" fill="none" stroke={C.nightText} strokeWidth="2.5" strokeDasharray="5 4" />
    </g>
    <circle cx="96" cy="98" r="50" fill={C.night} opacity=".35" /><circle cx="90" cy="90" r="50" fill="#fff" /><circle cx="90" cy="90" r="42" fill={C.soft} />
    <rect x="28" y="106" width="34" height="16" rx="8" transform="rotate(-38 45 114)" fill={C.coral} />
    <circle cx="90" cy="90" r="34" fill={C.coral} /><circle cx="90" cy="90" r="27" fill="#4A2412" />
    <path d="M72 84A19 19 0 0 1 92 71" fill="none" stroke="#B07A50" strokeWidth="4" strokeLinecap="round" />
    <path className="ck-steam" d="M80 84c-8-9 8-15 0-25M98 80c-8-9 8-15 0-25" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".6" />
  </svg>
);

export const RadioFace: React.FC<{ wide?: boolean }> = ({ wide }) => {
  const w = wide ? 322 : 150;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 54`} className="block w-full">
      <rect width={w} height="54" rx="8" fill={C.night} />
      {wide && <><path d="M118 27H262" stroke={C.nightMute} strokeWidth="2" />{[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${124 + i * 22} ${i % 3 ? 22 : 17}V27`} stroke={C.nightMute} strokeWidth="2" />)}<path d="M176 11V43" stroke={C.mango} strokeWidth="4" strokeLinecap="round" /></>}
      <path d={['13', '22', '31', '40'].map(y => `M14 ${y}H${wide ? 96 : 76}`).join('')} stroke={C.coral} strokeWidth="4" strokeLinecap="round" />
      <circle cx={w - 36} cy="27" r="19" fill={C.nightText} /><path d={`M${w - 36} 27 ${w - 26} 15`} stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
};

const TableTop: React.FC<Props> = p => {
  const [setting] = useState(() => !alreadySet);
  useEffect(() => { alreadySet = true; }, []);
  // L'objet n° i : posé un peu après le précédent, légèrement de travers
  const obj = (i: number, tilt: number, cls = '', style: React.CSSProperties = {}) => ({
    className: `ck-obj${setting ? ' ck-set' : ''} ${cls}`,
    style: { transform: `rotate(${tilt}deg)`, animationDelay: `${i * 0.08}s`, ...style },
  });
  const letters = tableLetters(p.mot.state);
  const found = p.mot.state === 'trouve';

  return (
    <div className="relative overflow-hidden px-[18px] pb-8" style={{ background: C.mango, color: C.ink }}>
      {/* Le soleil sur le bois */}
      <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(155deg, #FFD06A 0 38%, transparent 38.1%)' }} />
      <div className="relative">
        <div className="flex items-start justify-between pt-[max(env(safe-area-inset-top),18px)]">
          <div className="min-w-0 pr-3">
            <h1 className="display text-[24px] leading-[30px] break-words">Bonjour<br />{p.name}</h1>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={p.onActivity} aria-label={p.unread ? `Notifications, ${p.unread} nouvelles` : 'Notifications'} className="relative w-11 h-11 rounded-full flex items-center justify-center" style={{ background: C.card }}>
              <Icon name="bell" size={21} />
              {p.unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[12px] font-extrabold flex items-center justify-center" style={{ background: C.red, color: '#fff' }}>{p.unread > 9 ? '9+' : p.unread}</span>}
            </button>
            <button onClick={p.onProfile} aria-label="Mon profil" className="rounded-full">{p.avatar}</button>
          </div>
        </div>

        {/* En attendant l'ardoise (étape 2) : la même alerte que l'accueil classique, sur un bout de papier */}
        {p.alert && (
          <button onClick={p.onLoans} {...obj(0, 0.6, 'mt-4 w-full min-h-[48px] px-4 py-2.5 flex items-center gap-3 text-left', { boxShadow: `6px 7px 0 ${SHADOW}`, background: C.card, color: C.red, border: `2px solid ${C.red}` })}>
            <span className="shrink-0"><Icon name="alert" size={20} /></span>
            <span className="flex-1 text-[14px] font-extrabold leading-snug">Prêts : {p.alert}</span>
            <span className="shrink-0"><Icon name="chevron" size={18} /></span>
          </button>
        )}

        {/* Le journal, et le café sur son sous-verre */}
        <div className="relative mt-6 mr-5">
          <Coffee />
          <div {...obj(1, -2, '', { background: '#FBF8F1', boxShadow: `10px 12px 0 ${SHADOW}` })}>
            <div className="px-[18px] pt-[18px] pb-1">
              <h2 className="display text-[22px] leading-[27px] pr-[72px]">{p.day ? infoTitle(p.day.items.length).replace(/ en (\d+) /, ' en\u00a0$1\u00a0') : 'Le journal'}</h2>
              <div className="mt-2 py-1 text-[12px] font-semibold first-letter:uppercase" style={{ borderTop: `3px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}` }}>{p.dateLabel}</div>
              {p.day ? p.day.items.map((it, i) => (
                <button key={it.scope} onClick={() => p.onInfo(it.scope)} aria-label={`${SCOPE_LABEL[it.scope]} : ${it.title}`} className="w-full min-h-[44px] py-2.5 flex items-stretch gap-3 text-left" style={{ borderTop: i ? `1px solid ${C.border}` : undefined }}>
                  <span aria-hidden="true" className="w-2 shrink-0" style={{ background: DOT[it.scope] }} />
                  <span className="min-w-0 text-[16px] leading-[21px] font-extrabold line-clamp-3">{frTypo(it.title)}</span>
                </button>
              )) : p.ready
                ? <p className="py-4 text-[15px] leading-relaxed font-semibold" style={{ color: C.text2 }}>L'édition du jour n'est pas encore arrivée.</p>
                : <div aria-hidden="true" className="py-3 flex flex-col gap-4 animate-pulse">{[0, 1, 2].map(i => <span key={i} className="block h-[42px]" style={{ background: C.soft }} />)}</div>}
              <button onClick={() => p.day ? p.onInfo() : p.onActu()} className="min-h-[44px] pr-4 text-[15px] font-extrabold" style={{ color: C.ochreText }}>{p.day ? 'Ouvrir le journal' : 'Voir les dernières nouvelles'}</button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 items-start">
          {/* Le mot du jour */}
          <button onClick={p.onMot} {...obj(2, 1.5, 'text-left')}>
            <span aria-hidden="true" className="grid grid-cols-3 gap-2 max-w-[156px]">
              {letters.map((l, i) => (
                <span key={i} className="display aspect-square rounded-lg flex items-center justify-center text-[19px]"
                  style={{ transform: `rotate(${[-5, 3, -2, 4, -4, 6][i]}deg)`, boxShadow: `5px 6px 0 ${SHADOW}`, ...(found ? { background: C.teal, color: C.ink } : l === '?' ? { background: C.night, color: C.mango } : { background: C.card, color: C.ink }) }}>{l}</span>
              ))}
            </span>
            <span className="block mt-3.5 text-[16px] font-extrabold leading-[21px]">Le mot du jour</span>
            <span className="block text-[13px] font-semibold leading-[18px]">{p.mot.line}</span>
          </button>

          {/* Radio CK */}
          <button onClick={p.onRadio} {...obj(3, 3, 'rounded-[18px] p-3.5 text-left', { background: C.coral, boxShadow: `9px 11px 0 ${SHADOW}` })}>
            <RadioFace />
            <span className="block mt-1.5 text-[16px] font-extrabold leading-[21px]">Radio CK</span>
            <span className="block text-[13px] font-semibold leading-[18px]">{p.radio}</span>
          </button>

          {/* Le billet du Vendredi Show */}
          <button onClick={p.onFriday} {...obj(4, -3, 'relative min-h-[92px] rounded-xl px-[18px] text-left', { background: C.teal, boxShadow: `8px 9px 0 ${SHADOW}` })}>
            {['left', 'right'].map(s => <span key={s} aria-hidden="true" className="absolute top-1/2 -mt-[9px] w-[18px] h-[18px] rounded-full" style={{ [s]: -9, background: C.mango }} />)}
            <span className="block text-[16px] font-extrabold leading-[21px]">Vendredi Show</span>
            <span className="block text-[13px] font-semibold leading-[18px]">{p.friday}</span>
          </button>

          {/* Le clap de cinéma : seulement s'il y a un film à montrer */}
          {p.film && (
            <button onClick={p.onFilms} {...obj(5, 2.5, 'min-h-[92px] rounded-[10px] overflow-hidden text-left', { background: C.night, color: C.nightText, boxShadow: `8px 9px 0 ${SHADOW}` })}>
              <span aria-hidden="true" className="block h-[26px]" style={{ background: `repeating-linear-gradient(120deg, ${C.night} 0 18px, ${C.nightText} 18px 36px)`, borderBottom: `4px solid ${C.coral}` }} />
              <span className="block px-3.5 pt-2 pb-2.5">
                <span className="block text-[16px] font-extrabold leading-[21px] truncate">{p.film.title}</span>
                <span className="block text-[13px] font-semibold leading-[18px]" style={{ color: C.mango }}>Noté {String(p.film.rating).replace('.', ',')} sur 10</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/** Si la table casse, l'accueil classique prend sa place : jamais d'écran blanc. */
export class TableGuard extends React.Component<{ fallback: React.ReactNode; children?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('La table', e); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default TableTop;
