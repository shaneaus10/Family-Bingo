// Builds the app, serves it the way GitHub Pages does, and plays it on an emulated iPhone: npm run test:e2e
import { createRequire } from 'node:module'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const OUT = process.env.SHOTS || `${tmpdir()}/family-bingo`, BASE = '/Family-Bingo/'
mkdirSync(OUT, { recursive: true })

// Two published versions: today's app, and a later one with a square added to the library.
const work = mkdtempSync(join(tmpdir(), 'family-bingo-'))
const run = promisify(execFile)
const build = (cwd, out) => run(process.execPath, [join(process.cwd(), 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir'], { cwd, env: { ...process.env, BASE_PATH: BASE } })
const v1 = join(work, 'v1'), v2 = join(work, 'v2')
const later = join(work, 'later'); mkdirSync(later)
for (const f of ['src', 'public', 'index.html', 'vite.config.ts', 'tsconfig.json', 'package.json']) cpSync(f, join(later, f), { recursive: true })
symlinkSync(join(process.cwd(), 'node_modules'), join(later, 'node_modules'))
const list = join(later, 'src/data/items.ts'), was = readFileSync(list, 'utf8'), row = was.match(/^  \['moose', .*$/m)[0]
writeFileSync(list, was.replace(row, `${row}\n${row.replace("'moose'", "'testmoose'").replace("'Moose'", "'Dancing Moose'")}`))
await Promise.all([build(process.cwd(), v1), build(later, v2)])

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' }
const browser = await chromium.launch()

/** One family's phone: its own storage, its own copy of the website, its own signal. */
async function story(name, PORT, tell) {
const URL = `http://localhost:${PORT}${BASE}`
let site = v1, server
const start = () => new Promise((ok) => {
  server = createServer((q, r) => {
    const path = new globalThis.URL(q.url, URL).pathname
    const file = path.startsWith(BASE) ? join(site, path.slice(BASE.length) || 'index.html') : ''
    if (!file || !existsSync(file) || statSync(file).isDirectory()) { r.writeHead(404); return r.end() }
    r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(readFileSync(file))
  }).listen(PORT, ok)
})
const stop = () => { server.closeAllConnections(); server.close() }
await start()
const { defaultBrowserType: _, ...phone } = devices['iPhone 15']
const ctx = await browser.newContext({ ...phone, deviceScaleFactor: 2, serviceWorkers: 'allow', acceptDownloads: true })
const page = await ctx.newPage()
const problems = []
page.on('pageerror', (e) => problems.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) problems.push(m.text()) })
await page.clock.install({ time: new Date('2026-12-31T10:00:00') })
await page.clock.resume()
const shot = (n, o = {}) => page.screenshot({ path: `${OUT}/${n}.png`, ...o })
const btn = (name, o = {}) => page.getByRole('button', { name, ...o })
const step = (s) => console.log('ok  ', s)
const boards = () => page.getByText('Moab').count()
const broken = () => page.$$eval('img.ink', (l) => l.filter((i) => i.complete && !i.naturalWidth).length)
const publish = (v) => { site = v }
const cell = (n) => page.locator('.cell').nth(n)
const party = page.locator('.celebrate')
const settle = async () => { await page.waitForTimeout(800); while (await party.count()) { await party.first().click(); await page.waitForTimeout(60) } }
const found = () => page.locator('.cell[aria-pressed=true]').count()
const noSideways = async (w) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${w} scrolls sideways`)

try {
  await tell({ URL, ctx, page, shot, btn, step, noSideways, start, stop, publish, boards, broken, cell, party, settle, found })
  assert.deepEqual(problems, [])
} catch (e) {
  await shot(`failure-${name}`).catch(() => {}); console.error(`\nFAILED: ${name}`, e, problems); process.exitCode = 1
} finally { await ctx.close(); stop() }
}

async function playing({ URL, page, shot, btn, step, noSideways, cell, party, settle, found }) {
  await page.goto(URL)
  await btn('Make your first board').waitFor(); await page.waitForTimeout(300); await shot('01-home-empty')
  await btn('Make your first board').click()
  await btn('Lake City').click()
  assert.equal(await btn('Winter').getAttribute('aria-pressed'), 'true')
  assert.equal(await btn('Yes').getAttribute('aria-pressed'), 'true')
  assert.equal(await btn('Balanced').getAttribute('aria-pressed'), 'true')
  await shot('02-where', { fullPage: true }); await noSideways('where')
  await btn('Next').click()
  await page.getByRole('heading', { name: 'Your 24 squares' }).waitFor()
  assert.equal(await page.locator('.chosen button').count(), 24)
  await page.waitForTimeout(300); await shot('03-squares', { fullPage: true }); await noSideways('squares')
  step('Lake City in December starts snowy with 24 squares')

  await btn(/^Take off/).first().click()
  await btn('Make a new square').click()
  await page.getByLabel('What are you looking for?').fill("Grandpa's Snowmobile")
  await page.waitForTimeout(150); await shot('04-new-square')
  assert.equal(await btn('snowmobile', { exact: true }).getAttribute('aria-pressed'), 'true')
  await btn('Add square', { exact: true }).click()
  await btn('Shuffle and play').click()
  await page.locator('.cell').first().waitFor(); await page.waitForTimeout(1300)
  assert.equal(await page.locator('.cell').count(), 25)
  await shot('05-board', { fullPage: true }); await noSideways('board')
  const clipped = await page.$$eval('.label', (l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
  assert.deepEqual(clipped, [], 'labels overflow')
  step('custom square matched its drawing; board dealt')
  // Try every built-in name in a real cell, on this phone and on a small one.
  const names = [...(await import('node:fs')).readFileSync('src/data/items.ts', 'utf8').matchAll(/^  \['[\w-]+', (['"])(.+?)\1, '[apxlso]'/gm)].map((m) => m[2])
  assert.ok(names.length > 170)
  for (const width of [393, 375]) {
    await page.setViewportSize({ width, height: 700 })
    const broken = await page.evaluate((all) => {
      const l = document.querySelector('.label'), was = [l.textContent, l.style.cssText]
      const bad = all.filter((n) => { const w = Math.max(...n.split(/[\s-]+/).map((x) => x.length)); l.textContent = n; l.style.cssText = `overflow-wrap: normal; width: 100%; ${w > 9 ? `font-size: calc(var(--label) * ${9.4 / w})` : ''}`; return l.scrollWidth > l.clientWidth })
      l.firstChild.data = was[0]; l.style.cssText = was[1]; return bad
    }, names)
    assert.deepEqual(broken, [], `names break mid-word at ${width}px`)
  }
  await page.setViewportSize(devices['iPhone 15'].viewport)
  step('no built-in name breaks mid-word')

  await cell(0).click(); await page.waitForTimeout(700)
  assert.equal(await cell(0).getAttribute('aria-pressed'), 'true'); await settle()
  await btn('Undo').click()
  assert.equal(await cell(0).getAttribute('aria-pressed'), 'false')
  await cell(0).click(); await settle(); await cell(0).click(); await btn('Erase circle').click()
  assert.equal(await cell(0).getAttribute('aria-pressed'), 'false')
  step('a circle can be undone or erased')

  for (const n of [10, 11, 13]) { await cell(n).click(); await settle() }
  await cell(14).click()
  await page.locator('.celebrate.bingo').waitFor({ timeout: 6000 }).catch(async () => { await party.first().click(); await page.locator('.celebrate.bingo').waitFor() })
  await page.getByText('Your first bingo!').waitFor(); await page.waitForTimeout(1700); await shot('06-bingo'); await settle()
  assert.equal(await page.locator('.cell.won').count(), 5)
  await page.locator('.bonus button').first().click()
  await page.locator('.celebrate.rare').waitFor(); await page.waitForTimeout(900); await shot('07-rare'); await settle()
  await page.locator('.bonus button').last().click()
  await page.getByLabel('What should everyone watch for?').fill('Yeti'); await btn('Add it').click()
  await btn('Yeti').waitFor()
  step('bingo and rare sighting celebrate, play continues, write-in works')

  for (let i = 0; i < 25; i++) if (i !== 12 && (await cell(i).getAttribute('aria-pressed')) === 'false') {
    await cell(i).click()
    if ((await found()) === 24) break
    await settle()
  }
  await page.locator('.celebrate.blackout').waitFor(); await page.waitForTimeout(3200); await shot('10-blackout'); await settle()
  step('blackout finale plays')
}

async function trips({ URL, ctx, page, shot, btn, step, stop, broken, cell, settle, found }) {
  await page.goto(URL); await btn('Make your first board').click(); await btn('Lake City').click(); await btn('Next').click()
  await btn('Shuffle and play').click(); await page.locator('.cell').first().waitFor()
  await cell(20).click(); await settle()
  const pic = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#7fb2d9'; x.fillRect(0, 0, 1600, 700); x.fillStyle = '#eef'; x.fillRect(0, 700, 1600, 500); return c.toDataURL('image/jpeg').split(',')[1] })
  writeFileSync(`${OUT}/p.jpg`, Buffer.from(pic, 'base64'))
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), btn('Add photo').click()])
  await chooser.setFiles(`${OUT}/p.jpg`)
  await page.locator('.photo').waitFor(); await shot('08-photo'); await btn('Close').click()
  step('photo attaches to a find')

  await btn('Menu').click(); await btn('Print or share the card').click()
  await page.locator('.preview img').waitFor()
  const grab = async (n) => { const [d] = await Promise.all([page.waitForEvent('download'), btn('Share or save as a picture').click()]); await d.saveAs(`${OUT}/${n}.png`) }
  await grab('card-blank'); await btn('With our circles').click(); await page.waitForTimeout(100); await page.locator('.preview img').waitFor(); await grab('card-marked')
  writeFileSync(`${OUT}/print.pdf`, await page.pdf({ preferCSSPageSize: true }))
  await btn('Blank card').click(); await btn('3', { exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.printonly img').length === 3)
  writeFileSync(`${OUT}/print-3.pdf`, await page.pdf({ preferCSSPageSize: true })); await page.waitForTimeout(200); await shot('08b-print')
  const pages = (f) => (readFileSync(`${OUT}/${f}.pdf`, 'latin1').match(/\/Type\s*\/Page\b/g) ?? []).length
  assert.equal(pages('print'), 1); assert.equal(pages('print-3'), 3)
  const files = [], keep = (d) => files.push(d); page.on('download', keep)
  await btn('Share or save as pictures').click(); for (let i = 0; i < 100 && files.length < 3; i++) await page.waitForTimeout(50)
  page.off('download', keep)
  const prints = await Promise.all(files.map(async (d) => readFileSync(await d.path()).toString('base64')))
  assert.equal(new Set(prints).size, 3, 'each card is different')
  await btn('Close').click()
  step('card renders blank and marked, and prints one page each, up to several different cards')

  const n0 = await found()
  await btn('Menu').click(); await btn(/Shuffle the board/).click(); assert.equal(await found(), n0)
  await btn('Menu').click(); await btn('Swap squares').click()
  const target = page.locator('.cell[aria-pressed=false]').first(), old = await target.innerText()
  await target.click(); await page.locator('.sheet .picks button').first().click()
  await btn('Done swapping').click()
  assert.equal(await page.locator('.label', { hasText: new RegExp(`^${old.trim()}$`) }).count(), 0)
  step('mid-game shuffle keeps finds; a square can be swapped')

  // Offline: reload with no network at all, straight from the phone's storage.
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(async () => { for (const k of await caches.keys()) if ((await (await caches.open(k)).keys()).length > 185) return true; return false }, null, { timeout: 30000 })
  await page.reload(); await ctx.setOffline(true); stop(); await page.reload()
  await btn(/Keep playing/).waitFor(); await page.waitForTimeout(300); await shot('09-home')
  await btn(/Keep playing/).click()
  assert.equal(await found(), n0)
  await page.waitForTimeout(400); assert.equal(await broken(), 0)
  step('everything is still there with the server gone and no signal')

  await btn('Home').click(); await btn('Start a new board').click()
  await page.getByLabel('Place').fill('Moab'); await page.getByLabel('When').fill('2027-04-10')
  await btn('Next').click(); await shot('11-reuse')
  await btn(/Swap \d+ that don't fit/).click()
  assert.equal(await page.locator('.chosen button').count(), 24)
  await page.getByRole('button', { name: 'Start from' }).click(); await btn(/A new board/).click()
  assert.equal(await page.getByRole('button', { name: /(Take off|Add) Rock Arch/ }).count(), 1)
  assert.equal(await page.getByRole('button', { name: /(Take off|Add) Sledding/ }).count(), 0)
  await btn('Shuffle and play').click(); await page.waitForTimeout(1200); await shot('12-moab', { fullPage: true })
  assert.equal(await broken(), 0)
  await btn('Home').click()
  step('a Moab trip offline gets arches, and past boards can be reused')

  await btn('Memories').click(); await page.locator('.photos img').waitFor(); await shot('13-memories', { fullPage: true }); await btn('Home').click()

  // Three made-up trips: the cave was seen on every one, the glacier once.
  const past = (n, day, extra) => ({ id: `t${n}`, place: `Trip ${n}`, region: null, habitats: [], season: 'summer', snow: false, date: day, createdAt: Date.parse(`${day}T18:00Z`), cells: Array.from({ length: 25 }, (_, i) => ({ itemId: `x${i}`, name: `X${i}`, icon: 'moose', odds: 1, ...(i === 12 && { free: true }) })), bonus: ['Test Cave', ...extra].map((name) => ({ name, foundAt: Date.parse(`${day}T18:00Z`) })) })
  writeFileSync(`${OUT}/past.json`, JSON.stringify({ app: 'family-bingo', version: 1, items: [], photos: [], trips: [past(1, '2025-05-24', []), past(3, '2026-07-04', []), past(2, '2025-07-04', ['Test Glacier'])] }))
  await btn('Settings').click(); const [pick] = await Promise.all([page.waitForEvent('filechooser'), btn('Restore a backup').click()]); await pick.setFiles(`${OUT}/past.json`)
  await page.getByText('Restored 3 boards.').waitFor(); await btn('Home').click(); await btn('Memories').click()
  const cave = page.locator('.rares > li', { hasText: 'Test Cave' }), seen = cave.locator('ol li')
  assert.equal(await cave.count(), 1); assert.match(await cave.locator('summary').innerText(), /x3[\s\S]*Trip 3, Jul 4, 2026/); assert.equal(await seen.first().isVisible(), false)
  await cave.locator('summary').click()
  assert.deepEqual((await seen.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')), ['Jul 4, 2026 Trip 3', 'Jul 4, 2025 Trip 2', 'May 24, 2025 Trip 1'])
  assert.equal(await page.locator('.rares > li', { hasText: 'Test Glacier' }).locator('details').count(), 0)
  step('repeat rare sightings share one line that opens to every date')
  await btn('Home').click()
  const top = async (l) => (await l.boundingBox()).y
  const earlier = page.locator('.past li button').first()
  assert.ok(await top(btn('Settings')) < await top(page.locator('.past summary')))
  assert.equal(await earlier.isVisible(), false); await page.locator('.past summary').click()
  await earlier.click(); await page.locator('.cell').first().waitFor(); await btn('Home').click()
  step('past boards sit under the menu and open when tapped')
}

async function keeping({ URL, ctx, page, shot, btn, step, start, stop, publish, boards, broken }) {
  // Two boards to look after.
  await page.goto(URL); await btn('Our squares').click(); await btn('Make a new square').click()
  await page.getByLabel('What are you looking for?').fill("Grandpa's Snowmobile"); await btn('Summer').click(); await btn('Add square', { exact: true }).click(); await btn('Home').click()
  for (const [place, date] of [['Lake City', '2026-12-31'], ['Moab', '2027-04-10']]) {
    await btn(/Make your first board|Start a new board/).click(); await page.getByLabel('Place').fill(place); await page.getByLabel('When').fill(date); await btn('Next').click()
    const fresh = btn(/A new board/), deal = btn('Shuffle and play'); await fresh.or(deal).waitFor(); if (await fresh.count()) await fresh.click()
    await deal.click(); await btn('Home').click()
  }
  assert.equal(await boards(), 1)

  await btn('Our squares').click(); assert.equal(await page.getByText("Grandpa's Snowmobile").count(), 1); await shot('14-library')
  await page.getByLabel('Search all squares').fill('jeep'); await btn('Jeep', { exact: true }).click()
  await btn('No, leave it off').click(); await page.waitForTimeout(200); await shot('14b-edit'); await btn('Save changes').click()
  assert.equal(await page.locator('.picks .left').count(), 1); await btn('Home').click()
  await btn('Start a new board').click(); await page.getByLabel('Place').fill('Moab'); await page.getByLabel('When').fill('2027-04-10'); await btn('Tricky').click()
  await btn('Next').click(); await btn(/A new board/).click()
  assert.equal(await btn(/(Take off|Add) Jeep/).count(), 0)
  assert.ok(await page.locator('.chosen em').count() >= 5, 'tricky boards have more rare finds')
  await btn('Start from').click(); await btn('Place').click(); await btn('Home').click(); await btn('Our squares').click()
  await page.getByLabel('Search all squares').fill('jeep'); await btn(/^Jeep/).click(); await btn('Put it back how it came').click()
  assert.equal(await page.locator('.picks .left').count(), 0); await btn('Home').click()
  step('a built-in square can be left off and put back; tricky boards are harder')
  await btn('Settings').click(); await shot('15-settings', { fullPage: true })
  const [bk] = await Promise.all([page.waitForEvent('download'), btn('Save a backup').click()]); await bk.saveAs(`${OUT}/backup.json`)
  await btn('Home').click(); await btn(/Keep playing/).click(); await btn('Menu').click(); await btn('Delete this board').click(); await btn('Delete board and photos').click()
  assert.equal(await page.getByText('Moab').count(), 0)
  await btn('Settings').click()
  const restore = async (f) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), btn('Restore a backup').click()]); await c.setFiles(f) }
  writeFileSync(`${OUT}/other.json`, '{"app":"something else"}')
  await restore(`${OUT}/other.json`); await page.getByText("isn't a Family Bingo backup").waitFor()
  await restore(`${OUT}/backup.json`); await page.getByText('Restored 2 boards.').waitFor(); await btn('Home').click()
  await page.getByText('Moab').first().waitFor()
  step('backup, delete and restore round-trip')

  // Refresh app
  const refresh = async () => { await btn('Settings').click(); await btn('Refresh app').click() }
  const kept = await boards()
  await page.evaluate(() => navigator.serviceWorker.ready); await ctx.setOffline(true); stop()
  await refresh(); await page.getByText('Refreshing needs internet').waitFor(); await btn('Home').click()
  assert.equal(await boards(), kept)
  await ctx.setOffline(false); await start()
  await refresh(); await page.getByText('You have the newest version.').waitFor(); assert.equal(await boards(), kept)
  step('refresh is harmless with no signal, and says when there is nothing new')

  publish(v2); const lost = join(v2, 'icons/moose.webp')
  // Clear one stored drawing from the phone so the new version must download it, then make that download fail.
  await page.evaluate(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) if (/icons\/moose\.webp/.test(q.url)) await c.delete(q) } })
  renameSync(lost, `${lost}.off`)
  await refresh(); await page.getByText("didn't finish downloading").waitFor({ timeout: 30000 }); await shot('16-refresh-failed')
  await page.reload(); await btn('Our squares').click()
  assert.equal(await page.getByText('Dancing Moose').count(), 0); await btn('Home').click(); assert.equal(await boards(), kept)
  step('an update that breaks partway leaves the old app working')

  renameSync(`${lost}.off`, lost)
  await refresh(); await page.getByText('Updated to the newest version.').waitFor({ timeout: 30000 }); await shot('17-updated')
  assert.equal(await boards(), kept)
  await ctx.setOffline(true); stop(); await page.reload()
  await btn('Our squares').click(); await page.getByText('Dancing Moose').waitFor(); await btn('Home').click()
  assert.equal(await boards(), kept); assert.equal(await broken(), 0)
  await btn(/Keep playing/).click(); await page.locator('.cell').first().waitFor()
  step('refresh brings in a new square, keeps every board, and works offline afterwards')
}

await Promise.all([story('playing', 4600, playing), story('trips', 4602, trips), story('keeping', 4601, keeping)])
await browser.close(); rmSync(work, { recursive: true, force: true })
if (!process.exitCode) console.log('\nAll good. Screenshots in', OUT)
