import { useState } from 'react'
import { ExternalLink, PlayCircle, X } from 'lucide-react'
import { Card, Modal } from '../ChartParts'
import { useReference } from '../useReference'
import { REGION_BY_KEY } from '../examPicks'
import { ORTHO_SETS, ROM_SETS } from '../chartData'

// 3B › (ii) New exam procedure: the EXAM PROCEDURES PROJECT 2.0 library, four cards a row, left to right in document order.
// Each card shows the picture, purpose and test steps, with video controls when a link is supplied.

const PICK_OF_REGION = { 'Cervical': 'cervical', 'Lumbar': 'lumbar', 'Hip': 'hip', 'Shoulder': 'shoulder', 'Elbow': 'elbow', 'Wrist': 'wrist', 'Hand / Fingers': 'hand' }
const youTubeId = url => /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/.exec(url ?? '')?.[1] ?? null

function VideoDialog({ procedure, onClose }) {
  const id = youTubeId(procedure.videoUrl)
  return <Modal labelledBy="dc-video-title" onClose={onClose} wide>
    <div className="dc-dialog-head">
      <div><p className="dc-dialog-meta">{procedure.region} · {procedure.category}</p><h2 id="dc-video-title">{procedure.name}</h2></div>
      <div className="dc-dialog-tools">
        <a className="dc-btn" href={procedure.videoUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Open on YouTube</a>
        <button type="button" className="dc-btn is-icon" onClick={onClose} aria-label="Close video"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="dc-video"><iframe src={'https://www.youtube-nocookie.com/embed/' + id + '?rel=0'} title={procedure.videoTitle || procedure.name}
      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
    <p className="dc-muted">{procedure.videoTitle}</p>
  </Modal>
}

function ProcedureCard({ procedure, onPlay }) {
  const playable = procedure.linkStatus === 'ok' && Boolean(youTubeId(procedure.videoUrl))
  const hasPage = procedure.linkStatus === 'page' && /^https?:\/\//i.test(procedure.videoUrl ?? '')
  const steps = (procedure.steps ?? '').split('\n').filter(Boolean)
  return <article className="dc-proc">
    <div className="dc-proc-image">{procedure.imagePath ? <img src={procedure.imagePath} alt={procedure.name} loading="lazy" /> : <span>No picture in the document</span>}</div>
    <div className="dc-proc-body">
      <p className="dc-proc-meta">{procedure.region} · {procedure.category}</p>
      <h3>{procedure.name}</h3>
      <p className="dc-proc-purpose">{procedure.purpose}</p>
      {steps.length > 0 && <details className="dc-proc-steps"><summary>Test · {steps.length} step{steps.length > 1 ? 's' : ''}</summary><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
    </div>
    {(playable || hasPage) && <div className="dc-proc-actions">
      {playable
        ? <button type="button" className="dc-btn is-xs is-navy" onClick={() => onPlay(procedure)}><PlayCircle size={16} aria-hidden="true" />Watch video</button>
        : <a className="dc-btn is-xs" href={procedure.videoUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Open page</a>}
    </div>}
  </article>
}

export default function ExamProcedures({ joint, label }) {
  const { data, error } = useReference('examProcedures')
  const [playing, setPlaying] = useState(null)
  const list = (data ?? []).filter(item => PICK_OF_REGION[item.region] === joint)
  const form = REGION_BY_KEY[joint]
  const motions = form ? form.rom.flatMap(group => group.items.map(item => group.title + ' · ' + item.label))
    : (ROM_SETS[label] ?? []).map(([movement]) => movement)
  const tests = form ? form.ortho.map(item => item.label) : ['thoracic', 'pelvis'].includes(joint) ? [] : (ORTHO_SETS[label] ?? []).map(row => row.label).filter(Boolean)

  return <Card title={'Exam procedure · ' + label} badge={data ? list.length + ' procedures' : undefined}>
    <details className="dc-exam-general" open={data && !list.length ? true : undefined}>
      <summary>{label} examination form</summary>
      <h3 className="dc-mini-head">Range of motion</h3><p>{motions.join(' · ')}</p>
      {tests.length > 0 && <><h3 className="dc-mini-head">Orthopedic tests</h3><p>{tests.join(' · ')}</p></>}
    </details>
    {error && <p className="dc-error" role="alert">{error}</p>}
    {!data && !error && <p className="dc-muted" role="status">Loading the procedures…</p>}
    {data && !list.length && <p className="dc-empty">The supplied procedure guide has no entry for this joint. Its examination fields are available under Body examination.</p>}
    <div className="dc-proc-grid">{list.map(procedure => <ProcedureCard key={procedure.id} procedure={procedure} onPlay={setPlaying} />)}</div>
    {playing && <VideoDialog procedure={playing} onClose={() => setPlaying(null)} />}
  </Card>
}
