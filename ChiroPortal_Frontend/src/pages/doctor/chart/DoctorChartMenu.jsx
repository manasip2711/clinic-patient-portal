import { useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { PICK_LABELS } from './examPicks'
import { MENU, SOAP, VOICE } from './chartData'
import { getChartMenu, subscribeChartMenu } from './chartStore'
import './doctor-chart-menu.css'

// The numbered Patient details menu, shown in the left navigation while a chart is open:
// 1 History ... 7 Clinical services (with A, B, C ... under Examination and Clinical services), 8 SOAP note, 9 Voice recorder.
export default function DoctorChartMenu({ onSelect }) {
  const menu = useSyncExternalStore(subscribeChartMenu, getChartMenu)
  const [params] = useSearchParams()
  if (!menu || String(menu.patientId) !== params.get('patient')) return null
  const href = (code, joint) => { const next = new URLSearchParams(params); next.delete('legacy'); next.set('section', code); if (joint) next.set('joint', joint); else next.delete('joint'); return '/?' + next.toString() }
  const item = (code, number, label, status, here) => <Link key={code} to={href(code)} onClick={onSelect} aria-current={here ? 'page' : undefined} className={'dc-menu-item' + (here ? ' is-here' : '')}>
    <span className="dc-menu-dot">{number}</span><span className="dc-menu-label">{label}</span>{status && <span className="dc-menu-status">{status}</span>}
  </Link>
  return <div className="dc-menu">
    <p className="navigation-caption">Patient details{params.get('section') !== SOAP && menu.patientName ? ' · ' + menu.patientName : ''}</p>
    {MENU.map(entry => {
      const children = entry.id === 'exam' ? entry.sections.flatMap(section => {
        if (['3C', '3D'].includes(section.code)) return []
        return [section]
      }) : entry.sections
      const codes = [...new Set(children.map(s => s.code))]
      const active = section => section.code === menu.current && (!section.joint || section.joint === menu.joint)
      const here = codes.includes(menu.current)
      const done = codes.filter(code => menu.saved[code]).length, all = done === codes.length
      let status = all ? 'Saved' : done ? done + ' of ' + codes.length : here ? 'Now' : ''
      if (entry.id === 'plan' && menu.dirty['5']) status = 'Draft'
      if (entry.id !== 'plan' && menu.locked) status = <Lock size={14} aria-label="Locked" />
      return <div key={entry.id} className={all ? 'is-done' : undefined}>
        {item(codes[0], entry.n, entry.label, status, here)}
        {entry.lettered && here && <div className="dc-menu-children">{children.map(section => <Link key={section.joint || section.code} to={href(section.code, section.joint)} onClick={onSelect}
          aria-current={active(section) ? 'page' : undefined} className={'dc-menu-child' + (active(section) ? ' is-here' : '') + (!section.joint && menu.saved[section.code] ? ' is-done' : '')}>
          <span className="dc-menu-dot">{section.letter}</span><span className="dc-menu-label">{section.label}</span>
          <span className="dc-menu-status">{section.joint ? (active(section) ? 'Now' : '') : menu.dirty[section.code] ? 'Draft' : menu.saved[section.code] ? 'Saved' : active(section) ? 'Now' : ''}</span>
        </Link>)}</div>}
      </div>
    })}
    {item(SOAP, 8, 'SOAP note', 'Follow-ups', menu.current === SOAP)}
    {item(VOICE, 9, 'Voice recorder', '', menu.current === VOICE)}
  </div>
}
