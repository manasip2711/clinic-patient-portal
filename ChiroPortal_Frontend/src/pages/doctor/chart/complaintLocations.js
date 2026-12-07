// Symptom locations are more specific than the clinic's examination forms.
// A blank exam leaves the choice with the doctor during consultation.
export const LOCATIONS = [
  ['Headaches', '', 'headache', 'headaches'], ['TMJ', 'TMJ', 'tmj', 'tmjPain'],
  ['Neck', 'Cervical spine', 'neckPain', 'neck'], ['Shoulder blade', 'Cervical spine', 'shoulderBladePain', 'shoulderBlade'],
  ['Mid back', 'Thoracic spine', 'midBackPain', 'midBack'], ['Shoulder', 'Shoulder', 'shoulderPain', 'shoulder'],
  ['Upper arm', '', 'upperArmPain', 'upperArm'], ['Elbow', 'Elbow', 'elbowPain', 'elbow'],
  ['Lower arm', '', 'lowerArmPain', 'lowerArm', 'forearm'], ['Wrist', 'Wrist', 'wristPain', 'wrist'],
  ['Hand', 'Hand / Fingers', 'handPain', 'hand'], ['Fingers', 'Hand / Fingers', 'fingerPain', 'fingers', 'finger'],
  ['Low back', 'Lumbar spine', 'lowBackPain', 'lowBack'], ['Pelvis', 'Sacrum / pelvis', 'pelvisPain', 'pelvis', 'pelvicPain'],
  ['Hip', 'Hip', 'hipPain', 'hip'], ['Upper leg', '', 'upperLegPain', 'upperLeg'],
  ['Knee', 'Knee', 'kneePain', 'knee'], ['Lower leg', '', 'lowerLegPain', 'lowerLeg'],
  ['Ankle', 'Ankle / Foot / Toes', 'anklePain', 'ankle'], ['Foot', 'Ankle / Foot / Toes', 'footPain', 'foot'],
  ['Toes', 'Ankle / Foot / Toes', 'toePain', 'toes', 'toe'],
]
const normalize = text => String(text ?? '').replace(/[^a-z0-9]/gi, '').toLowerCase()
export function locationForKey(key) {
  return LOCATIONS.find(([label, , ...keys]) => [label, ...keys].some(word => normalize(word) === normalize(key)))
}
export const symptomLocation = item => item.symptomLocation ?? locationForKey(item.areaKey)?.[0] ?? ''

export function doctorInventoryRows(copy, original) {
  let answers
  try { answers = JSON.parse(copy?.answersJson || '{}') } catch { return original }
  const keys = Object.keys({ ...answers?.rows, ...answers?.complaints })
  const rows = keys.map(key => ({ key, label: locationForKey(key)?.[0] || original.find(r => r.key === key)?.label || key }))
  const order = label => LOCATIONS.findIndex(item => item[0] === label)
  return rows.sort((a, b) => (order(a.label) < 0 ? 99 : order(a.label)) - (order(b.label) < 0 ? 99 : order(b.label)))
}
