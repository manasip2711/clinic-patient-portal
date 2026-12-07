import { MapPin, ArrowUpRight } from 'lucide-react'
import { CLINIC } from '../constants/clinic'

const ADDRESS = CLINIC.street + ', ' + CLINIC.city
// The view the doctor wants: the clinic's red pin together with a well-known landmark next to it.
// MAP_CENTER is a point between the two (latitude,longitude), so both fit even in the small home-page map;
// the pin still marks the clinic's address. MAP_ZOOM: bigger number = closer in (16 showed only the clinic's streets).
const MAP_CENTER = '30.2672,-97.7431'   // sample point (portfolio version): set to the clinic's area
// The home page's map box is small and nearly square (zoom 14); the Location page's map is wide and short (zoom 13).
const MAP_ZOOM = { home: 14, location: 13 }
const DIRECTIONS_URL = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ADDRESS)

// The map is a fixed picture (Dr. Demo's request): no dragging, zooming or full screen. The page's CSS turns off
// mouse/touch on the map (.clinic-map iframe { pointer-events: none }) and tabIndex -1 keeps the keyboard out of it.
// Visitors use "Get Directions" below the map to open Google Maps.
// showAddress = false: only "Get Directions" under the map (the Contact Us page already shows the address).
// zoom: use a different zoom for a map box of another shape (the Contact Us card is small and wide: 13).
export default function ClinicMap({ preview = false, showAddress = true, zoom }) {
  return (
    <div className={'clinic-map' + (preview ? ' clinic-map-preview' : '')}>
      <iframe title="Google Map showing Demo Chiropractic Clinic in Springfield, Texas"
        src={'https://www.google.com/maps?q=' + encodeURIComponent(ADDRESS) + '&ll=' + MAP_CENTER + '&z=' + (zoom ?? (preview ? MAP_ZOOM.home : MAP_ZOOM.location)) + '&output=embed'}
        loading="lazy" tabIndex={-1} referrerPolicy="no-referrer-when-downgrade" />
      <div className="map-caption">
        {showAddress && <div className="map-address"><MapPin size={18} aria-hidden="true" /><span>{preview && <span className="map-label">Our clinic</span>}{CLINIC.street}<br /><span className="map-city">{CLINIC.city}</span>{preview && <span className="map-fax">Fax: {CLINIC.fax}</span>}</span></div>}
        <a className="directions-link" href={DIRECTIONS_URL} target="_blank" rel="noreferrer">Get Directions<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
      </div>
    </div>
  )
}
