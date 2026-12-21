import React, { createContext, useContext } from 'react';
import { C, Icon, IconName, ShareBar } from './ui';

// Le style de « La table » dans toute l'appli (21/12, demandé par Christian) : l'accueil entier et les cinq
// onglets. En haut de chaque onglet, un bandeau mangue avec son objet ; dessous, des papiers droits et
// lisibles. Allumé par le même réglage que la table (App.tsx) ; sinon, l'appli classique.

export const TableLook = createContext(false);
export const useTable = () => useContext(TableLook);

export const SHADOW = 'rgba(122,74,0,.28)';
export const PAPER = '#FBF8F1';
/** La nappe, plus claire, sous les listes. */
export const CLOTH = '#FFF1D1';
const SOFT_SHADOW = 'rgba(122,74,0,.16)';

/** Le haut d'un onglet : le bois mangue, le soleil, le titre à la même place partout, et l'objet à droite. */
export const TableBand: React.FC<{ title: string; sub?: React.ReactNode; right?: React.ReactNode; object?: React.ReactNode; children?: React.ReactNode }> = ({ title, sub, right, object, children }) => (
  <div className="relative overflow-hidden px-5 pb-6 mb-4" style={{ background: C.mango, color: C.ink }}>
    <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(155deg, #FFD06A 0 38%, transparent 38.1%)' }} />
    <div className="relative pt-[max(env(safe-area-inset-top),22px)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="display text-[26px] leading-tight">{title}</h1>
          {sub && <div className="text-[14px] leading-snug mt-1.5 font-semibold">{sub}</div>}
        </div>
        {(object || right) && <div className="shrink-0 flex items-start gap-2">{object}{right}</div>}
      </div>
      {children}
    </div>
  </div>
);

/** Un papier posé bien droit : les listes et les cartes à lire. */
export const Paper: React.FC<{ children: React.ReactNode; className?: string; style?: React.CSSProperties }> = ({ children, className = '', style }) => (
  <div className={`rounded-[4px] ${className}`} style={{ background: C.card, boxShadow: `5px 6px 0 ${SOFT_SHADOW}`, ...style }}>{children}</div>
);

/** Un bout de ruban adhésif : le jour dans l'Actu, les titres de section. */
export const Tape: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-3.5 py-[5px] text-[13px] font-extrabold first-letter:uppercase" style={{ background: C.mango, color: C.ink, transform: 'rotate(-1.5deg)', clipPath: 'polygon(0 0, 3px 25%, 0 50%, 3px 75%, 0 100%, 100% 100%, calc(100% - 3px) 75%, 100% 50%, calc(100% - 3px) 25%, 100% 0)' }}>{children}</span>
);

/** Le journal plié (Actu). */
export const PaperRoll = () => (
  <svg aria-hidden="true" width="104" height="86" viewBox="0 0 104 86" className="-mt-1 -mr-1">
    <g transform="rotate(9 52 43)">
      <rect x="15" y="17" width="80" height="58" fill={C.ochreText} opacity=".28" />
      <rect x="8" y="9" width="80" height="58" fill={PAPER} />
      <rect x="15" y="16" width="66" height="9" fill={C.ink} />
      <rect x="15" y="31" width="28" height="29" fill={C.teal} />
      <path d="M49 34H81M49 42H81M49 50H81M49 58H70" stroke={C.ink} strokeWidth="3.5" />
      <path d="M88 9V67L94 63V13Z" fill={C.border} />
    </g>
  </svg>
);

/** Deux assiettes et leurs couverts (Entre amis). */
export const Plates = () => (
  <svg aria-hidden="true" width="118" height="84" viewBox="0 0 118 84" className="-mr-3 -mt-1">
    <circle cx="82" cy="47" r="33" fill={C.ochreText} opacity=".28" /><circle cx="77" cy="40" r="33" fill="#fff" /><circle cx="77" cy="40" r="22" fill={C.teal} />
    <circle cx="42" cy="55" r="27" fill={C.ochreText} opacity=".28" /><circle cx="38" cy="49" r="27" fill="#fff" /><circle cx="38" cy="49" r="17" fill={C.coral} />
    <path d="M4 26V44M8 26V44M12 26V44M4 44H12M8 44V74" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />
  </svg>
);

/** L'ardoise des prêts : cadre de bois, texte à la craie. */
export const Slate: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative rounded-[10px] p-[9px]" style={{ background: '#A0632A', boxShadow: `9px 11px 0 ${SHADOW}` }}>
    <div className="relative overflow-hidden rounded-[4px] px-4 pt-4 pb-4" style={{ background: '#1D2733', color: C.nightText }}>
      <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(115deg, transparent 0 55%, rgba(255,255,255,.05) 55% 72%, transparent 72%)' }} />
      <div className="relative">{children}</div>
    </div>
    <span aria-hidden="true" className="absolute right-6 -bottom-[7px] w-11 h-[9px] rounded-[3px]" style={{ background: C.nightText, transform: 'rotate(-4deg)' }} />
  </div>
);

/** Une carte à jouer : un jeu. */
export const PlayingCard: React.FC<{ letter: string; label: string; color: string; tilt?: number; onClick: () => void }> = ({ letter, label, color, tilt = 0, onClick }) => (
  <button onClick={onClick} className="ck-obj relative rounded-[10px] w-full h-[132px] px-2 pt-2 pb-2.5 flex flex-col items-center" style={{ background: C.card, color: C.ink, transform: `rotate(${tilt}deg)`, boxShadow: `6px 7px 0 ${SHADOW}` }}>
    <span aria-hidden="true" className="display self-start text-[14px] leading-none pl-0.5 pt-0.5" style={{ color }}>{letter}</span>
    <span aria-hidden="true" className="display flex-1 flex items-center text-[38px] leading-none" style={{ color }}>{letter}</span>
    <span className="text-[13.5px] font-extrabold leading-tight text-center">{label}</span>
  </button>
);

/** Une photo tirée sur papier : un lieu, un film. */
export const Photo: React.FC<{ img?: string; icon?: IconName; title: string; sub?: string; tilt?: number; badge?: React.ReactNode; onClick: () => void }> = ({ img, icon, title, sub, tilt = 0, badge, onClick }) => (
  <button onClick={onClick} className="ck-obj shrink-0 w-[216px] p-2 pb-3 text-left" style={{ background: C.card, color: C.ink, transform: `rotate(${tilt}deg)`, boxShadow: `6px 7px 0 ${SHADOW}` }}>
    <span className="relative overflow-hidden block aspect-video" style={{ background: C.night, color: C.mango }}>
      <span className="absolute inset-0 flex items-center justify-center">{icon ? <Icon name={icon} size={30} /> : <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>}</span>
      {img && <img src={img} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />}
    </span>
    <span className="flex items-center gap-2 mt-2 px-1"><span className="flex-1 min-w-0 truncate text-[15px] font-extrabold leading-[1.3]">{title}</span>{badge}</span>
    {sub && <span className="block px-1 text-[12.5px] truncate" style={{ color: C.mute }}>{sub}</span>}
  </button>
);

/** L'invitation : une carte postale timbrée. */
export const Postcard: React.FC<{ url: string; text: string; onToast: (m: string) => void }> = ({ url, text, onToast }) => (
  <div className="p-2" style={{ background: C.card, color: C.ink, boxShadow: `9px 11px 0 ${SHADOW}` }}>
    <div className="px-3.5 pt-3.5 pb-1" style={{ border: `2px solid ${C.teal}` }}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="display text-[18px] leading-tight">Une place est libre</div>
          <p className="text-[14px] leading-snug mt-1.5 font-semibold" style={{ color: C.text2 }}>Invite un ami sur CKMoney : l’actu, le mot du jour, les films, les sorties. Rien à voir avec un prêt.</p>
        </div>
        <span aria-hidden="true" className="shrink-0 p-[4px]" style={{ border: `2px dashed ${C.border}`, transform: 'rotate(4deg)' }}>
          <span className="w-[46px] h-[54px] flex items-center justify-center display text-[15px]" style={{ background: C.coral, color: C.ink }}>CK</span>
        </span>
      </div>
      <div className="mt-3.5"><ShareBar url={url} text={text} onToast={onToast} /></div>
    </div>
  </div>
);
