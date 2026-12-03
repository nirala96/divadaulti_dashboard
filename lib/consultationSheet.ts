// One-page A4 consultation sheet, printed straight from the dashboard so the
// design can be discussed on the consultation call and filled in by hand.
// No preview, no download: it renders into a hidden iframe and opens the
// browser's print dialog directly.

type SheetDesign = {
  type: 'Sampling' | 'Production' | string
  images?: string[] | null
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))

const radios = (options: string[]) =>
  options.map((o) => `<span class="opt"><span class="dot"></span>${o}</span>`).join('')

const field = (label: string, width: string, value = '') =>
  `<span class="field"><b>${label}:</b><span class="line" style="width:${width}">${value ? escapeHtml(value) : ''}</span></span>`

function buildSheetHtml(clientName: string, design: SheetDesign, logoUrl: string) {
  const image = design.images?.[0]
  const isProduction = design.type === 'Production'

  const productionRow = isProduction
    ? `<div class="row">
        ${field('Size-wise qty', '48mm')}
        <span class="field"><b>Size chart:</b>${radios(['Client', 'Humara'])}</span>
        <span class="field"><b>Label:</b>${radios(['Yes', 'No'])}</span>
      </div>`
    : ''

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Consultation - ${escapeHtml(clientName)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 190mm; height: 277mm; overflow: hidden; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #111;
    display: flex; flex-direction: column; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .strip { flex: none; display: flex; flex-direction: column; gap: 4mm; padding: 1mm 0 3mm; }
  .strip.top { border-bottom: 0.4mm solid #1e3a5f; margin-bottom: 3mm; }
  .strip.bottom { border-top: 0.4mm solid #1e3a5f; margin-top: 3mm; padding: 3mm 0 0; }
  .row { display: flex; align-items: flex-end; gap: 8mm; white-space: nowrap; }
  .field { display: inline-flex; align-items: flex-end; gap: 1.5mm; }
  .field b { color: #1e3a5f; font-size: 9.5pt; }
  .line { display: inline-block; border-bottom: 0.25mm solid #555; min-height: 4.5mm; padding: 0 1mm; font-size: 10pt; }
  .opt { display: inline-flex; align-items: center; gap: 1mm; margin-right: 2mm; }
  .dot { display: inline-block; width: 3.2mm; height: 3.2mm; border: 0.3mm solid #333; border-radius: 50%; }
  .image { flex: 1 1 auto; min-height: 0; border: 0.25mm dashed #bbb; border-radius: 2mm;
    display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 2mm; }
  .image img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .strip.bottom { position: relative; }
  /* multiply drops the logo's cream background on white paper */
  .logo { position: absolute; right: 0; top: 3mm; height: 14mm; width: auto; mix-blend-mode: multiply; }
</style></head>
<body>
  <div class="strip top">
    <div class="row">
      ${field('Client', '78mm', clientName)}
      <span class="field"><b>Price:</b>${radios(['Cheap', 'Semi', 'Premium'])}</span>
    </div>
    <div class="row">
      ${field('Brand identity', '62mm')}
      ${field('Special requirement', '62mm')}
    </div>
  </div>
  <div class="image">${image ? `<img src="${escapeHtml(image)}" alt="">` : ''}</div>
  <div class="strip bottom">
    <div class="row">
      ${field('Fabric', '62mm')}
      ${field('Lining', '52mm')}
    </div>
    <div class="row">
      <span class="field">${radios(['In store', 'Source karna hai'])}</span>
      ${field('Size', '34mm')}
    </div>
    ${productionRow}
    <img class="logo" src="${escapeHtml(logoUrl)}" alt="Diva Daulti">
  </div>
</body></html>`
}

export function printConsultationSheet(clientName: string, design: SheetDesign) {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'
  document.body.appendChild(iframe)

  const win = iframe.contentWindow
  const doc = iframe.contentDocument
  if (!win || !doc) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(buildSheetHtml(clientName, design, `${window.location.origin}/diva-daulti-logo.png`))
  doc.close()

  let printed = false
  const doPrint = () => {
    if (printed) return
    printed = true
    const cleanup = () => setTimeout(() => iframe.remove(), 500)
    win.addEventListener('afterprint', cleanup, { once: true })
    win.focus()
    win.print()
    // Fallback for browsers that don't fire afterprint on iframes.
    setTimeout(() => iframe.isConnected && iframe.remove(), 60_000)
  }

  // Wait for the design image and logo so they're on the page before the dialog opens.
  const pending = Array.from(doc.images).filter((img) => !img.complete)
  if (pending.length === 0) {
    setTimeout(doPrint, 50)
  } else {
    let left = pending.length
    const done = () => { if (--left === 0) doPrint() }
    pending.forEach((img) => {
      img.addEventListener('load', done, { once: true })
      img.addEventListener('error', done, { once: true })
    })
    setTimeout(doPrint, 8000)
  }
}
