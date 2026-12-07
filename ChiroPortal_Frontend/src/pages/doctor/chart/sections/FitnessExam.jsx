import { useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { Card, Fields } from '../ChartParts'
import { number, readOnly, select, text } from '../fields'
import { FITNESS_GROUPS } from '../sectionFields'
import { useReference } from '../useReference'
import { useLocked } from '../lock'
import { bodyComposition, fixed, genderCode } from '../fitnessCalc'
import { BODY_FIELDS, CARDIO_FIELDS, NARRATIVE_FIELDS, REPORT_NAMES, fitnessMeasures } from '../fitnessReport'
import { printDocument } from '../printDocument'
import { Segmented } from './examParts'

const day = timestamp => timestamp ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp)) : ''
const visible = row => [row.value, row.norm, row.goal].some(value => value != null && value !== '')
const shown = value => value == null || value === '' ? '—' : value

function Measurements({ groups }) {
  return groups.map(group => <section key={group.title}><h3>{group.title}</h3>
    {group.rows.some(visible) ? <table><thead><tr><th>Measure</th><th>Current</th><th>Norm</th><th>Goal</th></tr></thead>
      <tbody>{group.rows.filter(visible).map(row => <tr key={row.key}><th scope="row">{row.label}{row.unit && ' (' + row.unit + ')'}</th>
        <td>{shown(row.value)}</td><td>{shown(row.norm)}</td><td>{shown(row.goal)}</td></tr>)}</tbody></table> : <p>No measurements recorded.</p>}
  </section>)
}

function Aggregate({ records, patient, norms, rehab }) {
  const visits = records.map(record => ({ ...record, groups: fitnessMeasures(record.data, record.vitals, { ...patient, age: record.age }, norms) }))
  if (!visits.length) return <p>No saved exams in the selected date range.</p>
  return visits[0].groups.map((group, index) => {
    if (rehab && index < 2) return null
    const keys = new Map()
    visits.forEach(v => v.groups[index].rows.forEach(row => { if (row.value != null) keys.set(row.key, row) }))
    const measures = [...keys.values()]
    const bands = []
    for (let offset = 0; offset < measures.length; offset += 4) bands.push(measures.slice(offset, offset + 4))
    function valueAt(visit, key) {
      return visit.groups[index].rows.find(row => row.key === key)?.value
    }
    function change(key) {
      const first = valueAt(visits[0], key), last = valueAt(visits.at(-1), key)
      if (visits.length < 2 || first == null || last == null || !Number.isFinite(Number(first)) || !Number.isFinite(Number(last))) return '—'
      const delta = Math.round((Number(last) - Number(first)) * 100) / 100
      return delta > 0 ? '+' + delta : delta
    }
    return <section key={group.title}><h3>{group.title}</h3>{bands.length ? bands.map(band =>
      <div className="dc-table-wrap" key={band[0].key}><table><thead><tr><th>Exam date</th>
        {band.map(row => <th key={row.key}>{row.label}{row.unit && ' (' + row.unit + ')'}</th>)}</tr></thead>
        <tbody>{visits.map(v => <tr key={v.encounterId}><th scope="row">{day(v.examDate)}</th>
          {band.map(row => <td key={row.key}>{shown(valueAt(v, row.key))}</td>)}</tr>)}</tbody>
        <tfoot><tr><th scope="row">Change</th>{band.map(row => <td key={row.key}>{change(row.key)}</td>)}</tr></tfoot>
      </table></div>) : <p>No measurements recorded.</p>}</section>
  })
}

function References({ groups, data, onChange }) {
  const locked = useLocked()
  const [groupIndex, setGroupIndex] = useState(0)
  function edit(key, column, value) {
    const refs = data.reportReferences ?? {}, row = { ...refs[key] }
    if (value === '') delete row[column]
    else row[column] = value
    onChange({ ...data, reportReferences: { ...refs, [key]: row } })
  }
  return <details className="dc-exam-general dc-fitness-references"><summary>Review report norms and goals</summary>
    <label className="dc-mini-select">Report section<select value={groupIndex} onChange={e => setGroupIndex(Number(e.target.value))}>{groups.map((g, i) => <option key={g.title} value={i}>{g.title}</option>)}</select></label>
    <div className="dc-table-wrap"><table className="dc-table is-compact"><thead><tr><th>Measure</th><th>Norm</th><th>Goal</th></tr></thead><tbody>
      {groups[groupIndex].rows.map(row => <tr key={row.key}><th>{row.label} {row.unit}</th>
        {['norm', 'goal'].map(col => <td key={col}><input type="text" disabled={locked} aria-label={row.label + ' ' + col} maxLength={120} value={data.reportReferences?.[row.key]?.[col] ?? ''} placeholder={String(shown(row[col]))} onChange={e => edit(row.key, col, e.target.value)} /></td>)}</tr>)}
    </tbody></table></div></details>
}

function Reports({ data, groups, chart, ctx, norms }) {
  const [type, setType] = useState('fitness'), [error, setError] = useState('')
  const [from, setFrom] = useState(''), [to, setTo] = useState('')
  const page = useRef(null)
  const aggregate = type.startsWith('aggregate'), rehab = type.toLowerCase().includes('rehab')
  const saved = ctx.savedSection('3E'), patient = ctx.patient
  const date = chart.visit.checkedInAtUtc, history = (chart.fitnessHistory ?? []).filter(r => r.encounterId !== ctx.encounterId)
  if (saved && saved.encounterId === ctx.encounterId) history.push({ encounterId: ctx.encounterId, data: saved.data, vitals: ctx.savedSection('3A')?.data ?? {}, examDate: date, age: chart.visit.examAge ?? patient.age })
  const selected = history.filter(r => (!from || day(r.examDate) >= from) && (!to || day(r.examDate) <= to)).sort((a, b) => new Date(a.examDate) - new Date(b.examDate))
  const invalidDates = Boolean(from && to && from > to)
  async function print() {
    setError('')
    try { await printDocument(page.current, REPORT_NAMES[type]) } catch (e) { setError(e.message) }
  }
  return <Card title="Reports"><Segmented label="Report type" value={type} onChange={setType} options={Object.entries(REPORT_NAMES)} />
    <div className="dc-report-tools">
      {aggregate && <><label>From <input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>Through <input type="date" value={to} onChange={e => setTo(e.target.value)} /></label></>}
      <button type="button" className="dc-btn" disabled={invalidDates} onClick={print}><Printer size={16} />Print report</button>
    </div>
    {invalidDates ? <p className="dc-error">The end date must be on or after the start date.</p> :
    <article ref={page} className="dc-fitness-report"><header><p>Demo Chiropractic Clinic</p><h2>{REPORT_NAMES[type]}</h2>
      <p>{patient.firstName} {patient.lastName} · {aggregate ? (from || 'First exam') + ' to ' + (to || day(date)) : day(date)}</p>
      {!aggregate && (!saved || ctx.isDraft('3E') || ctx.isDraft('3A')) && <p>Preview · includes unsaved measurements</p>}
    </header>
      {aggregate ? <Aggregate records={selected} patient={patient} norms={norms} rehab={rehab} /> : <>
        <Measurements groups={rehab ? groups.slice(2) : groups} /><section><h3>{rehab ? 'Rehabilitation prescription' : 'Assessment and plan'}</h3>
          <p>{(rehab ? data.rehabPrescription : data.fitnessPlan) || 'No narrative recorded.'}</p></section>
        <p>Slash-separated goals show months 1, 2 and 3.</p></>}
    </article>}
    {error && <p role="alert" className="dc-error">{error}</p>}
  </Card>
}

export default function FitnessExam({ data, setData, chart, ctx }) {
  const { data: norms, error } = useReference('bodyFatNorms')
  const vitals = ctx.sectionData('3A')
  const groups = fitnessMeasures(data, vitals, { ...ctx.patient, age: chart.visit.examAge ?? ctx.patient.age }, norms ?? [])
  const body = bodyComposition({ skinfolds: [data.skinfold1, data.skinfold2, data.skinfold3], weight: vitals.weight,
    age: chart.visit.examAge ?? ctx.patient.age, gender: genderCode(data.sex) || genderCode(ctx.patient.gender), norms: norms ?? [] })
  const [flex, grip, endurance] = FITNESS_GROUPS
  return <div className="dc-joint-workspace">
    <Card title="Cardiovascular" legend="Blood pressure and resting heart rate come from this visit’s vital signs.">
      <Fields compact fields={[readOnly('Systolic', vitals.systolic, 'mmHg'), readOnly('Diastolic', vitals.diastolic, 'mmHg'), readOnly('Resting heart rate', vitals.heartRate, 'bpm'), ...CARDIO_FIELDS]} value={data} onChange={setData} />
    </Card>
    <Card title="Body composition">
      <Fields compact fields={[readOnly('Weight', vitals.weight, 'lb'), readOnly('Height', vitals.height, 'in'), ...BODY_FIELDS,
        ...(genderCode(ctx.patient.gender) ? [] : [select('sex', 'Sex for body fat tables', ['', 'Female', 'Male'])]),
        number('weightPerMonth', 'Weight change per month', 'lb', { min: 0, max: 10 })]} value={{ weightPerMonth: '4', ...data }} onChange={setData} />
      <p className="dc-note">{groups[1].rows.filter(row => ['fat','lean','ratio','bmi'].includes(row.key) && row.value != null).map(row => row.label + ' ' + row.value + ' ' + row.unit).join(' · ')}</p>
      <details className="dc-exam-general"><summary>Body composition calculations</summary><dl className="dc-calc">
        {[['Skinfold sum (mm)', body.sum], ['Skinfold factor', body.skin], ['Age factor', body.ageF],
          ['Ideal weight · low (lb)', body.idealLow], ['Ideal weight · high (lb)', body.idealHigh]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{fixed(value, 2)}</dd></div>)}
      </dl>{body.normMissing && <p className="dc-note">The clinic reference table has no matching ideal-weight norm for this age and sex.</p>}</details>
      {error && <p className="dc-error">Body fat reference values could not be loaded. {error}</p>}
    </Card>
    <Card title="Trunk flexibility"><Fields compact fields={[...flex.fields, text('flexCategory', 'Flexibility category'), number('flexIncrement', 'Goal increment per month', 'in')]} value={{ flexIncrement: '8', ...data }} onChange={setData} /></Card>
    <Card title="Muscle strength and endurance"><h3 className="dc-mini-head">Grip strength</h3>
      <Fields compact fields={grip.fields.map(f => f.k === 'dominant' ? { ...f, options: ['', ...f.options] } : f)} value={data} onChange={setData} />
      <h3 className="dc-mini-head">Strength and endurance tests</h3><Fields compact fields={endurance.fields} value={data} onChange={setData} />
    </Card>
    <References groups={groups} data={data} onChange={setData} />
    <Card title="Report notes"><Fields fields={NARRATIVE_FIELDS} value={data} onChange={setData} /></Card>
    <Reports data={data} groups={groups} chart={chart} ctx={ctx} norms={norms ?? []} />
  </div>
}
