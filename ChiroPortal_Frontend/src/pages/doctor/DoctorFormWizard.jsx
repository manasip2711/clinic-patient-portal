import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Save } from 'lucide-react'
import { Notice } from '../../components/portal/PortalUI'
import './doctor-workflow.css'

export function FormField({ field, value = '', onChange, readOnly = false, compactChoices = false }) {
  const id = 'field-' + field.id
  const common = { id, name: field.id, value, required: field.required, disabled: readOnly, onChange: event => onChange(event.target.value), className: 'input', autoComplete: 'off' }
  if (field.type === 'choice') {
    if (compactChoices && (field.options.length > 3 || field.options.some(o => o.label.length > 45))) {
      return <label className="portal-field" htmlFor={id}><span>{field.label}{field.required && ' *'}</span>
        <select {...common}><option value="">Choose an answer</option>{field.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    }
    const yesNo = field.options.length === 2 && field.options.some(o => o.value === 'yes') && field.options.some(o => o.value === 'no')
    return <fieldset className="portal-field doctor-choice-field"><legend>{field.label}{field.required && ' *'}</legend>
      <div className={'doctor-choice-options' + (yesNo ? ' doctor-yes-no' : '')}>
        {field.options.map(option => <label className={'doctor-radio-option' + (value === option.value ? ' is-selected' : '')} key={option.value}>
          <input type="radio" name={field.id} value={option.value} required={field.required} disabled={readOnly} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>{value === option.value && <Check size={16} aria-hidden="true" />}
        </label>)}
      </div>
    </fieldset>
  }
  return <label className="portal-field" htmlFor={id}><span>{field.label}{field.required && <span aria-hidden="true"> *</span>}</span>
    {field.type === 'textarea'
      ? <textarea {...common} rows={4} maxLength={4000} />
      : <input {...common} type={field.type || 'text'} min={field.min} max={field.max} step={field.step ?? (field.type === 'number' ? 1 : undefined)} maxLength={field.maxLength ?? 200} />}
  </label>
}

export default function DoctorFormWizard({ definition, initialRecord, onSave, onClose, onSubmitted, autosave = true, submitLabel = 'Submit questionnaire' }) {
  const [answers, setAnswers] = useState(initialRecord?.answers ?? {})
  const [section, setSection] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const version = useRef(initialRecord?.version ?? null)
  const queue = useRef(Promise.resolve())
  const latest = useRef(answers), dirty = useRef(false), mounted = useRef(true), timer = useRef(null), saver = useRef(onSave)
  const form = useRef(null)
  useEffect(() => { saver.current = onSave }, [onSave])
  const save = useCallback((values, submit = false) => {
    queue.current = queue.current.catch(() => {}).then(async () => {
      if (mounted.current) { setStatus('Saving…'); setError('') }
      try {
        const result = await saver.current({ answers: values, submit, version: version.current })
        if (result?.version) version.current = result.version
        if (latest.current === values) dirty.current = false
        if (mounted.current) setStatus(submit ? 'Submitted' : 'Saved')
        return result
      } catch (e) { if (mounted.current) { setError(e.message); setStatus('Not saved') }; throw e }
    })
    return queue.current
  }, [])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false; clearTimeout(timer.current)
      if (autosave && dirty.current) save(latest.current).catch(() => {})
    }
  }, [autosave, save])
  function change(key, value) {
    const next = key === 'examStatus' && value === 'not-indicated' ? { examStatus: value, reason: latest.current.reason ?? '', side: latest.current.side ?? '', diagnosis: latest.current.diagnosis ?? '' } : { ...latest.current, [key]: value }
    if (key === 'examStatus' && value === 'not-indicated') setSection(0)
    latest.current = next; dirty.current = true; setAnswers(next); setStatus('Unsaved changes'); setError('')
    clearTimeout(timer.current)
    if (autosave) timer.current = setTimeout(() => save(next).catch(() => {}), 700)
  }
  const activeSections = definition.kind?.startsWith('exam-') && answers.examStatus === 'not-indicated' ? definition.sections.slice(0, 1) : definition.sections
  async function next(event) {
    event.preventDefault()
    if (!form.current.reportValidity()) return
    setBusy(true); clearTimeout(timer.current)
    try {
      if (section < activeSections.length - 1) {
        if (autosave) await save(latest.current)
        setSection(section + 1)
      } else {
        const missing = activeSections.findIndex(s => s.fields.some(f => f.required && !String(latest.current[f.id] ?? '').trim()))
        if (missing >= 0) { setSection(missing); setError('Please answer every required question.'); return }
        await save(latest.current, true)
        await onSubmitted?.()
      }
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function close() {
    setBusy(true); clearTimeout(timer.current)
    try { if (autosave && dirty.current) await save(latest.current); onClose() }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const sections = definition.kind?.startsWith('exam-') && answers.examStatus === 'not-indicated' ? definition.sections.slice(0, 1) : definition.sections
  const visibleSection = Math.min(section, sections.length - 1)
  const part = sections[visibleSection]
  return <section className="portal-form-view"><div className="portal-form-heading"><button className="btn-outline" type="button" onClick={close} disabled={busy}><ArrowLeft size={20} />Close</button><h1>{definition.title}</h1><span role="status" className="save-status">{status || (autosave ? 'Draft saves automatically' : '')}</span></div><form ref={form} className="portal-wizard" onSubmit={next}>
    <div className="wizard-progress"><label>Section <select aria-label="Questionnaire section" value={section} onChange={e => setSection(Number(e.target.value))}>{activeSections.map((s, i) => <option key={i} value={i}>{i + 1}. {s.title}</option>)}</select></label><span>{section + 1} / {activeSections.length}</span></div>
    <progress value={section + 1} max={activeSections.length} aria-label="Questionnaire progress" />
    <div className="portal-form-fields doctor-form-fields" key={section}>
      <h2>{part.title}</h2>
      {part.fields.map(field => <FormField key={field.id} field={field} value={answers[field.id] ?? ''} onChange={value => change(field.id, value)} />)}
      {error && <Notice error>{error}</Notice>}
    </div>
    <div className="portal-form-actions"><button className="btn-outline" type="button" disabled={!section || busy} onClick={() => setSection(section - 1)}><ArrowLeft size={20} />Back</button><button className="btn-outline save-draft-button" type="button" disabled={busy} onClick={async () => { setBusy(true); clearTimeout(timer.current); try { await save(latest.current) } catch { /* shown in alert */ } finally { setBusy(false) } }}><Save size={20} />Save{autosave ? ' draft' : ''}</button><button className="btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : section === activeSections.length - 1 ? submitLabel : 'Next'}{section === activeSections.length - 1 ? <Check size={20} /> : <ArrowRight size={20} />}</button></div>
  </form></section>
}
