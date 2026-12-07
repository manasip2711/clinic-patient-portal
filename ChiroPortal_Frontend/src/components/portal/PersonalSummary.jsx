import './record-layout.css'

const identity = [['firstName', 'First name'], ['middleInitial', 'Middle initial'], ['lastName', 'Last name'],
  ['dateOfBirth', 'Date of birth'], ['gender', 'Gender'], ['maritalStatus', 'Marital status'], ['race', 'Race']]
const contact = [['phone', 'Cell phone'], ['homePhone', 'Home phone'], ['workPhone', 'Work phone'], ['email', 'Email address'],
  ['address', 'Street address'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP code']]
const policyFields = [['company', 'Insurance company'], ['insuranceType', 'Plan type'], ['relationship', 'Relationship'],
  ['subscriberId', 'Subscriber ID'], ['groupNumber', 'Group number'], ['guarantorFirstName', 'Policy holder first name'],
  ['guarantorLastName', 'Policy holder last name'], ['guarantorDateOfBirth', 'Policy holder date of birth'], ['guarantorPhone', 'Policy holder phone'],
  ['guarantorAddress', 'Policy holder street'], ['guarantorCity', 'City'], ['guarantorState', 'State'], ['guarantorZip', 'ZIP code']]
function display(key, value) {
  if (value === undefined || value === null || value === '') return 'Not provided'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (key.toLowerCase().includes('dateofbirth') && /^\d{4}-\d\d-\d\d/.test(value))
    return new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  return String(value)
}
function Group({ title, fields, values }) {
  return <section className="record-group"><h2>{title}</h2><dl className="record-grid">
    {fields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{display(key, values[key])}</dd></div>)}
  </dl></section>
}
export default function PersonalSummary({ profile, policies, insuranceOnly = false }) {
  return <div className="record-summary">
    {!insuranceOnly && <><Group title="Personal information" fields={identity} values={profile} />
      <Group title="Contact information" fields={Object.hasOwn(profile, 'smsReminders') ? [...contact, ['smsReminders', 'Text reminders']] : contact} values={profile} /></>}
    {policies?.map(p => <Group key={p.rank} title={p.rank + ' insurance'} fields={policyFields} values={p} />)}
  </div>
}
