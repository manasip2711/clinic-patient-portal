// Shared class names for the patient dashboard pages (they match the sign-up look).
export const CARD =
  'flex min-h-0 flex-1 flex-col gap-[1.5dvh] overflow-y-auto rounded-3xl bg-white px-5 py-[2.2dvh] ' +
  'shadow-[0_4px_24px_rgba(15,39,71,0.06)] md:px-8 lg:overflow-hidden';
export const FOOTER = 'flex shrink-0 flex-wrap items-center gap-3';
export const NOTE = 'text-[clamp(14px,2.1dvh,18px)] font-semibold text-text-2';
export const SUCCESS = 'rounded-xl bg-[#E3F3E9] px-4 py-2 text-[clamp(15px,2.2dvh,19px)] font-bold text-[#14532D]';
export const STATUS = 'p-6 text-[clamp(17px,2.6dvh,22px)] font-semibold text-navy-800';

// An appointment's date "2026-10-19" -> "Monday, October 19" (or short: "Mon, Oct 19")
export const formatVisitDate = (date, short = false) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-US', short
    ? { weekday: 'short', month: 'short', day: 'numeric' }
    : { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

// "Oct 14, 2026, 3:05 PM" in the clinic's time zone
export const formatDateTime = (utc) =>
  new Date(utc.endsWith('Z') ? utc : `${utc}Z`).toLocaleString('en-US', {
    timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const billAmount = bill => usd.format(bill.amountCents / 100)
export const billStatus = bill => bill.paidAtUtc ? (bill.squareEnvironment === 'sandbox' ? 'Test payment received' : 'Payment received') :
  bill.amountCents === 0 ? 'No payment due' : !bill.signedAtUtc ? 'Review and sign' : bill.checkoutStarted ? 'Check payment status' : 'Ready to pay'
