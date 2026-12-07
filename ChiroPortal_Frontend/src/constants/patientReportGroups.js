import { Activity, ClipboardCheck, Heart } from 'lucide-react'

export const GROUPS = [
  { id: 'questionnaires', title: 'Health and Fitness Questionnaire', icon: ClipboardCheck, reports: [['health', 'Health Questionnaire'], ['fitness', 'Fitness Questionnaire']] },
  { id: 'clinical', title: 'Clinical Reports', icon: Activity, reports: [['report-of-findings', 'Report of Findings'], ['records-release', 'Medical records release'], ['visit-treatment-plan', 'Visit treatment plan'], ['rehab', 'Rehab Report'], ['fitness-report', 'Fitness Report'], ['aggregate-rehab', 'Aggregate Rehab'], ['aggregate-fitness', 'Aggregate Fitness'], ['wellness-plan', 'Personal Wellness Plan']] },
  { id: 'lifestyle', title: 'Lifestyle Inventories', icon: Heart, reports: [['digestion', 'Digestion'], ['nutrition', 'Nutrition'], ['exercise', 'Exercise'], ['sleep', 'Sleep'], ['stress', 'Stress']] },
]

export const inventoryKinds = GROUPS.find(group => group.id === 'lifestyle').reports.map(([kind]) => kind)
