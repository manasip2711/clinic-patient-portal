import { H1, LEAD, inputClass, digitsOnly, phoneOnly } from './ui';
import { Field, SelectField, DateField, CheckBox, YesNo } from './fields';
import { US_STATES, RELATIONSHIPS, INSURANCE_TYPES, SECONDARY_INSURANCE_TYPES, NO_INSURANCE, OTHER_INSURANCE } from '../../constants/signupOptions';
import { hasGroupNumber } from '../../utils/patientForm';
import { useInsurancePlans } from '../../utils/useApiData';

/* The company list comes from the InsurancePlans table (GET api/insurance-plans), the same list the public
   Insurance page shows. "None" is always first and "Other" always last. A company saved earlier that is
   no longer in the table stays in the list, so the patient's saved answer is never lost. */
const companyOptions = (plans, current) => {
  const names = plans.map((p) => p.name?.trim()).filter((n) => n && !n.startsWith('[') && n !== NO_INSURANCE && n !== OTHER_INSURANCE);
  if (current && current !== NO_INSURANCE && current !== OTHER_INSURANCE && !names.includes(current)) names.push(current);
  return [NO_INSURANCE, ...names, OTHER_INSURANCE];
};

/* STEP 2: insurance. Shown in up to four parts:
     'primary'            - the main insurance plan (+ "Do you have a secondary insurance?")
     'primaryGuarantor'   - the policy holder, only when the plan is NOT in the patient's own name
     'secondary'          - the second plan, only when the patient answered Yes
     'secondaryGuarantor' - its policy holder, only when NOT in the patient's own name
   Props:
     page, part ('Part 1 of 2. ' or '' when there is only one part), insurance { primary, secondary, hasSecondary }, errors,
     onChange(which, field, value)  which = 'primary' | 'secondary'
     onSameAddress(which, ticked)   copies the patient's address into the policy holder's address */
const StepInsurance = ({ page, part, insurance, errors, onChange, onSameAddress, onSecondaryAnswer }) => {
  const which = page.startsWith('secondary') ? 'secondary' : 'primary';
  const plan = insurance[which];
  const err = (field) => errors[`${which}.${field}`];
  const set = (field) => (value) => onChange(which, field, value);
  const setText = (field) => (e) => onChange(which, field, e.target.value);
  const title = which === 'primary' ? 'Your insurance' : 'Your secondary insurance';
  const { data: plans } = useInsurancePlans();

  /* ---------- the plan ---------- */
  if (page === 'primary' || page === 'secondary') {
    const none = plan.company === NO_INSURANCE;
    return (
      <>
        <div>
          <h1 className={H1}>{title}</h1>
          <p className={LEAD}>{part}Your insurance card has most of these details.</p>
        </div>

        <div className="-mx-1 grid min-h-0 flex-1 gap-x-6 gap-y-[2dvh] overflow-y-auto p-1 [align-content:safe_center] md:grid-cols-2 lg:grid-cols-3">
          {which === 'primary' ? (
            <SelectField label="Insurance company" options={companyOptions(plans, plan.company)}
              value={plan.company} error={err('company')} onChange={set('company')} />
          ) : (
            <Field label="Secondary insurance company" hint="(type the name)" error={err('company')}>
              <input className={inputClass(err('company'))} maxLength={100} autoComplete="off"
                value={plan.company} onChange={setText('company')} />
            </Field>
          )}

          <SelectField label="Relationship to insured" hint="(whose plan is it?)" options={RELATIONSHIPS} disabled={none}
            value={plan.relationship} error={err('relationship')} onChange={set('relationship')} />

          <SelectField label="Type of insurance" options={which === 'primary' ? INSURANCE_TYPES : SECONDARY_INSURANCE_TYPES} disabled={none}
            value={plan.insuranceType} error={err('insuranceType')} onChange={set('insuranceType')} />

          <Field label="Subscriber ID" hint="(member ID)" error={err('subscriberId')}>
            <input className={inputClass(err('subscriberId'), 'disabled:bg-surface')} disabled={none}
              value={plan.subscriberId} onChange={setText('subscriberId')} />
          </Field>

          {hasGroupNumber(plan.company) && (
            <Field label="Group number" hint="(if on your card)" error={err('groupNumber')}>
              <input className={inputClass(err('groupNumber'), 'disabled:bg-surface')} disabled={none}
                value={plan.groupNumber} onChange={setText('groupNumber')} />
            </Field>
          )}

          {which === 'primary' && !none && (
            <YesNo label="Do you have a secondary insurance?" value={insurance.hasSecondary} error={errors.hasSecondary}
              onChange={onSecondaryAnswer} />
          )}

          {none && (
            <p className="self-center rounded-2xl bg-surface-2 p-4 text-[clamp(16px,2.4dvh,20px)] font-semibold text-navy-800 md:col-span-2 lg:col-span-1">
              No insurance? That is fine. Press Continue.
            </p>
          )}
        </div>
      </>
    );
  }

  /* ---------- the policy holder (guarantor) ---------- */
  return (
    <>
      <div>
        <h1 className={H1}>Who holds this {which === 'primary' ? '' : 'secondary '}insurance?</h1>
        <p className={LEAD}>{part}The policy holder (guarantor) is the person whose name the plan is under.</p>
      </div>

      <div className="-mx-1 grid min-h-0 flex-1 gap-x-6 gap-y-[2dvh] overflow-y-auto p-1 [align-content:safe_center] md:grid-cols-2 lg:grid-cols-3">
        <Field label="Policy holder’s first name" error={err('guarantorFirstName')}>
          <input className={inputClass(err('guarantorFirstName'))} value={plan.guarantorFirstName} onChange={setText('guarantorFirstName')} />
        </Field>

        <Field label="Policy holder’s last name" error={err('guarantorLastName')}>
          <input className={inputClass(err('guarantorLastName'))} value={plan.guarantorLastName} onChange={setText('guarantorLastName')} />
        </Field>

        <DateField label="Policy holder’s date of birth" error={err('guarantorDob')}
          value={{ month: plan.guarantorDobMonth, day: plan.guarantorDobDay, year: plan.guarantorDobYear }}
          onChange={(p, value) => onChange(which, `guarantorDob${p[0].toUpperCase()}${p.slice(1)}`, value)} />

        <Field label="Policy holder’s phone" hint="(optional)" error={err('guarantorPhone')}>
          <input className={inputClass(err('guarantorPhone'))} type="tel" inputMode="tel" value={plan.guarantorPhone} onChange={(e) => onChange(which, 'guarantorPhone', phoneOnly(e.target.value))} />
        </Field>

        {/* Ticking this copies the patient's own address into the 3 boxes below */}
        <div className="flex items-end pb-3 md:col-span-1 lg:col-span-2">
          <CheckBox checked={plan.sameAddress} onChange={(ticked) => onSameAddress(which, ticked)}>The policy holder lives at my address</CheckBox>
        </div>

        <Field label="Street address" error={err('guarantorAddress')}>
          <input className={inputClass(err('guarantorAddress'))} value={plan.guarantorAddress} onChange={setText('guarantorAddress')} />
        </Field>

        <Field label="City" error={err('guarantorCity')}>
          <input className={inputClass(err('guarantorCity'))} value={plan.guarantorCity} onChange={setText('guarantorCity')} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <SelectField label="State" options={US_STATES} placeholder="State" value={plan.guarantorState} error={err('guarantorState')}
            onChange={set('guarantorState')} />
          <Field label="Zip" error={err('guarantorZip')}>
            <input className={inputClass(err('guarantorZip'), 'px-3')} inputMode="numeric"
              value={plan.guarantorZip} onChange={(e) => onChange(which, 'guarantorZip', digitsOnly(e.target.value, 5))} />
          </Field>
        </div>
      </div>
    </>
  );
};

export default StepInsurance;