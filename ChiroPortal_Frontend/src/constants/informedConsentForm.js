/* The informed consent and (below) the telehealth consent, shown in the sign-up "Consent forms" step. The wording is copied exactly from the doctor's form
   (spelling included, so check it with the doctor before changing anything).
   Same page format as consentForm.js:  { h: heading }, { p: paragraph }, { list: [...] }, and
   { info: true } shows "Patient name" and "Dated" like the top of the paper form.
   Change "version" whenever the wording changes. */
export const INFORMED_CONSENT_FORM = {
  name: 'Informed consent',
  title: 'Informed Consent, HIPAA and Authorization and Release',
  version: '2026-11-v4',   // v3 had the telehealth pages at the end; v4: telehealth is its own form (TELEHEALTH_CONSENT_FORM)
  requireAllPages: true,
  pages: [
    {
      kind: 'text',
      blocks: [
        { info: true },
        { p: 'To the patient: Please read this entire document prior to signing it. It is important that you understand the information contained in this document. Please ask questions before you sign if there is anything that is unclear.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The nature of the chiropractic adjustment.' },
        { p: 'The primary treatment I use as a Doctor of Chiropractic is spinal manipulative therapy. I will use that procedure to treat you. I may use my hands or a mechanical instrument upon your body in such a way as to move your joints. That may cause an audible “pop” or “click”, much as you have experienced when you “crack” your knuckles. You may feel a sense of movement.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'What are rehabilitation and fitness examinations.' },
        { p: 'Rehabilitation and fitness examinations comprise four different areas of assessment 1) Cardiovascular Fitness 2) Body Composition 3) Flexibility 4) Muscle Strength and Endurance. Each provides a general indication of the level of fitness and individual currently enjoys. Fitness and rehabilitation examinations are performed for the following reasons:' },
        {
          list: [
            'To determine a baseline of individual fitness which can be used for future comparison for the purpose of monitoring improvements in health and fitness status.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'What are rehabilitation and fitness examinations. (continued)' },
        {
          list: [
            'To identify specific area of fitness which need improvement.',
            'To prescribe and implement nutrition and exercise protocols necessary to accomplish a desired health and fitness outcome.',
            'To inform and educate individuals on the benefits of long-term fitness programs. An informed individual is an empowered individual. Knowledge and understanding pave the way for improved individual health and fitness.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'INFORMED CONSENT FOR FITNESS TESTS' },
        { h: '1. EXPLANATION OF THE TESTING PROCEDURES' },
        { p: 'Body composition, percentage of body fat, will be determined through use of skin folds. Muscular strength and endurance will be determined through use of the bent-knee sit-up. A sit-and-reach test will be used to determine flexibility of the hip, back and legs. We may stop the test at any time because of signs of fatigue or you may stop when you wish to because of personal feelings of fatigue or discomfort. We do not wish you to exercise at a level, which is abnormally uncomfortable for you.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '2. RISKS AND DISCOMFORTS' },
        { p: 'There exists the possibility of certain changes occurring during the test. They include abnormal pressure, fainting, disorders of the heartbeat, and a very rare instance of heart attack. Every effort will be made to minimize them by the preliminary examination and by observations during testing.' },
        { h: '3. BENEFITS TO BE EXPECTED' },
        { p: 'The results obtained from the exercise tests may assist in evaluating the types of activities you might engage in with no or low hazards and maximal effectiveness.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '4. INQUIRIES' },
        { p: 'Any questions about the procedures used in any of the fitness tests are welcome. If you have any doubts or questions, please ask us for further explanations.' },
        { h: '5. FREEDOM OF CONSENT AND WAIVER' },
        { p: 'Permission for you to perform these tests is voluntary. You are free to deny consent if you so desire.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'Analysis / Examination / Treatment' },
        { p: 'As a part of the analysis, examination and treatment you are consenting to the following procedures:' },
        {
          columns: true,   // shown in 3 columns, like the paper form
          list: [
            'Spinal Manipulative Therapy',
            'Range of Motion and felxibility testing',
            'Muscle strength and endurance testing',
            'Ultrasound therapy',
            'Radiographic therapy',
            'Palpation',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'Analysis / Examination / Treatment (continued)' },
        {
          columns: true,
          list: [
            'Orthopedic testing',
            'Postural Analysis',
            'Hot/Cold therapy',
            'Vital signs',
            'Basic Nuerological testing',
            'Electrical Muscle Stimulation',
            'Therapuetic Excercise',
            'Cardiovascular Excercise',
            'Percent fat assesment using skin fold calipers',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The material risk inherent in chiropractic adjustment.' },
        { p: 'As with any healthcare procedure there are certain complications which may arise during chiropractic manipulation and therapy. These complications include but are not limited to fractures, disc injuries, dislocations, muscle strain, cervical myelopathy, costovertebral strings and separations and burns. Some types of manipulation of the neck have been associated with injuries to arteries in the neck leading to or contributing to serious complications including stroke.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The material risk inherent in chiropractic adjustment. (continued)' },
        { p: 'Some patients will feel some stiffness and soreness following the first few days of treatment. I will make every reasonable effort during the examination to screen for contraindications to care; however, if you have a condition that would otherwise not come to my attention, it is your responsibility to inform me.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The probability of those risks occuring.' },
        { p: 'Fractures are rare occurrences and generally result from some underlying weakness of the bone which I check for during the taking of your history and during examination and X-ray. Stroke has been the subject of tremendous disagreement. The incidences of stroke are exceedingly rare and are estimated to occur between one in one million and one in five million cervical adjustments. The other complications are also generally described as rare.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The risks and discomfort inherent in rehab and fitness exams.' },
        { p: 'There exists the possibility of certain changes occurring during the test. They include abnormal pressure, fainting, disorders of the heartbeat, and a very rare instance of heart attack. Every effort will be made to minimize them by the preliminary examination and by observation during testing.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The availability and nature of other treatment options.' },
        { p: 'Other tretament options for your condition may include:' },
        {
          list: [
            'Self-administered, over-the-counter analgescis and rest.',
            'Medical care and prescription drugs as anti-inflammatory, muscle relaxants and pain killers.',
            'Hospitalization',
            'Surgery',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The availability and nature of other treatment options. (continued)' },
        { p: 'If you chose to use one of the above noted “other treatment” options, you should be aware that there are risks and benefits of such options and you may wish to discuss these with your primary medical physician.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'The risks and dangers attendant to remaining untreated.' },
        { p: 'Remaining untreated may allow the formation of adhesions and reduce mobility which may set up a pain reaction further reducing mobility. Over time, this process may complicate treatment making it more difficult and less effective the longer it is postponed.' },
      ],
    },
        {
      kind: 'text',
      blocks: [
        { p: 'I hereby authorize Demo Chiropractic Clinic and its employees to release any and all clinical and financial information to insurance carriers and representatives concerning my illness and treatments and to other providers or my attorney if so requested by them. I hereby assign to Demo Chiropractic all payments for health care services rendered to myself or my dependents.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { p: 'I understand that I am responsible for any amount not converted by insurance. I further authorize Demo Chiropractic and its employees to perform examination,diagnostic, and treatment procedures on me, or my dependents. I also certify that the information I have provided is true to the best of my knowledge.' },
        { h: 'DO NOT SIGN UNTIL YOU HAVE READ AND UNDERSTAND THE ABOVE .' },
      ],
    },
  ],
};

/* The telehealth consent: its own form since 2026-11 (same wording as the earlier fitness portal; Dr. Demo to confirm).
   Signed together with the HIPAA and informed consent (one signature covers all three). */
export const TELEHEALTH_CONSENT_FORM = {
  name: 'Telehealth consent',
  title: 'Telehealth Consent',
  version: '2026-11-v1',
  requireAllPages: true,
  pages: [
    {
      kind: 'text',
      blocks: [
        { h: 'TELEHEALTH CONSENT' },
        { p: 'To better serve the needs of patients, our services may be available by telehealth (two-way interactive video communication and electronic transmission). This consent explains telehealth care. If you have any questions, please ask your provider. I understand that I may be evaluated and treated via telehealth and agree to the following:' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '1. Telehealth Services' },
        { p: 'Telehealth involves transmission of video or digital photographs of me, and/or details of my health (“Transmitted Data”). All Transmitted Data is sent via electronic means to my provider(s) to facilitate health care services. I understand that:' },
        {
          list: [
            'Telehealth is different from traditional care in that the patient and provider do not meet physically in-person.',
            'Patients will be informed of any additional personnel that are to be present, seen or unseen, during the encounter. Patients must inform their Provider of any person other than the patient who is present. Patients have the right to exclude anyone from either location.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '1. Telehealth Services (continued)' },
        {
          list: [
            'Patients have the right to refuse or stop participation in telehealth services at any time and request an in-person appointment, however, equivalent in-person services might not be available at the same location or time as telehealth services.',
            'Patients have the right to follow-up with their provider as necessary with questions or concerns.',
            'Benefits of telehealth include that the patients and providers can continue health care services when an in-person appointment is not possible or is inconvenient. The provider can also visualize some of the client’s environment. Telehealth may also minimize exposure to illness.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'Risks Involved' },
        { p: 'There are risks involved in telehealth including, without limit, losing the ability to:' },
        {
          list: [
            'perform aspects of a physical examination (for example listening to the patient’s heart and lungs or verifying vital signs);',
            'read physical or vocal cues/tones, and facial expressions;',
            'provide immediate emergency physical services/care.',
          ],
        },
        { p: 'Additionally, technical issues may disrupt the visit. There are also risks to preserving confidentiality including the risk that communications may be overheard; and that communications may be accessed by unknown third-parties.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '2. Confidentiality' },
        {
          list: [
            'All confidentiality protections required by law or regulation will apply to my care.',
            'Although confidentiality extends to communications by text, email, telephone, videoconference and other electronic means, providers cannot guarantee that those communications will be kept confidential and/or that a third-party may not gain access to such communications.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '2. Confidentiality (continued)' },
        {
          list: [
            'To help maintain confidentiality when engaging in electronic health services, it is important that all sessions be conducted in a confidential place. Clients agree to participate in telehealth only while in a room or area where other people are not present and cannot overhear the conversation. Do not have sessions in public places.',
            'Sessions may not be recorded and patients must seek written permission before recording any portion of the session and/or posting any portion of sessions.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: '3. Emergencies' },
        {
          list: [
            'Telehealth is not appropriate if a patient is experiencing an emergent health care situation.',
            'If an emergency occurs or a client is in a state of crisis, call 911.',
            'If an emergency occurs during a telehealth encounter, call 911 and stay on the video connection (if possible) until help arrives.',
          ],
        },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { p: 'I have read and agree to the terms in the Telehealth Consent. I understand that telehealth is not a substitute for in person health care services. I understand that telehealth is not appropriate if I am experiencing a crisis or having suicidal or homicidal thoughts. In case of emergency situations, I will contact 911.' },
      ],
    },
  ],
};