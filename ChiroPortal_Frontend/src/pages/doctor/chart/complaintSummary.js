import { formatDate } from './chartData'

// A deterministic description of recorded answers; missing answers are never guessed.
const clean = value => String(value ?? '').trim().replace(/[.]+$/, '')
export function complaintSummary(complaint) {
  const c = complaint
  const parts = [clean(c.title) || 'Untitled complaint']
  if (c.startDate) parts.push('Onset: ' + formatDate(c.startDate))
  if (clean(c.when)) parts.push((c.startDate ? 'Reported timing: ' : 'Onset: ') + clean(c.when))
  if (clean(c.how)) parts.push('It started ' + clean(c.how).toLowerCase())
  const pain = []
  if (c.left !== '' && c.left != null) pain.push('left ' + c.left + '/10')
  if (c.right !== '' && c.right != null) pain.push('right ' + c.right + '/10')
  if (pain.length) parts.push('Reported pain: ' + pain.join(', '))
  if (c.today !== '' && c.today != null) parts.push('Pain today: ' + c.today + '/10')
  if (clean(c.quality)) parts.push('Symptoms: ' + clean(c.quality).toLowerCase())
  if (c.radiates === 'No') parts.push('The pain does not radiate')
  else if (c.radiates === 'Yes') parts.push(clean(c.radFrom) ? 'Radiation: ' + clean(c.radFrom) : 'The patient reports radiation; the destination is not recorded')
  if (clean(c.freq)) parts.push('The symptoms are ' + clean(c.freq).toLowerCase())
  if (clean(c.worse)) parts.push('Worse with: ' + clean(c.worse).toLowerCase())
  if (clean(c.better)) parts.push('Relief: ' + clean(c.better).toLowerCase())
  if (clean(c.prev)) parts.push('Previous episodes: ' + clean(c.prev))
  if (clean(c.misc)) parts.push('Notes: ' + clean(c.misc))
  return parts.join('. ') + '.'
}
