import { useEffect, useRef, useState } from 'react'
import { Mic, Pause, Play, Square, Save, Check, Download } from 'lucide-react'
import { useDoctorResource } from '../../utils/useDoctorResource'
import { audioFileName, useClinicalRecorder } from '../../utils/useClinicalRecorder'
import { portalRequest } from '../../utils/portalApi'
import { LoadState, Notice, Tabs } from '../../components/portal/PortalUI'

const FIELDS = [['subjective', 'Subjective', 'Chief complaint, onset, location, duration, aggravating/relieving factors, severity, review of systems, medications, allergies, and relevant history.'], ['objective', 'Objective', 'Observed examination findings, range of motion, neurological and orthopedic findings, vitals, diagnostics, and relevant clinical observations.'], ['assessment', 'Assessment', 'Clinician diagnosis, ICD-10 code if established, differential, and clinical reasoning.'], ['plan', 'Plan', 'Treatment, home care, testing, referrals, work restrictions, patient education, follow-up, and time.']]
const clock = value => Math.floor(value / 60).toString().padStart(2, '0') + ':' + Math.floor(value % 60).toString().padStart(2, '0')
function RecorderFields({ items }) { return <div className="doctor-recorder-fields">{items}</div> }
export default function ClinicalNotes(props) {
  const resource = useDoctorResource('doctor/patients/' + props.patientId + '/notes/' + props.encounterId)
  return resource.loaded ? <NotesEditor {...props} initial={resource.data ?? {}} /> : <LoadState error={resource.error} retry={resource.refresh} />
}
function NotesEditor({ patientId, encounterId, initial, closed, onChanged, onActivityChange, initialTab = 'soap' }) {
  const [note, setNote] = useState(() => Object.fromEntries(FIELDS.map(([key]) => [key, initial[key] ?? ''])))
  const [consent, setConsent] = useState(initial.recordingConsentConfirmed ?? false), [signed, setSigned] = useState(Boolean(initial.signedAtUtc || closed)), [tab, setTab] = useState(initialTab), [soap, setSoap] = useState('subjective'), [error, setError] = useState(''), [status, setStatus] = useState(''), [busy, setBusy] = useState(false), [devices, setDevices] = useState([]), [mic, setMic] = useState(''), [secondMic, setSecondMic] = useState(''), [savedAudio, setSavedAudio] = useState(null), [hasAudio, setHasAudio] = useState(initial.hasAudio ?? false)
  const audioRef = useRef(null)
  const uploadedNote = useRef(null)
  const [savedAudioName, setSavedAudioName] = useState('Clinical-recording.webm')
  const version = useRef(initial.version ?? null), values = useRef({ note, consent }), saveQueue = useRef(Promise.resolve())
  useEffect(() => { values.current = { note, consent } }, [note, consent])
  useEffect(() => () => { if (savedAudio) URL.revokeObjectURL(savedAudio) }, [savedAudio])
  async function save(sign = false) {
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const current = values.current
      const result = await portalRequest('doctor/patients/' + patientId + '/notes', { method: 'PUT', body: { encounterId, ...current.note, recordingConsentConfirmed: current.consent, sign, version: version.current } })
      version.current = result.version; setStatus(sign ? 'Signed and locked' : 'Note saved'); if (sign) { setSigned(true); await onChanged() }; return result
    })
    return saveQueue.current
  }
  const recorder = useClinicalRecorder({
    onBeforeStart: async () => { if (!values.current.consent) throw new Error('Confirm the patient’s recording permission first.'); await save() },
    onFinished: async (blob, seconds, recordingId) => { if (uploadedNote.current !== recordingId) { await save(); uploadedNote.current = recordingId }; const body = new FormData(); body.append('audio', blob, audioFileName(blob.type)); body.append('seconds', String(seconds)); body.append('recordingId', recordingId); const result = await portalRequest('doctor/patients/' + patientId + '/notes/' + encounterId + '/audio', { method: 'POST', body, signal: AbortSignal.timeout(120000) }); version.current = result.version; setHasAudio(true); setStatus('Audio and note saved') },
  })
  const recording = ['preparing', 'recording', 'paused', 'saving'].includes(recorder.phase)
  const active = recording || recorder.phase === 'unsaved'
  useEffect(() => { onActivityChange?.(active); return () => onActivityChange?.(false) }, [active, onActivityChange])
  async function loadMicrophones() {
    try { setError(''); const permission = await navigator.mediaDevices.getUserMedia({ audio: true }); permission.getTracks().forEach(track => track.stop()); setDevices((await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'audioinput')) }
    catch (e) { setError(e.message) }
  }
  async function loadAudio() {
    try { const blob = await portalRequest('doctor/patients/' + patientId + '/notes/' + encounterId + '/audio', { blob: true }); setSavedAudioName(audioFileName(blob.type)); setSavedAudio(URL.createObjectURL(blob)) } catch (e) { setError(e.message) }
  }
  async function saveClick(sign = false) { setBusy(true); setError(''); try { await save(sign) } catch (e) { setError(e.message) } finally { setBusy(false) } }
  const selected = FIELDS.find(([key]) => key === soap)
  return <section className="clinical-notes"><Tabs label="Clinical notes section" value={tab} onChange={setTab} items={[{ id: 'soap', label: 'SOAP note' }, { id: 'audio', label: 'Voice recorder' }]} />
    {error && <Notice error>{error}</Notice>}
    {tab === 'soap' && <div className="soap-editor"><div className="soap-field-picker"><label>SOAP section<select value={soap} onChange={e => setSoap(e.target.value)}>{FIELDS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><span role="status">{status || (signed ? 'Signed · Read-only' : 'Draft')}</span></div><div className="soap-help">{selected[2]}</div><div className="soap-text"><label htmlFor={'doctor-soap-' + soap}>{selected[1]}</label><textarea id={'doctor-soap-' + soap} key={soap} value={note[soap]} disabled={signed} maxLength={16000} rows={9} placeholder={selected[1] + ' notes'} onChange={e => { const next = { ...note, [soap]: e.target.value }; setNote(next); values.current.note = next; setStatus('Unsaved changes') }} /></div><div className="notes-actions"><button className="btn-outline" disabled={busy || signed || recording} onClick={() => saveClick()}><Save size={20} />Save draft</button><button className="btn-primary" disabled={busy || signed || recording || recorder.phase === 'unsaved'} onClick={() => saveClick(true)}><Check size={20} />Sign & finish visit</button></div></div>}
    {tab === 'audio' && <div className="recorder-view"><RecorderFields items={[
      <label className="recording-consent" key="consent"><input type="checkbox" role="switch" checked={consent} disabled={signed || recording || hasAudio} onChange={e => { setConsent(e.target.checked); values.current.consent = e.target.checked }} /><span>The patient has agreed to this consultation being recorded.</span></label>,
      <div className="microphone-selectors" key="mics"><label>Microphone / Wireless receiver<select value={mic} disabled={recording} onChange={e => setMic(e.target.value)}><option value="">Computer default microphone</option>{devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label || 'Audio input'}</option>)}</select></label><label>Second microphone (optional)<select value={secondMic} disabled={recording} onChange={e => setSecondMic(e.target.value)}><option value="">Use the same receiver for both speakers</option>{devices.filter(device => device.deviceId !== mic).map(device => <option key={device.deviceId} value={device.deviceId}>{device.label || 'Audio input'}</option>)}</select></label><button type="button" className="btn-outline" disabled={recording} onClick={loadMicrophones}>Find microphones</button></div>,
      <div className="audio-visual" key="visual"><span className={'recording-dot' + (recorder.phase === 'recording' ? ' is-recording' : '')} /><strong>{clock(recorder.seconds || initial.audioSeconds || 0)}</strong><div className="audio-level" aria-label="Microphone level"><span style={{ width: Math.round(recorder.level * 100) + '%' }} /></div><p>{recorder.phase === 'recording' ? 'Recording' : recorder.phase === 'paused' ? 'Paused' : recorder.phase === 'saving' ? 'Saving recording…' : hasAudio ? 'Recording saved' : 'Ready to record'}</p></div>,
      ...(recorder.error ? [<Notice key="recorder-error" error>{recorder.error}</Notice>] : []),
      ...(recorder.audioUrl || savedAudio ? [<div className="audio-player" key="player"><audio ref={audioRef} controls src={recorder.audioUrl || savedAudio} /><a className="btn-outline" download={recorder.audioUrl ? recorder.audioName : savedAudioName} href={recorder.audioUrl || savedAudio}><Download size={20} />Save audio</a></div>] : hasAudio ? [<button className="btn-outline" key="load" onClick={loadAudio}><Play size={20} />Load saved recording</button>] : []),
    ]} /><div className="recording-actions"><button className="btn-primary" disabled={!consent || signed || recording || hasAudio || recorder.phase === 'unsaved'} onClick={() => recorder.start(mic, secondMic)}><Mic size={20} />Record</button>{recorder.phase === 'paused' ? <button className="btn-outline" onClick={recorder.resume}><Play size={20} />Resume</button> : <button className="btn-outline" disabled={recorder.phase !== 'recording'} onClick={recorder.pause}><Pause size={20} />Pause</button>}<button className="btn-outline" disabled={!['recording', 'paused'].includes(recorder.phase)} onClick={recorder.stop}><Square size={20} />Stop</button>{recorder.phase === 'unsaved' && <button className="btn-outline" onClick={recorder.retry}>Retry save</button>}</div></div>}
  </section>
}
