import React, { useEffect, useRef, useState } from 'react';
import { Screen, Card, Note, Skeleton, Icon, Toast, C, dateFr, NightHeader } from './ui';
import { listInfo } from '../../services/infoService';
import { InfoDay, InfoItem, InfoScope, SCOPE_LABEL, infoTitle } from '../../utils/infoDuJour';
import { frTypo } from '../../utils/articleText';

// « L'actu en 3 points » (03/12, remplace l'info du jour et le décryptage audio) : les trois sujets du
// matin (Cameroun, Afrique, Monde) empilés, chacun avec son filet de couleur, « En bref », le texte,
// « À retenir » et ses sources. Un partage par jour (lien public /i/AAAA-MM-JJ, avec aperçu WhatsApp).

const ORIGIN = 'https://ck-money.vercel.app';
export const SCOPE_COLOR: Record<InfoScope, string> = { cameroun: C.teal, afrique: C.mango, monde: C.coral };
const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const dayName = (date: string) => (date === todayIso() ? "Aujourd'hui" : dateFr(date, { weekday: 'long', day: 'numeric', month: 'long' }));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const Topic: React.FC<{ it: InfoItem; n: number }> = ({ it, n }) => {
  const paras = it.summary.split(/\n+/).map(p => p.trim()).filter(Boolean);
  const keep = it.keep || it.why;
  return (
    <Card className="relative overflow-hidden pl-6 pr-5 pt-5 pb-5" >
      <span aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-[6px]" style={{ background: SCOPE_COLOR[it.scope] }} />
      <div id={`sujet-${it.scope}`} className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[.06em]" style={{ color: C.ink }}>
        <span className="w-6 h-6 rounded-full flex items-center justify-center text-[12px]" style={{ background: SCOPE_COLOR[it.scope] }}>{n}</span>
        {SCOPE_LABEL[it.scope]}
      </div>
      <h2 className="serif text-[23px] font-semibold leading-[1.2] mt-2.5">{frTypo(it.title)}</h2>
      {it.brief && <p className="text-[16px] leading-[1.5] mt-3 font-semibold" style={{ color: C.ink }}>{frTypo(it.brief)}</p>}
      {paras.map((p, i) => <p key={i} className="serif text-[16.5px] leading-[1.65] mt-3" style={{ color: '#22263A' }}>{frTypo(p)}</p>)}
      {keep && (
        <div className="mt-4 rounded-xl px-3.5 py-3" style={{ background: C.ochreSoft }}>
          <div className="text-[11.5px] font-extrabold uppercase tracking-[.06em]" style={{ color: C.ochreText }}>À retenir</div>
          <div className="text-[14.5px] leading-snug mt-1 font-medium" style={{ color: C.ink }}>{frTypo(cap(keep))}</div>
        </div>
      )}
      {it.sources.length > 0 && (
        <>
          <div className="text-[12px] font-semibold mt-4" style={{ color: C.mute }}>Sources</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {it.sources.map(s => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1" style={{ background: C.soft, color: C.ink }}>
                {s.name} <Icon name="arrow" size={13} />
              </a>
            ))}
          </div>
        </>
      )}
    </Card>
  );
};

const Share: React.FC<{ day: InfoDay; onCopied: () => void }> = ({ day, onCopied }) => {
  const link = `${ORIGIN}/i/${day.date}`;
  const text = `${infoTitle(day.items.length)} · ${dayName(day.date)}\n\n${day.items.map(i => `• ${SCOPE_LABEL[i.scope]} : ${i.title}`).join('\n')}\n\n${link}`;
  return (
    <div className="grid grid-cols-2 gap-2">
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
        className="h-12 rounded-xl flex items-center justify-center gap-2 text-[14.5px] font-bold text-white" style={{ background: C.green }}>
        <Icon name="chat" size={17} /> Partager
      </a>
      <button onClick={() => { navigator.clipboard?.writeText(link).then(onCopied).catch(() => undefined); }}
        className="h-12 rounded-xl flex items-center justify-center gap-2 text-[14.5px] font-bold" style={{ background: C.soft, color: C.ink }}>
        <Icon name="copy" size={17} /> Copier le lien
      </button>
    </div>
  );
};

const InfoScreen: React.FC<{ onBack: () => void; initialScope?: InfoScope; initialDate?: string }> = ({ onBack, initialScope, initialDate }) => {
  const [days, setDays] = useState<InfoDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState<string | undefined>(initialDate);
  const [toast, setToast] = useState<string | null>(null);
  const jumped = useRef(false);
  useEffect(() => { window.scrollTo(0, 0); listInfo().then(setDays).catch(() => { setFailed(true); setDays([]); }); }, []);

  const day = days?.find(d => d.date === date) || days?.[0];
  // Ouvert depuis un sujet de l'accueil : on descend jusqu'à lui (une fois)
  useEffect(() => {
    if (!day || !initialScope || initialScope === day.items[0]?.scope || jumped.current) return;
    jumped.current = true;
    setTimeout(() => document.getElementById(`sujet-${initialScope}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [day, initialScope]);
  const older = (days || []).filter(d => d.date !== day?.date).slice(0, 2);
  const open = (d: string) => { setDate(d); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <Screen>
      <NightHeader onBack={onBack} title={infoTitle(day ? day.items.length : 3)} accent={C.coral}
        desc={day ? `${cap(dayName(day.date))} · Cameroun, Afrique, Monde` : 'Cameroun, Afrique, Monde'} />
      <div className="px-5 flex flex-col gap-4 pb-[max(env(safe-area-inset-bottom),28px)]">
        {!days && <><Skeleton h={300} /><Skeleton h={300} /></>}
        {failed && <Note tone="warn">L’actu du jour n’a pas pu être chargée. Vérifie ta connexion.</Note>}
        {days && !failed && !days.length && <Card className="px-5 py-8 text-center"><div className="text-[15px] font-semibold">L’actu en 3 points arrive demain matin</div></Card>}
        {day && day.items.map((it, i) => <Topic key={day.date + it.scope} it={it} n={i + 1} />)}
        {day && day.items.length > 0 && <Share day={day} onCopied={() => setToast('Lien copié')} />}
        {older.length > 0 && (
          <>
            <div className="text-[15px] font-bold pt-3">Les jours précédents</div>
            <Card>
              {older.map((d, n) => (
                <button key={d.date} onClick={() => open(d.date)} className="w-full text-left px-4 py-3.5 flex items-center gap-3" style={{ borderTop: n ? `1px solid ${C.line}` : undefined }}>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.ochreText }}>{dayName(d.date)}</div>
                    {d.items.map(i => (
                      <div key={i.scope} className="flex items-start gap-2 mt-1">
                        <span className="w-2 h-2 rounded-full mt-[7px] shrink-0" style={{ background: SCOPE_COLOR[i.scope] }} />
                        <span className="text-[14px] font-semibold leading-snug line-clamp-1">{frTypo(i.title)}</span>
                      </div>
                    ))}
                  </div>
                  <span style={{ color: C.mute }}><Icon name="chevron" size={18} /></span>
                </button>
              ))}
            </Card>
          </>
        )}
        <p className="text-[12.5px] leading-relaxed px-1" style={{ color: C.mute }}>Chaque matin, trois sujets (Cameroun, Afrique, Monde) résumés avec nos mots à partir d’au moins deux médias.</p>
      </div>
      <Toast text={toast} onDone={() => setToast(null)} />
    </Screen>
  );
};

export default InfoScreen;
