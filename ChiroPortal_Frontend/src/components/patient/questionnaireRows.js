import { HEALTH_QUESTIONNAIRE, FITNESS_QUESTIONNAIRE } from '../../constants/questionnaires'
import catalog from '../../data/portalCatalog.json'

const painQuestions = {
  when: 'When did it start?', startDate: 'Start date', how: 'How did it start?',
  worse: 'What makes it worse?', better: 'What makes it better?', feels: 'What does it feel like?',
  timing: 'Is it there all the time?', before: 'Have you had this pain before?', spreads: 'Does the pain spread anywhere?',
}

export function questionnaireRows(copy) {
  const data = copy.answers ?? JSON.parse(copy.answersJson)
  const rows = []
  function add(label, value) {
    if (value == null) return
    const answer = String(value).trim()
    if (answer) rows.push([label, answer])
  }
  const kind = copy.kind.toLowerCase()
  if (copy.answers) {
    for (const section of catalog.forms.find(f => f.kind === kind).sections) {
      for (const field of section.fields) {
        const value = data[field.id]
        add(section.title + ' — ' + field.label, field.options?.find(option => option.value === value)?.label ?? value)
      }
    }
    return rows
  }
  if (!data?.complaints && !data?.rows) throw new Error('This questionnaire format could not be read.')
  const config = kind === 'health' ? HEALTH_QUESTIONNAIRE : FITNESS_QUESTIONNAIRE
  add('Inventory date', data.inventoryDate)
  for (const [key, row] of Object.entries(data.complaints ?? data.rows)) {
    const area = config.rows.find(r => r.key === key)?.label ?? key.replace(/([A-Z])/g, ' $1')
    if (data.complaints) {
      if (row.leftPain || row.rightPain || row.desireTreatment) {
        add(area + ' — Left pain (0–10)', row.leftPain)
        add(area + ' — Right pain (0–10)', row.rightPain)
        if (row.desireTreatment) add(area + ' — Request treatment', 'Yes')
      }
      const details = data.opqrst?.[key]
      if (!details) continue
      for (const [field, question] of Object.entries(painQuestions)) {
        const items = [details[field]].flat().filter(Boolean)
        add(area + ' — ' + question, items.map(x => x === 'Other' ? details[field + 'Other'] || x : x).join(', '))
      }
      if (details.before === 'Yes') add(area + ' — When was the previous episode?', details.beforeWhen)
      if (details.spreads === 'Yes') {
        const places = details.spreadsTo?.filter(x => x !== 'Other') ?? []
        add(area + ' — Where does the pain spread?', [...places, details.spreadsOther].filter(Boolean).join(', '))
      }
    } else if (kind === 'health') {
      add(area, config.columns.filter(col => row[col.key]).map(col => col.label).join(', '))
    } else if ((row.status && row.status !== config.statuses[0]) || row.desireChange || row.text?.trim()) {
      add(area + ' — Problem status', row.status)
      if (row.desireChange) add(area + ' — Desire behavior change program', 'Yes')
      add(area + ' — Details', row.text)
    }
  }
  add('Other complaints', data.otherComplaints)
  add('Additional notes', data.notes)
  return rows
}
