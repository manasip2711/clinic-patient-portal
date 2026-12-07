import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Eye, FileText, List, Save } from 'lucide-react'
import { FormField } from './DoctorFormWizard'
import { visitFormGroups } from './visitFormGroups'
import { createVisitFormSaver, currentRecords } from './visitFormPersistence'
import '../../components/portal/record-layout.css'

function focusSection(element) {
  if (!element) return
  element.focus({ preventScroll: true })
  element.scrollIntoView({ block: 'start' })
}

export default function VisitFormWorkspace({ group, initialKind, records, patientId, encounterId, closed, onOpen, onChanged }) {
  const { title, chooseLabel, listLabel, forms } = visitFormGroups[group]
  const combined = group === 'questionnaires'
  const [selectedKind, setSelectedKind] = useState(initialKind)
  const form = forms.find(item => item.kind === selectedKind) ?? forms[0]
  const heading = useRef(null), selectedChoice = useRef(null), actions = useRef(null), fields = useRef(null)
  const [saved, setSaved] = useState(() => currentRecords(records, encounterId, forms, closed))
  const [drafts, setDrafts] = useState({}), [newVersions, setNewVersions] = useState({})
  const [activeAction, setActiveAction] = useState(null), [message, setMessage] = useState(''), [error, setError] = useState('')
  const busy = activeAction !== null
  const base = useRef(saved), pending = useRef({}), queue = useRef(Promise.resolve()), mounted = useRef(true)
  const timer = useRef(null), refresh = useRef(onChanged)
  const saveForms = useMemo(() => createVisitFormSaver(patientId, encounterId, group), [patientId, encounterId, group])
  useEffect(() => { refresh.current = onChanged }, [onChanged])

  // A draft flushed while leaving another tab can arrive after this workspace reopens.
  useEffect(() => {
    const incoming = currentRecords(records, encounterId, forms, closed)
    const fresh = Object.entries(incoming).filter(([kind, row]) => {
      const known = base.current[kind]
      return row && !pending.current[kind] && (!known || row.id > known.id ||
        (row.id === known.id && row.version !== known.version && new Date(row.updatedAtUtc) >= new Date(known.updatedAtUtc)))
    })
    if (fresh.length) {
      base.current = { ...base.current, ...Object.fromEntries(fresh) }
      setSaved(base.current)
    }
  }, [records, encounterId, forms, closed])

  const persist = useCallback((report = null) => {
    clearTimeout(timer.current)
    const run = async () => {
      const snapshot = { ...pending.current }
      if (report && !closed) {
        for (const [kind, row] of Object.entries(base.current)) {
          if ((combined || kind === report.formKind) && row && !row.isSubmitted && !snapshot[kind]) snapshot[kind] = row.answers
        }
      }
      if (!Object.keys(snapshot).length && !report) return
      const inputs = Object.fromEntries(Object.entries(snapshot).map(([kind, answers]) =>
        [kind, { baseId: base.current[kind]?.id ?? null, version: base.current[kind]?.version ?? null, answers }]))
      let changed = false
      function accept(rows) {
        const keys = Object.keys(rows)
        if (!keys.length) return
        changed = true
        base.current = { ...base.current, ...rows }
        const remaining = { ...pending.current }
        for (const kind of keys) if (remaining[kind] === snapshot[kind]) delete remaining[kind]
        pending.current = remaining
        if (!mounted.current) return
        setSaved(base.current)
        setDrafts(remaining)
        setNewVersions(current => Object.fromEntries(Object.entries(current).filter(([kind]) => !keys.includes(kind))))
        setMessage(Object.keys(remaining).length ? 'Unsaved changes' : keys.some(kind => rows[kind].isSubmitted) ? 'Form submitted.' : 'Draft saved.')
      }
      try {
        const reportId = await saveForms(inputs, report, accept)
        if (mounted.current) setError('')
        changed ||= Boolean(reportId)
        return reportId
      } finally {
        if (changed) await refresh.current?.()
      }
    }
    queue.current = queue.current.catch(() => {}).then(run)
    return queue.current
  }, [closed, combined, saveForms])

  useEffect(() => {
    mounted.current = true
    const warn = event => {
      if (Object.keys(pending.current).length) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      mounted.current = false
      window.removeEventListener('beforeunload', warn)
      clearTimeout(timer.current)
      if (Object.keys(pending.current).length) persist().catch(() => {})
    }
  }, [persist])

  const submitted = !combined && saved[form.kind]?.isSubmitted
  const startingNew = submitted && newVersions[form.kind]
  const reviewing = submitted && !startingNew
  const answers = drafts[form.kind] ?? (startingNew ? {} : saved[form.kind]?.answers) ?? {}
  const unsaved = Object.keys(drafts).length > 0
  const hasEntries = combined
    ? unsaved || Object.values(saved).some(row => closed ? row?.isSubmitted : row)
    : (closed ? submitted : reviewing || Object.values(answers).some(value => String(value).trim()))
  const reportHeading = closed ? 'Visit report' : 'Save and report'
  const reportChoices = form.kind === 'measurements'
    ? [['rehab', 'View rehab report'], ['fitness-report', 'View fitness report']]
    : [[combined ? 'visit-questionnaires' : form.kind, 'View report']]

  function change(id, value) {
    const kind = form.kind
    const values = { ...(pending.current[kind] ?? (startingNew ? {} : base.current[kind]?.answers)), [id]: value }
    pending.current = { ...pending.current, [kind]: values }
    setDrafts(pending.current)
    setMessage('Unsaved changes')
    setError('')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => persist().catch(e => { if (mounted.current) setError(e.message) }), 900)
  }
  async function action(reportKind) {
    if (reportKind && !combined && !closed && !reviewing && !fields.current.reportValidity()) {
      setError('Complete the highlighted field in ' + form.title + ' before viewing the report. You can still save a draft.')
      return
    }
    setActiveAction(reportKind || 'draft')
    setError('')
    try {
      const id = await persist(reportKind ? { formKind: form.kind, kind: combined ? undefined : reportKind } : null)
      if (id && mounted.current) onOpen(id, form.kind)
    } catch (e) { if (mounted.current) setError(e.message) }
    finally { if (mounted.current) setActiveAction(null) }
  }
  function chooseForm(kind) {
    setSelectedKind(kind)
    requestAnimationFrame(() => heading.current?.focus())
  }

  return <section className="visit-questionnaires">
    <header className="visit-question-head">
      <div><h2>{title}</h2>{encounterId > 0 && !closed && <p>Drafts save automatically as you enter findings.</p>}</div>
      <a className="dc-btn is-primary" href="#visit-form-actions" onClick={event => { event.preventDefault(); focusSection(actions.current) }}>
        <FileText size={18} aria-hidden />{reportHeading}<ArrowDown size={16} aria-hidden />
      </a>
    </header>
    <div className="visit-question-workspace">
      <nav className="visit-question-index" aria-label={chooseLabel}>
        <h3><List size={18} aria-hidden />{chooseLabel}</h3>
        <div className="visit-question-options">{forms.map(item => <button type="button" key={item.kind}
          aria-current={item === form ? 'true' : undefined} aria-controls="visit-question-panel"
          ref={item === form ? selectedChoice : undefined} disabled={busy} onClick={() => chooseForm(item.kind)}>
          {item.title}<ChevronRight size={16} aria-hidden />
        </button>)}</div>
      </nav>
      <div className="visit-question-content">
        <section className="visit-question-group" key={form.kind} id="visit-question-panel" aria-labelledby={'visit-form-' + form.kind}>
          <div className="visit-form-heading">
            <h2 ref={heading} id={'visit-form-' + form.kind} tabIndex={-1}>{form.title}</h2>
            <div className="dc-inline">
              {submitted && !closed && !drafts[form.kind] && <button type="button" className="dc-btn" disabled={busy}
                onClick={() => setNewVersions(current => ({ ...current, [form.kind]: !startingNew }))}>{startingNew ? 'Cancel new version' : 'Start another version'}</button>}
              <button type="button" className="visit-back-to-list" onClick={() => focusSection(selectedChoice.current)}><ArrowUp size={16} aria-hidden />{listLabel}</button>
            </div>
          </div>
          <form ref={fields} onSubmit={event => event.preventDefault()}>{form.groups.map((section, index) => <div className="visit-question-set" key={index}>
            {(section.fields.length > 1 || section.title !== section.fields[0]?.label) && <h3>{section.title}</h3>}
            <div className="visit-question-grid">{section.fields.map(field => <FormField key={field.id} field={{ ...field, id: form.kind + '-' + field.id }}
              compactChoices readOnly={closed || !encounterId || busy || reviewing} value={answers[field.id] ?? ''}
              onChange={value => change(field.id, value)} />)}</div>
          </div>)}</form>
        </section>
        <section id="visit-form-actions" ref={actions} className="visit-form-actions" tabIndex={-1} aria-labelledby="visit-report-heading">
          <div className="visit-actions-row">
            <h2 id="visit-report-heading">{reportHeading}</h2>
            <div className="dc-inline">
              {!closed && <button type="button" className="dc-btn visit-save-draft" disabled={!encounterId || busy || !unsaved} onClick={() => action()}>
                <Save size={18} aria-hidden />{activeAction === 'draft' ? 'Saving…' : 'Save draft'}
              </button>}
              {reportChoices.map(([kind, label]) => <button type="button" className="dc-btn is-primary" key={kind} disabled={!encounterId || busy || !hasEntries}
                onClick={() => action(kind)}><Eye size={18} aria-hidden />{activeAction === kind ? 'Preparing…' : label}</button>)}
            </div>
          </div>
          {!closed && <p>{combined ? "View report submits all questionnaires you've started. " : !reviewing && 'Viewing a report submits the selected form. '}You can review the report before sharing it with the patient.</p>}
          {error && <p role="alert" className="dc-error">{error}</p>}
          {message && <p role="status">{message}</p>}
        </section>
      </div>
    </div>
  </section>
}
