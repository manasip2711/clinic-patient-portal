import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { isoDate } from '../../utils/formatTime';
import { HEALTH_INVENTORY } from '../../constants/questionnaires';
import { H1, LEAD, LABEL, INPUT, BTN_RED, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, NOTE, STATUS, formatDateTime } from './portalUi';
import QuestionnaireHistory from '../portal/QuestionnaireHistory';
import OpqrstPage from './OpqrstPage';
import { emptyOpqrst, opqrstAreas, coveredAreas, areaLabel, startDateProblem } from '../../utils/opqrst';

/* HEALTH INVENTORY (same as the earlier fitness employee portal):
   for each body area the patient gives LEFT and RIGHT pain from 0 to 10 and can ask for treatment,
   then answers OPQRST for each area asked for treatment (see utils/opqrst.js), then adds notes.
   "Save & continue" saves a new copy (every copy is kept) and opens the fitness questionnaire.
   Saved as: { inventoryDate, complaints: { headache: { leftPain, rightPain, desireTreatment }, ... },
               opqrst: { neckPain: { when, startDate, how, worse, better, feels, timing, before, spreads, spreadsTo, ... } }, notes } */

const PER_PAGE = 6;                                              // body areas per page, so nothing scrolls
const SMALL = '!h-[clamp(44px,6.2dvh,54px)] !px-5 !text-[clamp(16px,2.3dvh,19px)]';

const clampPain = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(10, Math.round(Number(v)))) : 0);
const today = () => isoDate(new Date());

const emptyInventory = () => ({
  inventoryDate: today(),
  complaints: Object.fromEntries(HEALTH_INVENTORY.regions.map((r) => [r.key, { leftPain: 0, rightPain: 0, desireTreatment: 0 }])),
  opqrst: {},
  notes: '',
});

// The newest saved copy, in the new format. Older copies in the old format (Past/Current ticks) are not used here.
const fromSaved = (saved) => {
  const base = emptyInventory();
  if (!saved?.complaints) return base;
  for (const r of HEALTH_INVENTORY.regions) {
    const row = saved.complaints[r.key];
    if (row) base.complaints[r.key] = { leftPain: clampPain(row.leftPain), rightPain: clampPain(row.rightPain), desireTreatment: row.desireTreatment ? 1 : 0 };
  }
  base.notes = typeof saved.notes === 'string' ? saved.notes : '';
  if (saved.opqrst && typeof saved.opqrst === 'object') {
    for (const r of HEALTH_INVENTORY.regions) {
      if (saved.opqrst[r.key]) base.opqrst[r.key] = { ...emptyOpqrst(), ...saved.opqrst[r.key] };
    }
  }
  return base;   // the date always starts as today: a new copy is saved each time
};

/* A 0-10 slider with the number beside it. The knob is made large so it is easy to grab.
   It also works with the keyboard (arrow keys). */
const THUMB = '[&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:appearance-none '
  + '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-navy-800 [&::-webkit-slider-thumb]:shadow '
  + '[&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-navy-800';
const PainSlider = ({ label, value, onChange }) => (
  <div className="flex min-w-0 items-center gap-3">
    <input type="range" min={0} max={10} step={1} value={value} aria-label={label}
      onChange={(e) => onChange(clampPain(e.target.value))}
      style={{ background: `linear-gradient(to right, #0F2747 ${value * 10}%, #DDE3EC ${value * 10}%)` }}
      className={`h-2.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full ${THUMB}`} />
    <span className="w-8 shrink-0 text-right text-[clamp(17px,2.6dvh,22px)] font-bold text-navy-800" aria-hidden>{value}</span>
  </div>
);

const COLUMNS = 'grid grid-cols-[minmax(10rem,1.1fr)_minmax(0,2fr)_minmax(0,2fr)_auto] items-center gap-x-6';

const HealthInventory = ({ onBack, onContinue }) => {
  const [inventory, setInventory] = useState(null);
  const [history, setHistory] = useState([]);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [showDateError, setShowDateError] = useState(false);   // Next / Save pressed while a chief complaint has no start date

  useEffect(() => {
    let alive = true;
    patientApi.questionnaires('health')
      .then((list) => {
        if (!alive) return;
        setHistory(list);
        // Detailed forms and the old checkbox table are separate formats. Find the
        // newest pain-score copy instead of replacing it with an unrelated form.
        let latest = null;
        for (const copy of list) {
          try {
            const answers = JSON.parse(copy.answersJson);
            if (answers?.complaints) { latest = answers; break; }
          } catch { /* Keep looking through earlier copies. */ }
        }
        setInventory(fromSaved(latest));
      })
      .catch((problem) => { if (alive) setError(problem.message || `We could not load your health inventory. Please try again, or call ${CLINIC.phone}.`); });
    return () => { alive = false; };
  }, [loadAttempt]);

  const setRegion = (key, field, value) =>
    setInventory((prev) => ({ ...prev, complaints: { ...prev.complaints, [key]: { ...prev.complaints[key], [field]: value } } }));
  const setOpqrst = (key, value) => setInventory((prev) => ({ ...prev, opqrst: { ...prev.opqrst, [key]: value } }));

  const saveAndContinue = async () => {
    if (busy || !inventory) return;
    setError('');
    if (!inventory.inventoryDate || inventory.inventoryDate > today()) { setError('Please check the date. It cannot be in the future.'); return; }
    // Every chief complaint needs the date it started: open the first one without a good date
    const missing = opqrstAreas(inventory).find((key) => startDateProblem(inventory.opqrst[key]?.startDate));
    if (missing) {
      setPage(Math.ceil(HEALTH_INVENTORY.regions.length / PER_PAGE) + opqrstAreas(inventory).indexOf(missing) * 2);
      setShowDateError(true);
      setError(`Please choose the date your ${areaLabel(missing).toLowerCase()} pain started.`);
      return;
    }
    setBusy(true);
    try {
      // Keep OPQRST answers only for the areas that still need them (an area may have been unticked since)
      const opqrst = Object.fromEntries(opqrstAreas(inventory).map((key) => [key, inventory.opqrst[key] ?? emptyOpqrst()]));
      await patientApi.saveQuestionnaire('health', { ...inventory, opqrst });
      onContinue();                          // like the earlier portal: go straight on to the fitness questionnaire
    } catch (problem) {
      setError(problem.message || `We could not save your health inventory. Please try again, or call ${CLINIC.phone}.`);
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <footer className={FOOTER}>
      <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
      <span className="flex-1" />
      {error ? <p role="alert" className={`${ERROR_TEXT} max-w-[46ch] text-right`}>{error}</p>
        : history[0] && <span className={`hidden md:block ${NOTE}`}>Last saved {formatDateTime(history[0].submittedAtUtc)}</span>}
      <button type="button" onClick={saveAndContinue} disabled={busy || !inventory} className={BTN_RED}>
        {busy ? 'Saving…' : <>Save &amp; continue<ArrowRight size={22} aria-hidden /></>}
      </button>
    </footer>
  );

  if (!inventory) {
    return (
      <>
        <main className={CARD}>{error ? <><p role="alert" className={ERROR_TEXT}>{error}</p><button type="button" className={BTN_GHOST} onClick={() => { setError(''); setLoadAttempt(attempt => attempt + 1); }}>Try again</button></> : <p role="status" className={STATUS}>Loading…</p>}</main>
        {footer}
      </>
    );
  }

  if (showHistory) return <>
    <main className={CARD}><h1 className={H1}>Health inventory: saved copies</h1><QuestionnaireHistory records={history} /></main>
    <footer className={FOOTER}><button type="button" className={BTN_GHOST} onClick={() => setShowHistory(false)}><ArrowLeft size={22} aria-hidden />Back to health inventory</button></footer>
  </>;

  const regions = HEALTH_INVENTORY.regions;
  const painPages = Math.ceil(regions.length / PER_PAGE);
  // The pages: pain table, then 2 OPQRST pages per area asked for treatment, then notes. The OPQRST list changes
  // as the patient answers (ticking "spreads to Hand" removes the Arms/Hands questions), so it is worked out each time.
  const areas = opqrstAreas(inventory);
  const covered = coveredAreas(inventory);
  const pageList = [
    ...Array.from({ length: painPages }, (_, index) => ({ kind: 'pain', index })),
    ...areas.flatMap((area) => [{ kind: 'opqrst', area, part: 1 }, { kind: 'opqrst', area, part: 2 }]),
    { kind: 'notes' },
  ];
  const current = pageList[Math.min(page, pageList.length - 1)];
  const pageNumber = Math.min(page, pageList.length - 1);
  const pages = pageList.length;
  const onNotes = current.kind === 'notes';
  const onPain = current.kind === 'pain';
  const shown = onPain ? regions.slice(current.index * PER_PAGE, current.index * PER_PAGE + PER_PAGE) : [];
  const asked = regions.filter((r) => inventory.complaints[r.key].desireTreatment).length;
  const coveredBy = (first) => regions.filter((r) => covered[r.key] === first).map((r) => r.label);
  const opqArea = current.kind === 'opqrst' ? current.area : null;
  const opqPain = opqArea ? inventory.complaints[opqArea] : null;
  // Next page: the first page of each chief complaint needs its start date before going on
  const goNext = () => {
    if (opqArea && current.part === 1 && startDateProblem(inventory.opqrst[opqArea]?.startDate)) { setShowDateError(true); return; }
    setShowDateError(false); setError('');
    setPage(pageNumber + 1);
  };
  const coveredNote = opqArea && coveredBy(opqArea).length > 0
    ? `Your ${areaLabel(opqArea).toLowerCase()} answers also cover: ${coveredBy(opqArea).join(', ')}. You will not be asked about ${coveredBy(opqArea).length === 1 ? 'it' : 'them'} again.`
    : '';

  return (
    <>
      <main className={CARD}>
        {opqArea ? (
          <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
            <div className="min-w-[16rem] flex-1">
              <p className="text-[clamp(13px,1.9dvh,15px)] font-bold text-brand">About your pain · area {areas.indexOf(opqArea) + 1} of {areas.length}</p>
              <h1 className={H1}>{areaLabel(opqArea)}</h1>
              <p className={LEAD}>Tap every answer that fits. If you are not sure, you can leave a question empty.</p>
            </div>
            <div className="rounded-2xl bg-[#F6F8FB] px-4 py-2 text-right text-[clamp(14px,2dvh,16px)] font-bold text-navy-800">
              Your pain today
              <span className="block text-[clamp(18px,2.8dvh,22px)] font-extrabold">Left {opqPain.leftPain} · Right {opqPain.rightPain}</span>
              <span className="block text-[clamp(12px,1.7dvh,13px)] font-semibold text-text-2">from your pain table</span>
            </div>
          </div>
        ) : (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div className="min-w-[16rem] flex-1">
            <h1 className={H1}>{HEALTH_INVENTORY.title}</h1>
            <p className={LEAD}>{HEALTH_INVENTORY.intro}</p>
            {history.length > 0 && <button type="button" className="mt-2 font-semibold text-navy-800 underline" onClick={() => setShowHistory(true)}>View saved copies ({history.length})</button>}
          </div>
          <label className={`${LABEL} !gap-1 !text-[clamp(14px,2dvh,17px)]`}>
            Inventory Date
            <input type="date" value={inventory.inventoryDate} max={today()}
              onChange={(e) => setInventory((prev) => ({ ...prev, inventoryDate: e.target.value }))}
              className={`${INPUT} !h-[clamp(42px,6dvh,52px)] !w-auto !text-[clamp(16px,2.3dvh,19px)]`} />
          </label>
        </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-[1dvh] overflow-y-auto">
          {opqArea && (
            <OpqrstPage key={`${opqArea}-${current.part}`} areaKey={opqArea} part={current.part}
              value={inventory.opqrst[opqArea] ?? emptyOpqrst()} onChange={(next) => setOpqrst(opqArea, next)}
              coveredNote={current.part === 2 ? coveredNote : ''} showDateError={showDateError} />
          )}

          {onPain && (
            <div role="table" aria-label="Where it hurts" className="overflow-hidden rounded-2xl border-2 border-[#DDE3EC]">
              <div role="row" className={`${COLUMNS} bg-[#F6F8FB] px-5 py-[1.2dvh] text-[clamp(13px,1.9dvh,16px)] font-bold uppercase tracking-wider text-navy-800`}>
                <span role="columnheader">Where it hurts</span>
                <span role="columnheader">Left pain 0–10</span>
                <span role="columnheader">Right pain 0–10</span>
                <span role="columnheader">Want treatment</span>
              </div>
              {shown.map((r) => {
                const row = inventory.complaints[r.key];
                return (
                  <div key={r.key} role="row" className={`${COLUMNS} border-t border-[#DDE3EC] px-5 py-[1.3dvh] ${row.desireTreatment ? 'bg-[#F6F8FB]' : 'bg-white'}`}>
                    <span role="rowheader" className="text-[clamp(16px,2.4dvh,20px)] font-semibold text-navy-800">{r.label}</span>
                    <span role="cell"><PainSlider label={`${r.label}: left side pain, 0 to 10`} value={row.leftPain} onChange={(n) => setRegion(r.key, 'leftPain', n)} /></span>
                    <span role="cell"><PainSlider label={`${r.label}: right side pain, 0 to 10`} value={row.rightPain} onChange={(n) => setRegion(r.key, 'rightPain', n)} /></span>
                    <label role="cell" className="flex cursor-pointer flex-row items-center gap-2.5 whitespace-nowrap text-[clamp(15px,2.2dvh,19px)] text-text-2">
                      <input type="checkbox" checked={row.desireTreatment === 1} onChange={(e) => setRegion(r.key, 'desireTreatment', e.target.checked ? 1 : 0)}
                        className="h-[clamp(22px,3.2dvh,28px)] w-[clamp(22px,3.2dvh,28px)] cursor-pointer accent-[#0F2747]" aria-label={`${r.label}: request treatment`} />
                      Request treatment
                    </label>
                  </div>
                );
              })}
            </div>
          )}

          {onNotes && (
            <>
              <p className="rounded-2xl bg-[#F6F8FB] p-4 text-[clamp(16px,2.4dvh,20px)] text-navy-800">
                {asked > 0
                  ? <>You asked for treatment for <b>{regions.filter((r) => inventory.complaints[r.key].desireTreatment).map((r) => r.label).join(', ')}</b>.
                      {Object.keys(covered).length > 0 && <> ({regions.filter((r) => covered[r.key]).map((r) => r.label).join(', ')} {Object.keys(covered).length === 1 ? 'is' : 'are'} covered by your {[...new Set(Object.values(covered))].map((k) => areaLabel(k).toLowerCase()).join(' and ')} answers.)</>}</>
                  : 'You did not ask for treatment for any area. If that is right, press Save & continue.'}
              </p>
              <label className={`${LABEL} min-h-0 flex-1`}>
                Additional Notes
                <span className="text-[clamp(14px,2dvh,17px)] font-medium text-text-2">Describe any other health problems the doctor should know about.</span>
                <textarea value={inventory.notes} maxLength={2000}
                  onChange={(e) => setInventory((prev) => ({ ...prev, notes: e.target.value }))}
                  className={`${INPUT} !h-auto min-h-[90px] flex-1 resize-none py-3`} />
              </label>
            </>
          )}
        </div>

        {/* Page buttons */}
        <div className="flex shrink-0 items-center gap-3 border-t-2 border-[#DDE3EC] pt-[1.2dvh]">
          <button type="button" disabled={pageNumber === 0} onClick={() => { setShowDateError(false); setPage(pageNumber - 1); }} className={`${BTN_GHOST} ${SMALL}`}>
            <ArrowLeft size={20} aria-hidden />Previous page
          </button>
          <span className="flex-1 text-center text-[clamp(15px,2.2dvh,19px)] font-bold text-navy-800">
            {opqArea ? `${areaLabel(opqArea)} · ` : ''}Page {pageNumber + 1} of {pages}
            <span className="block text-[clamp(13px,1.9dvh,16px)] font-semibold text-text-2">
              {opqArea ? `Questions ${current.part} of 2 about this area` : history.length > 0 ? `Saved ${history.length} time${history.length === 1 ? '' : 's'}. Each copy is kept for the doctor.` : '0 = no pain, 10 = worst pain'}
            </span>
          </span>
          <button type="button" disabled={onNotes} onClick={goNext} className={`${BTN_NAVY} ${SMALL}`}>
            Next page<ArrowRight size={20} aria-hidden />
          </button>
        </div>
      </main>
      {footer}
    </>
  );
};

export default HealthInventory;
