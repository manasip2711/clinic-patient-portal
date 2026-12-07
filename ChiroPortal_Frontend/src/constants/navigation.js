import { CLINIC } from './clinic'

// Query parameters select internal sections; no separate public pages.
export function viewHref(view, extra = {}) {
  if (view === 'home' && Object.keys(extra).length === 0) return '/'
  return '/?' + new URLSearchParams({ view, ...extra }).toString()
}
// "Location" opens the home page's Clinic section (map, address, Get Directions)
export const LOCATION_HREF = viewHref('home', { panel: 'clinic' })
// "New Patients" opens sign-up (it replaced the "Sign up" link in the header). Hidden once someone is signed in.
export const NEW_PATIENTS_HREF = '/sign-up'
// "Schedule Appointment" (it replaced the "Book an appointment" button in the header) opens Acuity Scheduling
// directly, in a new tab, so the website stays open behind it. If the Acuity link in clinic.js is empty, it opens our own booking page.
export const SCHEDULE_HREF = CLINIC.acuityBookingUrl || viewHref('sign-in', { next: 'book' })
export const PUBLIC_NAV = [
  // Same order as the old the old clinic website menu (Contact Us added at the end; Login is "Sign in" at the top of the page)
  ['home', 'Home'], ['new-patients', 'New Patients'], ['schedule', 'Schedule Appointment'], ['payment', 'Payment'],
  ['hours', 'Hours'], ['location', 'Location'], ['insurance', 'Insurance'], ['mission', 'Mission'],
  ['equipment', 'Equipment'], ['about', 'About Doctor'], ['contact-us', 'Contact Us'],
  // ['services', 'Services'],  hidden from the menu for now (the page still works at /?view=services). Remove the // to show it again.
].map(([view, label]) => ({ view, label, external: view === 'schedule' && Boolean(CLINIC.acuityBookingUrl), to: view === 'location' ? LOCATION_HREF : view === 'new-patients' ? NEW_PATIENTS_HREF : view === 'schedule' ? SCHEDULE_HREF : viewHref(view) }))
export const LEGACY_VIEWS = {
  '/services': 'services', '/insurance': 'insurance', '/about': 'about',
  '/about-doctor': 'about', '/mission': 'mission', '/equipment': 'equipment',
  '/hours': 'hours', '/location': 'location', '/contact-us': 'contact-us',
  '/privacy': 'privacy', '/accessibility': 'accessibility', '/book': 'book',
  '/login': 'sign-in', '/admin/login': 'sign-in', '/admin': 'appointments',
  '/admin/appointments': 'appointments',
}
