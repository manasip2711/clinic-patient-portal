// Short helpers to describe one form field. Used with <Fields> from ChartParts.jsx.
// type: text (default) | number | date | select | area | check | ro (read-only, shows field.value)
export const text = (k, label, hint = '', more = {}) => ({ k, label, hint, ...more })
export const number = (k, label, unit = '', more = {}) => ({ k, label, unit, type: 'number', ...more })
export const date = (k, label, more = {}) => ({ k, label, type: 'date', ...more })
export const select = (k, label, options, more = {}) => ({ k, label, options, type: 'select', ...more })
export const area = (k, label, hint = '', more = {}) => ({ k, label, hint, type: 'area', full: true, ...more })
export const check = (k, label, more = {}) => ({ k, label, type: 'check', ...more })
export const readOnly = (label, value, unit = '') => ({ k: 'ro:' + label, label, value, unit, type: 'ro' })
