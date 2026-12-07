// Shares the open chart's status with the left menu, which is drawn by the page layout, not by the chart.
// The chart writes here; the menu reads here.
let current = null
const listeners = new Set()

export function setChartMenu(next) {
  current = next
  listeners.forEach(listener => listener())
}
export function subscribeChartMenu(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const getChartMenu = () => current
