import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Upload, CreditCard, Check } from 'lucide-react';
import CameraDialog from './CameraDialog';
import { H1, LEAD, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from './ui';

const MAX_BYTES = 8 * 1024 * 1024;                           // 8 MB per photo (the server checks this too)
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* Phones and tablets (touch screen) get "Take a photo". A desktop computer gets "Upload a file" only,
   because a webcam takes poor pictures of a small card. (A laptop with a touch screen counts as a desktop.) */
const CAN_TAKE_PHOTO = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

// One card panel: empty state (Take a photo / Upload a file) or filled state (preview / Retake / Remove)
  export const DocumentCard = ({ title, file, onChange, showHeader = true }) => {
  const inputRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState('');

  // Temporary address for showing the chosen picture; released when the picture changes
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const accept = (picked) => {
    if (!picked) return;
    if (!ALLOWED_TYPES.includes(picked.type)) { setError('Please choose a photo (JPG or PNG).'); return; }
    if (picked.size > MAX_BYTES) { setError('That photo is too large. Please try another one.'); return; }
    setError('');
    onChange(picked);
  };

  const smallBtn = 'min-w-0 flex-1 !h-[clamp(48px,6.6dvh,58px)] !px-3 !text-[clamp(16px,2.4dvh,20px)]';

  return (
    <div className="flex min-h-0 flex-col gap-[1.3dvh] rounded-[20px] border-2 border-[#DDE3EC] p-[clamp(12px,2dvh,20px)]">
      <div className={showHeader ? 'flex items-center justify-between gap-3' : 'sr-only'}>
        <h2 className="text-[clamp(18px,2.9dvh,25px)] font-bold text-navy-800">{title}</h2>
        {file
          ? <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E3F3E9] px-3 py-1 text-[clamp(13px,1.9dvh,16px)] font-bold text-[#14532D]"><Check size={16} strokeWidth={3} aria-hidden />Added</span>
          : <span className="whitespace-nowrap rounded-full bg-surface-2 px-3 py-1 text-[clamp(13px,1.9dvh,16px)] font-bold text-text-2">Not added yet</span>}
      </div>

      {file ? (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-navy-800">
          <img src={previewUrl} alt={`Your ${title} photo`} className="max-h-full max-w-full object-contain" />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-dashed border-[#9AA5B5] bg-[#F6F8FB] p-3 text-center text-[clamp(15px,2.2dvh,19px)] font-semibold text-text-2">
          <CreditCard size={48} strokeWidth={1.6} aria-hidden />
          Your card photo will show here
        </div>
      )}

      {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}

      <div className="flex gap-2.5">
        {file ? (
          <>
            {CAN_TAKE_PHOTO
              ? <button type="button" onClick={() => setCameraOpen(true)} className={`${BTN_GHOST} ${smallBtn}`}><Camera size={20} aria-hidden />Retake photo</button>
              : <button type="button" onClick={() => inputRef.current?.click()} className={`${BTN_GHOST} ${smallBtn}`}><Upload size={20} aria-hidden />Choose another file</button>}
            <button type="button" onClick={() => { setError(''); onChange(null); }} className={`${BTN_GHOST} ${smallBtn}`}>Remove</button>
          </>
        ) : (
          <>
            {CAN_TAKE_PHOTO && (
              <button type="button" onClick={() => setCameraOpen(true)} className={`${BTN_NAVY} ${smallBtn}`}><Camera size={20} aria-hidden />Take a photo</button>
            )}
            <button type="button" onClick={() => inputRef.current?.click()} className={`${CAN_TAKE_PHOTO ? BTN_GHOST : BTN_NAVY} ${smallBtn}`}><Upload size={20} aria-hidden />Upload a file</button>
          </>
        )}
      </div>

      {/* hidden file picker used by "Upload a file" */}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }} />

      {cameraOpen && (
        <CameraDialog title={title}
          onCapture={(photo) => { setCameraOpen(false); accept(photo); }}
          onClose={() => setCameraOpen(false)} />
      )}
    </div>
  );
};

// True on a computer screen (1024px wide or more), false on a phone or small tablet
const useWideScreen = () => {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setWide(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, []);
  return wide;
};

/* The three photos (ID, insurance front, insurance back), used in sign-up AND in the patient portal.
   On a computer all three sit side by side. On a phone they do not fit without scrolling, so one is shown
   at a time and three buttons switch between them (a tick shows which photos are already added).
   items: [{ key, title, short, file, onChange }] */
export const CardSet = ({ items, className = '' }) => {
  const wide = useWideScreen();
  const [shownKey, setShownKey] = useState(items[0].key);
  const shown = items.find((item) => item.key === shownKey) ?? items[0];

  if (wide) {
    return (
      <div className={`grid min-h-0 flex-1 gap-5 ${className}`} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => <DocumentCard key={item.key} title={item.title} file={item.file} onChange={item.onChange} />)}
      </div>
    );
  }
  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-[1.5dvh] ${className}`}>
      <div className="grid shrink-0 gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }} role="group" aria-label="Which photo to show">
        {items.map((item) => (
          <button key={item.key} type="button" aria-pressed={item.key === shown.key} onClick={() => setShownKey(item.key)}
            className={`${item.key === shown.key ? BTN_NAVY : BTN_GHOST} !h-[clamp(44px,6dvh,52px)] !gap-1.5 !px-2 !text-[clamp(15px,2.2dvh,18px)]`}>
            {item.file && <Check size={18} strokeWidth={3} aria-label="added" />}{item.short}
          </button>
        ))}
      </div>
      {/* the buttons above already say which card this is, so the card's own title row is hidden to save room */}
      <DocumentCard key={shown.key} title={shown.title} file={shown.file} onChange={shown.onChange} showHeader={false} />
    </div>
  );
};

/*
  STEP 3: photo ID and insurance card (front AND back, because the back has the claims address and phone numbers).
  Patients with a secondary insurance get a second part with just that card (front and back). No ID there:
  it was already added in the first part.
  Props:
    page     - 'documents' (ID + insurance card) or 'secondaryDocuments' (secondary insurance card)
    part     - 'Part 1 of 2. ' or '' when there is only one part
    docs     - { photoId, insuranceCard (front), insuranceCardBack, secondaryInsuranceCard, secondaryInsuranceCardBack }  each File|null
    onChange - (key, fileOrNull) => void
*/
const StepDocuments = ({ page = 'documents', part = '', docs, onChange }) => {
  const card = (key, title, short) => ({ key, title, short, file: docs[key], onChange: (f) => onChange(key, f) });
  const how = CAN_TAKE_PHOTO ? 'Take a photo or upload a picture' : 'Upload a picture';

  if (page === 'secondaryDocuments') {
    return (
      <>
        <div>
          <h1 className={H1}>Add your secondary insurance card</h1>
          <p className={LEAD}>
            {part}{how} of the front and back of your secondary insurance card.
            <span className="hidden sm:inline"> Lay the card flat in good light.</span>
          </p>
        </div>
        <CardSet key="secondary" items={[
          card('secondaryInsuranceCard', 'Secondary insurance card – front', 'Front'),
          card('secondaryInsuranceCardBack', 'Secondary insurance card – back', 'Back'),
        ]} />
      </>
    );
  }

  return (
    <>
      <div>
        <h1 className={H1}>Add your ID and insurance card</h1>
        <p className={LEAD}>
          {part}{how} of your ID, and of the front and back of your insurance card.
          <span className="hidden sm:inline"> Lay each card flat in good light.</span>
        </p>
      </div>

      <CardSet key="primary" items={[
        card('photoId', 'Driver’s license or photo ID', 'ID'),
        card('insuranceCard', 'Insurance card – front', 'Front'),
        card('insuranceCardBack', 'Insurance card – back', 'Back'),
      ]} />
    </>
  );
};

export default StepDocuments;
