import { Activity, Dumbbell, HeartPulse, Move, Zap } from 'lucide-react'

const BY_CATEGORY = { pain: HeartPulse, sports: Dumbbell, wellness: Move }

export default function ServiceIcon({ category, ...props }) {
  const Icon = BY_CATEGORY[category] ?? (category === 'therapy' ? Zap : Activity)
  return <Icon aria-hidden {...props} />
}
