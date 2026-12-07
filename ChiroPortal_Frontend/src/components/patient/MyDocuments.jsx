import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { CardSet } from '../signup/StepDocuments';
import { H1, LEAD, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, SUCCESS, STATUS } from './portalUi';

const MAIN_TYPES = [
  { type: 'PhotoId', title: 'Driver’s license or photo ID', short: 'ID' },
  { type: 'InsuranceCard', title: 'Insurance card – front', short: 'Front' },
  { type: 'InsuranceCardBack', title: 'Insurance card – back', short: 'Back' },
];
// The secondary insurance card (no ID here: it is already with the main card)
const SECONDARY_TYPES = [
  { type: 'SecondaryInsuranceCard', title: 'Secondary insurance card – front', short: 'Front' },
  { type: 'SecondaryInsuranceCardBack', title: 'Secondary insurance card – back', short: 'Back' },
];
const TYPES = [...MAIN_TYPES, ...SECONDARY_TYPES];

// Loads the list, then each picture: { PhotoId: { doc, file } or null, InsuranceCard: ... }
const fetchCards = async () => {
  const list = await patientApi.documents();
  const entries = await Promise.all(TYPES.map(async ({ type }) => {
    const doc = list.find((d) => d.documentType === type);
    return [type, doc ? { doc, file: await patientApi.documentFile(doc) } : null];
  }));
  return Object.fromEntries(entries);
};

/* "My ID & insurance cards": the same three photos as sign-up (ID, insurance front, insurance back).
   Taking or uploading a new photo replaces the old one. "Remove" deletes it. */
const MyDocuments = ({ onBack }) => {
  const [cards, setCards] = useState(null);     // { PhotoId: { doc, file } | null, InsuranceCard: ... }
  const [message, setMessage] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSecondary, setShowSecondary] = useState(false);   // false = ID + main insurance card, true = secondary card

  useEffect(() => {
    let alive = true;
    fetchCards()
      .then((result) => { if (alive) setCards(result); })
      .catch(() => { if (alive) setMessage(`We could not load your card photos. Please try again, or call ${CLINIC.phone}.`); });
    return () => { alive = false; };
  }, []);

  const change = async (type, file) => {
    setMessage(''); setDone('');
    const current = cards[type];
    if (!file && !window.confirm('Remove this photo? You can add a new one at any time.')) return;
    setBusy(true);
    try {
      if (file) await patientApi.uploadDocument(type, file);
      else if (current) await patientApi.deleteDocument(current.doc.id);
      setCards(await fetchCards());
      setDone(file ? 'Your photo is saved.' : 'The photo is removed.');
    } catch (err) {
      setMessage(err.status === 400 ? err.message : `We could not save that change. Please try again, or call ${CLINIC.phone}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <main className={CARD}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div className="flex-1">
            <h1 className={H1}>My ID and insurance cards</h1>
            <p className={LEAD}>To change a photo, add a new one in its place, or press “Remove”.</p>
          </div>
          <div role="group" aria-label="Which cards to show" className="flex gap-2">
            {[[false, 'ID & main insurance'], [true, 'Secondary insurance']].map(([value, label]) => (
              <button key={label} type="button" aria-pressed={showSecondary === value} onClick={() => setShowSecondary(value)}
                className={`${showSecondary === value ? BTN_NAVY : BTN_GHOST} !h-[clamp(44px,6dvh,52px)] !px-4 !text-[clamp(15px,2.2dvh,18px)]`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {!cards
          ? (message ? <p role="alert" className={ERROR_TEXT}>{message}</p> : <p role="status" className={STATUS}>Loading your photos…</p>)
          : (
            <div aria-busy={busy} className={`flex min-h-0 flex-1 flex-col ${busy ? 'pointer-events-none opacity-60' : ''}`}>
              <CardSet key={showSecondary ? 'secondary' : 'main'} items={(showSecondary ? SECONDARY_TYPES : MAIN_TYPES).map(({ type, title, short }) => (
                { key: type, title, short, file: cards[type]?.file ?? null, onChange: (file) => change(type, file) }))} />
            </div>
          )}
      </main>

      <footer className={FOOTER}>
        <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
        <span className="flex-1" />
        {busy && <p role="status" className="font-semibold text-navy-800">Saving…</p>}
        {cards && message && <p role="alert" className={`${ERROR_TEXT} max-w-[46ch] text-right`}>{message}</p>}
        {done && <p role="status" className={SUCCESS}>{done}</p>}
      </footer>
    </>
  );
};

export default MyDocuments;