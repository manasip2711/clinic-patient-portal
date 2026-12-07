/* The two questionnaires on the patient dashboard. Row names are copied exactly from the doctor's old site.
   To add or remove a row, edit the list. Every "key" must stay the same once patients have answered,
   because saved answers are stored under these keys. */

export const HEALTH_QUESTIONNAIRE = {
  kind: 'health',
  title: 'Health Questionnaire',
  intro: 'Select any past or current problems and the treatment you would like. If you have no health issues, leave the boxes unchecked and press Save to complete this questionnaire.',
  columns: [
    { key: 'past', label: 'Past' },
    { key: 'current', label: 'Current' },
    { key: 'desireTreatment', label: 'Desire Treatment' },
  ],
  // Body areas: the list the clinic team updated on 11-16-2026 (labels are just the location, no "Pain"),
  // in body order from head to toe.
  // Old keys "armsHands" and "legsFeet" were replaced by upper arm / lower arm and upper leg / lower leg / ankle / foot / toes.
  // The same list is in the backend: ChiroPortal_Backend/Config/patientQuestionnaires.json (keep them the same).
  rows: [
    { key: 'headache', label: 'Headaches' },
    { key: 'tmj', label: 'TMJ' },
    { key: 'neckPain', label: 'Neck' },
    { key: 'shoulderPain', label: 'Shoulder' },
    { key: 'shoulderBladePain', label: 'Shoulder blade' },
    { key: 'upperArm', label: 'Upper arm' },
    { key: 'elbow', label: 'Elbow' },
    { key: 'lowerArm', label: 'Lower arm' },
    { key: 'wrist', label: 'Wrist' },
    { key: 'hand', label: 'Hand' },
    { key: 'fingers', label: 'Fingers' },
    { key: 'midBackPain', label: 'Mid back' },
    { key: 'lowBackPain', label: 'Low back' },
    { key: 'buttockPain', label: 'Buttock' },
    { key: 'hipPain', label: 'Hip' },
    { key: 'upperLeg', label: 'Upper leg' },
    { key: 'kneePain', label: 'Knee' },
    { key: 'lowerLeg', label: 'Lower leg' },
    { key: 'ankle', label: 'Ankle' },
    { key: 'foot', label: 'Foot' },
    { key: 'toes', label: 'Toes' },
  ],
};

/* The Health Inventory (new format, same as the earlier fitness employee portal):
   left and right pain 0-10 and "Request treatment" for each body area.
   The body areas are the clinic's list above. Keep each "key" the same once patients have answered. */
export const HEALTH_INVENTORY = {
  kind: 'health',
  title: 'Health Inventory',
  intro: 'For each area, choose your pain from 0 (no pain) to 10 (worst pain) on the left and right side. Tick “Request treatment” for any area you want treated.',
  regions: HEALTH_QUESTIONNAIRE.rows,
};

/* OPQRST (Onset, Provocation/Palliation, Quality, Region/Radiation, Severity, Timing), asked after the pain table
   for every area the patient ticked "Request treatment". Severity is not asked: it is the 0-10 from the pain table.
   NECK and LOW BACK are asked first. Their "Where does it spread?" list covers other areas: an area the pain spreads
   into does not get its own questions (Dr. Demo's rule). Each place -> the pain-table area it covers (null = none). */
export const OPQRST = {
  firstAreas: ['neckPain', 'lowBackPain'],
  spreadPlaces: {
    neckPain: [
      ['Shoulder', 'shoulderPain'], ['Shoulder blade', 'shoulderBladePain'], ['Upper arm', 'upperArm'], ['Elbow', 'elbow'],
      ['Lower arm', 'lowerArm'], ['Wrist', 'wrist'], ['Hand', 'hand'], ['Thumb', 'fingers'], ['Index finger', 'fingers'],
      ['Middle finger', 'fingers'], ['Ring finger', 'fingers'], ['Little finger', 'fingers'], ['Other', null],
    ],
    lowBackPain: [
      ['Pelvis', null], ['Buttock', 'buttockPain'], ['Hip', 'hipPain'], ['Upper leg', 'upperLeg'], ['Knee', 'kneePain'], ['Lower leg', 'lowerLeg'],
      ['Ankle', 'ankle'], ['Foot', 'foot'], ['Big toe', 'toes'], ['2nd toe', 'toes'], ['3rd toe', 'toes'], ['4th toe', 'toes'], ['5th toe', 'toes'], ['Other', null],
    ],
  },
  // "Other": choosing it opens a text box for the patient's own words (e.g. an exact date)
  when: ['Less than a week', '1–4 weeks', '1–6 months', 'Longer than 6 months', 'Other'],
  how: ['Injury or fall', 'Lifting', 'Slowly over time', 'Not sure', 'Other'],
  worse: ['Sitting', 'Standing', 'Walking', 'Bending', 'Lifting', 'Lying down', 'Turning my head', 'Stairs', 'Other'],
  better: ['Rest', 'Heat', 'Ice', 'Medicine', 'Moving around', 'Other'],
  feels: ['Ache', 'Sharp', 'Burning', 'Stiff', 'Numb', 'Tingling', 'Other'],
  timing: ['All the time', 'Comes and goes', 'Other'],
  yesNo: ['No', 'Yes'],
};

export const FITNESS_QUESTIONNAIRE = {
  kind: 'fitness',
  title: 'Fitness Questionnaire',
  intro: 'For each lifestyle habit, choose the problem status and tick the box if you would like a behavior change program. Then press Save.',
  statuses: ['No Problem', 'Have Problem'],
  rows: [
    { key: 'nutrition', label: 'Nutrition/Eating' },
    { key: 'exercise', label: 'Excercise/Fitness' },
    { key: 'weight', label: 'Weight Management' },
    { key: 'flexibility', label: 'Muscle Flexibility/Strength' },
    { key: 'stress', label: 'Stress Management' },
    { key: 'diabetes', label: 'Diabetes' },
    { key: 'sleep', label: 'Sleeping Disturbance' },
    { key: 'addictive', label: 'Addictive Behavior', withText: true },   // has a box to say which (for example "Smoking")
    { key: 'cardio', label: 'Cardiovascular(heart)' },
    { key: 'cancer', label: 'Cancer' },
    { key: 'lab', label: 'Lab Assessment Values' },
  ],
};
