import { Plus } from 'lucide-react'
import { AddBox, Card, Fields } from '../ChartParts'
import { area, select } from '../fields'
import { LOCATIONS, symptomLocation } from '../complaintLocations'
import { complaintSummary } from '../complaintSummary'
import { complaintFields } from '../sectionFields'
import { complaintsOf, complaintRegion } from '../chartDerive'
import { healthNotes, newId, REGIONS } from '../chartData'

// 2 · Consultation: one chief complaint card per "Desire treatment" item, each with OPQRST, plus complaints the doctor adds.

const OTHER_FIELDS = [area('other', 'Doctor Notes')]

export default function Consultation({ data, setData, chart }) {
  const complaints = complaintsOf(chart, data)
  const other = data.other ?? healthNotes(chart.questionnaires.health)
  const save = list => setData({ ...data, patientPrefillVersion: 1, complaints: list, other })
  return <>
    {complaints.length === 0 && <Card><p className="dc-empty">The patient did not mark any area “Desire treatment” in the Health Inventory. Add the chief complaint below.</p></Card>}
    {complaints.map((complaint, index) => {
      const additionalRegions = complaint.additionalRegions ?? []
      return <Card key={complaint.uid} id={'complaint-' + complaint.uid}
        title={'Chief complaint ' + (index + 1) + ' · ' + (complaint.title || (complaint.source === 'doctor' ? 'added by doctor' : ''))}
        badge={complaint.source === 'doctor' ? 'Added by doctor' : 'From the Health Inventory'} tone={complaint.source === 'doctor' ? 'new' : 'patient'}
        action={complaint.source === 'doctor' ? { label: 'Remove', onClick: () => save(complaints.filter(item => item.uid !== complaint.uid)) } : undefined}>
        {!complaint.addedForEncounter && <div className="dc-complaint-summary"><h3>Chief complaint {index + 1} · summary</h3><p>{complaintSummary(complaint)}</p><small>Updates as you edit the recorded answers below. Unanswered details are omitted.</small></div>}
        <Fields compact fields={[select('symptomLocation', 'Symptom location', ['', ...LOCATIONS.map(([label]) => label)])]}
          value={{ symptomLocation: symptomLocation(complaint) }} onChange={({ symptomLocation }) => save(complaints.map(item =>
            item.uid === complaint.uid ? { ...item, title: item.title || symptomLocation, symptomLocation, examRegion: LOCATIONS.find(([label]) => label === symptomLocation)?.[1] || '' } : item))} />
        <div className="dc-region-with-button">
          <Fields compact fields={[select('examRegion', 'Joint or region to examine', ['', ...REGIONS])]}
            value={{ examRegion: complaintRegion(complaint) }} onChange={({ examRegion }) => save(complaints.map(item => item.uid === complaint.uid ? { ...item, examRegion } : item))} />
          <button type="button" className="dc-btn is-navy" onClick={() => {
            const updated = complaints.map(item => item.uid === complaint.uid ? { ...item, additionalRegions: [...additionalRegions, ''] } : item)
            save(updated)
          }} title="Add another joint or region for this complaint"><Plus size={18} aria-hidden="true" />Add another joint</button>
        </div>
        {additionalRegions.length > 0 && <div className="dc-additional-regions">
          {additionalRegions.map((region, regionIndex) => (
            <div key={regionIndex} className="dc-additional-region-row">
              <select value={region} onChange={e => {
                const updated = complaints.map(item =>
                  item.uid === complaint.uid
                    ? { ...item, additionalRegions: additionalRegions.map((r, i) => i === regionIndex ? e.target.value : r) }
                    : item
                )
                save(updated)
              }} className="dc-additional-region-select">
                <option value="">Choose region…</option>
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <button type="button" className="dc-btn is-small" onClick={() => {
                const updated = complaints.map(item =>
                  item.uid === complaint.uid
                    ? { ...item, additionalRegions: additionalRegions.filter((_, i) => i !== regionIndex) }
                    : item
                )
                save(updated)
              }}>Remove</button>
            </div>
          ))}
        </div>}
        <Fields fields={complaintFields(false)} value={complaint} onChange={next => save(complaints.map(item => item.uid === complaint.uid ? next : item))} />
      </Card>
    })}
    <AddBox title="Add a chief complaint" label="Add complaint"
      text="Something the patient did not list in the Health Inventory? Add it here. Each click adds a new chief complaint with blank OPQRST questions."
      onAdd={() => save([...complaints, { uid: newId(), source: 'doctor', title: '', freq: '', radiates: '' }])} />
    <Card>
      <Fields fields={OTHER_FIELDS} value={{ other }} onChange={next => setData({ ...data, patientPrefillVersion: 1, complaints, other: next.other })} />
    </Card>
  </>
}
