import { useEffect, useRef, useState } from 'react'
import { Download, Mic, Pause, Play, Square } from 'lucide-react'
import { chartApi } from '../../../utils/doctorChartApi'
import { saveBlob } from '../../../utils/portalApi'
import { audioFileName, useClinicalRecorder } from '../../../utils/useClinicalRecorder'
import { Pill } from './ChartParts'
import { clock, formatDate, formatTime } from './chartData'

// 9 · Voice recorder. Audio only: nothing is converted to text. A visit can have as many recordings as the doctor makes.

const STATUS = { idle: ['Ready', 'doc'], preparing: ['Starting…', 'warn'], recording: ['Recording', 'new'], paused: ['Paused', 'warn'], saving: ['Saving…', 'warn'], saved: ['Saved', 'patient'], unsaved: ['Not saved', 'new'] }

function RecordingRow({ recording, name, playing, onPlay, onDownload, busy }) {
  const active = playing?.id === recording.id
  return <div className={'dc-recording' + (active ? ' is-playing' : '')}>
    <span><strong>{name}</strong><small>{clock(recording.durationSeconds)} · recorded {formatTime(recording.recordedAtUtc)} · {recording.recordedBy || 'Doctor'}</small></span>
    <button type="button" className="dc-btn" disabled={busy} onClick={() => onPlay(recording)}>{active ? <><Pause size={16} aria-hidden="true" />Close player</> : <><Play size={16} aria-hidden="true" />Play</>}</button>
    <button type="button" className="dc-btn" disabled={busy} onClick={() => onDownload(recording, name)}><Download size={16} aria-hidden="true" />Download</button>
    {active && <audio className="audio-player" controls autoPlay src={playing.url} />}
  </div>
}

export default function VoiceRecorder({ chart, encounterId }) {
  const patientId = chart.patient.userId
  const [list, setList] = useState(null), [problem, setProblem] = useState(''), [reloadKey, setReloadKey] = useState(0)
  const [consent, setConsent] = useState(false), [devices, setDevices] = useState([]), [microphone, setMicrophone] = useState('')
  const [playing, setPlaying] = useState(null), [busy, setBusy] = useState(false)
  const consentRef = useRef(false)

  useEffect(() => {
    let alive = true
    chartApi.recordings(patientId).then(rows => { if (alive) setList(rows) }).catch(error => { if (alive) setProblem(error.message) })
    return () => { alive = false }
  }, [patientId, reloadKey])
  useEffect(() => () => { if (playing?.url) URL.revokeObjectURL(playing.url) }, [playing])

  const recorder = useClinicalRecorder({
    onBeforeStart: async () => { if (!consentRef.current) throw new Error('Tick the patient’s recording permission first.') },
    onFinished: async (blob, seconds, recordingId) => {
      const body = new FormData()
      body.append('audio', blob, audioFileName(blob.type)); body.append('seconds', String(seconds)); body.append('recordingId', recordingId); body.append('consent', 'true')
      await chartApi.saveRecording(encounterId, body)
      setReloadKey(key => key + 1)
    },
  })
  const phase = recorder.phase, live = ['preparing', 'recording', 'paused', 'saving'].includes(phase)

  async function findMicrophones() {
    try {
      setProblem('')
      const permission = await navigator.mediaDevices.getUserMedia({ audio: true }); permission.getTracks().forEach(track => track.stop())
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'audioinput'))
    } catch (error) { setProblem(error.name === 'NotAllowedError' ? 'Microphone access was not granted. Allow it in the browser and try again.' : error.message) }
  }
  async function play(recording) {
    if (playing?.id === recording.id) { setPlaying(null); return }
    setBusy(true); setProblem('')
    try { setPlaying({ id: recording.id, url: URL.createObjectURL(await chartApi.recordingAudio(recording.id)) }) } catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }
  async function download(recording, name) {
    setBusy(true); setProblem('')
    try { const blob = await chartApi.recordingAudio(recording.id); saveBlob(blob, name.replaceAll(' · ', '-').replaceAll(' ', '-') + '.' + audioFileName(blob.type).split('.').pop()) } catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }

  const today = (list ?? []).filter(item => item.encounterId === encounterId).slice().reverse()
  const earlier = (list ?? []).filter(item => item.encounterId !== encounterId)
  const [statusText, statusTone] = STATUS[phase] ?? STATUS.idle

  return <>
    <div className="dc-section-head">
      <div>
        <p className="dc-crumb">9 · Voice recorder · {formatDate(chart.visit.checkedInAtUtc)}</p>
        <h1>Record the visit</h1>
        <p className="dc-lead">Recordings are kept with the visit so the doctor can play them back while writing the SOAP note. No transcript: nothing is converted to text.</p>
      </div>
    </div>
    {problem && <p className="dc-error" role="alert">{problem}</p>}
    <div className="dc-recorder-layout">
      <section className="dc-recorder">
        <div className="dc-recorder-head"><h2>Voice record</h2><Pill tone={statusTone}>{statusText}</Pill></div>
        <label className="dc-recorder-consent"><input type="checkbox" checked={consent} disabled={live} onChange={event => { setConsent(event.target.checked); consentRef.current = event.target.checked }} />The patient has agreed to this consultation being recorded.</label>
        <div className="dc-recorder-clock">
          <span aria-hidden="true" className={'dc-recorder-dot is-' + phase} />
          <strong>{clock(recorder.seconds)}</strong>
          <span className="dc-recorder-level" aria-label="Microphone level"><span style={{ width: Math.round(recorder.level * 100) + '%' }} /></span>
        </div>
        <div className="dc-recorder-buttons">
          {phase === 'paused'
            ? <button type="button" className="dc-btn is-primary" onClick={recorder.resume}><Mic size={18} aria-hidden="true" />Resume</button>
            : <button type="button" className="dc-btn is-primary" disabled={!consent || live || phase === 'unsaved'} onClick={() => recorder.start(microphone)}><Mic size={18} aria-hidden="true" />{phase === 'recording' ? 'Recording…' : 'Record'}</button>}
          <button type="button" className="dc-btn is-ghost" disabled={phase !== 'recording'} onClick={recorder.pause}><Pause size={18} aria-hidden="true" />Pause</button>
          <button type="button" className="dc-btn is-ghost" disabled={!['recording', 'paused'].includes(phase)} onClick={recorder.stop}><Square size={18} aria-hidden="true" />Stop and save</button>
        </div>
        <label className="dc-recorder-mic">Microphone
          <select value={microphone} disabled={live} onChange={event => setMicrophone(event.target.value)}>
            <option value="">Computer default microphone</option>
            {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label || 'Audio input'}</option>)}
          </select>
        </label>
        <button type="button" className="dc-btn is-ghost" disabled={live} onClick={findMicrophones}>Find microphones</button>
        {recorder.error && <p className="dc-recorder-error" role="alert">{recorder.error}</p>}
        {phase === 'unsaved' && <div className="dc-recorder-buttons">
          <button type="button" className="dc-btn is-ghost" onClick={recorder.retry}>Retry save</button>
          {recorder.audioUrl && <a className="dc-btn is-ghost audio-player" download={recorder.audioName} href={recorder.audioUrl}><Download size={16} aria-hidden="true" />Download</a>}
        </div>}
        <p className="dc-recorder-note">Stop and save adds the recording to the list for this visit. Record again for another one.</p>
      </section>

      <section className="dc-card">
        <div className="dc-card-head"><h2>Recordings for this visit</h2><span className="dc-muted">{today.length + (today.length === 1 ? ' recording' : ' recordings')}</span></div>
        {!list && !problem && <p className="dc-empty" role="status">Loading the recordings…</p>}
        {list && today.length === 0 && <p className="dc-empty">No recordings yet for today. Press Record, then Stop and save.</p>}
        {today.map((recording, index) => <RecordingRow key={recording.id} recording={recording} name={'Recording ' + (index + 1) + ' · today'} playing={playing} onPlay={play} onDownload={download} busy={busy} />)}
        <h3 className="dc-subhead">Earlier visits</h3>
        {list && earlier.length === 0 && <p className="dc-empty">No recordings from earlier visits.</p>}
        {earlier.map(recording => <RecordingRow key={recording.id} recording={recording}
          name={'Visit ' + (recording.visitNumber || '—') + ' · ' + formatDate(recording.visitStartedAtUtc ?? recording.recordedAtUtc) + (recording.visitType === 'NewPatient' ? ' · new patient' : '')}
          playing={playing} onPlay={play} onDownload={download} busy={busy} />)}
      </section>
    </div>
  </>
}
