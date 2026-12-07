export const worksheetGroups = {
  exam: { title: 'Exam details', codes: ['99211','99212','99213','99214','99215','99201','99202','99203','99204','99205'], fields: ['price'] },
  adjustment: { title: 'Adjustment details', codes: ['98940','98941','98942','98943'], fields: ['price'] },
  idd: { title: 'IDD table', codes: ['S9090'], slots: 2, fields: ['location','program','minutes','angle','weight','repeat'] },
  heat: { title: 'Ice / Heat', codes: ['97010'], slots: 2, fields: ['pack','location','side'] },
  stim: { title: 'Electrical stimulation', codes: ['97014','G0283'], slots: 1, fields: ['location','side'] },
  manual: { title: 'Manual therapy', codes: ['97122','97124','97139','97140'], slots: 2, formRows: true, fields: ['device','location','side','minutes'] },
  ultrasound: { title: 'Ultrasound', codes: ['97035'], slots: 1, formRows: true, fields: ['location','side','acuity','intensity'] },
  activities: { title: 'Procedures / Activities', slots: 10, fields: ['location','side','sets','reps','weight','minutes'] },
  individual: { title: 'Selected individual codes', formRows: true, fields: ['price'] },
  equipment: { title: 'Equipment (DME)', slots: 2, fields: ['price'] },
}

export function serviceGroup(service, procedure) {
  if (Object.hasOwn(worksheetGroups, service.worksheetGroup)) return service.worksheetGroup
  if (procedure?.dme) return 'equipment'
  for (const [key, group] of Object.entries(worksheetGroups)) {
    if (group.codes?.includes(service.code)) return key
  }
  return /^(97|S9)/.test(service.code) ? 'activities' : 'individual'
}

// Preserve a chosen worksheet row across saves, including gaps and older rows without a slot.
export function serviceSlots(services) {
  const slots = new Map()
  const unassigned = []
  for (const row of services) {
    const slot = Number(row.worksheetSlot)
    if (Number.isInteger(slot) && slot >= 1 && slot <= 100 && !slots.has(slot)) slots.set(slot, row)
    else unassigned.push(row)
  }
  let i = 1
  for (const row of unassigned) {
    while (slots.has(i)) i++
    slots.set(i++, row)
  }
  return slots
}
