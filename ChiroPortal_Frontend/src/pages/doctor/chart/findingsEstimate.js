const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const dollars = cents => cents == null ? 'Pending' : moneyFormat.format(cents / 100)
const amount = value => /^\d{1,8}(\.\d{1,2})?$/.test(String(value ?? '').trim()) ? Math.round(Number(value) * 100) : null
export const coverageChoices = ['Insurance benefit', 'Not covered', 'Over limit', 'Patient pays', 'Do not perform']

export function lineEstimate(line) {
  if (line.coverage === 'Do not perform') return { insurance: 0, patient: 0 }
  const units = Number(line.units), fee = amount(line.price)
  const covered = (line.coverage || coverageChoices[0]) === coverageChoices[0] ? amount(line.insurance) : 0
  if (!Number.isInteger(units) || units < 1 || units > 999 || fee == null || covered == null || covered > fee) return null
  return { insurance: covered * units, patient: line.writeOff ? 0 : (fee - covered) * units }
}

export function estimate(stages) {
  const lines = stages.flatMap(stage => stage.lines || [])
  if (!lines.length) return null
  let insurance = 0, patient = 0
  for (const line of lines) {
    const sums = lineEstimate(line)
    if (!sums) return null
    insurance += sums.insurance
    patient += sums.patient
  }
  return { insurance, patient }
}

export function agreementTerms(finance) {
  const total = estimate(finance.stages || [])
  if (!total) return null
  const discount = finance.hardship ? amount(finance.discount) : 0
  if (discount == null || discount > total.patient || (finance.hardship && discount === 0)) return null
  const balance = total.patient - discount
  const count = finance.method === 'Installments' ? Number(finance.payments) : 1
  if (!['At time of service', 'Installments'].includes(finance.method) || !Number.isInteger(count) || count < 1 || count > 250) return null
  if (finance.method === 'Installments' && (!finance.start || !['Weekly', 'Twice monthly', 'Monthly'].includes(finance.interval) || balance < count)) return null
  const installment = Math.floor(balance / count), remainder = balance % count
  return { balance, count, installment, finalPayment: installment + remainder }
}

export function financialLines(finance = {}) {
  const stages = finance.stages || []
  const lines = []
  for (const stage of stages) {
    lines.push(stage.name || 'Care stage')
    if (stage.rationale) lines.push('  Rationale: ' + stage.rationale)
    for (const row of stage.lines || []) {
      const totals = lineEstimate(row)
      lines.push('  ' + [row.code, row.modifier, row.name].filter(Boolean).join(' ') + ' | ' + row.units + ' occurrence(s) at ' + dollars(amount(row.price)) +
        ' | ' + (row.coverage || coverageChoices[0]) + (row.writeOff ? ' | Patient share written off' : '') +
        ' | Insurance ' + dollars(totals?.insurance) + ' | Patient ' + dollars(totals?.patient))
    }
    const subtotal = estimate([stage])
    lines.push('  Stage estimate: insurance ' + dollars(subtotal?.insurance) + ', patient ' + dollars(subtotal?.patient))
  }
  const total = estimate(stages)
  if (stages.length) lines.push('Total estimate: insurance ' + dollars(total?.insurance) + ', patient ' + dollars(total?.patient))
  if (finance.benefits) lines.push('Verified benefits and copayment: ' + finance.benefits)
  return lines
}

export function paymentLines(finance = {}, includeSignatures = true) {
  const lines = []
  if (finance.hardship) {
    lines.push('Time-of-service discount: ' + dollars(amount(finance.discount)))
    if (includeSignatures && finance.hardshipSignature) lines.push('Discount accepted by ' + finance.hardshipSignature.name + ' on ' + finance.hardshipSignature.date)
    else lines.push('Discount awaiting signature.')
  }
  const terms = agreementTerms(finance)
  if (!terms) return lines
  lines.push('Patient balance: ' + dollars(terms.balance), 'Payment arrangement: ' + finance.method)
  if (finance.method === 'Installments') lines.push(terms.count + ' payments, ' + finance.interval.toLowerCase() + ', starting ' + finance.start +
    '. Regular amount ' + dollars(terms.installment) + ', final payment ' + dollars(terms.finalPayment) + '.')
  if (includeSignatures && finance.paymentSignature) lines.push('Agreement accepted by ' + finance.paymentSignature.name + ' (' + finance.paymentSignature.role + ') on ' + finance.paymentSignature.date)
  else lines.push('Proposed payment agreement awaiting signature.')
  return lines
}

export function matchingPaymentAgreement(finance, released) {
  if (!released) return null
  const proposed = paymentLines(finance, false)
  return proposed.length === released.proposedLines.length && proposed.every((line, i) => line === released.proposedLines[i]) ? released : null
}
