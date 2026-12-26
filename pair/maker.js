// The template and the two original examples are part of this file.
// Neither the maker nor the exported test needs a server to run.
const pairResources = JSON.parse(document.getElementById('resources').textContent)
const byId = (id) => document.getElementById(id)
const slots = [null, null]
const reading = [false, false]
const versions = [0, 0]
const fileErrors = ['', '']
const picker = byId('picker')
const inputFor = (index) => byId('file' + index)
const taskInput = byId('task')
const previewer = byId('previewer')
const issue = (value = '') => {
  byId('problem').textContent = value
}
const message = (value = '') => {
  byId('message').textContent = value
}
const names = ['Original', 'Update']
const labels = ['First version', 'Second version']
const urlForPair = 'OpenToken comparison.html'
const pairType = 'text/html;charset=utf-8'
let usingDemo = false

function syncMaker() {
  message()
  const started = reading.some(Boolean) || slots.some(Boolean) || fileErrors.some(Boolean)
  byId('demo').hidden = started
  byId('clear').hidden = !started
  const ready = slots.every(Boolean) && !reading.some(Boolean)
  const mixed = ready && Boolean(slots[0].image) !== Boolean(slots[1].image)
  const html = slots.some((s) => s?.html)
  byId('safety').hidden = !slots.some(Boolean)
  byId('safety').className = html ? '' : 'image'
  byId('safety').textContent = html
    ? 'Only use prototypes you trust. The test includes both files’ complete source. Check for secrets and personal data before sharing.'
    : 'Both images go into the test. We remove file metadata. Check for private details visible in the screenshots.'
  issue(fileErrors.find(Boolean) || (mixed ? 'Choose two HTML files or two screenshots.' : ''))
  for (const id of ['download', 'preview', 'share']) byId(id).disabled = !ready || mixed
  if (reading.some(Boolean)) message('Reading on this device…')
}
function putFile(index, item = null, filename = '', size = 0) {
  slots[index] = item
  const region = inputFor(index).closest('.item')
  const visual = region.querySelector('.visual')
  region.querySelector('.empty').hidden = !!item
  region.querySelector('.loaded').hidden = !item
  visual.replaceChildren()
  region.querySelector('.filename').textContent = filename
  region.querySelector('.size').textContent = ''
  if (!item) return
  if (item.image) {
    const img = new Image()
    img.alt = ''
    img.src = item.image
    visual.append(img)
    region.querySelector('.size').textContent = item.width + ' × ' + item.height
  } else {
    visual.textContent = '</>'
    region.querySelector('.size').textContent = 'HTML · ' + Math.ceil(size / 1024) + ' KiB'
  }
}
function resetMaker() {
  usingDemo = false
  for (const i of [0, 1]) {
    ++versions[i]
    reading[i] = false
    fileErrors[i] = ''
    byId('label' + i).value = names[i]
    byId('tokens' + i).value = ''
    inputFor(i).value = ''
    putFile(i)
  }
  taskInput.value = taskInput.defaultValue
  byId('usage').open = false
  syncMaker()
}
function demoPair() {
  resetMaker()
  usingDemo = true
  taskInput.value = 'Bounce off one wall to sink a putt.'
  for (const i of [0, 1]) {
    const { html, total } = pairResources.versions[i]
    putFile(i, { html }, i ? 'bay.html' : 'gull.html', new Blob([html]).size)
    byId('label' + i).value = i ? 'With edits' : 'One answer'
    byId('tokens' + i).value = String(total)
  }
  byId('usage').open = true
  syncMaker()
  message('Two real Tiny Golf builds loaded. Preview the test or download it.')
}
async function loadOne(index, file) {
  const version = ++versions[index]
  reading[index] = true
  fileErrors[index] = ''
  putFile(index)
  syncMaker()
  try {
    const data = await readPairFile(file)
    if (versions[index] === version) putFile(index, data, file.name, file.size)
  } catch (e) {
    if (versions[index] === version)
      fileErrors[index] =
        labels[index] + ' — ' + (e instanceof PairFileError ? e.message : 'Couldn’t open that file.')
  } finally {
    if (versions[index] === version) {
      reading[index] = false
      syncMaker()
    }
  }
}
function acceptFiles(index, files) {
  if (!files.length) return
  if (files.length > 2) {
    issue('Drop one or two files.')
    return
  }
  // Replacing one demo lets you test an edit against its original.
  if (usingDemo) {
    usingDemo = false
    taskInput.value = taskInput.defaultValue
    byId('tokens0').value = byId('tokens1').value = ''
    for (const i of [0, 1]) if (i === index || files.length === 2) byId('label' + i).value = names[i]
  }
  if (files.length === 2) {
    byId('tokens0').value = ''
    byId('tokens1').value = ''
    for (const i of [0, 1]) loadOne(i, files[i])
  } else {
    if (slots[index]) byId('tokens' + index).value = ''
    loadOne(index, files[0])
  }
}
function createTest() {
  issue()
  message()
  try {
    const totals = [0, 1].map((i) => {
      const n = byId('tokens' + i).value.trim()
      if (!n) return null
      return /^[1-9][0-9]{0,9}$/.test(n) ? Number(n) : NaN
    })
    return packPair(pairResources.template, {
      task: taskInput.value,
      files: slots,
      labels: [0, 1].map((i) => byId('label' + i).value),
      totals,
    })
  } catch (e) {
    issue(e instanceof PairFileError ? e.message : 'Couldn’t make this file. Check both versions.')
    return null
  }
}
function closeView() {
  byId('viewer').removeAttribute('srcdoc')
}
function previewPair() {
  const html = createTest()
  if (!html) return
  byId('viewer').srcdoc = html
  previewer.showModal()
}
function savePair() {
  const html = createTest()
  if (!html) return
  const a = document.createElement('a')
  const address = URL.createObjectURL(new Blob([html], { type: pairType }))
  a.href = address
  a.download = urlForPair
  document.body.append(a)
  try {
    a.click()
    message('Download started. Open the file in a browser to review it before sending.')
  } finally {
    a.remove()
    setTimeout(() => URL.revokeObjectURL(address), 60000)
  }
}
async function sharePair() {
  const html = createTest()
  if (!html) return
  const data = { files: [new File([html], urlForPair, { type: 'text/html' })] }
  try {
    if (!navigator.canShare(data)) throw Error()
    await navigator.share(data)
  } catch (e) {
    if (e.name !== 'AbortError') issue('This device can’t share an HTML file directly. Download it first.')
  }
}
for (const i of [0, 1]) {
  const item = picker.content.firstElementChild.cloneNode(true)
  const f = item.querySelector('input[type=file]')
  const label = item.querySelector('input[type=text]')
  f.id = 'file' + i
  f.setAttribute('aria-label', labels[i] + ' file')
  label.id = 'label' + i
  label.setAttribute('aria-label', labels[i] + ' label after reveal')
  label.value = names[i]
  item.querySelector('.empty b').textContent = labels[i]
  f.addEventListener('change', () => {
    const files = Array.from(f.files)
    f.value = ''
    acceptFiles(i, files)
  })
  const drop = item.querySelector('.drop')
  drop.addEventListener('dragover', (e) => {
    e.preventDefault()
    drop.classList.add('over')
  })
  drop.addEventListener('dragleave', () => drop.classList.remove('over'))
  drop.addEventListener('drop', (e) => {
    e.preventDefault()
    drop.classList.remove('over')
    acceptFiles(i, Array.from(e.dataTransfer?.files || []))
  })
  byId('files').appendChild(item)
}
picker.remove()
document.addEventListener('dragover', (e) => e.preventDefault())
document.addEventListener('drop', (e) => e.preventDefault())
byId('demo').addEventListener('click', demoPair)
byId('preview').addEventListener('click', previewPair)
byId('close').addEventListener('click', () => previewer.close())
previewer.addEventListener('close', closeView)
byId('download').addEventListener('click', savePair)
byId('clear').addEventListener('click', resetMaker)
byId('share').addEventListener('click', sharePair)
try {
  const file = new File(['<!doctype html>'], urlForPair, { type: 'text/html' })
  if (navigator.canShare?.({ files: [file] }) && navigator.share) byId('share').hidden = false
} catch {}
if (location.protocol === 'file:') byId('offline').hidden = true
resetMaker()
