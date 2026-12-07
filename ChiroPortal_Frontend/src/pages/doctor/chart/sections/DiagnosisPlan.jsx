import { Plus } from 'lucide-react'
import { Card, Fields } from '../ChartParts'
import { area, check, readOnly, text } from '../fields'
import { useLocked } from '../lock'
import { GOAL_FIELDS, PLAN_DATE_FIELDS } from '../sectionFields'
import { DAYS, MEALS, PLAN_DEFAULTS, PROCEDURES, formatDate, planMath } from '../chartData'

export { default as Diagnosis } from './Diagnosis'

/* ---------- 5 · Treatment plan ---------- */
const PROCEDURE_FIELDS = [...PROCEDURES.map(name => check(name, name)), text('notes', 'Procedure notes', '', { full: true })]
const ACTIVITY_FIELDS = [text('homeCare', 'Home care and equipment (Supplies / DME)', 'Cervical pillow, lumbar roll, bands…', { full: true }), area('misc', 'Miscellaneous')]

export function MealPlan({ meal, onChange, start, endText, onClose }) {
  const locked = useLocked()
  const cells = meal.cells ?? {}
  return <Card title="Meal plan" badge="Personal Wellness Plan" action={{ label: 'Close', onClick: onClose, always: true }}
    note="One week of meals, Monday to Sunday. The doctor types into any box; empty boxes are fine. The dates follow the treatment plan above.">
    <Fields fields={[readOnly('Plan start date', start ? formatDate(start) : '—'), readOnly('Plan end date', endText)]} value={{}} onChange={() => {}} />
    <div className="dc-table-wrap"><table className="dc-table is-meal">
      <thead><tr><th>Day</th>{MEALS.map(name => <th key={name}>{name}</th>)}</tr></thead>
      <tbody>{DAYS.map(day => <tr key={day}>
        <td className="is-name">{day}</td>
        {MEALS.map(name => <td key={name}><textarea rows={2} disabled={locked} aria-label={day + ' ' + name.toLowerCase()} placeholder="Type…" value={cells[day + '|' + name] ?? ''} onChange={event => onChange({ ...meal, cells: { ...cells, [day + '|' + name]: event.target.value } })} /></td>)}
      </tr>)}</tbody>
    </table></div>
  </Card>
}

export function LegacyTreatmentPlan({ data, setData }) {
  const locked = useLocked()
  const plan = { ...PLAN_DEFAULTS, ...data }
  const math = planMath(plan)
  const meal = data.meal ?? {}
  // The worked-out numbers are saved with the plan so the SOAP note and the Care page read the same values.
  const save = next => { const result = planMath({ ...PLAN_DEFAULTS, ...next }); setData({ ...next, visitsPlanned: result.visitsPlanned, end: result.endDate }) }
  return <>
    <Card title="Plan dates and stage of care" note="Type any number for the frequency (for example 5 per week, or 1 per month) and for the duration in weeks or months. Visits planned = times × duration, and the end date = start date + duration; both update on their own. When the units differ, a month counts as about 4.3 weeks.">
      <Fields fields={[...PLAN_DATE_FIELDS, readOnly('Visits planned (auto)', math.visitsText), readOnly('Plan end date (auto)', math.endText)]} value={plan} onChange={save} />
    </Card>
    <Card title="Procedures"><Fields fields={PROCEDURE_FIELDS} value={data.procedures} onChange={next => save({ ...data, procedures: next })} /></Card>
    <Card title="Goals and payoffs" badge="Personal Wellness Plan"><Fields fields={GOAL_FIELDS} value={data} onChange={save} /></Card>
    <Card title="Goal-supportive activities">
      <div className="dc-stack">
        <div className="dc-inline"><span className="dc-inline-label">Meal plan</span><button type="button" className="dc-btn" disabled={locked || meal.open} onClick={() => save({ ...data, meal: { ...meal, open: true } })}><Plus size={18} aria-hidden="true" />{meal.open ? 'Meal plan is open below' : 'Add meal plan'}</button></div>
        <Fields fields={ACTIVITY_FIELDS} value={data} onChange={save} />
      </div>
    </Card>
    {meal.open && <MealPlan meal={meal} start={plan.start} endText={math.endText} onChange={next => save({ ...data, meal: next })} onClose={() => save({ ...data, meal: { ...meal, open: false } })} />}
  </>
}
