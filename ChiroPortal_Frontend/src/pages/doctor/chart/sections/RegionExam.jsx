import { Card } from '../ChartParts'
import { useLocked } from '../lock'
import { LETTER_TITLES, REFLEX_SCORES, STRENGTH_SCORES, STRENGTH_TITLES } from '../chartData'
import { MiniSelect, RegionRomTable, SideLetterRows, SingleRows } from './examParts'

// The extremity exam forms ("New forms": Ankle/Foot/Toes, Knee, Hip, Shoulder, Elbow, Wrist, Hand/Fingers).
// One region's answers live in one row of its table (for example ShoulderExam) and are edited across
// 3B (inspection and palpation), 3C (range of motion) and 3D (orthopedic and neurological).

const legendFor = groups => [...new Set(groups.flatMap(group => group.options))].map(letter => letter + ' = ' + LETTER_TITLES[letter]).join(' · ')
const ESTHESIA = ['Normal', 'Hyperesthesia', 'Hypoesthesia']
const SIDES = ['Left', 'Right', 'Both']

function RegionCard({ spec, part, ctx, children, legend }) {
  const value = ctx.regionExam(spec.key) ?? {}
  return <Card title={part} legend={legend}>
    {part === 'Palpation' && <div className="dc-region-top">
      <MiniSelect label="Side examined" options={SIDES} value={value.ExamSide} onChange={next => ctx.setRegionExam(spec.key, { ...value, ExamSide: next })} />
    </div>}
    {children(value, next => ctx.setRegionExam(spec.key, next))}
  </Card>
}

/** 3B: inspection and palpation, pulses and comments. */
export function RegionInspection({ spec, ctx }) {
  const locked = useLocked()
  return <RegionCard spec={spec} part="Palpation" ctx={ctx} legend={legendFor(spec.palpation) + '. Several letters can be ticked on one side.'}>
    {(value, change) => <>
      {spec.palpation.map(group => <div key={group.title} className="dc-region-block">
        <h3 className="dc-mini-head">{group.title}</h3>
        <SideLetterRows items={group.items} options={group.options} titles={LETTER_TITLES} value={value} onChange={change} />
      </div>)}
      {spec.pulses.length > 0 && <div className="dc-inline-checks">{spec.pulses.map(pulse => <label key={pulse.key} className="dc-tick is-labelled">
        <input type="checkbox" disabled={locked} checked={Boolean(value[pulse.key])} onChange={e => change({ ...value, [pulse.key]: e.target.checked })} />{pulse.label}
      </label>)}</div>}
      <label className="dc-field is-compact-line">Comments<input type="text" disabled={locked} value={value.Comments ?? ''} maxLength={1000} onChange={e => change({ ...value, Comments: e.target.value })} /></label>
    </>}
  </RegionCard>
}

/** 3C: range of motion with pain, plus scapulothoracic / thumb opposition. */
export function RegionRom({ spec, ctx }) {
  return <RegionCard spec={spec} part="Range of motion" ctx={ctx} legend="Degrees measured, the normal value, and P when the movement is painful.">
    {(value, change) => <>
      <RegionRomTable groups={spec.rom} value={value} onChange={change} />
      {spec.romSelects.length > 0 && <div className="dc-region-top">{spec.romSelects.map(item => <MiniSelect key={item.key} label={item.label} options={item.options} value={value[item.key]} onChange={next => change({ ...value, [item.key]: next })} />)}</div>}
    </>}
  </RegionCard>
}

/** 3D: orthopedic P / N, sensation, reflexes 0-3 and muscle strength 0-5. */
export function RegionOrthoNeuro({ spec, ctx }) {
  const locked = useLocked()
  const reflexItems = spec.reflexes.map(item => ({ key: item.key + 'Reflex', label: item.label }))
  const strengthKeys = spec.strength.flatMap(group => group.items.map(item => item.key))
  function normal(value) {
    const next = { ...value }
    for (const item of reflexItems) for (const side of ['L', 'R']) if (next[item.key + side] == null || next[item.key + side] === '') next[item.key + side] = '2'
    for (const key of strengthKeys) if (next[key] == null || next[key] === '') next[key] = '5'
    return next
  }
  return <RegionCard spec={spec} part="Orthopedic and neurological testing" ctx={ctx} legend="P = Positive · N = Negative · reflexes 0-3 (2 is normal) · strength 0-5 (5 is normal).">
    {(value, change) => <>
      <div className="dc-region-block"><h3 className="dc-mini-head">Orthopedic</h3>
        <SingleRows items={spec.ortho} options={['P', 'N']} value={value} onChange={change} titles={{ P: 'Positive', N: 'Negative' }} /></div>
      <div className="dc-region-block">
        <div className="dc-mini-head-row"><h3 className="dc-mini-head">Neurological</h3>
          <MiniSelect label="Sensation" options={ESTHESIA} value={value.Esthesia} onChange={next => change({ ...value, Esthesia: next })} />
          <button type="button" className="dc-btn is-xs" disabled={locked} onClick={() => change(normal(value))} title="Fills only the empty boxes">Set empty to normal (2 / 5)</button>
        </div>
        <SideLetterRows items={reflexItems} options={REFLEX_SCORES} multiple={false} value={value} onChange={change} />
        {spec.strength.map(group => <div key={group.title} className="dc-region-sub"><span className="dc-mini-sub">Muscle strength · {group.title}</span>
          <SingleRows items={group.items} options={STRENGTH_SCORES} titles={STRENGTH_TITLES} value={value} onChange={change} /></div>)}
      </div>
    </>}
  </RegionCard>
}
