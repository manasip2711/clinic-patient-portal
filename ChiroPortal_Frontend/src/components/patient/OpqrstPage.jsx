import { Check } from 'lucide-react';
import { OPQRST } from '../../constants/questionnaires';
import { INPUT } from '../signup/ui';
import { isoDate } from '../../utils/formatTime';
import { startDateProblem, startDateAgo } from '../../utils/opqrst';

/* One OPQRST page for one body area (part 1 or 2). Big tap-to-choose answers, no scrolling.
   Part 1: O (when / how it started, plus the REQUIRED start date) and P (what makes it worse / better).
   Part 2: Q (what it feels like), R (does it spread, and where), T (all the time? had it before?).
   value = { when, startDate ('yyyy-mm-dd'), how, worse[], better[], feels[], timing, before, beforeWhen, spreads, spreadsTo[], spreadsOther,
             whenOther, howOther, worseOther, betterOther, feelsOther, timingOther }  (the ...Other ones: the patient's own words) */

const QUESTION = 'text-[clamp(16px,2.4dvh,20px)] font-extrabold text-navy-800';

const Chip = ({ label, on, onClick }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    className={`flex min-h-[clamp(40px,5.8dvh,50px)] items-center gap-1.5 rounded-xl border-2 px-[clamp(12px,1.4vw,18px)] text-[clamp(15px,2.2dvh,18px)] font-bold
      ${on ? 'border-navy-800 bg-navy-800 text-white' : 'border-[#9AA5B5] bg-white text-navy-800 hover:bg-[#F6F8FB]'}`}>
    {on && <Check size={18} strokeWidth={3} aria-hidden />}{label}
  </button>
);

const OTHER_INPUT = `${INPUT} !h-[clamp(40px,5.8dvh,50px)] !w-auto min-w-0 flex-1 basis-[13rem] !px-3 !text-[clamp(15px,2.2dvh,18px)]`;

// One answer (radio-like) or many answers (tick all that fit).
// "other" = { value, onChange, placeholder }: when the patient chooses "Other", a text box opens after the answers
// for their own words (e.g. an exact date).
const Choices = ({ options, value, many = false, onChange, label, other }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-[clamp(6px,1dvh,10px)]">
    {options.map((option) => {
      const on = many ? value.includes(option) : value === option;
      const next = many ? (on ? value.filter((v) => v !== option) : [...value, option]) : (on ? '' : option);
      return <Chip key={option} label={option} on={on} onClick={() => onChange(next)} />;
    })}
    {other && (many ? value.includes('Other') : value === 'Other') && (
      <input autoFocus aria-label={`${label}: other`} value={other.value ?? ''} maxLength={200} placeholder={other.placeholder ?? 'Please tell us'}
        onChange={(e) => other.onChange(e.target.value)} className={OTHER_INPUT} />
    )}
  </div>
);

const Question = ({ text, hint, children }) => (
  <div className="flex flex-col gap-[clamp(6px,1dvh,10px)]">
    <h2 className={QUESTION}>{text}
      {hint && <span className="ml-2 text-[clamp(13px,1.9dvh,15px)] font-semibold text-text-2">{hint}</span>}</h2>
    {children}
  </div>
);

/* The small date picker under "When did it start?": the closest date the pain started. Required for every chief
   complaint (the page will not go on without it). showError: Next page was pressed without a good date. */
const StartDate = ({ areaKey, value, onChange, showError }) => {
  const problem = showError ? startDateProblem(value) : '';
  const ago = startDateAgo(value);
  const id = `start-date-${areaKey}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <label htmlFor={id} className="whitespace-nowrap text-[clamp(15px,2.2dvh,18px)] font-bold text-navy-800">
        Date it started <span className="text-[clamp(13px,1.9dvh,15px)] font-semibold text-brand">* required</span>
      </label>
      <input id={id} type="date" required value={value ?? ''} min="1900-01-01" max={isoDate(new Date())}
        aria-invalid={problem ? true : undefined} aria-describedby={`${id}-note`} onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} !h-[clamp(40px,5.8dvh,50px)] !w-[13rem] !px-3 !text-[clamp(15px,2.2dvh,18px)] ${problem ? '!border-brand !bg-[#FFF5F6]' : ''}`} />
      <span id={`${id}-note`} role={problem ? 'alert' : undefined}
        className={`text-[clamp(14px,2dvh,16px)] font-semibold ${problem ? 'text-brand-dark' : ago ? 'text-[#1F5F3F]' : 'text-text-2'}`}>
        {problem || ago || 'The closest date you remember'}
      </span>
    </div>
  );
};

const OpqrstPage = ({ areaKey, part, value, onChange, coveredNote, showDateError = false }) => {
  const set = (field) => (next) => onChange({ ...value, [field]: next });
  const other = (field, placeholder) => ({ value: value[field], onChange: set(field), placeholder });
  // Choosing an answer; un-choosing "Other" also empties its text box
  const pick = (field, otherField) => (next) => {
    const hasOther = Array.isArray(next) ? next.includes('Other') : next === 'Other';
    onChange({ ...value, [field]: next, ...(hasOther ? {} : { [otherField]: '' }) });
  };
  const places = OPQRST.spreadPlaces[areaKey];

  if (part === 1) {
    return (
      <div className="grid min-h-0 flex-1 gap-x-8 gap-y-[1.6dvh] lg:grid-cols-2">
        <div className="flex flex-col gap-[1.6dvh]">
          <Question text="When did it start?">
            <Choices label="When did it start" options={OPQRST.when} value={value.when} onChange={pick('when', 'whenOther')} other={other('whenOther', 'Exact date or when it started')} />
            <StartDate areaKey={areaKey} value={value.startDate} onChange={set('startDate')} showError={showDateError} />
          </Question>
          <Question text="How did it start?"><Choices label="How did it start" options={OPQRST.how} value={value.how} onChange={pick('how', 'howOther')} other={other('howOther')} /></Question>
        </div>
        <div className="flex flex-col gap-[1.6dvh]">
          <Question text="What makes it worse?" hint="(tap all that fit)"><Choices many label="What makes it worse" options={OPQRST.worse} value={value.worse} onChange={pick('worse', 'worseOther')} other={other('worseOther')} /></Question>
          <Question text="What makes it better?" hint="(tap all that fit)"><Choices many label="What makes it better" options={OPQRST.better} value={value.better} onChange={pick('better', 'betterOther')} other={other('betterOther')} /></Question>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-0 flex-1 gap-x-8 gap-y-[1.6dvh] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-[1.6dvh]">
        <Question text="What does it feel like?" hint="(tap all that fit)"><Choices many label="What does it feel like" options={OPQRST.feels} value={value.feels} onChange={pick('feels', 'feelsOther')} other={other('feelsOther')} /></Question>
        <Question text="Is it there all the time?"><Choices label="Is it there all the time" options={OPQRST.timing} value={value.timing} onChange={pick('timing', 'timingOther')} other={other('timingOther')} /></Question>
        <Question text="Have you had this pain before?">
          <div className="flex flex-wrap items-center gap-[clamp(6px,1dvh,10px)]">
            <Choices label="Had this pain before" options={OPQRST.yesNo} value={value.before} onChange={set('before')} />
            {value.before === 'Yes' && (
              <label className="flex flex-row items-center gap-2 text-[clamp(15px,2.2dvh,18px)] font-bold text-navy-800">When?
                <input value={value.beforeWhen} maxLength={100} onChange={(e) => set('beforeWhen')(e.target.value)} placeholder="e.g. 2 years ago"
                  className={`${INPUT} !h-[clamp(40px,5.8dvh,50px)] !w-[13rem] !text-[clamp(15px,2.2dvh,18px)]`} />
              </label>
            )}
          </div>
        </Question>
      </div>

      <div className="flex min-h-0 flex-col gap-[1.2dvh] rounded-2xl bg-[#F6F8FB] p-[clamp(12px,1.8dvh,18px)]">
        <Question text="Does the pain spread anywhere?">
          <Choices label="Does the pain spread" options={OPQRST.yesNo} value={value.spreads}
            onChange={(next) => onChange({ ...value, spreads: next, ...(next !== 'Yes' ? { spreadsTo: [], spreadsOther: '' } : {}) })} />
        </Question>
        {value.spreads === 'Yes' && (places ? (
          <>
            <p className="text-[clamp(15px,2.2dvh,18px)] font-bold text-navy-800">Where does it go? Tick every place.</p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-[clamp(5px,0.8dvh,8px)]">
              {places.map(([place]) => {
                const on = value.spreadsTo.includes(place);
                return (
                  <label key={place} className={`flex min-h-[clamp(38px,5.4dvh,46px)] cursor-pointer flex-row items-center gap-2 rounded-xl border-2 bg-white px-2.5 text-[clamp(14px,2dvh,17px)] font-bold text-navy-800 ${on ? 'border-navy-800' : 'border-[#DDE3EC]'}`}>
                    <input type="checkbox" checked={on} className="h-[22px] w-[22px] shrink-0 accent-[#0F2747]"
                      onChange={() => pick('spreadsTo', 'spreadsOther')(on ? value.spreadsTo.filter((p) => p !== place) : [...value.spreadsTo, place])} />
                    {place}
                  </label>
                );
              })}
            </div>
            {value.spreadsTo.includes('Other') && (
              <input autoFocus aria-label="Other places the pain goes" value={value.spreadsOther} maxLength={200} onChange={(e) => set('spreadsOther')(e.target.value)}
                placeholder="Where else does it go?" className={OTHER_INPUT} />
            )}
          </>
        ) : (
          <label className="flex flex-col gap-1.5 text-[clamp(15px,2.2dvh,18px)] font-bold text-navy-800">Where does it go?
            <input value={value.spreadsOther} maxLength={200} onChange={(e) => set('spreadsOther')(e.target.value)} placeholder="e.g. down the back of my leg"
              className={`${INPUT} !h-[clamp(42px,6dvh,52px)] !text-[clamp(15px,2.2dvh,18px)]`} />
          </label>
        ))}
        {coveredNote && <p className="mt-auto rounded-xl bg-[#E3EAF7] px-3.5 py-2 text-[clamp(14px,2dvh,16px)] font-semibold text-navy-800">{coveredNote}</p>}
      </div>
    </div>
  );
};

export default OpqrstPage;
