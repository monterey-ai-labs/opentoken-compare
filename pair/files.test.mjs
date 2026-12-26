// node --test pair/files.test.mjs needs no packages.
// PAIR_BROWSER=1 adds an offline Chrome pass where playwright-core is installed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('files.js', import.meta.url), 'utf8')
const { readPairFile, packPair } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
)
const template = {
  shell:
    '<!doctype html><style>@@STYLE@@</style><script type="application/json" id="payload">@@DATA@@</script><script>@@SCRIPT@@</script>',
  script: 'void 0',
  style: 'body{color:black}',
}
const doc = (body) => '<!doctype html><html><body>' + body + '</body></html>'
const options = {
  task: 'Compare the buttons',
  labels: ['First', 'Second'],
  totals: [null, null],
  files: [{ html: doc('one') }, { html: doc('two') }],
}
const payload = (out) => JSON.parse(out.match(/id="payload">([\s\S]*?)<\/script>/)[1])
const from = (content, ext) => readPairFile(new File([content], 'private.' + ext))

test('Complete UTF-8 documents remain text, including end tags and template markers', async () => {
  assert.doesNotMatch(source, /<\/script\b/i)
  const marker = '</script><script>globalThis.escapeAttempt=1</script> @@DATA@@ $& ☁'
  const a = doc(marker + '@@SCRIPT@@'),
    b = doc('@@STYLE@@ $1')
  const files = await Promise.all([from(a, 'HTML'), from('\ufeff' + b, 'htm')])
  assert.deepEqual(files, [{ html: a }, { html: b }])
  const out = packPair(template, {
    ...options,
    task: marker,
    labels: ['</script>', '@@SCRIPT@@'],
    totals: [1, 1e9],
    files,
  })
  assert.equal(out.match(/<\/script>/g).length, 2)
  assert.doesNotMatch(out, /private\.|<script>globalThis/)
  assert.deepEqual(payload(out), [
    {
      name: 'Your comparison',
      task: marker,
      versions: [
        { label: '</script>', total: 1, html: a },
        { label: '@@SCRIPT@@', total: 1e9, html: b },
      ],
    },
  ])
  assert.deepEqual(
    payload(packPair(template, options))[0].versions.map((v) => v.total),
    [null, null],
  )
})

test('Limits apply in bytes and file errors never echo private content', async () => {
  const full = doc('x'.repeat(512 * 1024 - doc('').length))
  assert.equal((await from(full, 'html')).html, full)
  await assert.rejects(from(full.replace('x', 'é'), 'html'), /512 KiB/)
  for (const text of ['', 'private.', '<html></html>', '<!doctype html><html>', doc('\0')])
    await assert.rejects(from(text, 'html'), (e) => !e.message.includes('private'))
  await assert.rejects(
    from(Buffer.concat([Buffer.from('<!doctype html>'), Buffer.of(0xff), Buffer.from('</html>')]), 'htm'),
    /UTF-8/,
  )
  await assert.rejects(from(doc('ok'), 'html.txt'))
  await assert.rejects(readPairFile({ name: 'private.png', size: 6 * 1024 * 1024 + 1 }), /6 MiB/)
  await assert.rejects(
    readPairFile({
      name: 'private.jpg',
      size: 100,
      arrayBuffer() {
        throw Error('/private/path')
      },
    }),
    (e) => !e.message.includes('private'),
  )
})

test('Reject ambiguous labels, invalid counts, duplicates, mixed files and spoofed images', () => {
  const [a, b] = options.files
  const invalid = { image: 'data:image/png;base64,PHN2Zy8+', width: 1, height: 1 }
  for (const bad of [
    { task: ' ' },
    { task: 'x'.repeat(141) },
    { labels: ['A', ' a '] },
    { labels: ['a', 'b'.repeat(41)] },
    { labels: [' ', 'b'] },
    { labels: ['x'] },
    { totals: [1, 1e9 + 1] },
    { totals: [1.25, 1] },
    { totals: [null, 2] },
    { totals: ['1', 2] },
    { totals: [1, 0] },
    { totals: new Array(2) },
    { totals: [] },
    { files: [a, a] },
    { files: [a, b, b] },
    { files: [b, invalid] },
    { files: [a, { ...b, ...invalid }] },
    { files: [a, { html: '<p>' }] },
    { files: [invalid, { image: 'data:image/svg+xml,<svg/>' }] },
  ])
    assert.throws(() => packPair(template, { ...options, ...bad }))
  assert.throws(() => packPair({ ...template, shell: '@@DATA@@' }, options))
})

test('Reject animated or mismatched images and oversized inner frames before decoding', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  const webp = Buffer.alloc(44)
  webp.write('RIFF')
  webp.writeUInt32LE(webp.length - 8, 4)
  webp.write('WEBPVP8X', 8)
  webp.writeUInt32LE(10, 16)
  webp[20] = 2
  for (const ext of ['jpg', 'webp', 'svg', 'gif', 'png']) await assert.rejects(from('<svg></svg>', ext))
  await assert.rejects(from(png, 'jpg'), /readable/)
  await assert.rejects(
    from(Buffer.concat([png.subarray(0, 33), Buffer.from('\0\0\0\0acTL'), png.subarray(33)]), 'png'),
    /animation/,
  )
  await assert.rejects(from(webp, 'webp'), /animation/)
  webp[20] = 0
  webp.write('VP8L', 30)
  webp.writeUInt32LE(5, 34)
  webp[38] = 0x2f
  webp.writeUInt32LE(8192, 39)
  await assert.rejects(from(webp, 'webp'), /megapixels/)
  png.writeUInt32BE(3001, 16)
  png.writeUInt32BE(3000, 20)
  await assert.rejects(from(png, 'png'), /megapixels/)
  await assert.rejects(from(Buffer.from('ffd8ffc20008080100200101ffd9', 'hex'), 'jpeg'), /megapixels/)
})

test(
  'Offline Chrome decodes all three formats and exports only pixels or inert HTML',
  { skip: !process.env.PAIR_BROWSER },
  async () => {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch(
      process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
    )
    try {
      const page = await browser.newPage({ offline: true, serviceWorkers: 'block' })
      const requests = []
      page.on('request', (r) => requests.push(r.url()))
      await page.route('**/*', (route) => route.abort())
      await page.setContent(`<script type="module">${source}
      window.checkFiles={readPairFile,packPair}</script>`)
      const results = await page.evaluate(
        async ({ template, options }) => {
          const { readPairFile, packPair } = window.checkFiles
          const c = document.createElement('canvas')
          c.width = 40
          c.height = 24
          const ctx = c.getContext('2d')
          const shots = []
          for (const type of ['png', 'jpeg', 'webp']) {
            ctx.fillStyle = type === 'png' ? 'red' : 'blue'
            ctx.fillRect(0, 0, 40, 24)
            const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/' + type))
            let bytes = new Uint8Array(await blob.arrayBuffer())
            const stamp = 'private-camera'
            if (type === 'jpeg') {
              const comment = [255, 254, 0, stamp.length + 2, ...new TextEncoder().encode(stamp)]
              bytes = new Uint8Array([...bytes.slice(0, 2), ...comment, ...bytes.slice(2)])
            }
            const value = await readPairFile(new File([bytes], 'private.' + type))
            if (atob(value.image.split(',')[1]).includes(stamp)) throw Error('metadata leaked')
            shots.push(value)
          }
          const out = packPair(template, { ...options, files: shots.slice(0, 2) })
          const doc = '<!doctype html><html><script>window.escapeAttempt=1</script></html>'
          const selected = await readPairFile(new File([doc], 'private.htm'))
          packPair(template, { ...options, files: [selected, options.files[1]] })
          return { shots, out, executed: !!window.escapeAttempt }
        },
        { template, options },
      )
      assert.equal(results.executed, false)
      assert.deepEqual(requests, [])
      for (const shot of results.shots) {
        assert.equal(shot.width, 40)
        assert.equal(shot.height, 24)
        assert.match(shot.image, /^data:image\/png;base64,iVBORw0KGgo/)
      }
      assert.deepEqual(
        payload(results.out)[0].versions,
        options.labels.map((label, i) => ({ label, total: null, image: results.shots[i].image })),
      )
    } finally {
      await browser.close()
    }
  },
)
