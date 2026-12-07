const pairedRegions = ['Shoulder', 'Elbow', 'Wrist', 'Hand', 'Hip', 'Knee', 'Ankle', 'Foot']

export const IMAGING_STUDIES = {
  'MRI / MRA': ['Cervical', 'Thoracic', 'Lumbar', 'Pelvis', 'Brain', ...pairedRegions.flatMap(region => [region + ' – right', region + ' – left'])],
  'X-ray': ['C-spine 3 views', 'C-spine 5 views', 'C-spine 7 views', 'T-spine 2 views', 'L-spine 2 views - standing', 'L-spine 4 views - standing', 'Lumbosacral series 5 views', 'Chest 2 views', 'Knee 2 views', 'Knee 3 views', 'Knee 4 views', 'Ankle 2 views', 'Ankle 3 views', 'Foot 2 views', 'Foot 3 views', 'Hand 2 views', 'Hand 3 views', 'Shoulder 3 views', 'Elbow 2 views', 'DEXA / bone density'],
  'CT': [],
  'Nuclear medicine': ['Stress Cardiolite', 'Adenosine', 'HIDA', 'Bone scan', 'Thyroid scan'],
  'Vascular': ['Venous', 'Arterial', 'Carotid', 'Transcranial', 'WABI'],
  'Ultrasound': ['Abdomen', 'Gallbladder', 'Pelvic', 'TV', 'Breast', 'Scrotal', 'Prostate', 'OB'],
  'Mammography': ['Screening', 'Spot compression', 'Implants'],
  'Echocardiogram': ['Echo'],
  'Other': ['EKG', 'Holter monitor', 'Treadmill stress'],
}

const oldStudy = { MRI: 'MRI / MRA', Mammogram: 'Mammography', DEXA: 'X-ray' }

// Original 6B records stored a single study and free-text views. Read those in place.
export function studiesOf(referral) {
  if (referral.studies) return referral.studies
  if ((!referral.study || referral.study === 'None') && !referral.views) return {}
  const group = oldStudy[referral.study] || referral.study
  const name = Object.hasOwn(IMAGING_STUDIES, group) ? group : 'Other'
  return { [name]: { choices: referral.study === 'DEXA' ? ['DEXA / bone density'] : [], detail: referral.views || '' } }
}

export function studyRows(referral) {
  return Object.entries(studiesOf(referral)).map(([name, order]) =>
    [name, [...(order.choices || []), order.contrast, order.side, order.level, order.detail].filter(Boolean).join(', ')])
}

export function referralContext(chart, ctx) {
  const dx = ctx.sectionData('4'), vitals = ctx.sectionData('3A')
  return {
    patient: { ...chart.patient, ...chart.imagingContact },
    policies: chart.imagingPolicies || [],
    height: vitals.height, weight: vitals.weight,
    diagnosis: [...(dx.diagnoses || []).filter(item => item.code).map(item => [item.code, item.description].filter(Boolean).join(' – ')), dx.impression].filter(Boolean).join('\n'),
  }
}

export function imagingNotes(data) {
  return [data.report1, ...(data.added || [])].flatMap((r, i) => {
    if (!r?.examNotes && !r?.result) return []
    const label = studyRows(r).map(([name]) => name).join(', ') || 'Imaging'
    return ['Referral ' + (i + 1) + ' · ' + label + ': ' + [r.examNotes, r.result].filter(Boolean).join('\n')]
  })
}

export function outlookRequest(recipient, patientCopy = false) {
  const params = new URLSearchParams({
    to: recipient || '',
    subject: 'Diagnostic imaging referral',
    body: patientCopy
      ? 'Please find your imaging referral attached. Contact the imaging center to arrange your appointment.'
      : 'Please find the imaging referral attached. Please return the findings to Demo Chiropractic Clinic.',
  })
  return 'https://outlook.office.com/mail/deeplink/compose?' + params
}
