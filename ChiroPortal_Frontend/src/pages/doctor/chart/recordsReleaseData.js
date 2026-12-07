export const RELEASE_RECORDS = ['Clinical records', 'Films / CD — MRI, X-rays, CT scans, ultrasound or other diagnostic testing', 'Reports only — MRI, X-rays, CT scans, ultrasound or other diagnostic testing', 'Laboratory reports — blood, urine, saliva, etc.']
export const HISTORY_RECIPIENTS = ['Physician', 'Imaging center']
export const REFERRAL_RECIPIENTS = ['Patient', 'Attorney', 'Insurance company', ...HISTORY_RECIPIENTS]
export const FAX_STATUSES = ['Draft', 'Ready to fax', 'Faxed', 'Failed', 'Received']
export const RELEASE_AUTHORIZATION = 'I hereby authorize the release of the records selected above to Demo Chiropractic Clinic at the address below.'
export const RELEASE_CLINIC = { name: 'Demo Chiropractic Clinic', address: '123 Main Street, Springfield, TX 75000', phone: '555-010-0100', fax: '555-010-0101' }

export function releaseDocument(release, patient) {
  return { version: '2026-11-v1', letterDate: release.letterDate || '', recipientType: release.recipientType || 'Physician',
    recipient: { name: release.recipient?.name || '', organization: release.recipient?.organization || '', phone: release.recipient?.phone || '', fax: release.recipient?.fax || '', address: release.recipient?.address || '' },
    records: RELEASE_RECORDS.filter(record => release.records?.includes(record)), other1: release.other1 || '', other2: release.other2 || '',
    patient: { name: patient.firstName + ' ' + patient.lastName, dateOfBirth: patient.dateOfBirth || '', phone: patient.phone || '' }, clinic: RELEASE_CLINIC, authorization: RELEASE_AUTHORIZATION }
}
export function releaseValidation(release) {
  if (!release.letterDate) return 'Choose a letter date.'
  if (!release.recipient?.name?.trim()) return 'Choose or enter the person or facility holding the records.'
  if (!release.records?.length && !release.other1?.trim() && !release.other2?.trim()) return 'Select at least one record type or describe the other records requested.'
  return ''
}
