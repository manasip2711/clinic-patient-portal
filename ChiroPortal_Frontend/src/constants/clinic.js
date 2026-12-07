// Clinic-wide facts used across the site. Change them here once.
export const CLINIC = {
  name: 'Demo Chiropractic Clinic',
  shortName: 'Demo Chiropractic Clinic',
  footerName: 'Demo Chiropractic Clinic',
  phone: '555-010-0100',
  phoneHref: 'tel:5550100100',
  fax: '555-010-0101',
  email: 'info@example.com',
  street: '123 Main Street',
  city: 'Springfield, TX 75000',
  // Online booking in Acuity Scheduling: put the clinic's Acuity scheduling link here.
  // Empty = the "Book" buttons use our own built-in booking page.
  acuityBookingUrl: '',
  // Online bill payment (for example Square payment links), one link per office or plan.
  // The patient types the amount on the payment page. Shown on the "Payment" page in the left menu.
  paymentLinks: [
    { id: 'main', office: 'Main office', place: 'Springfield, Texas', url: 'https://example.com/pay/main' },
    { id: 'autopay', office: 'Auto Pay', place: 'Monthly payment plan', url: 'https://example.com/pay/autopay' },
  ],
};

// Roles table in the database: Id 1 = ADMIN, Id 2 = STAFF
export const ROLES = {
  ADMIN: 'ADMIN',
  STAFF: 'STAFF',
};
