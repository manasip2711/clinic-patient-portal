import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, envFile: false,
  server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true },
})
const { createVisitFormSaver } = await vite.ssrLoadModule('/src/pages/doctor/visitFormPersistence.js')
const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } })
after(async () => {
  if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
  else delete globalThis.localStorage
  await vite.close()
})

const report = { formKind: 'wellness-plan', kind: 'wellness-plan' }
const input = { baseId: 5, version: 'draft-1', answers: { goals: 'Example goal' } }
const draft = { kind: report.kind, encounterId: 8, id: 5, version: 'draft-1', isSubmitted: false, answers: {} }

test('an older API can save a draft and retry a report without resubmitting findings or sending it', async t => {
  let form = draft, generated, failReport = true
  const calls = [], confirmed = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url, 'http://test.local').pathname
    const body = options.body && JSON.parse(options.body)
    calls.push(path)
    switch (path) {
      case '/api/doctor/visits/8/form-groups/rehab': return new Response(null, { status: 404 })
      case '/api/doctor/patients/4':
        return Response.json({ encounters: [{ id: 8 }], forms: [form], reports: generated ? [generated] : [] })
      case '/api/doctor/patients/4/forms/wellness-plan':
        assert.equal(body.version, form.version)
        assert.equal(body.encounterId, 8)
        form = { ...form, answers: body.answers, version: body.submit ? 'submitted' : 'draft-2', isSubmitted: body.submit,
          updatedAtUtc: '2026-12-01T12:00:00' }
        return Response.json(form)
      case '/api/doctor/patients/4/reports':
        assert.deepEqual(body, { kind: report.kind, encounterId: 8 })
        assert.ok(form.isSubmitted)
        if (failReport) { failReport = false; return Response.json({ message: 'Report unavailable.' }, { status: 503 }) }
        generated = { id: 12, kind: report.kind, encounterId: 8, createdAtUtc: '2026-12-01T12:00:01Z' }
        return Response.json(generated)
      default: assert.fail('Unexpected request ' + path)
    }
  })
  const save = createVisitFormSaver(4, 8, 'rehab')
  const accept = rows => confirmed.push(rows[report.formKind])
  assert.equal(await save({ 'wellness-plan': input }, null, accept), null)
  const submit = { 'wellness-plan': { ...input, version: 'draft-2' } }
  await assert.rejects(save(submit, report, accept), /Report unavailable/)
  assert.deepEqual(confirmed.map(row => row.version), ['draft-2', 'submitted'])
  assert.equal(await save({}, report, accept), 12)
  assert.equal(await save({}, report, accept), 12)
  assert.equal(calls.filter(path => path.includes('/form-groups/')).length, 1)
  assert.equal(calls.filter(path => path.includes('/forms/')).length, 2)
  assert.equal(calls.filter(path => path.endsWith('/reports')).length, 2)
})

test('an older API rejects a stale edit before opening a new version', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url)
    if (url.endsWith('/form-groups/rehab')) return new Response(null, { status: 405 })
    assert.ok(url.endsWith('/doctor/patients/4'))
    return Response.json({ encounters: [{ id: 8 }], forms: [{ ...draft, version: 'changed' }], reports: [] })
  })
  await assert.rejects(createVisitFormSaver(4, 8, 'rehab')({ 'wellness-plan': input }, report, assert.fail), /changed in another window/)
  assert.equal(requests.length, 2)
})

test('validation, access and server errors do not replay a grouped write', async t => {
  for (const status of [400, 403, 409, 500]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Original failure' }, { status }))
    await assert.rejects(createVisitFormSaver(4, 8, 'rehab')({ 'wellness-plan': input }, report, assert.fail),
      error => error.message === 'Original failure' && error.status === status)
    assert.equal(fetch.mock.callCount(), 1)
    fetch.mock.restore()
  }
})
