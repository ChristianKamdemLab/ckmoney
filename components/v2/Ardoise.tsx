import React, { useEffect, useState } from 'react';
import { C, euro2, firstName, dateFr } from './ui';
import { Loan } from '../../types';
import { slateFor, settledSince } from '../../utils/ardoise';
import { reviewPayment } from '../../services/loanService';

// L'ardoise posée sur la table de l'accueil (étape 2) : règles dans utils/ardoise.ts, dessin des maquettes
// validées par Christian. Remboursement complet : elle se déchire, « Quittes ! ».

const KEY = 'ck_ardoise';
const seenIds = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const keep = (ids: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(ids.slice(-30))); } catch { /* stockage indisponible */ } };
const ZIGZAG = 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% 0 / 20px 100%';
const TORN = '56% 0, 53% 14%, 57% 30%, 52% 46%, 56% 62%, 53% 78%, 56% 100%';

const other = (l: Loan, uid: string) => l.lenderUid === uid ? l.borrowerNickname || firstName(l.borrowerName) || 'Ton proche' : firstName(l.lenderName) || 'ton prêteur';

const Ticket: React.FC<{ red?: boolean; children: React.ReactNode }> = ({ red, children }) => (
  <div style={{ background: red ? C.red : C.card, mask: ZIGZAG, WebkitMask: ZIGZAG, padding: red ? 4 : 0, paddingBottom: red ? 5 : 0 }}>
    <div className="px-4 pt-3.5 pb-6" style={{ background: C.card, color: C.ink, mask: ZIGZAG, WebkitMask: ZIGZAG }}>{children}</div>
  </div>
);
const Btn: React.FC<{ children: React.ReactNode; onClick: () => void; light?: boolean; disabled?: boolean }> = ({ children, onClick, light, disabled }) => (
  <button onClick={onClick} disabled={disabled} className="h-[46px] px-[18px] rounded-xl text-[15px] font-extrabold whitespace-nowrap shrink-0 disabled:opacity-50" style={light ? { background: C.soft, color: C.ink } : { background: C.ink, color: '#fff' }}>{children}</button>
);

export const Ardoise: React.FC<{ loans: Loan[]; uid: string; shadow: string; night?: boolean; onOpen: (l: Loan) => void; onAll: () => void; onChanged?: () => void }> = ({ loans, uid, shadow, night, onOpen, onAll, onChanged }) => {
  const [torn, setTorn] = useState<{ loan: Loan; amount: string; go: boolean; wait?: number } | null>(null);
  const [partial, setPartial] = useState<{ before: string; after: string; who: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const slate = slateFor(loans, uid);
  const ids = slate ? slate.kind === 'due' ? slate.loans.map(l => l.id).join() : slate.loan.id : '';

  // Prêt remboursé depuis la dernière visite : la déchirure se joue une fois
  useEffect(() => {
    if (torn || !loans.length) return;
    const done = settledSince(loans, seenIds());
    if (done) { keep(seenIds().filter(i => i !== done.id)); setTorn({ loan: done, amount: euro2(done.amount, done.currency), go: false }); }
    else if (ids) keep([...new Set([...seenIds(), ...ids.split(',')])]);
  }, [ids, loans, torn]);
  useEffect(() => {
    if (!torn) return;
    const t = torn.go ? setTimeout(() => { setTorn(null); onChanged?.(); }, 3200) : setTimeout(() => setTorn(x => x && { ...x, go: true }), torn.wait ?? 900);
    return () => clearTimeout(t);
  }, [torn]);
  useEffect(() => { if (!partial) return; const t = setTimeout(() => { setPartial(null); onChanged?.(); }, 3500); return () => clearTimeout(t); }, [partial]);

  const wrap = (n: React.ReactNode) => <div className="ck-obj mt-5 mx-1" style={{ transform: 'rotate(-1deg)', filter: `drop-shadow(7px 9px 0 ${shadow})` }}>{n}</div>;

  if (torn) {
    const who = other(torn.loan, uid);
    const face = <Ticket><div className="min-h-[46px]"><div className="text-[14px] font-semibold" style={{ color: C.mute }}>{torn.loan.lenderUid === uid ? `${who} t'a rendu` : `Tu as rendu à ${who}`}</div><div className="text-[21px] leading-[27px] font-extrabold">{torn.amount}</div></div></Ticket>;
    return (
      <div className={`relative ck-tear ${torn.go ? 'ck-torn' : ''}`}>
        {wrap(<>
          <div className="ck-half-l" style={{ clipPath: `polygon(0 0, ${TORN}, 0 100%)` }}>{face}</div>
          <div aria-hidden="true" className="ck-half-r absolute inset-0" style={{ clipPath: `polygon(100% 0, ${TORN}, 100% 100%)` }}>{face}</div>
        </>)}
        <div role="status" className="ck-quittes absolute inset-x-0 top-4 text-center" style={{ color: night ? C.mango : C.ink }}>
          {torn.go && <><div className="display text-[32px] leading-[40px]">Quittes !</div><div className="text-[16px] font-bold" style={{ color: night ? C.nightText : C.ink }}>{who} et toi, tout est réglé</div></>}
        </div>
      </div>
    );
  }
  if (partial) return wrap(<Ticket><div role="status"><div className="text-[14px] font-semibold" style={{ color: C.mute }}>Il reste à {partial.who}</div><div className="flex items-baseline gap-3"><s className="text-[16px] font-bold" style={{ color: C.mute }}>{partial.before}</s><span className="text-[21px] leading-[27px] font-extrabold">{partial.after}</span></div></div></Ticket>);
  if (!slate) return null;

  if (slate.kind === 'declared') {
    const { loan, payment, settled } = slate;
    const who = other(loan, uid);
    const answer = async (ok: boolean) => {
      setBusy(true); setFailed(false);
      try {
        await reviewPayment(loan.id, payment.id, ok);
        if (ok && settled) { keep(seenIds().filter(i => i !== loan.id)); setTorn({ loan, amount: euro2(payment.amount, loan.currency), go: false, wait: 80 }); }
        else if (ok) setPartial({ before: euro2(slate.before, loan.currency), after: euro2(slate.after, loan.currency), who });
        else onChanged?.();
      } catch { setFailed(true); }
      finally { setBusy(false); }
    };
    return wrap(
      <Ticket>
        <button onClick={() => onOpen(loan)} className="block w-full text-left"><span className="block text-[14px] font-semibold" style={{ color: C.mute }}>{who} dit t'avoir rendu</span><span className="block text-[21px] leading-[27px] font-extrabold">{euro2(payment.amount, loan.currency)}</span></button>
        <div className="flex gap-2.5 mt-3"><Btn disabled={busy} onClick={() => answer(true)}>Reçu</Btn><Btn light disabled={busy} onClick={() => answer(false)}>Pas reçu</Btn></div>
        {failed && <div role="alert" className="mt-2 text-[13px] font-bold" style={{ color: C.red }}>Ça n'a pas marché, réessaie.</div>}
      </Ticket>);
  }

  const one = slate.loans.length === 1 ? slate.loans[0] : null;
  const owe = slate.side === 'owe', late = slate.late > 0.004;
  const open = () => one ? onOpen(one) : onAll();
  return wrap(
    <Ticket red={late}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold" style={{ color: C.mute }}>{one ? owe ? `Tu dois à ${other(one, uid)}` : `${other(one, uid)} te doit` : owe ? 'Tu dois en tout' : 'On te doit en tout'}</div>
          <div className="text-[21px] leading-[27px] font-extrabold tabular-nums">{euro2(slate.total, slate.currency)}</div>
          <div className="text-[13.5px] leading-snug font-bold" style={{ color: late ? C.red : C.text2 }}>{late ? slate.late < slate.total - 0.004 ? `Dont ${euro2(slate.late, slate.currency)} en retard` : 'En retard' : `Avant le ${dateFr(slate.nextDate, { weekday: 'long', day: 'numeric', month: 'long' })}`}</div>
          {!one && <div className="text-[13px] font-semibold" style={{ color: C.mute }}>{slate.loans.length} prêts</div>}
        </div>
        <Btn onClick={open}>{owe ? 'Régler' : 'Voir'}</Btn>
      </div>
    </Ticket>);
};
