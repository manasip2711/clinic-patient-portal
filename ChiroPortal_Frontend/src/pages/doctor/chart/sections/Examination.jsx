import { AddBox, Card, Fields } from '../ChartParts'
import { area, check, readOnly, select, text } from '../fields'
import { useLocked } from '../lock'
import { useReference } from '../useReference'
import { IMAGING_BROUGHT_FIELDS, VITAL_FIELDS, VITAL_FIELDS_AFTER_BMI, bmi, labFields } from '../sectionFields'
import { CENTER_CHOOSE, CENTER_OTHER, COPY_OPTIONS, RELEASE_OPTIONS, STRENGTH_SCORES, STRENGTH_TITLES, newId } from '../chartData'
import { strengthFindings } from '../fitnessCalc'
import { ScoreGrid, StrengthKey } from './examParts'

const patch = (list, uid, change) => list.map(item => item.uid === uid ? { ...item, ...change } : item)
const without = (list, uid) => list.filter(item => item.uid !== uid)

/* ---------- 3A Vital signs: first, for every patient and every exam ---------- */
export function VitalSigns({ data, setData }) {
  return <Card title="Vital signs" badge="Every patient · every exam" note="Readings over 140/90 should be pointed out to the patient and noted in the plan.">
    <Fields compact fields={[...VITAL_FIELDS, readOnly('BMI (calculated)', bmi(data) || '—'), ...VITAL_FIELDS_AFTER_BMI]} value={data} onChange={setData} />
  </Card>
}

export function MuscleStrength({ rows, value = {}, onChange }) {
  const locked = useLocked()
  const findings = strengthFindings(rows, value)
  const allNormal = () => onChange({ ...value, ...Object.fromEntries(rows.map(row => [row, { Right: value[row]?.Right === '' ? '5' : value[row]?.Right ?? '5', Left: value[row]?.Left === '' ? '5' : value[row]?.Left ?? '5' }])) })
  return <div className="dc-stack is-tight">
    <div className="dc-mini-head-row"><StrengthKey /><button type="button" className="dc-btn is-xs" disabled={locked} onClick={allNormal} title="Fills only the empty boxes">Set empty to 5/5</button></div>
    <ScoreGrid rows={rows} scores={STRENGTH_SCORES} titles={STRENGTH_TITLES} value={value} onChange={onChange} />
    <p className={'dc-status-line' + (findings.length ? ' is-warn' : '')}>{findings.length ? 'Possible myotomal weakness or side difference · ' + findings.join(' · ') + '. Interpret with sensation and reflexes.' : 'No weakness or side difference recorded.'}</p>
  </div>
}

/* ---------- 6B Image testing (moved from Examination to Report of findings) ---------- */
// Pick a center from the Imaging Centers list; its details fill in and stay editable for this record.
function CenterPicker({ label, value = {}, onChange, scheduling = false }) {
  const { data: centers, error } = useReference('imagingCenters')
  const locked = useLocked()
  const choice = value.choice ?? CENTER_CHOOSE
  const names = (centers ?? []).map(center => center.name)
  function choose(next) {
    const center = (centers ?? []).find(item => item.name === next)
    onChange(center
      ? { choice: next, name: center.name, address: center.address, phone: (scheduling ? center.schedulingPhone : center.phone) || center.phone, fax: (scheduling ? center.schedulingFax : center.recordsFax) || center.recordsFax }
      : { choice: next, name: '', address: '', phone: '', fax: '' })
  }
  const details = [text('name', 'Center name'), text('address', 'Address'), text('phone', scheduling ? 'Scheduling phone' : 'Phone'), text('fax', scheduling ? 'Scheduling fax' : 'Records fax')]
  return <div className="dc-stack">
    <label className="dc-field">{label}
      <select disabled={locked} value={choice} onChange={event => choose(event.target.value)}>
        <option>{CENTER_CHOOSE}</option>
        {choice !== CENTER_CHOOSE && choice !== CENTER_OTHER && !names.includes(choice) && <option>{choice}</option>}
        {names.map((name, index) => <option key={index}>{name}</option>)}
        <option>{CENTER_OTHER}</option>
      </select>
    </label>
    {error && <p className="dc-error" role="alert">{error}</p>}
    {choice !== CENTER_CHOOSE && <Fields fields={details} value={value} onChange={onChange} />}
  </div>
}

const BROUGHT_TICK = [check('on', 'Patient showed a physical copy of imaging (film, CD or printed report)', { full: true })]
const BROUGHT_AFTER = [select('copy', 'What happened to the copy', COPY_OPTIONS), area('review', 'Doctor\'s review / findings', 'What the images or report show'), check('reviewed', 'Reviewed by the doctor', { full: true })]
const RELEASE_FIELDS = [select('status', 'Records release', RELEASE_OPTIONS)]
const RELEASE_AFTER = [{ k: 'faxedOn', label: 'Faxed on', type: 'date' }]
export function PriorImaging({ data, setData }) {
  const brought = data.brought ?? {}, release = data.release ?? {}
  return <>
    <Card title="Imaging brought by the patient" badge="Doctor checks" note="When the patient brings a physical copy to the visit, tick the box, record what it is and where it was done, and mark it reviewed.">
      <div className="dc-stack">
        <Fields fields={BROUGHT_TICK} value={brought} onChange={next => setData({ ...data, brought: next })} />
        {brought.on && <>
          <Fields fields={IMAGING_BROUGHT_FIELDS} value={brought} onChange={next => setData({ ...data, brought: next })} />
          <CenterPicker label="Imaging center that did the study" value={brought.center} onChange={center => setData({ ...data, brought: { ...brought, center } })} />
          <Fields fields={BROUGHT_AFTER} value={brought} onChange={next => setData({ ...data, brought: next })} />
        </>}
      </div>
    </Card>
    <Card title="Records release · request images from a center" badge="Doctor" note="When the images are not with the patient, a signed records release goes to the center that holds them. Choosing the center fills in its address, phone and records fax from the Imaging Centers list.">
      <div className="dc-stack">
        <Fields fields={RELEASE_FIELDS} value={release} onChange={next => setData({ ...data, release: next })} />
        <CenterPicker label="Imaging center that has the images" value={release.center} onChange={center => setData({ ...data, release: { ...release, center } })} />
        <Fields fields={RELEASE_AFTER} value={release} onChange={next => setData({ ...data, release: next })} />
      </div>
    </Card>
  </>
}

/* ---------- 6C Laboratory testing (moved from Examination to Report of findings) ---------- */
export function Laboratory({ data, setData }) {
  const added = data.added ?? [], first = data.report1 ?? { lab: 'Quest' }
  return <>
    <Card title="Laboratory report 1"><Fields fields={labFields(first)} value={first} onChange={next => setData({ ...data, report1: next })} /></Card>
    {added.map((report, index) => <Card key={report.uid} title={'Laboratory report ' + (index + 2)} badge="Added by doctor" tone="new"
      action={{ label: 'Remove', onClick: () => setData({ ...data, added: without(added, report.uid) }) }}>
      <Fields fields={labFields(report)} value={report} onChange={next => setData({ ...data, added: patch(added, report.uid, next) })} />
    </Card>)}
    <AddBox title="Add another report" label="Add report"
      text="Ordering another test? Each click adds a new laboratory report with the same fields: test, lab, date drawn, result and nutrition prescription."
      onAdd={() => setData({ ...data, added: [...added, { uid: newId(), lab: 'Quest' }] })} />
  </>
}
