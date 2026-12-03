// One-page A4 consultation sheet, printed straight from the dashboard so the
// design can be discussed on the consultation call and filled in by hand.
// No preview, no download: the sheet is put into a print-only container in
// the current page and window.print() is called synchronously inside the
// click. Safari (Mac + iPad) blocks print() that runs after an await/timeout
// ("website is blocked from automatically printing"), and also blocks print()
// on hidden iframes, so there must be no async step between click and print.

type SheetDesign = {
  type: 'Sampling' | 'Production' | string
  images?: string[] | null
}

const ROOT_ID = 'consultation-print-root'
const STYLE_ID = 'consultation-print-style'

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))

const radios = (options: string[]) =>
  options.map((o) => `<span class="cs-opt"><span class="cs-dot"></span>${o}</span>`).join('')

const field = (label: string, width: string, value = '') =>
  `<span class="cs-field"><b>${label}:</b><span class="cs-line" style="width:${width}">${value ? escapeHtml(value) : ''}</span></span>`

const SHEET_CSS = `
  #${ROOT_ID} { display: none; }
  @media print {
    @page { size: A4 portrait; margin: 10mm; }
    html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; background: #fff !important; }
    body > *:not(#${ROOT_ID}) { display: none !important; }
    #${ROOT_ID} { display: flex !important; flex-direction: column; width: 190mm; height: 277mm; overflow: hidden;
      font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #111;
      -webkit-print-color-adjust: exact; print-color-adjust: exact; break-inside: avoid; }
    #${ROOT_ID} * { box-sizing: border-box; margin: 0; padding: 0; }
    #${ROOT_ID} .cs-strip { flex: none; display: flex; flex-direction: column; gap: 4mm; padding: 1mm 0 3mm; }
    #${ROOT_ID} .cs-strip.cs-top { border-bottom: 0.4mm solid #1e3a5f; margin-bottom: 3mm; }
    #${ROOT_ID} .cs-strip.cs-bottom { border-top: 0.4mm solid #1e3a5f; margin-top: 3mm; padding: 3mm 0 0; }
    #${ROOT_ID} .cs-row { display: flex; align-items: flex-end; gap: 8mm; white-space: nowrap; }
    #${ROOT_ID} .cs-field { display: inline-flex; align-items: flex-end; gap: 1.5mm; }
    #${ROOT_ID} .cs-field b { color: #1e3a5f; font-size: 9.5pt; }
    #${ROOT_ID} .cs-line { display: inline-block; border-bottom: 0.25mm solid #555; min-height: 4.5mm; padding: 0 1mm; font-size: 10pt; }
    #${ROOT_ID} .cs-opt { display: inline-flex; align-items: center; gap: 1mm; margin-right: 2mm; }
    #${ROOT_ID} .cs-dot { display: inline-block; width: 3.2mm; height: 3.2mm; border: 0.3mm solid #333; border-radius: 50%; }
    #${ROOT_ID} .cs-image { flex: 1 1 auto; min-height: 0; border: 0.25mm dashed #bbb; border-radius: 2mm;
      display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 2mm; }
    #${ROOT_ID} .cs-image img { width: 100%; height: 100%; object-fit: contain; display: block; }
  }
`

function buildSheetHtml(clientName: string, design: SheetDesign) {
  const isProduction = design.type === 'Production'

  const productionRow = isProduction
    ? `<div class="cs-row">
        ${field('Size-wise qty', '48mm')}
        <span class="cs-field"><b>Size chart:</b>${radios(['Client', 'Humara'])}</span>
        <span class="cs-field"><b>Label:</b>${radios(['Yes', 'No'])}</span>
      </div>`
    : ''

  return `
  <div class="cs-strip cs-top">
    <div class="cs-row">
      ${field('Client', '78mm', clientName)}
      <span class="cs-field"><b>Price:</b>${radios(['Cheap', 'Semi', 'Premium'])}</span>
    </div>
    <div class="cs-row">
      ${field('Brand identity', '62mm')}
      ${field('Special requirement', '62mm')}
    </div>
  </div>
  <div class="cs-image"></div>
  <div class="cs-strip cs-bottom">
    <div class="cs-row">
      ${field('Fabric', '62mm')}
      ${field('Lining', '52mm')}
    </div>
    <div class="cs-row">
      <span class="cs-field">${radios(['In store', 'Source karna hai'])}</span>
      ${field('Size', '34mm')}
    </div>
    ${productionRow}
  </div>`
}

// Design images are loaded ahead of time into real <img> elements kept in a
// hidden holder. On click the already-loaded element is *moved* into the
// sheet: a freshly created <img> isn't painted yet when print() snapshots the
// page (blank image box), and print can't wait for it without Safari blocking
// the dialog.
const CACHE_ID = 'consultation-img-cache'
const imgCache = new Map<string, HTMLImageElement>()

function cacheHolder() {
  let holder = document.getElementById(CACHE_ID)
  if (!holder) {
    holder = document.createElement('div')
    holder.id = CACHE_ID
    holder.style.display = 'none'
    document.body.appendChild(holder)
  }
  return holder
}

function getDesignImage(url: string) {
  let img = imgCache.get(url)
  if (!img) {
    img = document.createElement('img')
    img.alt = ''
    img.decoding = 'sync'
    img.src = url
    imgCache.set(url, img)
    cacheHolder().appendChild(img)
  }
  return img
}

export function preloadConsultationImage(design: SheetDesign) {
  const url = design.images?.[0]
  if (!url || typeof window === 'undefined') return
  getDesignImage(url)
}

// Must be called directly from a click handler - no await before it.
export function printConsultationSheet(clientName: string, design: SheetDesign) {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = SHEET_CSS
    document.head.appendChild(style)
  }

  let root = document.getElementById(ROOT_ID)
  if (!root) {
    root = document.createElement('div')
    root.id = ROOT_ID
    document.body.appendChild(root)
  }
  // Put the previous sheet's image back in the holder before rebuilding.
  root.querySelectorAll('img').forEach((el) => cacheHolder().appendChild(el))
  root.innerHTML = buildSheetHtml(clientName, design)

  const url = design.images?.[0]
  const img = url ? getDesignImage(url) : null
  if (img) root.querySelector('.cs-image')!.appendChild(img)

  const prevTitle = document.title
  document.title = `Consultation - ${clientName}`
  const doPrint = () => {
    window.addEventListener('afterprint', () => { document.title = prevTitle }, { once: true })
    window.print()
  }

  if (!img || (img.complete && img.naturalWidth > 0)) {
    doPrint()
  } else {
    // Rare: clicked before the image finished loading. Chrome allows a
    // late print(); Safari may ask/block, but that beats a blank sheet.
    let done = false
    const go = () => { if (!done) { done = true; doPrint() } }
    img.addEventListener('load', go, { once: true })
    img.addEventListener('error', go, { once: true })
    setTimeout(go, 5000)
  }
}
