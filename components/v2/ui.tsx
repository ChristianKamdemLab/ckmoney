import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { registerBack } from '../../utils/backNav';
import { avecPremier } from '../../utils/dates';

// Briques d'interface CKMoney v2, charte « Ndop la nuit » (20/11/2026) : l'indigo du ndop, les aplats
// du wax (mangue, corail, turquoise), titres en Unbounded, texte en Manrope ; coins peu arrondis.

export const C = {
  ink: '#0E1533', ochre: '#F2A71B', ochreText: '#7A4A00', ochreSoft: '#FFF1D1', bg: '#F5F3EE', card: '#FFFFFF',
  line: '#ECEAE4', border: '#DEDBD2', mute: '#5B6285', text2: '#2E3455', green: '#1F7A55', greenSoft: '#E3F1EA',
  red: '#B42318', redSoft: '#FCE4E1', soft: '#ECEEF6',
  // Ndop la nuit
  night: '#0E1533', nightCard: '#19224A', nightText: '#F7F3EA', nightMute: '#A9B1D6',
  mango: '#FFC23D', coral: '#FF5C7A', teal: '#1FB5A6',
};
/** Le style de « La table » est-il allumé ? (App.tsx) Les briques communes ci-dessous (fond, cartes, en-têtes,
 *  notes) le suivent ; les jeux, les contrats et les formulaires de prêt restent en dehors. */
export const TableLook = createContext(false);
export const useTable = () => useContext(TableLook);
/** La nappe, sous les papiers. */
export const CLOTH = '#FFF1D1';
export const SOFT_SHADOW = 'rgba(122,74,0,.16)';

export const Screen: React.FC<{ children: React.ReactNode; bottomPad?: boolean; bg?: string }> = ({ children, bottomPad, bg }) => {
  const table = useTable();
  return (
  <div className="min-h-[100dvh] w-full flex justify-center" style={{ background: bg || (table ? CLOTH : C.bg), color: C.ink }}>
    <div className={`w-full max-w-[480px] flex flex-col min-h-[100dvh] ${bottomPad ? 'pb-40' : ''}`}>{children}</div>
  </div>
  );
};

/** Inscrit la flèche ← de l'écran auprès du retour « natif » (Android, glissement depuis le bord). */
export const useBack = (onBack?: () => void) => {
  const ref = useRef(onBack);
  ref.current = onBack;
  const has = !!onBack;
  useEffect(() => (has ? registerBack(() => ref.current?.()) : undefined), [has]);
};

export const TopBar: React.FC<{ onBack?: () => void; title?: string; right?: React.ReactNode; progress?: [number, number]; tone?: 'light' | 'night' }> = ({ onBack, title, right, progress, tone = 'light' }) => {
  useBack(onBack);
  const night = tone === 'night';
  return (
    <div className="flex items-center gap-1 px-3 pt-[max(env(safe-area-inset-top),16px)] min-h-[60px]" style={night ? { color: C.nightText } : undefined}>
      {onBack ? (
        <button onClick={onBack} aria-label="Retour" className={`w-11 h-11 flex items-center justify-center rounded-full ${night ? 'active:bg-white/10' : 'active:bg-black/5'}`}>
          <Icon name="back" />
        </button>
      ) : <div className="w-11" />}
      {progress ? (
        <div className="flex-1 flex gap-1.5 pr-14">
          {Array.from({ length: progress[1] }, (_, i) => (
            <div key={i} className="h-1 flex-1 rounded-full" style={{ background: i < progress[0] ? (night ? C.mango : C.ink) : (night ? 'rgba(255,255,255,.2)' : C.border) }} />
          ))}
        </div>
      ) : (
        <div className="flex-1 text-center text-[15px] font-bold">{title}</div>
      )}
      {progress ? null : <div className="w-11 flex justify-end">{right}</div>}
    </div>
  );
};

/** En-tête « nuit » des rubriques (Sorties, Radio CK, vendredi…) : flèche, grand titre, une forme du wax. */
/** `tab` : en-tête d'un onglet de la barre du bas (Podcasts) : pas de barre de retour, titre de 26 px à 22 px
 *  du haut, comme Actu, Mes prêts, Entre amis et Profil (revue UX 14/12 : le titre ne saute plus). `long` : titre de 24 px, sur une seule ligne (21/12). */
export const NightHeader: React.FC<{ onBack?: () => void; title: string; desc?: React.ReactNode; right?: React.ReactNode; accent?: string; children?: React.ReactNode; tab?: boolean; long?: boolean }> = ({ onBack, title, desc, right, accent = C.mango, children, tab, long }) => {
  const table = useTable();
  return (
  <div className={`relative overflow-hidden ${tab ? 'pb-5' : 'pb-6'} mb-4`} style={table ? { background: C.mango, color: C.ink } : { background: C.night, color: C.nightText }}>
    {table ? <span aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(155deg, #FFD06A 0 38%, transparent 38.1%)' }} />
      : <span aria-hidden="true" className="absolute rounded-full" style={{ width: 150, height: 150, background: accent, top: -70, right: -50 }} />}
    <div className="relative">
      {!tab && <TopBar onBack={onBack} tone={table ? 'light' : 'night'} right={right && table ? <span className="ck-on-mango">{right}</span> : right} />}
      <div className={tab ? 'px-5 pt-[max(env(safe-area-inset-top),22px)]' : 'px-5 pt-3'}>
        {tab
          ? <div className="flex items-start justify-between gap-3"><h1 className="display text-[26px] leading-tight">{title}</h1>{right}</div>
          : <h1 className={`display ${long ? 'text-[24px] pr-6' : 'text-[28px] pr-16'} leading-[1.08]`}>{title}</h1>}
        {desc && <p className="text-[14.5px] leading-relaxed mt-2 font-medium" style={{ color: table ? C.ink : C.nightMute }}>{desc}</p>}
      </div>
      {children && <div className={`px-5 pt-4 ${table ? 'ck-on-mango' : ''}`}>{children}</div>}
    </div>
  </div>
  );
};

export const H1: React.FC<{ children: React.ReactNode; sub?: React.ReactNode; desc?: React.ReactNode }> = ({ children, sub, desc }) => (
  <div className="px-5 pt-6">
    {sub && <div className="text-sm" style={{ color: C.mute }}>{sub}</div>}
    <h1 className="display text-[26px] leading-tight mt-1">{children}</h1>
    {desc && <p className="text-[15px] leading-relaxed mt-1.5" style={{ color: C.mute }}>{desc}</p>}
  </div>
);

export const Amount: React.FC<{ children: React.ReactNode; size?: number; color?: string }> = ({ children, size = 52, color }) => (
  <div className="serif font-semibold leading-[1.1]" style={{ fontSize: size, letterSpacing: size > 40 ? -1 : -0.5, color: color || C.ink }}>{children}</div>
);

export const Button: React.FC<{
  children: React.ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'whatsapp' | 'danger' | 'ghost';
  disabled?: boolean; busy?: boolean; type?: 'button' | 'submit'; className?: string;
}> = ({ children, onClick, variant = 'primary', disabled, busy, type = 'button', className = '' }) => {
  const styles: Record<string, React.CSSProperties> = {
    primary: { background: C.ink, color: '#fff' },
    secondary: { background: C.card, color: C.ink, borderColor: C.border },
    whatsapp: { background: C.green, color: '#fff' },
    danger: { background: C.card, color: C.red },
    ghost: { background: 'transparent', color: C.text2 },
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled || busy}
      className={`w-full h-[52px] rounded-xl text-base font-extrabold flex items-center justify-center gap-2.5 transition active:scale-[0.99] disabled:opacity-40 ${className}`}
      style={styles[variant]}>
      {busy ? <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : children}
    </button>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string; style?: React.CSSProperties }> = ({ children, className = '', style }) => {
  const table = useTable();
  return <div className={`${table ? 'rounded-[4px]' : 'rounded-2xl'} ${className}`} style={{ background: C.card, ...(table ? { boxShadow: `5px 6px 0 ${SOFT_SHADOW}` } : {}), ...style }}>{children}</div>;
};

export const KV: React.FC<{ rows: [React.ReactNode, React.ReactNode][] }> = ({ rows }) => (
  <Card className="px-4 py-1">
    {rows.map(([k, v], i) => (
      <div key={i} className="flex justify-between gap-4 py-3.5 text-[15px]" style={{ borderTop: i ? `1px solid ${C.line}` : undefined }}>
        <div className="shrink-0 max-w-[45%]" style={{ color: C.mute }}>{k}</div>
        {/* Une valeur longue (lien PayPal, IBAN) passe à la ligne au lieu de sortir de l'écran (27/11) */}
        <div className="font-semibold text-right min-w-0 [overflow-wrap:anywhere]">{v}</div>
      </div>
    ))}
  </Card>
);

export const Avatar: React.FC<{ name: string; size?: number; tone?: number }> = ({ name, size = 40, tone }) => {
  const tones = [[C.ochreSoft, C.ochreText], [C.soft, C.ink], [C.greenSoft, '#145A3E'], [C.redSoft, '#8C1D18']];
  const t = tones[(tone ?? (name.charCodeAt(0) || 0)) % tones.length];
  return (
    <div className="rounded-full flex items-center justify-center font-bold shrink-0" style={{ width: size, height: size, background: t[0], color: t[1], fontSize: size * 0.38 }}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
};

export const Chips: React.FC<{ options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }> = ({ options, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {options.map(o => {
      const on = o.id === value;
      return (
        <button key={o.id} onClick={() => onChange(o.id)} className="h-11 px-[18px] rounded-full text-[15px] font-semibold"
          style={{ border: `1.5px solid ${on ? C.ink : C.border}`, background: on ? C.ink : C.card, color: on ? '#fff' : C.ink }}>
          {o.label}
        </button>
      );
    })}
  </div>
);

export const Field: React.FC<{ label: string; children: React.ReactNode; hint?: React.ReactNode; htmlFor?: string }> = ({ label, children, hint, htmlFor }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={htmlFor} className="text-[13px] font-semibold" style={{ color: C.text2 }}>{label}</label>
    {children}
    {hint && <div className="text-[13px]" style={{ color: C.mute }}>{hint}</div>}
  </div>
);

// block, min-w-0 et appearance-none : sur iPhone, un champ date débordait à droite de l'écran
export const inputClass = 'block min-w-0 max-w-full appearance-none h-[52px] w-full rounded-[14px] bg-white px-4 text-base outline-none border-[1.5px] focus:border-[#0E1533]';
export const inputStyle: React.CSSProperties = { borderColor: C.border, color: C.ink };

const IOS = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
/** Champ date : sur iPhone, un champ vide n'affiche rien du tout ; on y met « jj/mm/aaaa ». */
export const DateInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { value: string }> = ({ value, className, style, ...rest }) => (
  <div className="relative">
    <input type="date" value={value} className={className ?? inputClass} style={style ?? inputStyle} {...rest} />
    {IOS && !value && <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-base pointer-events-none" style={{ color: '#9AA0B4' }}>jj/mm/aaaa</span>}
  </div>
);

export const Note: React.FC<{ children: React.ReactNode; tone?: 'info' | 'ok' | 'warn' | 'danger'; icon?: IconName }> = ({ children, tone = 'info', icon }) => {
  const t = { info: [C.soft, C.text2, C.ink], ok: [C.greenSoft, '#145A3E', C.green], warn: [C.ochreSoft, C.ochreText, C.ochreText], danger: [C.redSoft, '#8C1D18', C.red] }[tone];
  const table = useTable(); // la note jaune se perdrait sur la nappe
  return (
    <div className="flex gap-2.5 px-3.5 py-3 rounded-[14px] text-[13px] leading-[1.45]" style={{ background: table && tone === 'warn' ? C.card : t[0], color: t[1] }}>
      <span className="shrink-0 mt-px" style={{ color: t[2] }}><Icon name={icon || (tone === 'ok' ? 'check' : 'info')} size={18} /></span>
      <div>{children}</div>
    </div>
  );
};

export const Footer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mt-auto px-5 pt-4 pb-[max(env(safe-area-inset-bottom),24px)] flex flex-col gap-2.5">{children}</div>
);

/** Panneau qui glisse du bas de l'écran. On le ferme avec la croix, en le tirant vers le bas, en touchant à côté,
 *  ou avec le geste retour (22/12). Le titre et `footer` (l'action principale) restent visibles si le texte est long. */
export const Sheet: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }> = ({ open, onClose, title, children, footer }) => {
  const close = useRef(onClose); close.current = onClose;
  const from = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const off = registerBack(() => close.current());
    return () => { document.body.style.overflow = prev; off(); setDrag(0); };
  }, [open]);
  if (!open) return null;
  const release = () => { if (drag > 90) onClose(); from.current = null; setDrag(0); };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-hidden="true" tabIndex={-1} className="absolute inset-0 bg-[#0E1533]/40" onClick={onClose} />
      <div className="relative w-full max-w-[480px] rounded-t-[24px] max-h-[90dvh] flex flex-col overflow-hidden animate-[sheetIn_.22s_ease-out]"
        style={{ background: C.bg, transform: drag ? `translateY(${drag}px)` : undefined, transition: from.current === null ? 'transform .2s' : 'none' }}>
        <div className="shrink-0 pl-5 pr-3 pt-3 pb-3 touch-none" onTouchStart={e => { from.current = e.touches[0].clientY; }}
          onTouchMove={e => { if (from.current !== null) setDrag(Math.max(0, e.touches[0].clientY - from.current)); }} onTouchEnd={release} onTouchCancel={release}>
          <div className="w-10 h-1 rounded-full mx-auto mb-1.5" style={{ background: C.border }} />
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0 text-[19px] font-bold leading-snug">{title}</div>
            <button onClick={onClose} aria-label="Fermer" className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center" style={{ background: C.soft, color: C.ink }}><Icon name="close" size={20} /></button>
          </div>
        </div>
        <div className={`min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 ${footer ? 'pb-4' : 'pb-[max(env(safe-area-inset-bottom),24px)]'}`}>{children}</div>
        {footer && <div className="shrink-0 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),20px)]" style={{ borderTop: `1px solid ${C.border}` }}>{footer}</div>}
      </div>
    </div>
  );
};

/** Message bref en bas de l'écran (remplace les alert() du navigateur). */
/** Pastille « Nouveau » (depuis la dernière visite de la rubrique). */
export const NewPill: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <span className="inline-flex items-center gap-1 text-[12px] font-bold uppercase tracking-wide px-2 py-[3px] rounded-full shrink-0"
    style={{ background: dark ? C.ochre : C.ochreSoft, color: dark ? C.ink : C.ochreText }}>Nouveau</span>
);

export const Toast: React.FC<{ text: string | null; onDone: () => void }> = ({ text, onDone }) => {
  useEffect(() => { if (!text) return; const t = setTimeout(onDone, 2600); return () => clearTimeout(t); }, [text]);
  if (!text) return null;
  return (
    <div className="fixed left-0 right-0 bottom-24 z-[90] flex justify-center px-4 pointer-events-none">
      <div role="status" className="px-4 py-3 rounded-2xl text-sm font-semibold text-white shadow-lg" style={{ background: C.ink }}>{text}</div>
    </div>
  );
};

export const Skeleton: React.FC<{ h?: number; className?: string }> = ({ h = 64, className = '' }) => (
  <div className={`rounded-2xl animate-pulse ${className}`} style={{ height: h, background: '#ECE8DF' }} />
);

/** Bouton « glisser pour signer » : on fait glisser la pastille jusqu'au bout. */
export const SlideToConfirm: React.FC<{ label: string; onConfirm: () => void; disabled?: boolean; busy?: boolean }> = ({ label, onConfirm, disabled, busy }) => {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [x, setX] = React.useState(0);
  const [drag, setDrag] = React.useState<number | null>(null);
  const max = () => (trackRef.current ? trackRef.current.offsetWidth - 60 : 240);
  const end = () => {
    if (drag === null) return;
    setDrag(null);
    if (x > max() * 0.85) { setX(max()); onConfirm(); } else setX(0);
  };
  useEffect(() => { if (!busy) setX(0); }, [busy]);
  return (
    <div ref={trackRef} className={`relative h-[60px] rounded-full select-none touch-none ${disabled ? 'opacity-40' : ''}`} style={{ background: C.ink }}
      onPointerMove={e => { if (drag === null) return; setX(Math.max(0, Math.min(max(), e.clientX - drag))); }}
      onPointerUp={end} onPointerLeave={end}>
      <div className="absolute inset-0 flex items-center justify-center text-white font-bold pl-12">{busy ? 'Signature…' : label}</div>
      <button aria-label={label} disabled={disabled || busy}
        onPointerDown={e => { if (disabled || busy) return; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); setDrag(e.clientX - x); }}
        onKeyDown={e => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) onConfirm(); }}
        className="absolute top-1.5 left-1.5 w-12 h-12 rounded-full flex items-center justify-center"
        style={{ transform: `translateX(${x}px)`, background: C.ochre, color: C.ink, transition: drag === null ? 'transform .2s' : undefined }}>
        <Icon name="arrow" />
      </button>
    </div>
  );
};

export type IconName = 'back' | 'close' | 'plus' | 'check' | 'refresh' | 'bell' | 'home' | 'list' | 'activity' | 'user' | 'search'
  | 'chevron' | 'file' | 'chat' | 'dots' | 'info' | 'lock' | 'arrow' | 'phone' | 'calendar' | 'clock' | 'alert' | 'copy' | 'logout' | 'pin' | 'share' | 'ticket' | 'glass' | 'users' | 'news' | 'wallet' | 'headphones';

export const Icon: React.FC<{ name: IconName; size?: number }> = ({ name, size = 22 }) => {
  const p: Record<IconName, React.ReactNode> = {
    back: <path d="M15 18l-6-6 6-6" />, close: <path d="M18 6 6 18M6 6l12 12" />, plus: <path d="M12 5v14M5 12h14" />,
    check: <path d="M20 6 9 17l-5-5" />, refresh: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>,
    bell: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
    home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
    list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />, activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    chevron: <path d="m9 6 6 6-6 6" />, file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></>,
    chat: <path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z" />, dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v4h1" /></>, lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />, phone: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>, clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    alert: <><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0" /></>,
    copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
    pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
    share: <><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>,
    ticket: <><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" /><path d="M14.5 7v2M14.5 11v2M14.5 15v2" /></>,
    glass: <><path d="M6 3h12l-1.5 8a4.5 4.5 0 0 1-9 0z" /><path d="M12 15.5V21M8.5 21h7M6.6 7h10.8" /></>,
    headphones: <><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" /></>,
    news: <><path d="M4 5h13a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
    wallet: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 20a6.5 6.5 0 0 0-3-5.5" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'dots' ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p[name]}</svg>
  );
};

/** Barre d'onglets de toute l'appli : Accueil · Actu · Podcasts · Prêts · Entre amis (27/11 : les podcasts
 *  ont leur onglet ; 30/11 : « Podcasts » gardé, plus parlant que « Radio » pour les proches, choix de Christian ;
 *  le profil s'ouvre depuis l'avatar de l'accueil). */
export type MainTab = 'home' | 'actu' | 'podcasts' | 'loans' | 'amis' | 'profile';
export const TabBar: React.FC<{ tab: MainTab; onTab: (t: MainTab) => void; badge?: number }> = ({ tab, onTab, badge }) => {
  const item = (id: MainTab, label: string, icon: IconName) => {
    const on = tab === id;
    return (
      <button onClick={() => onTab(id)} className="relative flex flex-col items-center gap-[3px] pt-1.5 pb-1 text-[12px]" style={{ color: on ? C.ink : C.mute, fontWeight: on ? 800 : 600 }}
        aria-current={on ? 'page' : undefined}>
        <Icon name={icon} size={23} />
        {label}
        <span className="w-[18px] h-[3px] rounded-full" style={{ background: on ? C.ochre : 'transparent' }} />
        {id === 'loans' && !!badge && <span className="absolute top-0.5 right-[28%] min-w-[16px] h-4 px-1 rounded-full text-[12px] font-extrabold flex items-center justify-center" style={{ background: C.red, color: '#fff' }}>{badge}</span>}
      </button>
    );
  };
  return (
    <nav aria-label="Navigation principale" className="fixed bottom-0 left-0 right-0 z-40 flex justify-center no-print" style={{ background: C.card, borderTop: `1px solid ${C.line}` }}>
      <div className="w-full max-w-[480px] grid grid-cols-5 items-end px-1 pt-1 pb-[max(env(safe-area-inset-bottom),10px)]">
        {item('home', 'Accueil', 'home')}
        {item('actu', 'Actu', 'news')}
        {item('podcasts', 'Podcasts', 'headphones')}
        {item('loans', 'Prêts', 'wallet')}
        {item('amis', 'Entre amis', 'users')}
      </div>
    </nav>
  );
};

export const euro = (n: number, currency = 'EUR') =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} ${currency === 'EUR' ? '€' : currency}`;
export const euro2 = (n: number, currency = 'EUR') =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency === 'EUR' ? '€' : currency}`;
export const firstName = (s: string) => (s || '').trim().split(/\s+/)[0] || s;
export const dateFr = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return avecPremier(new Date(y, m - 1, d).toLocaleDateString('fr-FR', opts));
};
export const daysFromNow = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d).getTime() - t.getTime()) / 86_400_000);
};
export const relDays = (iso: string) => {
  const n = daysFromNow(iso);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n > 1) return `dans ${n} jours`;
  return n === -1 ? 'hier' : `il y a ${-n} jours`;
};

const WA_PATH = 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z';
export const WhatsAppMark: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={WA_PATH} /></svg>
);

/** Le bloc de partage, le même partout (revue UX 07/12) : WhatsApp en vert, « Partager » (feuille de partage
 *  du téléphone, sinon lien copié), et le lien texte « Copier le lien ». `text` : le message WhatsApp
 *  (par défaut le lien seul, dont l'aperçu suffit) ; `extra` : une action de plus sur la ligne du bas. */
export const ShareBar: React.FC<{ url: string; text?: string; onToast: (m: string) => void; dark?: boolean; extra?: React.ReactNode }> = ({ url, text, onToast, dark, extra }) => {
  const message = text || url;
  const copy = () => navigator.clipboard?.writeText(message).then(() => onToast('Lien copié')).catch(() => onToast(url));
  const share = async () => {
    try { if (typeof navigator.share === 'function') { await navigator.share(text ? { text: message } : { url }); return; } }
    catch (e: any) { if (e?.name === 'AbortError') return; }
    copy();
  };
  const muted = dark ? 'rgba(255,255,255,.8)' : C.text2;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"
          className="h-12 rounded-xl flex items-center justify-center gap-2 text-[15px] font-extrabold" style={{ background: '#25D366', color: C.ink }}>
          <WhatsAppMark /> WhatsApp
        </a>
        <button onClick={share} className="h-12 rounded-xl flex items-center justify-center gap-2 text-[15px] font-extrabold"
          style={dark ? { background: 'rgba(255,255,255,.12)', color: C.nightText } : { background: C.soft, color: C.ink }}>
          <Icon name="share" size={18} /> Partager
        </button>
      </div>
      <div className="flex items-center justify-center gap-6 mt-1">
        <button onClick={copy} className="min-h-[44px] px-2 text-[14px] font-bold underline underline-offset-4" style={{ color: muted }}>Copier le lien</button>
        {extra}
      </div>
    </div>
  );
};
