// Print just the reviewed document. Text comes from the DOM, never interpolated HTML.
export async function printDocument(element, title) {
  if (!element) throw new Error('Open the document before printing.')
  const win = window.open('', '_blank', 'width=850,height=1000')
  if (!win) throw new Error('Allow pop-ups for this site, then click Print again.')
  win.document.title = title
  const style = win.document.createElement('style')
  style.textContent = `@page { size: letter; margin: 14mm; } body { margin: 24px; color: #1A2433; font: 11pt/1.35 Arial, sans-serif; } h1 { color: #0F2747; font-size: 18pt; } h2 { color: #0F2747; font-size: 12pt; margin: 10px 0 6px; } p { margin: 6px 0; white-space: pre-wrap; overflow-wrap: anywhere; } dl { display: grid; grid-template-columns: 145px 1fr; gap: 3px 12px; } dt { font-weight: bold; } dd { margin: 0; white-space: pre-wrap; } img { max-width: 100%; max-height: 140px; object-fit: contain; } header { border-bottom: 2px solid #0F2747; padding-bottom: 12px; } section { margin: 10px 0; } .dc-letter-signature { border-top: 1px solid #D5DAE3; padding-top: 8px; break-inside: avoid; } table { border-collapse: collapse; width: 100%; font-size: 9pt; } th, td { border-bottom: 1px solid #d5dae3; padding: 4px; text-align: left; } thead { display: table-header-group; } th { color: #0f2747; } tr { break-inside: avoid; } .dc-fitness-report h3 { break-after: avoid; } button { display: none; } @media print { body { margin: 0; } }`
  win.document.head.appendChild(style)
  const copy = element.cloneNode(true)
  if (element.classList.contains('dc-signed-letter')) {
    const originals = [element, ...element.querySelectorAll('*')]
    const copies = [copy, ...copy.querySelectorAll('*')]
    originals.forEach((node, i) => {
      const style = window.getComputedStyle(node)
      for (const property of ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'margin', 'padding', 'border-bottom', 'border-top', 'display', 'gap', 'white-space']) {
        copies[i].style.setProperty(property, style.getPropertyValue(property))
      }
    })
    copy.style.border = '0'
  }
  copy.style.zoom = 1
  win.document.body.appendChild(copy)
  await Promise.all([...win.document.images].map(img => img.complete ? Promise.resolve() : new Promise(resolve => { img.onload = resolve; img.onerror = resolve })))
  win.focus()
  win.print()
}
