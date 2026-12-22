import React, { useCallback, useEffect, useRef, useState, ErrorInfo, ReactNode, Suspense, lazy } from 'react';
import { openPaper, closePaper } from './utils/motion';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth } from './services/firebase';
import { Loan, Profile, User, Invite, isProfileComplete } from './types';
import type { InfoScope } from './utils/infoDuJour';
import { getProfile, mergeProfile } from './services/profileService';
import {
  getUserLoans, getLoanById, watchUserLoans, getInvite, claimInvite, getLenderCard, publishLenderCard, requestLinkFor, resolveHandle, LenderCard, KnownFriend,
} from './services/loanService';
import { checkAutomaticNotifications } from './services/notificationService';
import { refreshPushToken } from './services/push';
import { isAdminEmail } from './config/legal';
import { TableLook } from './components/v2/tableLook';
import { Screen, TabBar, MainTab, Button, Note, Toast, C, euro2, dateFr } from './components/v2/ui';
import { HomeTab, ActuTab, AmisTab, ActivityScreen, FriendProfile, Nav } from './components/v2/Home';
import LenderTabs from './components/v2/LenderTabs';
import NewLoanFlow from './components/v2/NewLoanFlow';
import LoanDetail from './components/v2/LoanDetail';
import RequestReview from './components/v2/RequestReview';
import Auth from './components/v2/Auth';
import { Landing, BorrowerSignFlow, RequestFlow, BorrowerSpace, IdentityEditor, RequestBlocked } from './components/v2/FriendFlows';
import { openLoanWith } from './utils/requests';
import ProfileSetup from './components/ProfileSetup';
import LegalDocs from './components/LegalDocs';
import ContractPreview from './components/ContractPreview';
import CKLogo from './components/brand/CKLogo';
import { EventInput, decodePrefill } from './utils/events';
import type { PressInput } from './services/articleService';
// Articles et Jambo : chargés seulement quand on les ouvre
const ArticlesScreen = lazy(() => import('./components/v2/Articles'));
const Jambo = lazy(() => import('./components/v2/Jambo'));
const Bac = lazy(() => import('./components/v2/Bac'));
const Wiseman = lazy(() => import('./components/v2/Wiseman'));
const Mot = lazy(() => import('./components/v2/Mot'));
const InfoScreen = lazy(() => import('./components/v2/Info'));
const AdressesScreen = lazy(() => import('./components/v2/Adresses'));
const FilmsScreen = lazy(() => import('./components/v2/Films'));
const EventsScreen = lazy(() => import('./components/v2/Events'));
const RadioScreen = lazy(() => import('./components/v2/Radio'));

const toUser = (u: FirebaseUser): User => ({
  id: u.uid,
  name: u.displayName || u.email?.split('@')[0] || 'Utilisateur',
  email: (u.email || '').toLowerCase(),
  avatar: u.photoURL || undefined,
});

// Liens WhatsApp : /p/<prénom-montant-code> (contrat à signer) et /<prénom> (lien de demande).
// Les anciennes formes /?i=… et /?d=… restent acceptées. On les garde en session pour
// qu'ils survivent à la connexion.
const readLinks = (): { i: string | null; d: string | null } => {
  try {
    const sp = new URLSearchParams(window.location.search);
    const path = decodeURIComponent(window.location.pathname).replace(/^\/+|\/+$/g, '');
    let i = sp.get('i'), d = sp.get('d');
    const m = path.match(/^p\/([A-Za-z0-9.\-]+)$/);
    if (m) i = m[1];
    else if (path && /^[A-Za-z0-9-]{2,40}$/.test(path)) d = path.toLowerCase();
    if (i) sessionStorage.setItem('ck_i', i);
    if (d) sessionStorage.setItem('ck_d', d);
    return { i: i || sessionStorage.getItem('ck_i'), d: d || sessionStorage.getItem('ck_d') };
  } catch { return { i: null, d: null }; }
};
const initialLinks = readLinks();

// Liens vers un événement, gardés en session pour survivre à la connexion.
try {
  const sp = new URLSearchParams(window.location.search);
  const ev = sp.get('evenement'), prep = sp.get('preparer'), list = sp.has('sorties'), art = sp.get('article'), presse = sp.get('presse');
  const radio = sp.has('radio') ? sp.get('radio') || true : null, mot = sp.has('mot'), info = sp.has('info'), decryptage = sp.has('decryptage'), vendredi = sp.has('vendredi'), adresses = sp.has('adresses'), films = sp.has('films') ? sp.get('films') || true : null;
  if (ev || prep || list || art || presse || radio || mot || info || decryptage || vendredi || adresses || films) {
    sessionStorage.setItem('ck_ev', JSON.stringify({ id: ev, prep, list, art, presse, radio, mot, info, decryptage, vendredi, adresses, films }));
    window.history.replaceState({}, '', '/');
  }
} catch { /* ignore */ }
const takeEventLink = (): { id?: string; prefill?: Partial<EventInput>; list?: boolean; article?: string; presse?: Partial<PressInput>; radio?: string | true; mot?: boolean; info?: boolean; decryptage?: boolean; vendredi?: boolean; adresses?: boolean; films?: string | true } | null => {
  try {
    const raw = sessionStorage.getItem('ck_ev');
    if (!raw) return null;
    sessionStorage.removeItem('ck_ev');
    const { id, prep, list, art, presse, radio, mot, info, decryptage, vendredi, adresses, films } = JSON.parse(raw);
    if (films) return { films: films === true ? true : String(films).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || true };
    if (vendredi) return { vendredi: true };
    if (adresses) return { adresses: true };
    if (mot) return { mot: true };
    if (decryptage) return { decryptage: true };
    if (info) return { info: true };
    if (radio) return { radio: radio === true ? true : String(radio).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || true };
    if (art) return { article: String(art).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) };
    if (presse) return { presse: decodePrefill(String(presse)) as Partial<PressInput> | undefined };
    if (id) return { id: String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) };
    if (prep) return { prefill: decodePrefill(String(prep)) };
    if (list) return { list: true };
  } catch { /* ignore */ }
  return null;
};
const clearParam = (key: 'i' | 'd') => {
  try { sessionStorage.removeItem(`ck_${key}`); window.history.replaceState({}, '', '/'); } catch { /* ignore */ }
};

class ErrorBoundary extends React.Component<{ children?: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Erreur inattendue', error, info); }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <Screen>
        <div className="flex-1 flex flex-col justify-center px-6 gap-4">
          <h1 className="text-[24px] font-bold">Un souci est survenu</h1>
          <p className="text-[15px]" style={{ color: C.mute }}>L'appli a rencontré une erreur inattendue. Tes données ne sont pas perdues.</p>
          <Button onClick={() => window.location.reload()}>Recharger</Button>
        </div>
      </Screen>
    );
  }
}

type Overlay =
  | { k: 'loan'; id: string }
  | { k: 'sign'; id: string }
  | { k: 'new'; prefill?: { friend?: KnownFriend; amount?: number; dueDate?: string; counterOf?: string }; edit?: Loan }
  | { k: 'request'; uid: string; name: string }
  | { k: 'profile' }
  | { k: 'identity' }
  | { k: 'borrower' }
  | { k: 'lend' }
  | { k: 'legal'; v: 'cgu' | 'privacy' }
  | { k: 'contract'; id: string }
  | { k: 'articles'; back?: Overlay; id?: string; prefill?: Partial<PressInput> }
  | { k: 'jambo'; back?: Overlay }
  | { k: 'bac'; back?: Overlay }
  | { k: 'wiseman'; back?: Overlay }
  | { k: 'events'; back?: Overlay; id?: string; prefill?: Partial<EventInput> }
  | { k: 'radio'; back?: Overlay; id?: string }
  | { k: 'mot'; back?: Overlay }
  | { k: 'info'; back?: Overlay; scope?: InfoScope }
  | { k: 'adresses'; back?: Overlay; id?: string }
  | { k: 'films'; back?: Overlay; id?: string }
  | { k: 'activity' };

const Splash = () => (
  <Screen><div className="flex-1 flex items-center justify-center"><div className="animate-pulse"><CKLogo size="lg" /></div></div></Screen>
);

const App: React.FC = () => {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  useEffect(() => onAuthStateChanged(auth, u => { setFbUser(u); setAuthReady(true); }), []);
  // Un invité du Jambo (connexion anonyme) n'est pas un compte CKMoney : il voit l'écran de connexion.
  const user: User | null = fbUser && !fbUser.isAnonymous ? toUser(fbUser) : null;
  // Christian administre l'appli ; tout compte peut prêter à ses proches (« Prêter à mes proches »)
  const isAdmin = !!user && isAdminEmail(user.email);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<MainTab>('home');
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  // Au retour sur l'accueil, on retrouve l'endroit où on était (pas le haut de la page)
  const homeY = useRef(0);
  const overlayOpen = useRef(false);
  useEffect(() => {
    const onScroll = () => { if (!overlayOpen.current) homeY.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const was = overlayOpen.current;
    overlayOpen.current = !!overlay;
    if (was && !overlay) { const y = homeY.current; requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y))); }
  }, [overlay]);
  const [toast, setToast] = useState<string | null>(null);
  const isLender = !!user && (isAdmin || profile?.lender === true || loans.some(l => l.lenderUid === user.id));

  // Liens entrants
  const [inviteToken, setInviteToken] = useState<string | null>(initialLinks.i);
  // Lien de demande : adresse courte (/christian) ou identifiant, résolu en uid du prêteur
  const [requestRaw] = useState<string | null>(initialLinks.d);
  const [requestLender, setRequestLender] = useState<string | null>(null);
  const [handle, setHandle] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null | undefined>(undefined);
  const [lenderCard, setLenderCard] = useState<LenderCard | null | undefined>(undefined);
  const [landingDone, setLandingDone] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => { if (inviteToken) getInvite(inviteToken).then(setInvite).catch(() => setInvite(null)); }, [inviteToken]);
  useEffect(() => {
    if (!requestRaw) return;
    (async () => {
      const uid = (await resolveHandle(requestRaw)) || requestRaw;
      const card = await getLenderCard(uid);
      setRequestLender(uid);
      setLenderCard(card);
    })();
  }, [requestRaw]);

  const loadProfile = useCallback(async () => {
    if (!user) return;
    const p = await getProfile(user.id).catch(() => null);
    setProfile(p);
    setProfileLoaded(true);
  }, [user?.id]);

  const refreshLoans = useCallback(async () => {
    if (!user) return;
    try {
      const l = await getUserLoans(user.id);
      setLoans(l);
      checkAutomaticNotifications(l, user.id).catch(() => undefined);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [user?.id]);

  useEffect(() => {
    if (!user) { setProfile(null); setProfileLoaded(false); setLoans([]); setLoading(true); return; }
    loadProfile();
    refreshLoans();
    refreshPushToken(user.id);
  }, [user?.id]);

  // Ouverture depuis une notification : /?loan=<id>
  useEffect(() => {
    if (!user) return;
    try {
      const id = new URLSearchParams(window.location.search).get('loan');
      if (id) { window.history.replaceState({}, '', '/'); setOverlay({ k: 'loan', id }); }
    } catch { /* ignore */ }
  }, [user?.id]);

  // Sorties : /?sorties ouvre la liste ; /?evenement=<id> ouvre la fiche ; /?preparer=<…> ouvre le formulaire déjà rempli
  // (l'auteur n'a plus qu'à publier). Gardés le temps de la connexion.
  useEffect(() => {
    if (!user) return;
    const link = takeEventLink();
    if (link?.id) setOverlay({ k: 'events', id: link.id });
    else if (link?.prefill) setOverlay({ k: 'events', prefill: link.prefill });
    else if (link?.list) setOverlay({ k: 'events' });
    else if (link?.article) setOverlay({ k: 'articles', id: link.article });
    else if (link?.presse) setOverlay({ k: 'articles', prefill: link.presse });
    else if (link?.mot) setOverlay({ k: 'mot' });
    else if (link?.info || link?.decryptage) setOverlay({ k: 'info' });
    else if (link?.vendredi) setTab('amis'); // Vendredi Show (26/11) : en tête de l'onglet Entre amis
    else if (link?.adresses) setOverlay({ k: 'adresses' });
    else if (link?.films) setOverlay({ k: 'films', id: link.films === true ? undefined : link.films });
    else if (link?.radio === true) setTab('podcasts'); // l'onglet Podcasts (27/11)
    else if (link?.radio) setOverlay({ k: 'radio', id: link.radio });
  }, [user?.id]);

  // Mise à jour en direct : une demande, une signature ou un paiement apparaît sans rouvrir l'appli
  useEffect(() => (user ? watchUserLoans(user.id, refreshLoans) : undefined), [user?.id, refreshLoans]);

  // Rafraîchir quand l'appli revient au premier plan (une demande a pu arriver)
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') refreshLoans(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [refreshLoans]);

  // Carte publique du prêteur (prénom + lien de paiement), lue via le lien de demande
  useEffect(() => {
    if (user && isLender && isProfileComplete(profile)) publishLenderCard(user.id, profile).then(setHandle).catch(e => console.warn('Carte prêteur', e));
  }, [user?.id, isLender, profile?.fullName, profile?.paymentLink, profile?.penaltyRate, profile?.delayRate]);

  // Une fois connecté : traiter le lien d'invitation
  useEffect(() => {
    if (!user || !inviteToken) return;
    claimInvite(inviteToken, user)
      .then(async loanId => { clearParam('i'); setInviteToken(null); await refreshLoans(); setOverlay({ k: 'sign', id: loanId }); })
      .catch(e => {
        clearParam('i'); setInviteToken(null);
        const m = (e as Error).message;
        setLinkError(m === 'deja_utilise' ? "Ce lien a déjà été utilisé par quelqu'un d'autre. Demande à la personne de t'en renvoyer un."
          : m === 'propre_lien' ? "C'est ton propre lien : envoie-le à ton proche pour la signature."
          : "Ce lien n'est plus valable. Demande à la personne de t'en renvoyer un.");
      });
  }, [user?.id, inviteToken]);

  // …et le lien de demande
  useEffect(() => {
    if (!user || !requestLender || lenderCard === undefined) return;
    clearParam('d'); setRequestLender(null);
    if (requestLender === user.id) { setToast("C'est ton lien de demande : envoie-le à tes proches."); return; }
    if (!lenderCard) { setLinkError("Ce lien de demande n'est pas valable."); return; }
    // On retient ce prêteur : le proche pourra lui refaire une demande depuis son espace, sans le lien
    const via = profile?.viaLenders || [];
    if (!via.includes(requestLender)) {
      const next = [...via, requestLender].slice(-20);
      mergeProfile(user.id, { viaLenders: next }).then(() => setProfile(p => p ? { ...p, viaLenders: next } : p)).catch(() => undefined);
    }
    setOverlay({ k: 'request', uid: requestLender, name: lenderCard.firstName });
  }, [user?.id, requestLender, lenderCard]);

  const logout = async () => { await signOut(auth); setOverlay(null); setTab('home'); window.scrollTo(0, 0); };
  // Les pages à lire sont prêtes avant le premier toucher : l'objet peut s'ouvrir sans attendre
  useEffect(() => { if (!user) return; const t = setTimeout(() => { import('./components/v2/Articles').catch(() => undefined); import('./components/v2/Films').catch(() => undefined); import('./components/v2/Adresses').catch(() => undefined); }, 1500); return () => clearTimeout(t); }, [user?.id]);
  const close = () => { setOverlay(null); };
  const openLoan = (l: Loan) => {
    if (l.status === 'pending_borrower' && l.borrowerUid === user?.id) setOverlay({ k: 'sign', id: l.id });
    else if (l.status === 'requested' || !loans.some(x => x.id === l.id)) setOverlay({ k: 'loan', id: l.id }); // demande à traiter : sans mouvement
    else return openPaper(l.id, () => setOverlay({ k: 'loan', id: l.id }));
    window.scrollTo(0, 0);
  };

  // ---------- Avant connexion
  if (!authReady) return <Splash />;
  if (!user) {
    if (inviteToken && !landingDone) {
      if (invite === undefined) return <Splash />;
      if (invite) return (
        <Landing eyebrow="Contrat de prêt" title={<>{invite.lenderFirstName} te prête</>} amount={euro2(invite.amount, invite.currency)}
          rows={[
            ['Remboursement', invite.scheduleSummary === 'En une fois' ? `En une fois, le ${dateFr(invite.firstDueDate)}` : `${invite.scheduleSummary}, à partir du ${dateFr(invite.firstDueDate, { day: 'numeric', month: 'long' })}`],
            ['Intérêts', invite.interestRate ? `${invite.interestRate.toLocaleString('fr-FR')} % par an` : 'Aucun'],
          ]}
          cta="Voir et signer" onContinue={() => setLandingDone(true)} />
      );
    }
    if (requestRaw && !landingDone) {
      if (lenderCard === undefined) return <Splash />;
      if (lenderCard) return (
        <Landing eyebrow={`De la part de ${lenderCard.firstName}`} title={<>Tes demandes à {lenderCard.firstName}, au même endroit</>}
          bullets={[
            'Choisis le montant et la date à laquelle tu rembourses.',
            `Signe ta demande avec le doigt : ${lenderCard.firstName} la reçoit tout de suite.`,
            `Tu suis ce que tu dois et tu règles en un geste${lenderCard.paymentLink && /paypal/i.test(lenderCard.paymentLink) ? ' avec PayPal' : ''}.`,
          ]}
          cta="Commencer" onContinue={() => setLandingDone(true)} />
      );
    }
    return (
      <ErrorBoundary>
        <Auth
          context={invite ? `Connecte-toi pour signer le prêt de ${invite.lenderFirstName}.` : lenderCard ? `Connecte-toi pour faire ta demande à ${lenderCard.firstName}.` : undefined}
          onBack={landingDone ? () => setLandingDone(false) : undefined} />
      </ErrorBoundary>
    );
  }

  if (!profileLoaded) return <Splash />;

  // ---------- Erreur de lien
  if (linkError) return (
    <Screen>
      <div className="flex-1 flex flex-col justify-center px-6 gap-4">
        <CKLogo size="md" />
        <Note tone="warn">{linkError}</Note>
        <Button onClick={() => setLinkError(null)}>Continuer</Button>
      </div>
    </Screen>
  );

  // ---------- Premier passage du prêteur : son identité pour les contrats
  if (isLender && !isProfileComplete(profile) && !overlay) {
    const hasBorrowerSide = loans.some(l => l.borrowerUid === user.id);
    if (!hasBorrowerSide) return <ProfileSetup user={user} initial={profile} onSaved={p => setProfile(p)} />;
  }

  const findLoan = (id: string) => loans.find(l => l.id === id);

  // ---------- Écrans superposés
  if (overlay) {
    const content = (() => {
      switch (overlay.k) {
        case 'legal': return <LegalDocs view={overlay.v} onClose={close} />;
        case 'activity': return <ActivityScreen user={user} loans={loans} isLender={isLender} onBack={close} onOpenLoan={openLoan} />;
        case 'articles': return <Suspense fallback={<Splash />}><ArticlesScreen user={user} isAuthor={isAdmin} initialId={overlay.id} prefill={overlay.prefill} onBack={() => closePaper(overlay.id, () => setOverlay(overlay.back || null), homeY.current)} /></Suspense>;
        case 'jambo': return <Suspense fallback={<Splash />}><Jambo playerName={profile?.fullName || user.name} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'bac': return <Suspense fallback={<Splash />}><Bac playerName={profile?.fullName || user.name} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'wiseman': return <Suspense fallback={<Splash />}><Wiseman playerName={profile?.fullName || user.name} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'films': return <Suspense fallback={<Splash />}><FilmsScreen initialId={overlay.id} onBack={() => closePaper(overlay.id, () => setOverlay(overlay.back || null), homeY.current)} /></Suspense>;
        case 'adresses': return <Suspense fallback={<Splash />}><AdressesScreen initialId={overlay.id} onBack={() => closePaper(overlay.id, () => setOverlay(overlay.back || null), homeY.current)} /></Suspense>;
        case 'info': return <Suspense fallback={<Splash />}><InfoScreen initialScope={overlay.scope} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'mot': return <Suspense fallback={<Splash />}><Mot onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'radio': return <Suspense fallback={<Splash />}><RadioScreen initialId={overlay.id} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'events': return <Suspense fallback={<Splash />}><EventsScreen isAdmin={isAdmin} me={profile?.fullName || user.name} initialId={overlay.id} prefill={overlay.prefill} onBack={() => setOverlay(overlay.back || null)} /></Suspense>;
        case 'contract': {
          const l = findLoan(overlay.id);
          return l ? <ContractPreview loan={l} onClose={() => setOverlay(isLender ? { k: 'borrower' } : null)} /> : <LoanLoader id={overlay.id} onLoaded={refreshLoans} onMissing={close} />;
        }
        case 'profile': return <ProfileSetup user={user} initial={profile} onSaved={p => { setProfile(p); close(); setToast('Informations enregistrées'); }} onCancel={close} />;
        case 'lend': return <ProfileSetup user={user} initial={profile} lending onCancel={close}
          onSaved={async p => {
            await mergeProfile(user.id, { lender: true }).catch(() => undefined);
            setProfile({ ...p, lender: true }); setOverlay(null); setTab('home'); window.scrollTo(0, 0);
            setToast('C’est prêt : tu peux prêter à tes proches');
          }} />;
        case 'identity': return <IdentityEditor user={user} profile={profile} onClose={close} onSaved={() => { loadProfile(); setToast('Informations enregistrées'); }} />;
        case 'new':
          if (!isProfileComplete(profile)) return <ProfileSetup user={user} initial={profile} onSaved={p => setProfile(p)} onCancel={close} />;
          return <NewLoanFlow user={user} profile={profile} loans={loans} prefill={overlay.prefill} editLoan={overlay.edit} onClose={close}
            onDone={id => { refreshLoans().then(() => setOverlay({ k: 'loan', id })); }} />;
        case 'request': {
          // Une demande à la fois avec un même prêteur (aussi par le lien /christian)
          if (loading) return <Splash />;
          const busyWith = openLoanWith(loans, user.id, overlay.uid);
          if (busyWith) return <RequestBlocked loan={busyWith} lenderFirstName={overlay.name} onBack={close} onOpen={() => openLoan(busyWith)} />;
          return <RequestFlow user={user} profile={profile} lenderUid={overlay.uid} lenderFirstName={overlay.name}
            onBack={close} onDone={() => { refreshLoans(); setOverlay(isLender ? { k: 'borrower' } : null); }} onProfileChanged={loadProfile} />;
        }
        case 'sign': {
          const l = findLoan(overlay.id);
          if (!l) return <LoanLoader id={overlay.id} onLoaded={refreshLoans} onMissing={close} />;
          if (l.status !== 'pending_borrower') return <LoanDetail loan={l} user={user} profile={profile} onBack={close} onChanged={refreshLoans} onEdit={x => setOverlay({ k: 'new', edit: x })} />;
          return <BorrowerSignFlow loan={l} user={user} profile={profile} onBack={close} onProfileChanged={loadProfile}
            onDone={() => { refreshLoans(); setOverlay({ k: 'loan', id: l.id }); }} />;
        }
        case 'loan': {
          const l = findLoan(overlay.id);
          if (!l) return <LoanLoader id={overlay.id} onLoaded={refreshLoans} onMissing={close} />;
          if (l.status === 'requested' && l.lenderUid === user.id) {
            if (!isProfileComplete(profile)) return <ProfileSetup user={user} initial={profile} onSaved={p => setProfile(p)} onCancel={close} />;
            return <RequestReview loan={l} user={user} profile={profile} loans={loans} onBack={close} onChanged={refreshLoans}
              onModify={(friend, amount, dueDate) => setOverlay({ k: 'new', prefill: { friend, amount, dueDate, counterOf: l.id } })} />;
          }
          return <LoanDetail loan={l} user={user} profile={profile} onBack={() => closePaper(l.id, close, homeY.current)} onChanged={refreshLoans} onEdit={x => setOverlay({ k: 'new', edit: x })} />;
        }
        case 'borrower':
          return <BorrowerSpace user={user} profile={profile} loans={loans} loading={loading} onOpenLoan={openLoan}
            onRequest={(uid, name) => setOverlay({ k: 'request', uid, name })} onEditIdentity={() => setOverlay({ k: 'identity' })}
            onLogout={logout} onLegal={v => setOverlay({ k: 'legal', v })} onBack={isLender ? close : undefined}
            onOpenContract={l => setOverlay({ k: 'contract', id: l.id })}
            />;
      }
    })();
    // Les pages à lire et la fiche de prêt suivent la table ; ni les jeux, ni les contrats, ni les formulaires
    const dressed = ['loan', 'articles', 'info', 'activity', 'films', 'adresses', 'radio', 'events', 'borrower'].includes(overlay.k);
    return <ErrorBoundary><TableLook.Provider value={dressed}>{content}</TableLook.Provider><Toast text={toast} onDone={() => setToast(null)} /></ErrorBoundary>;
  }

  // ---------- Nouvelle interface (26/11) : les mêmes cinq onglets pour tout le monde
  const toHandle = loans.filter(l => l.lenderUid === user.id && (l.status === 'requested' || l.status === 'delay_requested' || (l.payments || []).some(p => p.status === 'declared'))).length
    + loans.filter(l => l.borrowerUid === user.id && l.status === 'pending_borrower').length;
  const hasBorrowerSide = loans.some(l => l.borrowerUid === user.id);
  const goTab = (t: MainTab) => { setTab(t); window.scrollTo(0, 0); };
  // Ouvrir une page depuis l'objet touché (utils/motion.ts), ou simplement
  const paper = (id: string | undefined, o: Overlay) => id ? openPaper(id, () => setOverlay(o)) : setOverlay(o);
  const nav: Nav = {
    onTab: goTab, onActivity: () => setOverlay({ k: 'activity' }),
    onArticles: id => paper(id, { k: 'articles', id }), onInfo: scope => setOverlay({ k: 'info', scope }),
    onEvents: id => setOverlay({ k: 'events', id }), onMot: () => setOverlay({ k: 'mot' }),
    onJambo: () => setOverlay({ k: 'jambo' }), onBac: () => setOverlay({ k: 'bac' }), onWiseman: () => setOverlay({ k: 'wiseman' }),
    onRadio: () => goTab('podcasts'), onVendredi: () => goTab('amis'), onAdresses: id => paper(id, { k: 'adresses', id }), onFilms: id => paper(id, { k: 'films', id }),
  };
  const lenderProps = {
    user, profile, loans, loading, onOpenLoan: openLoan,
    onCreate: () => setOverlay({ k: 'new' }), onEditProfile: () => setOverlay({ k: 'profile' }), onLogout: logout,
    onLegal: (v: 'cgu' | 'privacy') => setOverlay({ k: 'legal', v }), requestLink: requestLinkFor(handle || user.id),
    onBorrowerSpace: hasBorrowerSide ? () => setOverlay({ k: 'borrower' }) : undefined, onBorrowerArea: () => setOverlay({ k: 'borrower' }),
  };
  return (
    <ErrorBoundary>
     <TableLook.Provider value>
      {tab === 'home' && <HomeTab user={user} profile={profile} loans={loans} isLender={isLender} nav={nav}
        canPreview={isAdmin} onOpenLoan={openLoan} onLoansChanged={refreshLoans} />}
      {tab === 'actu' && <ActuTab user={user} nav={nav} />}
      {tab === 'amis' && <AmisTab nav={nav} />}
      {tab === 'podcasts' && <Suspense fallback={<Splash />}><RadioScreen asTab /></Suspense>}
      {tab === 'loans' && (isLender
        ? <LenderTabs tab="loans" {...lenderProps} />
        : <BorrowerSpace embedded user={user} profile={profile} loans={loans} loading={loading} onOpenLoan={openLoan}
            onRequest={(uid, name) => setOverlay({ k: 'request', uid, name })} onEditIdentity={() => setOverlay({ k: 'identity' })}
            onLogout={logout} onLegal={v => setOverlay({ k: 'legal', v })} onOpenContract={l => setOverlay({ k: 'contract', id: l.id })}
            onBecomeLender={() => setOverlay({ k: 'lend' })} />)}
      {tab === 'profile' && (isLender
        ? <LenderTabs tab="profile" {...lenderProps} />
        : <FriendProfile user={user} profile={profile} loans={loans} nav={nav} onEditIdentity={() => setOverlay({ k: 'identity' })}
            onOpenContract={l => setOverlay({ k: 'contract', id: l.id })} onBecomeLender={() => setOverlay({ k: 'lend' })}
            onLegal={v => setOverlay({ k: 'legal', v })} onLogout={logout} />)}
     </TableLook.Provider>
      <TabBar tab={tab} onTab={goTab} badge={toHandle} />
      <Toast text={toast} onDone={() => setToast(null)} />
    </ErrorBoundary>
  );
};

/** Prêt pas encore dans la liste (ouvert depuis un lien) : on recharge. */
const LoanLoader: React.FC<{ id: string; onLoaded: () => Promise<void>; onMissing: () => void }> = ({ id, onLoaded, onMissing }) => {
  useEffect(() => {
    getLoanById(id).then(l => (l ? onLoaded() : onMissing())).catch(onMissing);
  }, [id]);
  return <Splash />;
};

export default App;
