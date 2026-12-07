export const SOAP_MEASURES = [
  ['pnfLeftBegin', 'PNF left, begin'], ['pnfLeftEnd', 'PNF left, end'],
  ['pnfRightBegin', 'PNF right, begin'], ['pnfRightEnd', 'PNF right, end'],
  ['flexDone', 'Flexibility performed'],
  ['flex1', 'Flexibility height 1'], ['flex2', 'Flexibility height 2'], ['flex3', 'Flexibility height 3'],
]

export function previousSoapMeasures(note) {
  const source = note?.extras?.daily?.measures
  if (!note?.signedAtUtc || !source) return undefined
  const measures = {}
  for (const [key] of SOAP_MEASURES) {
    const value = source[key]
    if ((typeof value === 'string' && value.trim()) || Number.isFinite(value)) measures[key] = value
  }
  if (!Object.keys(measures).length) return undefined
  return { measures, visitStartedAtUtc: note.visitStartedAtUtc }
}
