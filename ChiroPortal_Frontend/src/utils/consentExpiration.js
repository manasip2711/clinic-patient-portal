export function clinicDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function consentExpiration(json, today = clinicDate()) {
  const missing = { expired: false, label: 'End date not recorded' }
  let expiration
  try { expiration = JSON.parse(json)?.expiration } catch { return missing }
  if (expiration?.noEndDate === true) return { expired: false, label: 'No end date selected' }
  const end = expiration?.endDate
  if (expiration?.noEndDate !== false || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return missing
  const date = new Date(end + 'T12:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== end) return missing
  const expired = end < today
  const display = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  return { expired, label: (expired ? 'Expired on ' : 'Valid through ') + display }
}
