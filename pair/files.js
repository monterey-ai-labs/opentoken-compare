// This module is also inlined in the offline builder. Never attach a selected
// document to the DOM. Only the recipient's viewer may run trusted HTML.
const pairHtmlLimit = 512 * 1024
const pairPngPrefix = 'data:image/png;base64,'
class PairFileError extends Error {}
function pairCheck(ok, message = 'Use a readable PNG, JPEG or WebP screenshot.') {
  if (!ok) throw new PairFileError(message)
}

function pairDocument(html) {
  pairCheck(
    typeof html === 'string' &&
      html.length <= pairHtmlLimit &&
      new TextEncoder().encode(html).length <= pairHtmlLimit,
    'Use an HTML file up to 512 KiB.',
  )
  pairCheck(
    /^\s*<!doctype html\s*>/i.test(html) && /<\/html\s*>\s*$/i.test(html) && !html.includes('\0'),
    'Use a complete document from <!doctype html> through </html>.',
  )
  return html
}

function pairSize(w, h) {
  pairCheck(
    w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 9000000,
    'Use a screenshot up to 9 megapixels and 8,192 pixels per side.',
  )
  return [w, h]
}

// Check the actual encoded dimensions before asking the browser to allocate
// decoded pixels. File names and the type reported by the OS are insufficient.
function pairShape(view, format) {
  const end = view.byteLength
  const byte = (p) => view.getUint8(p)
  const tag = (p) => String.fromCharCode(byte(p), byte(p + 1), byte(p + 2), byte(p + 3))
  const still = 'Use a still screenshot without animation.'
  if (format === 'png') {
    pairCheck(view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a)
    pairCheck(view.getUint32(8) === 13 && tag(12) === 'IHDR')
    const size = pairSize(view.getUint32(16), view.getUint32(20))
    let pixels = false
    for (let p = 33; p + 12 <= end;) {
      const n = view.getUint32(p)
      const kind = tag(p + 4)
      pairCheck(!['acTL', 'fcTL', 'fdAT'].includes(kind), still)
      pairCheck(kind !== 'IHDR')
      p += 12 + n
      if (kind === 'IDAT' && n) pixels = true
      if (kind === 'IEND' && !n && p === end && pixels) return size
    }
  } else if (format === 'jpeg') {
    pairCheck(view.getUint16(0) === 0xffd8 && view.getUint16(end - 2) === 0xffd9)
    let size
    // Baseline, extended sequential and progressive JPEG frame headers.
    for (let p = 2; p + 4 < end;) {
      pairCheck(byte(p) === 0xff)
      while (byte(p) === 0xff) p++
      const marker = byte(p++)
      const n = view.getUint16(p)
      pairCheck(n >= 2 && p + n <= end - 2)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        pairCheck(!size && marker <= 0xc2 && n >= 8)
        size = pairSize(view.getUint16(p + 5), view.getUint16(p + 3))
      }
      if (marker === 0xda && size) return size
      p += n
    }
  } else if (format === 'webp') {
    pairCheck(tag(0) === 'RIFF' && tag(8) === 'WEBP' && view.getUint32(4, true) + 8 === end)
    const u24 = (p) => view.getUint16(p, true) + 65536 * byte(p + 2)
    let canvas, pixels
    for (let p = 12; p < end;) {
      const kind = tag(p),
        n = view.getUint32(p + 4, true)
      p += 8
      pairCheck(p + n + (n % 2) <= end)
      pairCheck(kind !== 'ANIM' && kind !== 'ANMF', still)
      if (kind === 'VP8X') {
        pairCheck(p === 20 && n === 10)
        pairCheck(!(byte(p) & 2), still)
        canvas = pairSize(u24(p + 4) + 1, u24(p + 7) + 1)
      } else if (kind === 'VP8L') {
        pairCheck(!pixels && n >= 5 && byte(p) === 0x2f)
        const bits = view.getUint32(p + 1, true)
        pixels = pairSize((bits & 16383) + 1, ((bits >>> 14) & 16383) + 1)
      } else if (kind === 'VP8 ') {
        pairCheck(!pixels && n >= 10 && !(byte(p) & 1) && u24(p + 3) === 0x2a019d)
        pixels = pairSize(view.getUint16(p + 6, true) & 16383, view.getUint16(p + 8, true) & 16383)
      }
      p += n + (n % 2)
    }
    // Never accept a small advertised canvas with a larger inner frame.
    if (pixels && (!canvas || (pixels[0] === canvas[0] && pixels[1] === canvas[1]))) return pixels
  }
  pairCheck(false)
}

async function pairScreenshot(buffer, format) {
  const [w, h] = pairShape(new DataView(buffer), format)
  const bitmap = await createImageBitmap(new Blob([buffer], { type: 'image/' + format }))
  const canvas = document.createElement('canvas')
  try {
    const [width, height] = pairSize(bitmap.width, bitmap.height)
    // EXIF orientation can turn a portrait image on its side.
    pairCheck((width === w && height === h) || (width === h && height === w))
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(bitmap, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    pairCheck(blob?.type === 'image/png')
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reader.onabort = () => reject()
      reader.readAsDataURL(blob)
    })
    return { image, width, height }
  } finally {
    bitmap.close()
    canvas.width = canvas.height = 0
  }
}

export async function readPairFile(file) {
  const ext = /\.(html?|png|jpe?g|webp)$/i.exec(file?.name)?.[1].toLowerCase()
  pairCheck(ext, 'Choose HTML, PNG, JPEG or WebP.')
  const html = ext.startsWith('htm')
  pairCheck(file.size > 0, 'That file is empty.')
  pairCheck(
    file.size <= (html ? pairHtmlLimit : 6 * 1024 * 1024),
    html ? 'Use an HTML file up to 512 KiB.' : 'Use a screenshot up to 6 MiB.',
  )
  let buffer
  try {
    buffer = await file.arrayBuffer()
    pairCheck(buffer.byteLength === file.size)
  } catch {
    throw new PairFileError('Could not read that file. Choose it again.')
  }
  try {
    if (html) return { html: pairDocument(new TextDecoder('utf-8', { fatal: true }).decode(buffer)) }
    return await pairScreenshot(buffer, ext === 'jpg' ? 'jpeg' : ext)
  } catch (e) {
    if (e instanceof PairFileError) throw e
    throw new PairFileError(html ? 'Use a UTF-8 HTML file.' : 'Could not read that screenshot.')
  }
}

function pairImage(file) {
  const image = file.image
  // Re-encoded PNGs can exceed the compressed input limit. Bound this path
  // too for callers constructing their own records instead of using the picker.
  pairCheck(
    typeof image === 'string' && image.startsWith(pairPngPrefix) && image.length <= 50 * 1024 * 1024,
  )
  try {
    const binary = atob(image.slice(pairPngPrefix.length))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
    const [w, h] = pairShape(new DataView(bytes.buffer), 'png')
    pairCheck(file.width === w && file.height === h)
  } catch {
    throw new PairFileError('Choose the screenshot again.')
  }
  return image
}

export function packPair(template, options) {
  const { shell, script, style } = template || {}
  pairCheck(
    [shell, script, style].every((x) => typeof x === 'string') &&
      ['STYLE', 'SCRIPT', 'DATA'].every((k) => shell.includes('@@' + k + '@@')),
    'The comparison template is incomplete.',
  )
  const { task, labels, totals, files } = options || {}
  pairCheck(
    typeof task === 'string' && task.trim() && task.length <= 140,
    'Enter a task up to 140 characters.',
  )
  const pair = (a) => Array.isArray(a) && a.length === 2
  const both = (a, test) => pair(a) && test(a[0]) && test(a[1])
  pairCheck(
    both(labels, (x) => typeof x === 'string' && x.trim() && x.length <= 40),
    'Enter two labels up to 40 characters each.',
  )
  const key = (x) => x.trim().normalize().replace(/\s+/g, ' ').toLowerCase()
  pairCheck(key(labels[0]) !== key(labels[1]), 'Give each version a different label.')
  pairCheck(
    both(totals, (x) => x === null) ||
      both(totals, (x) => Number.isInteger(x) && x >= 1 && x <= 1_000_000_000),
    'Enter two whole token counts from 1 to 1,000,000,000 or leave both blank.',
  )
  pairCheck(
    both(files, (f) => f && typeof f === 'object' && 'html' in f !== 'image' in f),
    'Choose two files.',
  )
  const type = 'html' in files[0] ? 'html' : 'image'
  pairCheck(type in files[1], 'Choose two HTML files or two screenshots.')
  pairCheck(files[0][type] !== files[1][type], 'Choose two different files.')
  const versions = files.map((f, i) => ({
    label: labels[i].trim(),
    total: totals[i],
    [type]: type === 'html' ? pairDocument(f.html) : pairImage(f),
  }))
  // One substitution pass. Template markers, replacement patterns and closing
  // tags inside a document or label must stay inert in the JSON payload.
  const data = [{ name: 'Your comparison', task: task.trim(), versions }]
  const parts = { STYLE: style, SCRIPT: script, DATA: JSON.stringify(data).replaceAll('<', '\\u003c') }
  return shell.replace(/@@(STYLE|SCRIPT|DATA)@@/g, (_, k) => parts[k])
}
