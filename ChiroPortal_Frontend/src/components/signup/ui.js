// Shared class names for the patient sign-up steps.
// Sizes use the screen height (dvh) so every step fits on one screen without scrolling.
export const BTN =
  'inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-7 font-bold transition-colors ' +
  'h-[clamp(52px,7.4dvh,64px)] text-[clamp(18px,2.7dvh,23px)] disabled:cursor-not-allowed disabled:opacity-50';
export const BTN_RED = `${BTN} bg-brand text-white hover:bg-brand-dark`;
export const BTN_NAVY = `${BTN} bg-navy-800 text-white hover:bg-navy-700`;
export const BTN_GHOST = `${BTN} bg-white text-navy-800 shadow-[inset_0_0_0_2px_#0F2747] hover:bg-surface`;

export const LABEL = 'flex flex-col gap-[0.8dvh] text-[clamp(16px,2.4dvh,20px)] font-bold text-navy-800';
export const INPUT =
  'w-full rounded-[14px] border-2 border-[#7C8696] bg-white px-4 font-medium text-ink ' +
  'h-[clamp(50px,7.8dvh,62px)] text-[clamp(18px,2.7dvh,23px)] ' +
  'focus:border-navy-800 focus:outline-none focus:ring-4 focus:ring-navy-800/15';
export const INPUT_ERROR = 'border-brand';
export const ERROR_TEXT = 'text-[clamp(14px,2dvh,17px)] font-semibold text-brand-dark';

export const H1 = 'text-[clamp(24px,4dvh,36px)] font-bold leading-tight text-navy-800';
export const LEAD = 'text-[clamp(16px,2.4dvh,20px)] leading-snug text-text-2';


// Class names for an input box, with a red border when it has an error
export const inputClass = (error, extra = '') => `${INPUT} ${error ? INPUT_ERROR : ''} ${extra}`;

// Keeps only digits, at most "max" of them (for zip, day, year)
export const digitsOnly = (value, max) => value.replace(/\D/g, '').slice(0, max);
// Phone boxes: only numbers and dashes, removed as they are typed (e.g. 281-555-0100). Max 14 characters.
export const phoneOnly = (value) => value.replace(/[^\d-]/g, '').slice(0, 14);
