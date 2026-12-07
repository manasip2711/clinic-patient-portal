/* "Payment" tab on the Insurance page: the intro text and the payment methods the clinic accepts.
   To add, remove or reorder a method, edit only this list. `note` is an optional small line under the name.
   logo: a file in public/payment-logos/ shown in place of the plain icon (see the README there). */
export const PAYMENT_INTRO = [
  'Our payment policy supports autopayment based upon current payment options.',
];

export const PAYMENT_METHODS = [
  { name: 'Google Pay', icon: 'phone', logo: 'google-pay.svg' },
  { name: 'Apple Pay', icon: 'phone', logo: 'apple-pay.svg' },
  { name: 'Plaid', note: 'Bank account linking', icon: 'bank' },
  { name: 'Venmo', icon: 'send', logo: 'venmo.svg' },
  { name: 'Zelle', icon: 'transfer', logo: 'zelle.svg' },
  { name: 'HSA and HRA accounts', note: 'Eligible expenses', icon: 'card' },
  { name: 'Bitcoin', note: 'Digital currency', icon: 'bitcoin', logo: 'bitcoin.svg' },
  { name: 'Cash', note: 'US dollars only', icon: 'cash' },
];
