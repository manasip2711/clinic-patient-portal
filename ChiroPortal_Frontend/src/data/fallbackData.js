// Sample data shown only when the API isn't running, so the pages still render.
export const fallbackServices = [
  { id: 1, title: 'Spinal adjustments', category: 'pain', summary: 'Hands-on adjustments that restore joint motion and ease pressure.', description: 'Precise, controlled adjustments to the spine and joints that restore normal motion and reduce irritation.' },
  { id: 2, title: 'Back & neck pain care', category: 'pain', summary: 'Relief for acute and long-term back and neck pain.', description: 'A combined plan of adjustments, soft-tissue work and simple exercises to calm pain and keep it from coming back.' },
  { id: 3, title: 'Sports injury care', category: 'sports', summary: 'Care for strains, sprains and overuse injuries.', description: 'Assessment and treatment for active people, with a clear plan for getting back to training safely.' },
  { id: 4, title: 'Exercise rehabilitation', category: 'sports', summary: 'Strength and mobility programs from an exercise physiologist.', description: 'Guided programs that rebuild strength, mobility and confidence.' },
  { id: 5, title: 'Posture correction', category: 'wellness', summary: 'Relief for desk-job strain and everyday imbalances.', description: 'We assess how you sit, stand and move, then use adjustments and habit changes to correct strain.' },
]

export const fallbackHours = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day, i) => ({
  day,
  open: i < 5 ? '09:00' : null,
  close: i < 5 ? '17:00' : null,
}))

// The insurance list lives in the database (InsurancePlans table). Nothing is shown until it loads.
export const fallbackPlans = []
