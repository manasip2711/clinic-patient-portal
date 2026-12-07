import { useRef, useState } from 'react'
import { AddBox, Card, ChoiceRows, Fields, RomTable } from '../ChartParts'
import { NEURO_SETS, STRENGTH_SCORES, MYOTOMES, ORTHO_CERVICAL, ORTHO_LUMBAR, ORTHO_SETS, PALPATION_CT, PALPATION_LP, PN, ROM_SETS, TSNP, REFLEX_SCORES } from '../chartData'
import { GENERAL_OBSERVATION_FIELDS, OBSERVATION_FIELDS, PATHOLOGICAL_FIELDS, neuroFields } from '../sectionFields'
import { area, check, number, select, text } from '../fields'
import { PICK_LABELS, REGION_BY_KEY, keyForRegion } from '../examPicks'
import { complaintRegion } from '../chartDerive'
import { complaintSummary } from '../complaintSummary'
import { useLocked } from '../lock'
import { ScoreGrid, Segmented } from './examParts'
import { MuscleStrength } from './Examination'
import { RegionInspection, RegionOrthoNeuro, RegionRom } from './RegionExam'
import ExamProcedures from './ExamProcedures'

const rows = labels => labels.map(label => ({ label }))
const palpationLegend = 'T = Tautness · S = Spasm · N = Normal · P = Pain'
const orthoLegend = 'P = Positive · N = Negative'
const REFLEXES = { cervical: ['Biceps (C5)', 'Brachioradialis (C6)', 'Triceps (C7)'], lumbar: ['Patellar (L4)', 'Achilles (S1)'] }
const OTHER_PALPATION = { tmj: ['Masseter'], thoracic: ['Paraspinal musculature C/T', 'Paraspinal musculature T/L'], pelvis: ['Piriformis musculature', 'Gluteal musculature'] }
const namedTests = rows(['Test 1', 'Test 2', 'Test 3'])
const observationFields = OBSERVATION_FIELDS.filter(field => field.k !== 'region').map(field =>
  field.options ? { ...field, options: ['', ...field.options] } : field)

export function AddJoint({ ctx, regionSelectRef }) {
  const available = Object.entries(PICK_LABELS).filter(([key]) => !ctx.joints.includes(key))
  const options = available.map(([key, label]) => [key === 'cervical' ? 'Neck (Cervical spine)' : label, key])
  const jointByLabel = new Map(options)
  return available.length > 0 && <AddBox title="Additional joint examination" label="Add joint" withRegion regions={[...jointByLabel.keys()]} regionSelectRef={regionSelectRef}
    text="Choose a region to open its chief complaint in Consultation." onAdd={label => ctx.addJoint(jointByLabel.get(label))} />
}

function Observations({ ctx, label }) {
  const exam = ctx.sectionData('3B'), all = exam.observations ?? []
  const matches = all.filter(item => keyForRegion(item.region) === keyForRegion(label))
  const entries = matches.length ? matches : [{ region: label, uid: 'region:' + label, source: ctx.regions.includes(label) ? 'complaint' : 'doctor' }]
  const complaints = ctx.complaints.filter(item => complaintRegion(item) === label)
  return <Card title="Inspection" badge={complaints.length ? 'From consultation' : 'Additional joint'}>
    {complaints.map(item => <p key={item.uid} className="dc-complaint-context">{complaintSummary(item)}</p>)}
    {entries.map((item, index) => <div key={item.uid || index}>
      {entries.length > 1 && <h3>Observation {index + 1}</h3>}
      <Fields compact fields={observationFields} value={item} onChange={next => ctx.editSection('3B', { ...exam,
        observations: matches.length ? all.map(row => row === item ? next : row) : [...all, next] })} />
    </div>)}
  </Card>
}

// A legacy supplementary report is identified by its row within the array. This retains multiple reports for one joint.
function Supplement({ ctx, label, section, branch, children, create = false }) {
  const data = ctx.sectionData(section), parent = branch ? data[branch] ?? {} : data
  const list = parent.added ?? [], found = list.filter(report => keyForRegion(report.region) === keyForRegion(label))
  const reports = found.length ? found : create ? [{ region: label, uid: 'joint:' + label, values: {} }] : []
  function update(report, change) {
    const next = { ...parent, added: found.length ? list.map(item => item === report ? { ...item, ...change } : item) : [...list, { ...report, ...change }] }
    ctx.editSection(section, branch ? { ...data, [branch]: next } : next)
  }
  return reports.map((report, index) => <div key={report.uid ?? index}>{children(report, change => update(report, change))}</div>)
}

function SupplementaryNeurology({ region, value = {}, save }) {
  const spec = NEURO_SETS[region]
  if (!spec) return <Fields compact fields={neuroFields(region)} value={value} onChange={save} />
  function grid(labels, strength) {
    const prefix = strength ? 'Strength · ' : ''
    const key = (row, side) => prefix + row + ' · ' + side.toLowerCase()
    const sides = ['Left', 'Right']
    const scores = Object.fromEntries(labels.map(row => [row, Object.fromEntries(sides.map(side =>
      [side, String(value[key(row, side)] ?? '').replace('/5', '')]))]))
    return <ScoreGrid rows={labels} scores={strength ? STRENGTH_SCORES : REFLEX_SCORES} value={scores} onChange={next => {
      const updates = {}
      for (const row of labels) for (const side of sides) {
        const score = next[row][side]
        if (score !== scores[row][side]) updates[key(row, side)] = strength && score ? score + '/5' : score
      }
      save({ ...value, ...updates })
    }} />
  }
  return <><h3 className="dc-mini-head">Reflexes</h3>{grid(spec.reflex, false)}
    <h3 className="dc-mini-head">Muscle strength</h3>{grid(spec.strength, true)}
    <Fields compact fields={[text('esthesias', 'Sensation'), area('notes', 'Notes')]} value={value} onChange={save} /></>
}

function SupplementaryForms({ ctx, joint, part, create }) {
  const region = PICK_LABELS[joint]
  const props = { ctx, label: region, create }
  if (part === 'palpation') return <Supplement {...props} section="3B" branch="palpation">{(report, save) =>
    <Card title="Palpation findings" legend={palpationLegend}><ChoiceRows rows={rows([...new Set([...(OTHER_PALPATION[joint] ?? []), ...Object.keys(report.values ?? {})])])} options={TSNP}
      value={report.values} onChange={values => save({ values })} /></Card>}</Supplement>
  if (part === 'rom') return <Supplement {...props} section="3C">{(report, save) =>
    <Card title="Range of motion"><RomTable rows={ROM_SETS[region]} value={report.values} onChange={values => save({ values })} /></Card>}</Supplement>
  const template = joint === 'thoracic' || joint === 'pelvis' ? null : ORTHO_SETS[region]
  return <>
    <Supplement {...props} section="3D" branch="orthopedic">{(report, save) =>
      <Card title="Orthopedic testing" legend={orthoLegend}>
        {!template && <Fields compact fields={namedTests.map(row => text(row.label, row.label + ' name'))} value={report.names} onChange={names => save({ names })} />}
        <ChoiceRows rows={template ?? [...namedTests, ...rows(Object.keys(report.values ?? {}).filter(label => !namedTests.some(row => row.label === label)))]}
          options={PN} value={report.values} onChange={values => save({ values })} /></Card>}</Supplement>
    <Supplement {...props} section="3D" branch="neurological">{(report, save) =>
      <Card title="Neurological testing"><SupplementaryNeurology region={region} value={report.values} save={values => save({ values })} /></Card>}</Supplement>
  </>
}

function SpineTesting({ ctx, joint }) {
  const testing = ctx.sectionData('3D'), ortho = testing.orthopedic ?? {}, neuro = testing.neurological ?? {}
  const spinalNeuro = neuro[joint] ?? {}, lumbar = joint === 'lumbar'
  const editOrtho = orthopedic => ctx.editSection('3D', { ...testing, orthopedic })
  const editNeuro = neurological => ctx.editSection('3D', { ...testing, neurological })
  const reflexes = REFLEXES[joint]
  const reflexData = Object.fromEntries(reflexes.map(row => [row, Object.fromEntries(['Left', 'Right'].map(side => [side, spinalNeuro[row + ' · ' + side.toLowerCase()]]))]))
  function saveReflex(values) {
    const next = { ...spinalNeuro }
    for (const [row, sides] of Object.entries(values)) for (const [side, score] of Object.entries(sides)) if (score != null) next[row + ' · ' + side.toLowerCase()] = score
    editNeuro({ ...neuro, [joint]: next })
  }
  return <>
    <Card title="Orthopedic testing" legend={orthoLegend}>
      <Fields compact fields={(lumbar ? ['Thoracolumbar', 'Lumbar'] : ['Cervical', 'Cervicothoracic']).map(name => check(name, name))}
        value={ortho.regions} onChange={regions => editOrtho({ ...ortho, regions })} />
      <ChoiceRows rows={lumbar ? ORTHO_LUMBAR : ORTHO_CERVICAL} options={PN} value={ortho[joint]} onChange={next => editOrtho({ ...ortho, [joint]: next })} />
      {lumbar && <Fields compact fields={[number('legLength', 'Leg length difference', 'cm'), select('shorterSide', 'Shorter side', ['', 'None', 'Left', 'Right'])]} value={ortho} onChange={editOrtho} />}
    </Card>
    <Card title="Neurological testing" legend="Reflexes 0–3 · muscle strength 0–5">
      <ScoreGrid rows={reflexes} scores={REFLEX_SCORES} value={reflexData} onChange={saveReflex} />
      <Fields compact fields={[text('esthesias', 'Sensation', 'Dermatome and finding')]} value={spinalNeuro} onChange={next => editNeuro({ ...neuro, [joint]: next })} />
      <h3 className="dc-mini-head">Muscle strength · {lumbar ? 'L2–S1' : 'C5–T1'}</h3>
      <MuscleStrength rows={MYOTOMES[joint]} value={neuro.strength} onChange={strength => editNeuro({ ...neuro, strength })} />
      {spinalNeuro.strength && spinalNeuro.strength !== 'Not tested' && <p>Earlier recorded grade · {spinalNeuro.strength}</p>}
      {lumbar && <><h3 className="dc-mini-head">Gait and pathological reflexes</h3><ChoiceRows rows={rows(['Heel walk', 'Toe walk'])} options={PN} value={neuro.gait} onChange={gait => editNeuro({ ...neuro, gait })} />
        <Fields compact fields={PATHOLOGICAL_FIELDS} value={neuro.pathological} onChange={pathological => editNeuro({ ...neuro, pathological })} /></>}
    </Card>
  </>
}

function JointForm({ ctx, joint }) {
  const spec = REGION_BY_KEY[joint], spine = Boolean(REFLEXES[joint]), label = PICK_LABELS[joint]
  const exam = ctx.sectionData('3B'), palp = exam.palpation ?? {}, rom = ctx.sectionData('3C')
  const slot = joint === 'cervical' ? 'report1' : 'report2'
  const vitals = ctx.sectionData('3A')
  const readings = [
    vitals.systolic && vitals.diastolic && 'BP ' + vitals.systolic + '/' + vitals.diastolic + ' mmHg',
    vitals.heartRate && 'HR ' + vitals.heartRate + ' bpm', vitals.oxygen && 'SpO₂ ' + vitals.oxygen + '%',
    vitals.weight && vitals.weight + ' lb', vitals.height && vitals.height + ' in',
  ].filter(Boolean)
  const extra = part => <SupplementaryForms ctx={ctx} joint={joint} part={part} create={!spec && !spine} />
  return <>
    <Card title="General inspection">
      <Fields compact fields={GENERAL_OBSERVATION_FIELDS.map(f => f.options ? { ...f, options: ['', ...f.options] } : f)} value={exam} onChange={next => ctx.editSection('3B', next)} />
    </Card>
    <div className="dc-visit-vitals"><strong>Visit vital signs</strong><span>{readings.join(' · ') || 'No readings recorded'}</span>
      <button className="dc-btn is-xs" type="button" onClick={() => ctx.go('3A')}>Open vital signs</button></div>
    <Observations ctx={ctx} label={label} />
    {spec && <RegionInspection spec={spec} ctx={ctx} />}
    {spine && <Card title={'Palpation · ' + (joint === 'cervical' ? 'Cervical / thoracic musculature' : 'Lumbar / pelvic musculature')} legend={palpationLegend}>
      <ChoiceRows rows={rows(joint === 'cervical' ? PALPATION_CT : PALPATION_LP)} options={TSNP} value={palp[slot]}
        onChange={values => ctx.editSection('3B', { ...exam, palpation: { ...palp, [slot]: values } })} /></Card>}
    {extra('palpation')}
    {spine && <Card title="Range of motion"><RomTable rows={ROM_SETS[label]} value={rom[slot]} onChange={next => ctx.editSection('3C', { ...rom, [slot]: next })} /></Card>}
    {spec && <RegionRom spec={spec} ctx={ctx} />}
    {extra('rom')}
    {spine && <SpineTesting ctx={ctx} joint={joint} />}
    {spec && <RegionOrthoNeuro spec={spec} ctx={ctx} />}
    {extra('tests')}
  </>
}

// Earlier forms allowed supplementary reports to be saved without a region.
function UnassignedFindings({ ctx }) {
  const sources = [
    ['3B', null, 'observations', 'Observation'], ['3B', 'palpation', 'added', 'Palpation'],
    ['3C', null, 'added', 'Range of motion'], ['3D', 'orthopedic', 'added', 'Orthopedic'], ['3D', 'neurological', 'added', 'Neurological'],
  ]
  const unassigned = sources.flatMap(([code, branch, field, title]) => {
    const data = ctx.sectionData(code), parent = branch ? data[branch] ?? {} : data
    const list = parent[field] ?? []
    return list.flatMap((record, index) => keyForRegion(record.region) ? [] : [{
      title, key: [code, branch, index].join('-'), record,
      assign(region) {
        const changed = { ...parent, [field]: list.map((v, i) => index === i ? { ...v, region } : v) }
        ctx.editSection(code, branch ? { ...data, [branch]: changed } : changed)
      },
    }])
  })
  if (!unassigned.length) return null
  return <Card title="Earlier findings awaiting a joint">{unassigned.map(item => <div key={item.key}>
    <h3 className="dc-mini-head">{item.title}{item.record.region && ' · ' + item.record.region}</h3>
    <Fields compact fields={[select('region', 'Assign to joint', ['', ...Object.values(PICK_LABELS)])]} value={{}} onChange={next => item.assign(next.region)} />
  </div>)}</Card>
}

export default function JointExamination({ ctx }) {
  const [tab, setTab] = useState('body')
  const regionSelectRef = useRef(null)
  const locked = useLocked()
  const joint = ctx.joint
  const unresolved = ctx.complaints.filter(item => !complaintRegion(item))
  
  return <div className="dc-joint-workspace">
    {unresolved.length > 0 && <Card title="Complaints awaiting a joint">
      <p>{unresolved.map(item => item.title || 'Untitled complaint').join(' · ')}</p>
      <button type="button" className="dc-btn" onClick={() => ctx.go('2')}>Choose joint in consultation</button></Card>}
    
    <div className="dc-exam-container">
      {/* Left sidebar with joint list */}
      <div className="dc-exam-sidebar">
        <div className="dc-exam-title">JOINTS LIST</div>
        <div className="dc-exam-joints">
          {ctx.joints.map(jointKey => {
            const label = PICK_LABELS[jointKey]
            const isActive = jointKey === joint
            return <div key={jointKey} className={'dc-exam-joint-card' + (isActive ? ' is-active' : '')}>
              <button type="button" className="dc-exam-joint-btn" aria-current={isActive ? 'page' : undefined} onClick={() => ctx.go('3B', jointKey)}>
                <span className="dc-exam-joint-name">{label}</span>
                {isActive && <span className="dc-exam-joint-status">Selected</span>}
                {isActive && <span className="dc-exam-joint-check" aria-hidden="true">✓</span>}
              </button>
            </div>
          })}
        </div>
        {ctx.joints.length < Object.keys(PICK_LABELS).length &&
          <button type="button" className="dc-exam-add-region-btn" disabled={locked} onClick={() => regionSelectRef.current?.focus()}>+ Add region</button>}
      </div>

      {/* Right side with examination content */}
      <div className="dc-exam-content">
        {joint && <h2 className="dc-exam-title">PATIENT EXAMINATION</h2>}
        {joint ? <>
          <Segmented label="Joint examination" value={tab} onChange={setTab} options={[['body', '3B · Body examination'], ['procedures', '3C · Exam procedure']]} />
          {tab === 'body' ? <JointForm ctx={ctx} joint={joint} /> : <ExamProcedures key={joint} joint={joint} label={PICK_LABELS[joint]} />}
        </> : <Card title="No joint selected"><p>Choose a joint in Consultation or add a joint examination below.</p></Card>}
        <UnassignedFindings ctx={ctx} />
      </div>
    </div>
    
    <AddJoint ctx={ctx} regionSelectRef={regionSelectRef} />
  </div>
}
