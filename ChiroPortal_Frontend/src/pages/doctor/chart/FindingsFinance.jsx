import { useState } from 'react'
import { Card, Fields } from './ChartParts'
import { area, check, date, number, select, text } from './fields'
import { newId } from './chartData'
import { useReference } from './useReference'
import { useLocked } from './lock'
import { agreementTerms, coverageChoices, dollars, estimate, lineEstimate, matchingPaymentAgreement } from './findingsEstimate'
import { useDoctorResource } from '../../../utils/useDoctorResource'

function estimateLine(service) {
  return { id: newId(), code: service.code, name: service.activity || service.name, units: '1',
    price: String(service.price ?? service.treatmentPrice ?? ''), coverage: coverageChoices[0], insurance: '', modifier: '' }
}

function Stage({ stage, catalog, change, remove }) {
  const locked = useLocked()
  const [choice, setChoice] = useState('')
  function lines(next) { change({ ...stage, lines: next }) }
  const subtotal = estimate([stage])
  return <Card title={stage.name || 'Care stage'} action={{ label: 'Remove stage', onClick: remove }}>
    <Fields fields={[text('name', 'Stage of care'), area('rationale', 'Clinical rationale')]} value={stage} onChange={change} />
    {stage.lines.map((row, index) => {
      const amounts = lineEstimate(row)
      const fields = [text('modifier', 'Modifier'), number('units', 'Occurrences', '', { min: 1, max: 999 }),
        number('price', 'Fee per occurrence', 'USD'), select('coverage', 'Coverage decision', coverageChoices),
        ...(row.coverage === coverageChoices[0] ? [number('insurance', 'Insurance per occurrence', 'USD')] : []),
        check('writeOff', 'Write off patient share')]
      return <fieldset className="rof-service" key={row.id}>
        <legend>{row.code} · {row.name}</legend>
        <Fields compact fields={fields} value={row} onChange={next => lines(stage.lines.map((v, i) => i === index ? next : v))} />
        <div className="dc-inline"><span>Insurance {dollars(amounts?.insurance)} · Patient {dollars(amounts?.patient)}</span>
          <button type="button" className="dc-btn is-small" disabled={locked} onClick={() => lines(stage.lines.filter(v => v.id !== row.id))}>Remove service</button></div>
      </fieldset>
    })}
    <div className="dc-inline"><label className="dc-field">Procedure<select disabled={locked} value={choice} onChange={e => setChoice(e.target.value)}>
      <option value="">Choose a service</option>{catalog.map(p => <option key={p.code} value={p.code}>{p.code} · {p.name}</option>)}</select></label>
      <button className="dc-btn" type="button" disabled={locked || !choice} onClick={() => {
        lines([...stage.lines, estimateLine(catalog.find(p => p.code === choice))]); setChoice('')
      }}>Add service</button></div>
    <p className="dc-note">Stage estimate · Insurance {dollars(subtotal?.insurance)} · Patient {dollars(subtotal?.patient)}</p>
  </Card>
}

export default function FindingsFinance({ finance, change, plan, policies, encounterId, reviewPacket, viewReport }) {
  const locked = useLocked(), { data: reference, error } = useReference('treatmentPlan')
  const stages = finance.stages || [], total = estimate(stages), terms = agreementTerms(finance)
  const released = useDoctorResource('doctor/visits/' + encounterId + '/report-of-findings/payment-agreement')
  const current = matchingPaymentAgreement(finance, released.data?.agreement)
  const setEstimate = patch => change({ ...finance, ...patch, hardshipSignature: null, paymentSignature: null })
  const setPayment = patch => change({ ...finance, ...patch, paymentSignature: null })
  const addStage = fromPlan => {
    const rows = fromPlan ? (plan.services || []).filter(s => s.status !== 'Deferred').map(estimateLine) : []
    setEstimate({ stages: [...stages, { id: newId(), name: fromPlan ? (plan.stage || 'Treatment plan') : '',
      rationale: fromPlan ? plan.progression || '' : '', lines: rows }] })
  }
  return <>
    <Card title="Coverage and stage estimates">
      {!!policies?.length && <p>{policies.map(p => [p.rank, p.company].filter(Boolean).join(' · ')).join(' / ')}</p>}
      <Fields fields={[area('benefits', 'Verified benefits and copayment')]} value={finance} onChange={setEstimate} />
      <div className="dc-inline">
        <button type="button" className="dc-btn" disabled={locked || !plan.services?.some(s => s.status !== 'Deferred')} onClick={() => addStage(true)}>Add stage from section 5</button>
        <button type="button" className="dc-btn" disabled={locked} onClick={() => addStage(false)}>Add empty stage</button>
      </div>
      {error && <p className="dc-error" role="alert">{error}</p>}
    </Card>
    {stages.map(stage => <Stage key={stage.id} stage={stage} catalog={reference?.procedures || []}
      change={next => setEstimate({ stages: stages.map(s => s.id === stage.id ? next : s) })}
      remove={() => setEstimate({ stages: stages.filter(s => s.id !== stage.id) })} />)}
    <Card title="Payment arrangements">
      <p className="rof-totals">Insurance estimate <strong>{dollars(total?.insurance)}</strong> · Patient estimate <strong>{dollars(total?.patient)}</strong></p>
      {!total && <p className="dc-note">Enter the fee, number of occurrences and verified insurance share for each service to calculate an agreement.</p>}
      <Fields fields={[check('hardship', 'Offer a time-of-service hardship discount')]} value={finance} onChange={setEstimate} />
      {finance.hardship && <div className="rof-inset">
        <Fields fields={[number('discount', 'Agreed discount on the patient share', 'USD')]} value={finance} onChange={setEstimate} />
      </div>}
      <Fields fields={[select('method', 'Payment choice', ['', 'At time of service', 'Installments']),
        ...(finance.method === 'Installments' ? [number('payments', 'Number of payments', '', { min: 1, max: 250 }),
          select('interval', 'Payment frequency', ['', 'Weekly', 'Twice monthly', 'Monthly']), date('start', 'First payment date')] : [])]}
        value={finance} onChange={setPayment} />
      {terms && <p>Agreed balance <strong>{dollars(terms.balance)}</strong>{finance.method === 'Installments' &&
        <> · {terms.count} payments · Regular payment {dollars(terms.installment)} · Final payment {dollars(terms.finalPayment)}</>}</p>}
      <p className="dc-note">The patient or guardian reviews and signs the shared agreement in Reports &amp; Payment → Reports.</p>
      {current && <p role="status">{current.acceptance || 'Shared with the patient. Awaiting acknowledgement.'}</p>}
      <div className="dc-inline">
        <button type="button" className="dc-btn is-navy" disabled={locked || !terms} onClick={reviewPacket}>Review payment agreement in report packet</button>
        {current && <button type="button" className="dc-btn" onClick={() => viewReport(current.reportId)}>View shared report</button>}
      </div>
    </Card>
  </>
}
