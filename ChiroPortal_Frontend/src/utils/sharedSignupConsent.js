// The v4 signup displayed and accepted all three forms in one signature dialog.
// Earlier servers stored only the informed and HIPAA rows for that submission.
export function withSharedTelehealth(records) {
  if (records.some(r => r.formName === 'Telehealth consent')) return records
  const informed = records.find(r => r.formName === 'Informed consent' && r.formVersion === '2026-11-v4' &&
    records.some(h => h.formName === 'HIPAA consent' && h.formVersion === '2026-11-v3' &&
      h.signedName === r.signedName && Math.abs(Date.parse(h.signedAtUtc) - Date.parse(r.signedAtUtc)) <= 1000))
  if (!informed) return records
  return [...records, { ...informed, formName: 'Telehealth consent', formVersion: '2026-11-v1', sharedSignup: true }]
}

export function signedTimestamp(utc) {
  const instant = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(utc) ? utc : utc + 'Z')
  return instant.toLocaleString('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' })
}
