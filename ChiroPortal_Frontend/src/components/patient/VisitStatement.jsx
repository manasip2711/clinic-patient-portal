import { useEffect, useState } from 'react';
import { patientApi } from '../../utils/patientApi';
import { BTN_GHOST, BTN_NAVY, ERROR_TEXT, H1, LABEL, LEAD } from '../signup/ui';
import { CARD, FOOTER, STATUS, SUCCESS } from './portalUi';

export default function VisitStatement({ onBack }) {
  const [visit, setVisit] = useState(null);
  const [statement, setStatement] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let current = true;
    patientApi.visitStatement().then(result => {
      if (current) { setVisit(result); setStatement(result?.statement ?? ''); setError(''); }
    }).catch(err => {
      if (current) setError(err.message);
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [reload]);

  async function save() {
    setSaving(true);
    setError('');
    try {
      const result = await patientApi.saveVisitStatement({ encounterId: visit.encounterId, version: visit.version, statement });
      setVisit(result);
      setStatement(result.statement);
      setSaved(true);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return <>
    <main className={CARD}>
      <h1 className={H1}>Today's visit update</h1>
      {loading ? <p className={STATUS} role="status">Loading your visit.</p> : visit ? <>
        <p className={LEAD}>Tell your doctor how you feel today or what has changed since your last visit.</p>
        <label className={LABEL}>Your update (optional)
          <textarea className="w-full max-w-3xl rounded-xl border-2 border-[#7C8696] p-3 font-normal text-ink"
            rows={5} maxLength={2000} value={statement} disabled={saving}
            onChange={e => { setStatement(e.target.value); setSaved(false); }} />
        </label>
        <p className="text-sm text-text-2">Your doctor can read your saved update in today's visit note.</p>
      </> : !error && <p className={LEAD}>You can add an update after the clinic checks you in and while today's visit is open.</p>}
      {saved && <p role="status" className={SUCCESS}>Your update is saved.</p>}
      {error && <div>
        <p role="alert" className={ERROR_TEXT}>{error}</p>
        <button type="button" className="mt-2 font-bold text-navy-800 underline" disabled={loading || saving}
          onClick={() => { setLoading(true); setSaved(false); setReload(n => n + 1); }}>Reload saved update</button>
      </div>}
    </main>
    <footer className={FOOTER}>
      <button type="button" className={BTN_GHOST} onClick={onBack}>Back to dashboard</button>
      {visit && <button type="button" className={BTN_NAVY} onClick={save}
        disabled={loading || saving || statement.trim() === visit.statement}>{saving ? 'Saving…' : 'Save update'}</button>}
    </footer>
  </>;
}
