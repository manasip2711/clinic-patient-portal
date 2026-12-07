import { useState } from 'react'
import { Link } from 'react-router-dom'
import { viewHref } from '../../../../constants/navigation'
import { Plus } from 'lucide-react'
import { Card, Fields } from '../ChartParts'
import { useLocked } from '../lock'
import { area, check, date, select, text } from '../fields'
import { formatDate, newId, todayIso } from '../chartData'
import { IMAGING_STUDIES, referralContext, studiesOf } from '../imagingReferral'
import ImagingCenterPicker from '../ImagingCenterPicker'
import ImagingDocuments from '../ImagingDocuments'
import { PriorImaging } from './Examination'
import '../imaging.css'

const timing = [date('date', 'Referral date'), date('examDate', 'Related exam date'), date('appointmentDate', 'Imaging appointment'), text('appointmentTime', 'Appointment time', '', { type: 'time' })]
const screening = ['Diabetic', 'Claustrophobic', 'Metal in body'].map((label, i) => select(['diabetic', 'claustrophobic', 'metal'][i], label, ['', 'Yes', 'No']))
const clinical = [area('examNotes', 'Doctor’s notes for the Report of Findings'), area('result', 'Result / impression')]
const triageDates = [date('receivedOn', 'Report received on'), date('rofDate', 'Report of Findings date')]
const statusChecks = [check('received', 'Report received'), check('rofComplete', 'Imaging Report of Findings complete')]

function StudyOrders({ value, onChange }) {
  const locked = useLocked()
  const studies = studiesOf(value)
  function update(name, change) {
    onChange({ ...studies, [name]: { ...studies[name], ...change } })
  }
  function toggle(name) {
    const next = { ...studies }
    if (next[name]) delete next[name]
    else next[name] = {}
    onChange(next)
  }
  return <Card title="Imaging prescription" legend="Select each study being ordered, then specify the regions, views or protocol.">
    <div className="dc-img-categories">{Object.keys(IMAGING_STUDIES).map(name => <label className="dc-img-chip" key={name}>
      <input type="checkbox" checked={Boolean(studies[name])} disabled={locked} onChange={() => toggle(name)} />{name}
    </label>)}</div>
    {Object.entries(studies).map(([name, order]) => {
      const choices = IMAGING_STUDIES[name] || [], selected = order.choices || []
      const contrast = ['MRI / MRA', 'CT'].includes(name)
      const side = ['X-ray', 'Ultrasound', 'Vascular', 'Mammography'].includes(name)
      const fields = [
        ...(contrast ? [select('contrast', 'Contrast protocol', ['', 'With and without contrast', 'With contrast only', 'Without contrast'])] : []),
        ...(side ? [select('side', 'Side', ['', 'Bilateral', 'Left', 'Right'])] : []),
        ...(['Ultrasound', 'Vascular'].includes(name) ? [select('level', 'Level', ['', 'Upper', 'Lower'])] : []),
        text('detail', 'Additional region, view or protocol'),
      ]
      return <fieldset className="dc-img-study" key={name}><legend>{name}</legend>
        {!!choices.length && <div className="dc-img-options">{choices.map(option => <label key={option}>
          <input type="checkbox" disabled={locked} checked={selected.includes(option)} onChange={() =>
            update(name, { choices: selected.includes(option) ? selected.filter(v => v !== option) : [...selected, option] })} />{option}
        </label>)}</div>}
        <Fields fields={fields} value={order} onChange={next => update(name, next)} />
      </fieldset>
    })}
  </Card>
}

export default function ImageTesting({ data, setData, chart, ctx }) {
  const locked = useLocked()
  const [key, setKey] = useState('first')
  const added = data.added ?? [], first = data.report1
  const entries = [{ key: 'first', item: first }, ...added.map(item => ({ key: item.uid, item }))]
  const active = entries.find(entry => entry.key === key) || entries[0]
  const source = active.item?.source ?? referralContext(chart, ctx)
  const current = {
    date: active.item ? '' : todayIso(), examDate: active.item ? '' : chart.visit.examDate,
    doctor: active.item && !active.item.source ? '' : ctx.doctorName, diagnosis: source.diagnosis,
    ...active.item, source,
  }
  const saved = ctx.savedSection('6B'), dirty = ctx.isDraft('6B')
  const savedItem = active.key === 'first' ? saved?.data.report1 : saved?.data.added?.find(item => item.uid === active.key)
  function write(next) {
    setData(active.key === 'first' ? { ...data, report1: next } : { ...data, added: added.map(item => item.uid === active.key ? next : item) })
  }
  // Editing the prescription clears the attestation. Receipt and clinical review are separate.
  function prescribe(next) { write({ ...next, signRequested: false, signedBy: '', signedOn: '' }) }
  function add() {
    const uid = newId(), nextSource = referralContext(chart, ctx)
    const next = { uid, date: todayIso(), examDate: chart.visit.examDate, doctor: ctx.doctorName, source: nextSource, diagnosis: nextSource.diagnosis }
    setData({ ...data, added: [...added, next] }); setKey(uid)
  }
  const canSign = current.doctor?.trim() && current.center?.name && current.date && Object.keys(studiesOf(current)).length > 0
  return <div className="dc-imaging">
    {chart.previousImaging && <div><Link className="dc-btn" to={viewHref('doctor-details', {
      patient: chart.patient.userId, encounter: chart.previousImaging.encounterId, section: '6B',
    })}>Previous imaging · {formatDate(chart.previousImaging.date)}</Link></div>}
    <section className="dc-img-referrals" aria-label="Referral selection">
      <label className="dc-field">Imaging referral<select aria-label="Imaging referral" value={active.key} onChange={e => setKey(e.target.value)}>
        {entries.map(({ key: id, item }, i) => <option key={id} value={id}>{['Referral ' + (i + 1), item?.date && formatDate(item.date), item?.center?.name, item?.region].filter(Boolean).join(' · ')}</option>)}
      </select></label>
      <button type="button" disabled={locked || !first} className="dc-btn is-navy" onClick={add}><Plus size={16} />New referral</button>
      {active.key !== 'first' && !current.files?.length && <button type="button" className="dc-btn" disabled={locked} onClick={() => {
        setData({ ...data, added: added.filter(item => item.uid !== active.key) }); setKey('first')
      }}>Remove referral</button>}
    </section>
    {entries.length > 1 && <Card title="Total referrals" badge={entries.length + ' referral' + (entries.length > 1 ? 's' : '')}>
      <div className="dc-img-summary">
        {entries.map(({ key: id, item }, i) => <div key={id} className={'dc-img-summary-item' + (active.key === id ? ' is-active' : '')} onClick={() => setKey(id)}>
          <div className="dc-img-summary-header">
            <strong>Referral {i + 1}</strong>
            {item?.date && <span className="dc-muted">{formatDate(item.date)}</span>}
          </div>
          <div className="dc-img-summary-details">
            {item?.center?.name && <div><span className="dc-label">Center:</span> {item.center.name}</div>}
            {item?.doctor && <div><span className="dc-label">Doctor:</span> {item.doctor}</div>}
            {Object.keys(studiesOf(item || {})).length > 0 && <div><span className="dc-label">Studies:</span> {Object.keys(studiesOf(item)).join(', ')}</div>}
            {item?.signedBy && <div><span className="dc-label">Signed:</span> {item.signedBy} · {formatDate(item.signedOn)}</div>}
            {item?.received && <div><span className="dc-label">Status:</span> Report received</div>}
          </div>
        </div>)}
      </div>
    </Card>}
    <Card title="Referral details">
      <Fields fields={timing} value={current} onChange={prescribe} />
      <ImagingCenterPicker key={active.key} value={current.center} onChange={center => prescribe({ ...current, center })} />
    </Card>
    <StudyOrders value={current} onChange={studies => prescribe({ ...current, studies })} />
    <Card title="Clinical details and signature">
      <Fields fields={[area('diagnosis', 'Clinical findings / diagnosis'), area('instructions', 'Special instructions'), ...screening,
        ...(current.metal === 'Yes' ? [text('metalLocation', 'Metal location')] : []),
        text('doctor', 'Referring doctor'), check('deliverFilms', 'Deliver films')]} value={current} onChange={prescribe} />
      <div className="dc-inline">{current.signedBy ? <><span className="dc-pill is-patient">Signed by {current.signedBy} · {formatDate(current.signedOn)}</span>
        <button type="button" className="dc-btn" disabled={locked} onClick={() => prescribe(current)}>Clear signature</button></>
        : <button type="button" className="dc-btn" disabled={locked || !canSign || !ctx.doctorName} onClick={() => write({ ...current, signRequested: true, signedBy: ctx.doctorName, signedOn: todayIso() })}>Sign as {ctx.doctorName || 'referring doctor'}</button>}
      </div>
    </Card>
    <ImagingDocuments key={active.key} referral={current} referralKey={active.key} dirty={dirty} saved={savedItem ? saved : null} ctx={ctx} />
    <Card title="Clinical review">
      <Fields fields={statusChecks} value={current} onChange={next => write({ ...next,
        receivedOn: next.received ? next.receivedOn || todayIso() : '',
        rofDate: next.rofComplete ? next.rofDate || todayIso() : next.rofDate })} />
      <Fields fields={triageDates} value={current} onChange={next => write({ ...next, received: Boolean(next.receivedOn) || next.received })} />
      <Fields fields={clinical} value={current} onChange={write} />
    </Card>
    <details className="dc-img-prior"><summary>Prior imaging and records requests</summary>
      <PriorImaging data={data} setData={setData} />
      <Card title="General imaging notes"><Fields fields={[area('notes', 'Imaging notes')]} value={data} onChange={setData} /></Card>
    </details>
  </div>
}
