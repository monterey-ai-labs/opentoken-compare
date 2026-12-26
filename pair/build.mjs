// Dependency-free. Inline the viewer and the two real example runs so a
// downloaded copy never has to ask a server for templates, scripts or art.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const files = new URL('./', import.meta.url)
const read = (root, file) => readFileSync(new URL(file, root), 'utf8')

export function makePage(viewer = new URL('../viewer/', files), examples = new URL('../runs/', files)) {
  const versions = ['gull', 'bay'].map((id) => {
    const { receipt } = JSON.parse(read(examples, id + '.json'))
    return { html: read(examples, id + '.html'), total: receipt.total }
  })
  const payload = JSON.stringify({
    template: {
      shell: read(viewer, 'shell.html'),
      style: read(viewer, 'design.css'),
      script: read(viewer, 'page.js'),
    },
    versions,
  }).replaceAll('<', '\\u003c')
  const parts = {
    STYLE: read(files, 'maker.css'),
    DATA: payload,
    SCRIPT: read(files, 'files.js') + '\n' + read(files, 'maker.js'),
  }
  if (/<\/script\b/i.test(parts.SCRIPT) || /<\/style\b/i.test(parts.STYLE))
    throw Error('Unexpected end tag in the inline sources.')
  return read(files, 'maker.html').replace(/@@(STYLE|SCRIPT|DATA)@@/g, (_, k) => parts[k])
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../pair.html', files), makePage())
}
