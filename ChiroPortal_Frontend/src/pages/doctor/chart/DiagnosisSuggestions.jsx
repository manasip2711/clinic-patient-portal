import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Card } from './ChartParts'
import { useReference } from './useReference'
import { useLocked } from './lock'
import { chartApi } from '../../../utils/doctorChartApi'
import { formatDateTime } from './chartData'

export default function DiagnosisSuggestions({ ctx, draft, onDraft, onAccept, rows, canAdd }) {
  const { data: setup, error } = useReference('treatmentPlan')
  const locked = useLocked(), [busy,setBusy] = useState(false), [problem,setProblem] = useState('')
  const waiting = ['2','3A','3B','3C','3D','3E'].some(code => ctx.isDraft(code)) || ctx.hasRegionDrafts
  async function generate() {
    setBusy(true); setProblem('')
    try { onDraft(await chartApi.treatmentSuggestions(ctx.encounterId)) }
    catch (failure) { setProblem(failure.message) }
    finally { setBusy(false) }
  }
  return <Card title="AI diagnosis suggestions" badge={setup?.aiAvailable ? 'Doctor review' : 'Setup required'}>
    <p className="dc-legend">Review choices based on saved consultation and examination findings, confirmed diagnoses, and current treatment choices. Add the diagnoses you want to edit for this visit.</p>
    {setup && !setup.aiAvailable && <p className="dc-note">AI suggestions are unavailable on this server. You can enter diagnoses and services manually.</p>}
    {waiting && <p className="dc-note">Save your consultation and examination changes first.</p>}
    {(error || problem) && <p className="dc-error" role="alert">{error || problem}</p>}
    <div><button type="button" className="dc-btn" disabled={locked || busy || waiting || !setup?.aiAvailable} onClick={generate}><Sparkles size={16}/>{busy ? 'Preparing suggestions…' : 'Suggest from saved findings'}</button></div>
    {draft && <><p className="dc-muted">Suggested {formatDateTime(draft.generatedAtUtc)} · {draft.services?.length || 0} service suggestions for Section 5</p>
      {draft.diagnoses?.length ? draft.diagnoses.map(d => {
        const accepted = rows.some(r => r.code?.trim().toUpperCase() === d.code.toUpperCase())
        return <div className="dc-inline" key={d.code}><strong>{d.code} · {d.description}</strong><span>{d.reason}</span><button type="button" className="dc-btn" disabled={locked || busy || accepted || !canAdd} onClick={() => onAccept(d)}>{accepted ? 'In diagnosis list' : 'Use and edit diagnosis'}</button></div>
      }) : <p className="dc-note">No catalog diagnoses suggested. You can enter your assessment manually.</p>}
      {Boolean(draft.services?.length) && <div><button className="dc-btn" type="button" onClick={() => ctx.go('5')}>Review suggested services in Section 5</button></div>}
    </>}
  </Card>
}
