import { REGION_EXAMS } from './regionExamForms'
import { MYOTOMES } from './chartData'

export const REGION_BY_KEY = Object.fromEntries(REGION_EXAMS.map(spec => [spec.key, spec]))
export const PICK_LABELS = {
  tmj: 'TMJ', cervical: 'Cervical spine', thoracic: 'Thoracic spine', shoulder: 'Shoulder',
  elbow: 'Elbow', wrist: 'Wrist', hand: 'Hand / Fingers', lumbar: 'Lumbar spine', pelvis: 'Sacrum / pelvis',
  hip: 'Hip', knee: 'Knee', aft: 'Ankle / Foot / Toes',
}
export const keyForRegion = label => label === 'Headache / TMJ' ? 'tmj' : Object.keys(PICK_LABELS).find(key => PICK_LABELS[key] === label)
const present = value => value != null && typeof value === 'object' && Object.keys(value).length > 0

// Preserve findings entered before the chart was organized by joint, even when the complaint was later changed.
export function visitJoints(regions, sectionData, hasRegionData) {
  const exam = sectionData('3B'), rom = sectionData('3C'), testing = sectionData('3D')
  const orthopedic = testing.orthopedic ?? {}, neuro = testing.neurological ?? {}
  const keys = new Set(regions.map(keyForRegion).filter(Boolean))
  for (const [key, enabled] of Object.entries(exam.exams ?? {})) if (enabled && PICK_LABELS[key]) keys.add(key)
  for (const [index, key] of ['cervical', 'lumbar'].entries()) {
    const report = 'report' + (index + 1)
    if ([exam.palpation?.[report], rom[report], orthopedic[key], neuro[key], ...MYOTOMES[key].map(row => neuro.strength?.[row])].some(present)) keys.add(key)
  }
  if (neuro.gait || neuro.pathological || orthopedic.legLength) keys.add('lumbar')
  const older = [...(exam.observations ?? []), ...(exam.palpation?.added ?? []), ...(rom.added ?? []), ...(orthopedic.added ?? []), ...(neuro.added ?? [])]
  for (const row of older) {
    const key = keyForRegion(row.region)
    if (key) keys.add(key)
  }
  for (const key of Object.keys(REGION_BY_KEY)) if (hasRegionData(key)) keys.add(key)
  return [...keys]
}
