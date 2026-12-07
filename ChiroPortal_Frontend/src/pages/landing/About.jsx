import { CLINIC } from '../../constants/clinic'
import { DOCTOR_BIO } from '../../constants/doctorBio'
import ViewportPages from '../../components/ViewportPages'
import PhoneNumber from '../../components/PhoneNumber'

// One section of the bio as page pieces: the heading travels with the first line, then every line is its own
// piece, so the paging fits as many lines as each screen has room for (pages never scroll, on any screen size).
// An empty line '' adds a small gap above the next line.
const sectionPieces = (section) => {
  const pieces = []
  let gapBefore = false
  section.lines.forEach((line, i) => {
    if (!line) { gapBefore = true; return }
    const text = <p className={gapBefore ? 'bio-line bio-gap-before' : 'bio-line'}>{line}</p>
    pieces.push(pieces.length === 0
      ? <div key={section.heading + i} className="bio-section"><h2>{section.heading}</h2>{text}</div>
      : <div key={section.heading + i} className="bio-section">{text}</div>)
    gapBefore = false
  })
  return pieces
}

/* "About Doctor": Dr. Jane Demo's full bio (the text lives in constants/doctorBio.js) */
export default function About() {
  return (
    <section className="information-page" aria-labelledby="about-heading">
      <div className="page-heading"><p className="eyebrow">About Doctor</p><h1 id="about-heading">Dr. Jane Demo</h1></div>
      <ViewportPages label="Doctor's bio" items={[
        <div className="about-grid" key="introduction">
          <img src="/doctor.jpg" alt="Dr. Jane Demo (sample photo placeholder)" className="about-photo" />
          <div className="information-stack">
            <h2>{DOCTOR_BIO.name}</h2>
            <p>{DOCTOR_BIO.title}</p>
            <div className="inline-actions"><PhoneNumber className="btn-outline" plainClassName="phone-text">Call {CLINIC.phone}</PhoneNumber></div>
          </div>
        </div>,
        ...DOCTOR_BIO.sections.flatMap(sectionPieces),
      ]} />
    </section>
  )
}
