import React, { useState } from 'react';
import { Profile, User, formatIban } from '../types';
import CityInput from './CityInput';
import SignaturePad from './SignaturePad';
import CKLogo from './brand/CKLogo';
import { saveProfile } from '../services/profileService';
import { cityOf } from '../utils/contract';
import { missingIdentity } from '../utils/identite';
import { Screen, TopBar, H1, Field, Chips, Card, Note, Footer, Button, inputClass, inputStyle, C, DateInput } from './v2/ui';

interface ProfileSetupProps {
  user: User;
  initial?: Profile | null;
  onSaved: (p: Profile) => void;
  onCancel?: () => void; // absent lors de la première connexion
  lending?: boolean;      // « Prêter à mes proches » : un proche devient aussi prêteur
}


/** Saisie unique de l'identité du prêteur, réutilisée dans tous ses contrats. */
const ProfileSetup: React.FC<ProfileSetupProps> = ({ user, initial, onSaved, onCancel, lending }) => {
  const [p, setP] = useState<Profile>(initial || {
    civility: '' as Profile['civility'], fullName: user.name, birthDate: '', birthPlace: '', address: '', iban: '', paymentLink: '', signature: '',
  });
  const [redraw, setRedraw] = useState(!initial?.signature);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    // Le bouton reste actif : il dit ce qui manque et descend au premier champ vide (revue UX 21/12)
    const missing = missingIdentity(p);
    if (missing.length) {
      setError(`Il manque\u00a0: ${missing.map(m => m.label).join(', ')}.`);
      document.getElementById(missing[0].id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!cityOf(p.address)) { setError('Ajoute la ville à ton adresse, juste après le code postal : elle figure sur les contrats.'); return; }
    setSaving(true);
    setError(null);
    try {
      const cleaned: Profile = { ...p, iban: p.iban?.replace(/\s+/g, ' ').trim().toUpperCase() };
      await saveProfile(user.id, cleaned);
      onSaved(cleaned);
    } catch (e) {
      console.error(e);
      setError("L'enregistrement a échoué. Vérifie ta connexion et réessaie.");
      setSaving(false);
    }
  };

  return (
    <Screen>
      {onCancel ? <TopBar onBack={onCancel} title={lending ? 'Prêter à mes proches' : 'Mes informations'} /> : <div className="px-5 pt-[max(env(safe-area-inset-top),24px)]"><CKLogo size="sm" /></div>}
      <H1 desc={lending
        ? "Contrats signés avec le doigt, rappels automatiques, suivi des remboursements. Ces informations figurent dans les contrats où tu prêtes ; tes emprunts et tes demandes restent à part, et personne d'autre que tes emprunteurs ne voit que tu prêtes."
        : "Elles figurent dans chaque contrat où tu es le prêteur. Tu ne les saisis qu'une fois et tu peux les modifier à tout moment."}>
        {lending ? 'Toi aussi, prête à tes proches' : onCancel ? 'Tes informations' : 'Tes informations, une fois pour toutes'}
      </H1>

      <div className="px-5 pt-5 flex flex-col gap-4">
        <div id="pf-civility"><Chips options={[{ id: 'M.', label: 'M.' }, { id: 'Mme', label: 'Mme' }]} value={p.civility} onChange={v => setP({ ...p, civility: v as Profile['civility'] })} /></div>
        <Field label="Prénom et nom" htmlFor="pf-name">
          <input id="pf-name" autoComplete="name" value={p.fullName} onChange={e => setP({ ...p, fullName: e.target.value })} className={inputClass} style={inputStyle} />
        </Field>
        <Field label="Date de naissance" htmlFor="pf-birth">
          <DateInput id="pf-birth" value={p.birthDate || ''} onChange={e => setP({ ...p, birthDate: e.target.value })} />
        </Field>
        <div id="pf-city"><CityInput label="Ville de naissance" value={p.birthPlace} onChange={v => setP({ ...p, birthPlace: v })} required /></div>
        <Field label="Adresse complète" htmlFor="pf-addr">
          <input id="pf-addr" autoComplete="street-address" value={p.address} onChange={e => setP({ ...p, address: e.target.value })} placeholder="Numéro et rue, code postal, ville" className={inputClass} style={inputStyle} />
        </Field>
      </div>

      <div className="px-5 pt-8 pb-1 text-[18px] font-extrabold">Pour recevoir tes remboursements</div>
      <div className="px-5 pt-3 flex flex-col gap-4">
        <Field label="Lien de paiement" htmlFor="pf-link" hint="Ton lien PayPal.me&nbsp;: tes proches auront un bouton «&nbsp;Payer&nbsp;» avec le montant déjà rempli. Un lien Revolut ou Lydia marche aussi.">
          <input id="pf-link" autoCapitalize="none" autoComplete="off" value={p.paymentLink} onChange={e => setP({ ...p, paymentLink: e.target.value })} placeholder="paypal.me/ton-nom" className={inputClass} style={inputStyle} />
        </Field>
        <Field label="IBAN (facultatif)" htmlFor="pf-iban" hint={`${p.iban?.trim() ? `${formatIban(p.iban)}. ` : ''}Indiqué dans les contrats pour les remboursements par virement.`}>
          <input id="pf-iban" autoCapitalize="characters" autoComplete="off" value={p.iban} onChange={e => setP({ ...p, iban: e.target.value })} placeholder="FR76 …" className={inputClass} style={{ ...inputStyle, fontFamily: 'ui-monospace, monospace' }} />
        </Field>
      </div>

      <div className="px-5 pt-8 pb-1 text-[18px] font-extrabold">En cas de retard</div>
      <div className="px-5 pt-1 text-[13px]" style={{ color: C.mute }}>Tes réglages par défaut, repris dans chaque nouveau contrat. Tu peux les changer prêt par prêt.</div>
      <div className="px-5 pt-4 flex flex-col gap-5">
        <Field label={`Pénalité forfaitaire : ${p.penaltyRate ? `${p.penaltyRate.toLocaleString('fr-FR')} %` : 'aucune'}`} hint="Due une fois si une échéance n'est pas payée à temps. Maximum 10 %.">
          <input type="range" min={0} max={10} step={1} value={p.penaltyRate || 0} onChange={e => setP({ ...p, penaltyRate: parseFloat(e.target.value) || undefined })} className="w-full accent-[#0E1533]" />
        </Field>
      </div>

      <div className="px-5 pt-8 pb-1 text-[18px] font-extrabold">Ta signature</div>
      <div className="px-5 pt-1 text-[13px]" style={{ color: C.mute }}>Enregistrée ici, elle est reprise dans tes contrats. Tu valides toujours chaque contrat en glissant pour signer.</div>
      <div className="px-5 pt-3">
        {p.signature && !redraw ? (
          <Card className="p-3 flex items-center justify-between gap-4">
            <img src={p.signature} alt="Signature enregistrée" className="h-16 object-contain" />
            <button onClick={() => { setRedraw(true); setP({ ...p, signature: '' }); }} className="text-sm font-bold px-3 py-3" style={{ color: C.ink }}>Refaire</button>
          </Card>
        ) : (
          <SignaturePad label="Signe dans le cadre" onSave={sig => setP({ ...p, signature: sig })} />
        )}
      </div>

      <div className="px-5 pt-5 flex flex-col gap-2.5">
        <Note>Ces informations ne sont visibles que par toi, et par tes proches dans les contrats qui les concernent.</Note>
        {error && <Note tone="danger" icon="alert">{error}</Note>}
      </div>
      <Footer><Button busy={saving} onClick={submit}>{lending ? 'Commencer à prêter' : 'Enregistrer'}</Button></Footer>
    </Screen>
  );
};

export default ProfileSetup;
