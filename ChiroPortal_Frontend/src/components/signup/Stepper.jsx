import { Check } from 'lucide-react';

/*
  Progress bar for the sign-up steps: numbered circles on a thin line, labels centered below.
  Only the CURRENT step is highlighted. Finished and upcoming steps are faded.

  Props:
    steps   - array of step names, e.g. ['Personal info', 'ID & insurance', 'HIPAA consent']
    current - number of the current step (1-based)
*/
const Stepper = ({ steps, current }) => {
  const last = steps.length - 1;
  const progress = last === 0 ? 0 : ((current - 1) / last) * 100;
  const edge = 100 / (steps.length * 2); // the line starts and ends at the centre of the outer circles

  return (
    <ol
      aria-label="Sign-up progress"
      className="relative grid shrink-0 pt-1 [--c:clamp(42px,7dvh,58px)]"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      {/* the thin connecting line */}
      <div aria-hidden className="absolute top-[calc(0.25rem+var(--c)/2-1px)] h-0.5 bg-[#C9D1DD]" style={{ left: `${edge}%`, right: `${edge}%` }}>
        <div className="h-0.5 bg-navy-800/40" style={{ width: `${progress}%` }} />
      </div>

      {steps.map((name, i) => {
        const number = i + 1;
        const isCurrent = number === current;
        const isDone = number < current;

        const circle = isCurrent
          ? 'bg-navy-800 text-white shadow-[0_0_0_8px_#EEF1F6,0_0_0_11px_rgba(15,39,71,0.18)]'
          : isDone
            ? 'bg-white text-navy-800 shadow-[0_0_0_8px_#EEF1F6,inset_0_0_0_2px_#9AA5B5]'
            : 'bg-[#DDE3EC] text-muted shadow-[0_0_0_8px_#EEF1F6]';

        return (
          <li key={name} aria-current={isCurrent ? 'step' : undefined} className="relative flex flex-col items-center gap-[0.4dvh] text-center">
            <span className={`flex h-[var(--c)] w-[var(--c)] items-center justify-center rounded-full text-[clamp(18px,2.9dvh,24px)] font-bold ${circle}`}>
              {isDone ? <Check size={24} strokeWidth={3} aria-hidden /> : number}
            </span>
            <span className={`mt-[0.6dvh] text-[clamp(13px,1.9dvh,16px)] ${isCurrent ? 'font-bold text-brand' : 'font-semibold text-muted'}`}>
              Step {number}{isDone ? ' · Done' : ''}
            </span>
            <span className={`text-[clamp(15px,2.5dvh,21px)] leading-tight ${isCurrent ? 'font-bold text-navy-800' : 'font-semibold text-muted'}`}>
              {name}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export default Stepper;
