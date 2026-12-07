import { useEffect, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { chartApi } from '../../../../utils/doctorChartApi'
import { Card, Fields } from '../ChartParts'
import DiagnosisSuggestions from '../DiagnosisSuggestions'
import { DX_MAX, formatDateTime, newId } from '../chartData'
import { area } from '../fields'
import { useLocked } from '../lock'
import { useReference } from '../useReference'

const impressionFields = [area('impression', 'Assessment notes', 'Clinical reasoning, differentials, prognosis')]
const cleanCode = value => String(value ?? '').trim().toUpperCase()
const areaKey = value => String(value ?? '').trim().toLowerCase()
const bodyNames = item => [item?.subBody, item?.bodyPart, item?.region, item?.group].filter(Boolean)
const preferredBody = item => bodyNames(item)[0] || ''
const newRow = uid => ({ uid, body: '', code: '', description: '' })

function BodyChoices({ names }) {
  return names.map(name => <option key={name} value={name}>{name}</option>)
}

function DiagnosisSearch({ selected, canAdd, onPick, locked }) {
  const [query, setQuery] = useState('')
  const [answer, setAnswer] = useState(null)
  const term = query.trim()
  useEffect(() => {
    if (term.length < 2 || locked) return
    let current = true
    const timer = setTimeout(async () => {
      try {
        const results = await chartApi.searchDiagnosisCodes(term)
        if (current) setAnswer({ term, results })
      } catch (error) {
        if (current) setAnswer({ term, error: error.message })
      }
    }, 200)
    return () => { current = false; clearTimeout(timer) }
  }, [term, locked])
  const matches = term.length >= 2 && answer?.term === term ? answer : null
  return <div className="dc-search dc-dx-find">
    <label className="dc-field">Search all diagnosis codes
      <span className="dc-dx-search-input"><Search size={17} aria-hidden="true" /><input type="search" value={query} disabled={locked}
        placeholder="Search by ICD-10 code or diagnosis description" onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape') setQuery('') }} /></span>
    </label>
    {term.length >= 2 && !matches && !locked && <span className="dc-muted" role="status">Searching…</span>}
    {matches?.error && <p className="dc-error" role="alert">{matches.error}</p>}
    {matches?.results && (matches.results.length ? <ul className="dc-search-results" aria-label="Matching diagnoses">
      {matches.results.map(item => <li key={item.code}><button type="button" disabled={locked || !canAdd || selected.has(cleanCode(item.code))}
        onClick={() => { onPick(item); setQuery('') }}><strong>{item.code}</strong> · {item.description}{selected.has(cleanCode(item.code)) && ' (selected)'}</button></li>)}
    </ul> : <p className="dc-muted" role="status">No matching codes. Try another term or use manual entry.</p>)}
  </div>
}

function DiagnosisRow({ row, index, shortList, names, known, selected, change, remove, locked }) {
  const storedBody = row.body ?? (row.subBody || known?.subBody || row.group || '')
  const body = names.get(areaKey(storedBody)) || storedBody
  const bodyOptions = [...names.values()]
  if (body && !names.has(areaKey(body))) bodyOptions.push(body)
  const choices = body ? shortList.filter(item => bodyNames(item).some(name => areaKey(name) === areaKey(body))) : []
  const code = cleanCode(row.code)
  const manual = Boolean(row.manual)
  return <div className={'dc-dx-row' + (index === 0 ? ' is-primary' : '') + (manual ? ' is-manual' : '')}>
    <span className="dc-dx-num" aria-label={'Diagnosis ' + (index + 1)}>{index + 1}</span>
    <label className="dc-field">Body
      <select disabled={locked} value={body} onChange={e => {
        const next = e.target.value
        const keepCode = manual || (code && !known)
        change(keepCode ? { body: next, group: next, subBody: next } : { body: next, group: next, subBody: next, code: '', description: '' })
      }}><option value="">Choose a body part or region</option><BodyChoices names={bodyOptions} /></select>
    </label>
    {manual ? <div className="dc-dx-manual-inputs">
      <label className="dc-field">ICD-10 code<input type="text" maxLength={20} disabled={locked} value={row.code || ''} onChange={e => change({ code: e.target.value })} /></label>
      <label className="dc-field">Diagnosis description<input type="text" disabled={locked} value={row.description || ''} onChange={e => change({ description: e.target.value })} /></label>
    </div> : <label className="dc-field">Diagnosis code and description
      <select disabled={locked || (!body && !code)} value={code} onChange={e => {
        const item = choices.find(x => cleanCode(x.code) === e.target.value)
        change({ code: item?.code || '', description: item?.description || '', group: item?.group || body, subBody: body, body })
      }}><option value="">{body ? 'Choose a diagnosis' : 'Choose a body first'}</option>
        {code && !choices.some(item => cleanCode(item.code) === code) && <option value={code}>{row.code} · {row.description}</option>}
        {choices.map(item => <option key={item.code} value={cleanCode(item.code)} disabled={cleanCode(item.code) !== code && selected.has(cleanCode(item.code))}>{item.code} · {item.description}</option>)}
      </select>
    </label>}
    <span className="dc-dx-tools">
      <label className="dc-tick is-labelled"><input type="checkbox" disabled={locked} checked={manual}
        onChange={e => change({ manual: e.target.checked, body })} />Manual</label>
      <button type="button" className="dc-btn is-xs" aria-label={'Remove diagnosis ' + (index + 1)} disabled={locked || (!code && !row.description && !body && index === 0)}
        onClick={remove}><X size={15} aria-hidden="true" />Remove</button>
    </span>
  </div>
}

function ConfirmedDiagnoses({ saved, dirty }) {
  const list = (saved?.data?.diagnoses || []).filter(row => cleanCode(row.code))
  return <Card title="Confirmed diagnoses" badge={saved ? 'Saved ' + formatDateTime(saved.savedAtUtc) + (saved.data?.confirmedBy ? ' · ' + saved.data.confirmedBy : '') : 'Awaiting save'}
    tone={saved ? 'patient' : 'warn'} note={saved && dirty ? 'Save this section to update the confirmed list.' : undefined}>
    {list.length ? <table className="dc-table is-compact dc-dx-confirmed">
      <thead><tr><th scope="col">#</th><th scope="col">Code</th><th scope="col">Diagnosis</th></tr></thead>
      <tbody>{list.map((row, index) => <tr key={row.uid || index}><td>{index + 1}</td><td className="is-name">{row.code}</td><td>{row.description}</td></tr>)}</tbody>
    </table> : <p className="dc-empty">Confirmed diagnoses appear here after you save this section.</p>}
    {saved?.data?.impression && <p className="dc-dx-impression"><b>Assessment notes</b> {saved.data.impression}</p>}
  </Card>
}

export default function Diagnosis({ data, setData, ctx }) {
  const { data: reference, error } = useReference('diagnosisCodes')
  const locked = useLocked()
  const rows = data.diagnoses?.length ? data.diagnoses : [newRow('first')]
  const shortList = reference?.shortList || []
  const allNames = [...new Set(shortList.flatMap(bodyNames))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }))
  const names = new Map(allNames.map(name => [areaKey(name), name]))
  const selected = new Set(rows.map(row => cleanCode(row.code)).filter(Boolean))
  const empty = rows.findIndex(row => !cleanCode(row.code) && !row.description?.trim())
  const canAdd = rows.length < DX_MAX || empty >= 0
  const duplicate = selected.size < rows.filter(row => cleanCode(row.code)).length
  const save = (list, patch = {}) => setData({ ...data, ...patch, diagnoses: list, confirmedBy: ctx.doctorName || data.confirmedBy || '' })
  function addChoice(item, fromAi = false) {
    if (locked || !canAdd || selected.has(cleanCode(item.code))) return
    const body = preferredBody(item)
    const entry = { uid: newId(), body, group: item.group || '', subBody: body, code: item.code, description: item.description, manual: fromAi,
      ...(fromAi ? { aiSuggestedAtUtc: data.aiDraft.generatedAtUtc } : {}) }
    if (empty >= 0) save(rows.map((row, i) => i === empty ? entry : row))
    else if (rows.length < DX_MAX) save([...rows, entry])
  }
  return <>
    <Card id="dc-diagnoses" title="Diagnoses" badge={<span role="status" aria-live="polite"><strong>{selected.size} / {DX_MAX}</strong> diagnoses</span>}>
      <DiagnosisSearch selected={selected} canAdd={canAdd} onPick={item => addChoice(item)} locked={locked} />
      {error && <p className="dc-error" role="alert">{error} Manual entry is available.</p>}
      {reference?.warning && <p className="dc-note" role="status">{reference.warning}</p>}
      <div className="dc-dx-rows">{rows.map((row, index) => <DiagnosisRow key={row.uid || index} row={row} index={index} names={names}
        shortList={shortList} known={shortList.find(item => cleanCode(item.code) === cleanCode(row.code))} selected={selected} locked={locked}
        change={patch => save(rows.map((old, i) => i === index ? { ...old, ...patch } : old))}
        remove={() => save(rows.filter((_, i) => i !== index))} />)}</div>
      {duplicate && <p className="dc-error" role="alert">A diagnosis code appears more than once. Keep one entry for each code.</p>}
      <div><button type="button" className="dc-btn is-navy" disabled={locked || rows.length >= DX_MAX}
        onClick={() => save([...rows, newRow(newId())])}><Plus size={17} aria-hidden="true" />Add a diagnosis</button></div>
    </Card>
    <DiagnosisSuggestions ctx={ctx} rows={rows} canAdd={canAdd} draft={data.aiDraft?.encounterId === ctx.encounterId ? data.aiDraft : null}
      onDraft={aiDraft => ctx.patchSection('4', { aiDraft })} onAccept={item => addChoice(item, true)} />
    <ConfirmedDiagnoses saved={ctx.savedSection('4')} dirty={ctx.isDraft('4')} />
    <Card title="Clinical impression"><Fields fields={impressionFields} value={data} onChange={next => save(rows, { impression: next.impression })} /></Card>
  </>
}
