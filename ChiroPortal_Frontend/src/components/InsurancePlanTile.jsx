import { useState } from 'react'

/* One insurance company: its logo, or its name when there is no logo file.
   Logos are optional image files in public/insurance-logos/, named after the company's display name:
   lowercase, every space or symbol becomes "-", .png. Example: "BCBS of Texas" -> bcbs-of-texas.png
   (see public/insurance-logos/README.txt).
   withName: also print the name small under the logo (when plans share a logo).
   loading: 'eager' for the moving insurance train, so missing logos switch to names before they scroll into view. */
// The site can live in a sub-folder (staging: /ClinicPortalWeb/), so the folder comes from Vite's base (BASE_URL ends with /).
const LOGO_FOLDER = import.meta.env.BASE_URL + 'insurance-logos/'
const logoFileName = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png'

export default function InsurancePlanTile({ name, logo, withName = false, className = 'insurance-plan-tile', loading = 'lazy' }) {
  const [noLogo, setNoLogo] = useState(false)
  const showLogo = !noLogo
  return <li className={showLogo ? `${className} has-logo` : className}>
    {showLogo && <img src={LOGO_FOLDER + (logo ?? logoFileName(name))} alt={withName ? '' : name} loading={loading} onError={() => setNoLogo(true)} />}
    {(!showLogo || withName) && <span className="insurance-plan-name">{name}</span>}
  </li>
}
