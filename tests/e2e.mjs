// Plays the built app on an emulated iPhone: npm run build && npm run test:e2e
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const OUT = process.env.SHOTS || `${tmpdir()}/family-bingo`, PORT = 4600, URL = `http://localhost:${PORT}/`
mkdirSync(OUT, { recursive: true })
const server = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT, FAMILY_CODE: 'x', ANTHROPIC_API_KEY: 'x', GEMINI_API_KEY: 'x' }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((r) => server.stdout.once('data', r))
const browser = await chromium.launch()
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
const noSideways = async (w) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${w} scrolls sideways`)

try {
  // AI replies are faked so the whole path runs without keys.
  const dot = `data:image/png;base64,${await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 200); x.fillStyle = '#000'; x.beginPath(); x.arc(100, 100, 60, 0, 7); x.fill(); return c.toDataURL().split(',')[1] })}`
  await ctx.route('**/api/ideas', (r) => (r.request().headers()['x-family-code'] === 'good' ? r.fulfill({ json: { ideas: [{ name: 'Snow Groomer', odds: 2, kind: 'thing' }, { name: 'Moose', odds: 3, kind: 'animal' }] } }) : r.fulfill({ status: 401, json: { error: 'x' } })))
  await ctx.route('**/api/draw', (r) => r.fulfill({ json: { image: dot } }))

  await page.goto(URL)
  await btn('Make your first board').waitFor(); await page.waitForTimeout(300); await shot('01-home-empty')
  await btn('Make your first board').click()
  await btn('Lake City').click()
  assert.equal(await btn('Winter').getAttribute('aria-pressed'), 'true')
  assert.equal(await btn('Yes').getAttribute('aria-pressed'), 'true')
  await shot('02-where', { fullPage: true }); await noSideways('where')
  await btn('Next').click()
  await page.getByRole('heading', { name: 'Your 24 squares' }).waitFor()
  assert.equal(await page.locator('.chosen button').count(), 24)
  await page.waitForTimeout(300); await shot('03-squares', { fullPage: true }); await noSideways('squares')
  step('Lake City in December starts snowy with 24 squares')

  await btn('Ask AI for Lake City ideas').click()
  await page.getByRole('textbox', { name: 'Code' }).fill('good'); await btn('Save code').click()
  await page.getByText('1 new ideas').or(page.getByText('new idea')).first().waitFor()
  await btn(/^Take off/).first().click()
  assert.equal(await btn('Choose 1 more').isDisabled(), true)
  await btn('Add Snow Groomer').click()
  step('AI idea is drawn, saved and added; duplicate Moose is skipped')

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
  await page.setViewportSize(phone.viewport)
  step('no built-in name breaks mid-word')

  const cell = (n) => page.locator('.cell').nth(n)
  const party = page.locator('.celebrate')
  const settle = async () => { await page.waitForTimeout(800); while (await party.count()) { await party.first().click(); await page.waitForTimeout(60) } }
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
  await page.waitForTimeout(1700); await shot('06-bingo'); await settle()
  assert.equal(await page.locator('.cell.won').count(), 5)
  await page.locator('.bonus button').first().click()
  await page.locator('.celebrate.rare').waitFor(); await page.waitForTimeout(900); await shot('07-rare'); await settle()
  await page.locator('.bonus button').last().click()
  await page.getByLabel('What should everyone watch for?').fill('Yeti'); await btn('Add it').click()
  await btn('Yeti').waitFor()
  step('bingo and rare sighting celebrate, play continues, write-in works')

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
  await btn('Close').click()
  step('card renders blank and marked, and prints')

  const found = () => page.locator('.cell[aria-pressed=true]').count()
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
  await page.reload(); await ctx.setOffline(true); server.kill(); await page.reload()
  await btn(/Keep playing/).waitFor(); await page.waitForTimeout(300); await shot('09-home')
  await btn(/Keep playing/).click()
  assert.equal(await found(), n0)
  const broken = () => page.$$eval('img.ink', (l) => l.filter((i) => i.complete && !i.naturalWidth).length)
  await page.waitForTimeout(400); assert.equal(await broken(), 0)
  step('everything is still there with the server gone and no signal')

  for (let i = 0; i < 25; i++) if (i !== 12 && (await cell(i).getAttribute('aria-pressed')) === 'false') {
    await cell(i).click()
    if ((await found()) === 24) break
    await settle()
  }
  await page.locator('.celebrate.blackout').waitFor(); await page.waitForTimeout(3200); await shot('10-blackout'); await settle()
  step('blackout finale plays')

  await btn('Home').click(); await btn('Start a new board').click()
  assert.equal(await btn(/^Ask AI/).count(), 0)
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
  await btn('Our squares').click(); assert.equal(await page.getByText('For Lake City').count(), 1); await shot('14-library'); await btn('Home').click()
  await btn('Settings').click(); await shot('15-settings', { fullPage: true })
  const [bk] = await Promise.all([page.waitForEvent('download'), btn('Save a backup').click()]); await bk.saveAs(`${OUT}/backup.json`)
  await btn('Home').click(); await btn(/Keep playing/).click(); await btn('Menu').click(); await btn('Delete this board').click(); await btn('Delete board and photos').click()
  assert.equal(await page.getByText('Moab').count(), 0)
  await btn('Settings').click()
  const restore = async (f) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), btn('Restore a backup').click()]); await c.setFiles(f) }
  await restore(`${OUT}/p.jpg`); await page.getByText("isn't a Family Bingo backup").waitFor()
  await restore(`${OUT}/backup.json`); await page.getByText('Restored 2 boards.').waitFor(); await btn('Home').click()
  await page.getByText('Moab').first().waitFor()
  step('backup, delete and restore round-trip')
  assert.deepEqual(problems, [])
  console.log('\nAll good. Screenshots in', OUT)
} catch (e) {
  await shot('failure').catch(() => {}); console.error('\nFAILED', e, problems); process.exitCode = 1
} finally { await browser.close(); server.kill(); rmSync(`${OUT}/p.jpg`, { force: true }) }
