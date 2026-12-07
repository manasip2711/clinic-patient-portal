import catalog from '../../data/portalCatalog.json'
import { inventoryKinds } from '../../constants/patientReportGroups'

function formsFor(kinds) {
  return kinds.map(kind => {
    const definition = catalog.forms.find(form => form.kind === kind)
    const groups = []
    for (const section of definition.sections) {
      if (groups.at(-1)?.title === section.title) groups.at(-1).fields.push(...section.fields)
      else groups.push({ title: section.title, fields: [...section.fields] })
    }
    return { ...definition, groups }
  })
}

export const visitFormGroups = {
  questionnaires: {
    title: 'Visit questionnaires', chooseLabel: 'Choose a questionnaire', listLabel: 'Questionnaire list',
    forms: formsFor(['pain', 'acn', 'neck', 'arm-hand', 'back', 'legs-feet', 'headaches', 'adl', 'exam-scope']),
  },
  rehab: {
    title: 'Rehab / fitness tests', chooseLabel: 'Choose a form', listLabel: 'Form list',
    forms: formsFor(['measurements', 'wellness-plan']),
  },
  lifestyle: {
    title: 'Lifestyle inventories', chooseLabel: 'Choose an inventory', listLabel: 'Inventory list',
    forms: formsFor(inventoryKinds),
  },
}
