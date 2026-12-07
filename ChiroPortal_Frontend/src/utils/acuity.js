import { CLINIC } from '../constants/clinic';

/* The Acuity booking page for a signed-in patient, with their name and email already filled in
   (Acuity reads firstName, lastName and email from the address).
   The email matters: it is how our server matches the Acuity booking to this patient.
   Returns null when no Acuity link is set in src/constants/clinic.js. */
export const acuityBookingUrl = (user) => {
  if (!CLINIC.acuityBookingUrl) return null;
  const url = new URL(CLINIC.acuityBookingUrl);
  if (user?.firstName) url.searchParams.set('firstName', user.firstName);
  if (user?.lastName) url.searchParams.set('lastName', user.lastName);
  if (user?.email) url.searchParams.set('email', user.email);
  return url.toString();
};
