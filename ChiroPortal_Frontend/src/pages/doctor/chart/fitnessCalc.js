// Fitness exam calculations, from "Fitness Exam Calculations" and "SkinFoldFactorAndAgeFactorCalculation".
// Everything here is arithmetic on the numbers typed in the Fitness exam; nothing is stored.

const num = value => { const n = parseFloat(value); return Number.isFinite(n) ? n : null }
export const average = values => { const list = values.map(num).filter(n => n != null); return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null }
export const fixed = (value, places = 1) => value == null ? '—' : String(Math.round(value * 10 ** places) / 10 ** places)

/** Flexibility goal: average of the three trials + increment per month, rounded up (−4.67 + 5 = 0.33 → 1). */
export const flexibilityGoal = (avg, increment, month) => avg == null ? null : Math.ceil(avg + increment * month - 1e-9)
/** Grip goal: average of the three trials + 4 lb per month, rounded (73.67 → 74). */
export const gripGoal = (avg, month, perMonth = 4) => avg == null ? null : Math.round(avg + perMonth * month)
/** Push-ups and curl-ups: current number + 4 each month. */
export const repsGoal = (current, month, perMonth = 4) => num(current) == null ? null : num(current) + perMonth * month

// sum_skin_Ftr: SSF bands 1–17, 18–22, 23–27 ... 123–127, then over 127.
const SKIN_MALE = [1.09, 2.68, 4.25, 5.79, 7.31, 8.81, 10.29, 11.73, 13.16, 14.55, 15.92, 17.27, 18.58, 19.87, 21.13, 22.36, 23.56, 24.72, 25.86, 26.97, 28.04, 29.09, 30.1, 31.07]
const SKIN_FEMALE = [6.2, 8.13, 10.02, 11.88, 13.71, 15.49, 17.25, 18.96, 20.64, 22.27, 23.87, 25.42, 26.93, 28.4, 29.82, 31.19, 32.53, 33.81, 35.04, 36.23, 37.37, 38.46, 39.5, 40.48]
// Age_factor: age bands 0–19, 20–22, 23–25 ... 59–61, then over 61.
const AGE_MALE = [2.09, 2.44, 2.78, 3.13, 3.48, 3.83, 4.17, 4.52, 4.87, 5.22, 5.57, 5.91, 6.26, 6.61, 6.96, 7.3]
const AGE_FEMALE = [1.13, 1.32, 1.5, 1.69, 1.88, 2.07, 2.26, 2.45, 2.64, 2.82, 3.01, 3.2, 3.39, 3.58, 3.77, 3.95]

/** Gender as M / F from the profile text ("Male", "female", "F" ...), or '' when unknown. */
export const genderCode = value => { const first = String(value ?? '').trim().charAt(0).toUpperCase(); return first === 'M' || first === 'F' ? first : '' }

/**
 * Skinfold factor for the sum of the three caliper readings (mm). The source bands are whole numbers,
 * so the sum is rounded to the nearest whole millimetre first (17.4 → 17, 17.5 → 18).
 */
export function skinfoldFactor(sum, gender) {
  if (sum == null || !gender) return null
  const ssf = Math.round(sum)
  if (ssf <= 0) return 0
  const table = gender === 'M' ? SKIN_MALE : SKIN_FEMALE
  if (ssf <= 17) return table[0]
  if (ssf > 127) return table[table.length - 1]
  return table[Math.floor((ssf - 18) / 5) + 1]
}
export function ageFactor(age, gender) {
  const years = num(age)
  if (years == null || !gender) return null
  const table = gender === 'M' ? AGE_MALE : AGE_FEMALE
  if (years <= 19) return table[0]
  if (years > 61) return table[table.length - 1]
  return table[Math.floor((Math.floor(years) - 20) / 3) + 1]
}
/** AgeLow / AgeHigh band used by BodyFatCalculations: 1–19, 20–29 ... 50–59, 60–100. */
export function ageBand(age) {
  const years = num(age)
  if (years == null) return null
  if (years < 20) return { low: 1, high: 19 }
  if (years >= 60) return { low: 60, high: 100 }
  const low = Math.floor(years / 10) * 10
  return { low, high: low + 9 }
}

/**
 * Body composition and the ideal weight range.
 * norms: rows from BodyFatCalculations ({ gender, percentile, ageLow, ageHigh, bf }).
 * Percent body fat = skinfold factor + age factor; LBM = weight × (100 − fat%) / 100;
 * ideal weight = LBM / (1 − norm fat% / 100) using the 50th-percentile row for the age band (low row by AgeLow, high row by AgeHigh).
 */
export function bodyComposition({ skinfolds, weight, age, gender, norms }) {
  const readings = skinfolds.map(num).filter(n => n != null)
  const sum = readings.length === 3 ? readings.reduce((a, b) => a + b, 0) : null
  const skin = skinfoldFactor(sum, gender), ageF = ageFactor(age, gender)
  const fat = skin != null && ageF != null && sum > 0 ? skin + ageF : null
  const w = num(weight)
  const lean = fat != null && w ? w * (100 - fat) / 100 : null
  const band = ageBand(age)
  const rows = (norms ?? []).filter(row => row.gender === gender && Number(row.percentile) === 50)
  const lowRow = band && rows.find(row => Number(row.ageLow) === band.low), highRow = band && rows.find(row => Number(row.ageHigh) === band.high)
  const idealLow = lean != null && lowRow ? Math.round(lean / (1 - Number(lowRow.bf) / 100)) : null
  const idealHigh = lean != null && highRow ? Math.round(lean / (1 - Number(highRow.bf) / 100)) : null
  return { sum, skin, ageF, fat, lean, band, idealLow, idealHigh, normMissing: lean != null && (!lowRow || !highRow) }
}

/**
 * Monthly weight goals: move toward the ideal range by the chosen pounds a month (Dr. Demo: 2 to 4), stopping at the range.
 * Returns [month1, month2, month3] or [] when there is no range.
 */
export function weightGoals(weight, low, high, perMonth) {
  const w = num(weight), rate = Math.max(0, num(perMonth) ?? 0)
  if (w == null || low == null || high == null) return []
  const lo = Math.min(low, high), hi = Math.max(low, high)
  return [1, 2, 3].map(month => w > hi ? Math.max(hi, w - rate * month) : w < lo ? Math.min(lo, w + rate * month) : w)
}
export const bmiOf = (weight, height) => { const w = num(weight), h = num(height); return w > 0 && h > 0 ? 703 * w / (h * h) : null }

/** Muscle strength rows below 5/5 and side differences for the examination summary. */
export function strengthFindings(rows, values = {}) {
  const notes = []
  for (const row of rows) {
    const left = values[row]?.Left, right = values[row]?.Right
    const weak = [['left', left], ['right', right]].filter(([, v]) => v != null && v !== '' && Number(v) < 5).map(([side, v]) => side + ' ' + v + '/5')
    if (weak.length) notes.push(row + ': ' + weak.join(', '))
    else if (left && right && Number(left) !== Number(right)) notes.push(row + ': left ' + left + '/5, right ' + right + '/5')
  }
  return notes
}
