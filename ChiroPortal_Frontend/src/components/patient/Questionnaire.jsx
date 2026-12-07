import { useEffect, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { H1, LEAD, LABEL, INPUT, BTN_RED, BTN_GHOST, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, NOTE, SUCCESS, STATUS, formatDateTime } from './portalUi';
import { usePatientPortal } from '../../context/PatientPortalContext';
import QuestionnaireHistory from '../portal/QuestionnaireHistory';

// Empty answers: health rows get three ticks, fitness rows get a status, a tick and (for some rows) a text box
const emptyAnswers = (config) => ({
  rows: Object.fromEntries(config.rows.map((row) => [row.key,
    config.kind === 'health'
      ? Object.fromEntries(config.columns.map((c) => [c.key, false]))
      : { status: config.statuses[0], desireChange: false, text: '' },
  ])),
  otherComplaints: '',
});

// Saved answers on top of empty ones, so a row added later still has a value
const mergeAnswers = (config, saved) => {
  const base = emptyAnswers(config);
  if (!saved) return base;
  for (const key of Object.keys(base.rows)) base.rows[key] = { ...base.rows[key], ...(saved.rows?.[key] ?? {}) };
  base.otherComplaints = saved.otherComplaints ?? '';
  return base;
};

const TICK = 'h-[clamp(24px,3.6dvh,30px)] w-[clamp(24px,3.6dvh,30px)] cursor-pointer accent-[#0F2747]';
const TH = 'bg-navy-800 px-2 py-[1vh] text-center font-bold text-white';
const TD = 'border-b border-[#DDE3EC] px-2 py-[0.35dvh] text-center';

/* A health or fitness questionnaire. config comes from src/constants/questionnaires.js.
   Every Save keeps a new copy on the server; the page opens with the newest copy. */
const Questionnaire = ({ config, onBack }) => {
  const { refresh } = usePatientPortal();
  const [showHistory, setShowHistory] = useState(false);
  const [answers, setAnswers] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    patientApi.questionnaires(config.kind)
      .then((list) => {
        if (!alive) return;
        setHistory(list);
        let latest = null;
        const tableCopy = list.find(copy => copy.format !== 'catalog');
        try { latest = tableCopy ? JSON.parse(tableCopy.answersJson) : null; } catch { latest = null; }
        setAnswers(mergeAnswers(config, latest));
      })
      .catch(() => { if (alive) setError(`We could not load your answers. Please try again, or call ${CLINIC.phone}.`); });
    return () => { alive = false; };
  }, [config]);

  const setRow = (key, field, value) => {
    setSaved(false);
    setAnswers((prev) => ({ ...prev, rows: { ...prev.rows, [key]: { ...prev.rows[key], [field]: value } } }));
  };

  const save = async () => {
    setBusy(true); setError(''); setSaved(false);
    try {
      const copy = await patientApi.saveQuestionnaire(config.kind, answers);
      await refresh();
      setHistory((prev) => [copy, ...prev]);
      setSaved(true);
    } catch (problem) {
      setError(problem.message || `We could not save your answers. Please try again, or call ${CLINIC.phone}.`);
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <footer className={FOOTER}>
      <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
      <span className="flex-1" />
      {error ? <p role="alert" className={`${ERROR_TEXT} max-w-[46ch] text-right`}>{error}</p>
        : saved ? <p role="status" className={SUCCESS}>Saved. Thank you!</p>
          : history[0] && <span className={`hidden md:block ${NOTE}`}>Last saved {formatDateTime(history[0].submittedAtUtc)}</span>}
      <button type="button" onClick={save} disabled={busy || !answers} className={BTN_RED}>
        <Save size={22} aria-hidden />{busy ? 'Saving…' : 'Save'}
      </button>
    </footer>
  );

  if (!answers) {
    return (
      <>
        <main className={CARD}>{error ? <p role="alert" className={ERROR_TEXT}>{error}</p> : <p role="status" className={STATUS}>Loading…</p>}</main>
        {footer}
      </>
    );
  }

  if (showHistory) return <>
    <main className={CARD}><h1 className={H1}>{config.title}: saved copies</h1><QuestionnaireHistory records={history} /></main>
    <footer className={FOOTER}><button type="button" className={BTN_GHOST} onClick={() => setShowHistory(false)}><ArrowLeft size={22} aria-hidden />Back to questionnaire</button></footer>
  </>;

  return (
    <>
      <main className={CARD}>
        <div>
          <h1 className={H1}>{config.title}</h1>
          <p className={LEAD}>{config.intro}</p>
          {history.length > 0 && <button type="button" className="mt-2 font-semibold text-navy-800 underline" onClick={() => setShowHistory(true)}>View saved copies ({history.length})</button>}
          {history[0]?.format === 'catalog' && <p role="status" className="text-sm text-text-2">An earlier detailed questionnaire is on file. Review saved copies before entering a new table version.</p>}
        </div>

        <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[2.2fr_1fr]">
          <div className="min-h-0 overflow-y-auto rounded-xl border border-[#DDE3EC]">
            <table className="w-full border-separate border-spacing-0 text-[clamp(15px,2.2dvh,19px)]">
              <thead className="sticky top-0">
                {config.kind === 'health' ? (
                  <tr>
                    <th className={`${TH} text-left`}><span className="sr-only">Problem</span></th>
                    {config.columns.map((c) => <th key={c.key} className={TH}>{c.label}</th>)}
                  </tr>
                ) : (
                  <tr>
                    <th className={`${TH} pl-4 text-left`}>Lifestyle Habit</th>
                    <th className={TH}>Problem Status</th>
                    <th className={TH}>Desire Behavior Change Program</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {config.rows.map((row, i) => {
                  const value = answers.rows[row.key];
                  const zebra = i % 2 ? 'bg-[#F8FAFC]' : 'bg-white';
                  return (
                    <tr key={row.key} className={zebra}>
                      <th scope="row" className={`${TD} pl-4 text-left font-semibold text-navy-800`}>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          {row.label}
                          {row.withText && (
                            <input aria-label={`${row.label}: which?`} placeholder="Which?" value={value.text}
                              onChange={(e) => setRow(row.key, 'text', e.target.value)}
                              className="h-[clamp(32px,4.4dvh,40px)] w-44 rounded-lg border-2 border-[#7C8696] px-2 font-medium" />
                          )}
                        </span>
                      </th>
                      {config.kind === 'health'
                        ? config.columns.map((c) => (
                          <td key={c.key} className={TD}>
                            <input type="checkbox" className={TICK} aria-label={`${row.label}: ${c.label}`}
                              checked={value[c.key]} onChange={(e) => setRow(row.key, c.key, e.target.checked)} />
                          </td>
                        ))
                        : (
                          <>
                            <td className={TD}>
                              <select aria-label={`${row.label}: problem status`} value={value.status}
                                onChange={(e) => setRow(row.key, 'status', e.target.value)}
                                className="h-[clamp(32px,4.4dvh,40px)] rounded-lg border-2 border-[#7C8696] bg-white px-2 font-medium">
                                {config.statuses.map((s) => <option key={s}>{s}</option>)}
                              </select>
                            </td>
                            <td className={TD}>
                              <input type="checkbox" className={TICK} aria-label={`${row.label}: desire behavior change program`}
                                checked={value.desireChange} onChange={(e) => setRow(row.key, 'desireChange', e.target.checked)} />
                            </td>
                          </>
                        )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex min-h-0 flex-col gap-[1.4dvh]">
            <label className={`${LABEL} min-h-0 flex-1`}>
              Any Other Complaints:
              <textarea value={answers.otherComplaints} maxLength={2000}
                onChange={(e) => { setSaved(false); setAnswers((prev) => ({ ...prev, otherComplaints: e.target.value })); }}
                className={`${INPUT} !h-auto min-h-[90px] flex-1 resize-none py-3`} />
            </label>
            {history.length > 0 && (
              <p className="rounded-xl bg-[#F6F8FB] p-3 text-[clamp(14px,2dvh,17px)] text-text-2">
                You have saved this {history.length} time{history.length === 1 ? '' : 's'}. Each copy is kept for the doctor.
              </p>
            )}
          </div>
        </div>
      </main>
      {footer}
    </>
  );
};

export default Questionnaire;
