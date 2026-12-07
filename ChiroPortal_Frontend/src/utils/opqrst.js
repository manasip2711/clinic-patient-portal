/* OPQRST rules, shared by the patient's Health Inventory and the doctor's chart. */
import { HEALTH_INVENTORY, OPQRST } from '../constants/questionnaires';
import { isoDate } from './formatTime';

export const emptyOpqrst = () => ({
  when: '', how: '', worse: [], better: [], feels: [], timing: '', before: '', beforeWhen: '',
  startDate: '',   // REQUIRED: the closest date the pain started, 'yyyy-mm-dd' (small date picker under "When did it start?")
  spreads: '', spreadsTo: [], spreadsOther: '',
  // the patient's own words typed after the answers (e.g. an exact date)
  whenOther: '', howOther: '', worseOther: '', betterOther: '', feelsOther: '', timingOther: '',
});

/** What is wrong with the start date ('' = it is fine). Every chief complaint needs one; it cannot be in the future. */
export function startDateProblem(startDate) {
  if (!startDate) return 'Please choose a date';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || startDate < '1900-01-01') return 'Please check the date';
  if (startDate > isoDate(new Date())) return 'The date cannot be in the future';
  return '';
}

/** "About 3 weeks ago" for a chosen start date, so the patient can check it. */
export function startDateAgo(startDate) {
  if (startDateProblem(startDate)) return '';
  const days = Math.round((new Date(isoDate(new Date()) + 'T00:00:00') - new Date(startDate + 'T00:00:00')) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `About ${Math.round(days / 7)} weeks ago`;
  if (days < 730) return `About ${Math.round(days / 30.4)} months ago`;
  return `About ${Math.round(days / 365.25)} years ago`;
}

const asked = (inventory, key) => Boolean(inventory?.complaints?.[key]?.desireTreatment);

/** Requested areas covered by the neck / low back answers: { areaKey: 'neckPain' | 'lowBackPain' } */
export function coveredAreas(inventory) {
  const covered = {};
  for (const first of OPQRST.firstAreas) {
    const answers = inventory?.opqrst?.[first];
    if (!asked(inventory, first) || answers?.spreads !== 'Yes') continue;
    for (const [place, area] of OPQRST.spreadPlaces[first]) {
      if (area && area !== first && asked(inventory, area) && (answers.spreadsTo ?? []).includes(place) && !covered[area]) covered[area] = first;
    }
  }
  return covered;
}

/** The areas that get OPQRST questions, in order: neck, low back, then every other requested area not covered. */
export function opqrstAreas(inventory) {
  const covered = coveredAreas(inventory);
  const first = OPQRST.firstAreas.filter((key) => asked(inventory, key));
  const others = HEALTH_INVENTORY.regions.map((r) => r.key)
    .filter((key) => !OPQRST.firstAreas.includes(key) && asked(inventory, key) && !covered[key]);
  return [...first, ...others];
}

export const areaLabel = (key) => HEALTH_INVENTORY.regions.find((r) => r.key === key)?.label ?? key;
