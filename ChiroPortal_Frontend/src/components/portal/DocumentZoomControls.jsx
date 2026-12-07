const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200, 300]

export default function DocumentZoomControls({ zoom, onChange }) {
  const level = ZOOM_LEVELS.indexOf(zoom)
  return <div className="dc-zoom-bar" role="group" aria-label="Document zoom">
    <button type="button" className="dc-btn is-icon" disabled={level <= 0} onClick={() => onChange(ZOOM_LEVELS[level - 1])} aria-label="Zoom out">−</button>
    <span aria-live="polite">{zoom === 100 ? 'Fit · 100%' : zoom + '%'}</span>
    <button type="button" className="dc-btn is-icon" disabled={level >= ZOOM_LEVELS.length - 1} onClick={() => onChange(ZOOM_LEVELS[level + 1])} aria-label="Zoom in">+</button>
    <button type="button" className="dc-btn" disabled={zoom === 100} onClick={() => onChange(100)}>Fit to window</button>
  </div>
}
