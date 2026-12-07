import { RELEASE_RECORDS } from './recordsReleaseData'
import { formatDate, formatDateTime } from './chartData'
import './doctor-chart.css'

export function ReleaseLetter({ document: doc, signature, draft = false }) {
  return <>
    <header><h1>{doc.clinic.name}</h1><p>{doc.clinic.address}<br />T: {doc.clinic.phone} · F: {doc.clinic.fax}</p></header>
    <section><h2>Authorization to release medical records{draft ? ' · draft' : ''}</h2><dl>
      <dt>Letter date</dt><dd>{formatDate(doc.letterDate)}</dd><dt>To · {doc.recipientType}</dt><dd>{doc.recipient.name || 'Not selected'}{doc.recipient.organization && <><br />{doc.recipient.organization}</>}</dd>
      <dt>Recipient address</dt><dd>{doc.recipient.address || 'Not provided'}</dd><dt>Phone / fax</dt><dd>{doc.recipient.phone || '—'} / {doc.recipient.fax || '—'}</dd>
      <dt>Patient</dt><dd>{doc.patient.name}</dd><dt>Date of birth</dt><dd>{formatDate(doc.patient.dateOfBirth)}</dd><dt>Patient phone</dt><dd>{doc.patient.phone || 'Not provided'}</dd>
    </dl></section>
    <section><h2>Records requested</h2>{RELEASE_RECORDS.map(record => <p key={record}>{doc.records.includes(record) ? '☑' : '☐'} {record}</p>)}
      <p>{doc.other1 ? '☑ Other: ' + doc.other1 : '☐ Other: __________________________'}</p><p>{doc.other2 ? '☑ Other: ' + doc.other2 : '☐ Other: __________________________'}</p>
    </section>
    <section><p>{doc.authorization}</p><p>{doc.clinic.name}<br />{doc.clinic.address}<br />T: {doc.clinic.phone}<br />F: {doc.clinic.fax}</p></section>
    <section className="dc-letter-signature"><h2>Patient authorization</h2>
      {signature ? <>
        {signature.mode === 'drawn' && <img src={signature.imageDataUrl} alt="Patient's drawn signature" />}
        <p>{signature.mode === 'typed' ? 'Electronic signature: ' : 'Signed by: '}{signature.signedName}<br />{signature.signedAtUtc ? 'Signed on: ' + formatDateTime(signature.signedAtUtc) : 'Signature captured · save the History section to record it.'}</p>
        {signature.signedAtUtc && <p>Original timestamp (UTC): {signature.signedAtUtc}<br />Release version: {doc.version}</p>}
      </> : <p>Patient signature: __________________________ &nbsp; Date: __________</p>}
    </section>
    <section><h2>Confidentiality notice</h2><p>This request contains confidential patient information intended for the named recipient. If received in error, contact the clinic.</p></section>
  </>
}

