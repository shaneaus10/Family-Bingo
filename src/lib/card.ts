import type { Conditions, Trip } from './types'
import { headerArt } from './game'
import { iconUrl, loadImage } from './icons'
import bingoUrl from '../bingo.webp'

// Coordinates below are measured from the family's original 912 x 1168 cards, scaled to Letter at 300 dpi.
const W = 2550, HGT = 3300, K = W / 912, TOP = (HGT - 1168 * K) / 2
const X = [85, 233.5, 381.5, 530, 678.5, 827], Y = [269, 417.5, 576, 724.5, 872.5, 1020.5]
const INK = '#1a1a1a', RED = '#a8321e'
const SANS = '"Alegreya Sans", sans-serif', SCRIPT = '"La Belle Aurore", cursive'

export const CIRCLES = [
  'M52 7C24 5 5 24 6 51C7 79 27 95 53 94C80 93 96 73 94 47C92 22 73 5 44 9C36 10 29 13 24 18',
  'M38 8C14 15 3 36 7 60C11 84 34 97 60 92C85 87 98 65 93 41C88 17 65 3 37 9C31 11 25 15 21 20',
  'M60 6C32 1 8 18 6 46C4 74 22 94 49 95C77 96 97 78 95 50C93 25 76 8 50 7C42 7 35 9 30 12',
  'M46 6C19 9 4 30 7 56C10 82 31 96 57 93C83 90 97 68 93 43C89 20 69 6 42 8C35 9 30 12 26 16',
]

/** Break a label into at most two balanced lines. */
export function wrapLabel(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  if (ctx.measureText(text).width <= max || !text.includes(' ')) return [text]
  const w = text.split(' ')
  let best = [text], bw = Infinity
  for (let i = 1; i < w.length; i++) {
    const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(...l.map((s) => ctx.measureText(s).width))
    if (m < bw) { bw = m; best = l }
  }
  return best
}

/** The round free-space badge, with the trip's name lettered around it. */
export async function drawBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, trip: Conditions) {
  const s = r / 100
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s)
  ctx.strokeStyle = ctx.fillStyle = INK
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 97, 0, 7); ctx.stroke()
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.stroke()
  const arc = (text: string, top: boolean, maxAngle: number) => {
    let size = 23
    const spread = () => { ctx.font = `800 ${size}px ${SANS}`; return [...text].reduce((a, c) => a + ctx.measureText(c).width + 2, 0) / 76 }
    while (spread() > maxAngle && size > 9) size--
    let a = -spread() / 2
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (const ch of text) {
      const w = (ctx.measureText(ch).width + 2) / 76
      a += w / 2
      ctx.save(); ctx.rotate(top ? a : -a); ctx.translate(0, top ? -76 : 76); ctx.fillText(ch, 0, 0); ctx.restore()
      a += w / 2
    }
  }
  arc(trip.place.toUpperCase(), true, 3.6)
  arc('FREE SPACE', false, 1.7)
  const im = await loadImage(iconUrl(headerArt(trip)[1])).catch(() => null)
  if (im) { const k = Math.min(100 / im.width, 78 / im.height), w = im.width * k, h = im.height * k; ctx.drawImage(im, -w / 2, -h / 2, w, h) }
  ctx.restore()
}

export async function renderCard(trip: Trip, marks: boolean): Promise<HTMLCanvasElement> {
  await Promise.all([`800 40px ${SANS}`, `500 40px ${SANS}`, `40px ${SCRIPT}`].map((f) => document.fonts.load(f)))
  const c = document.createElement('canvas')
  c.width = W; c.height = HGT
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, HGT)
  x.translate(0, TOP); x.scale(K, K)
  x.imageSmoothingQuality = 'high'

  const fit = async (src: string, l: number, t: number, w: number, h: number) => {
    const im = await loadImage(src).catch(() => null)
    if (!im) return
    const k = Math.min(w / im.width, h / im.height)
    x.drawImage(im, l + (w - im.width * k) / 2, t + (h - im.height * k) / 2, im.width * k, im.height * k)
  }
  const [left, right] = headerArt(trip)
  await fit(iconUrl(left), 62, 78, 200, 134)
  await fit(iconUrl(right), 650, 78, 200, 134)
  await fit(bingoUrl, 304, 132, 305, 78)

  x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
  x.font = `62px ${SCRIPT}`
  const title = x.measureText(trip.place).width > 370 ? wrapLabel(x, trip.place, 370) : [trip.place]
  let size = title.length > 1 ? 46 : 62
  do { x.font = `${size}px ${SCRIPT}`; size -= 2 } while (title.some((l) => x.measureText(l).width > 370) && size > 20)
  title.forEach((l, i) => x.fillText(l, 456, title.length > 1 ? 72 + i * 42 : 108))
  x.font = `500 28px ${SANS}`; x.fillText('Scavenger Hunt', 456, 247)

  x.strokeStyle = '#a5a49f'; x.lineWidth = 1.6
  for (const v of X) { x.beginPath(); x.moveTo(v, Y[0]); x.lineTo(v, Y[5]); x.stroke() }
  for (const v of Y) { x.beginPath(); x.moveTo(X[0], v); x.lineTo(X[5], v); x.stroke() }

  const ring = (i: number, l: number, t: number, w: number, h: number) => {
    x.save(); x.translate(l, t); x.scale(w / 100, h / 100)
    x.strokeStyle = RED; x.lineWidth = 3; x.lineCap = 'round'; x.stroke(new Path2D(CIRCLES[i % 4])); x.restore()
  }
  for (const [i, cell] of trip.cells.entries()) {
    const l = X[i % 5], t = Y[Math.floor(i / 5)], w = X[(i % 5) + 1] - l, h = Y[Math.floor(i / 5) + 1] - t
    if (cell.free) { await drawBadge(x, l + w / 2, t + h / 2, 66, trip); continue }
    let f = 23
    x.fillStyle = INK; x.textAlign = 'center'
    x.font = `500 ${f}px ${SANS}`
    const lines = wrapLabel(x, cell.name, w - 10)
    while (lines.some((s) => x.measureText(s).width > w - 8) && f > 11) x.font = `500 ${--f}px ${SANS}`
    const lh = f * 0.98, textTop = t + h - 14 - lh * (lines.length - 1)
    lines.forEach((s, n) => x.fillText(s, l + w / 2, textTop + n * lh))
    await fit(iconUrl(cell.icon), l + 16, t + 9, w - 32, textTop - f - t - 11)
    if (marks && cell.foundAt) ring(i, l + 3, t + 3, w - 6, h - 6)
  }

  x.textAlign = 'left'; x.fillStyle = INK; x.font = `500 22px ${SANS}`
  x.fillText('Bonus:', 85, 1053); x.fillRect(85, 1056, x.measureText('Bonus:').width, 1.2)
  // The paper card has two rows; a longer list from an older board gets a third.
  const rows = trip.bonus.length > 8 ? 3 : 2
  trip.bonus.slice(0, 12).forEach((b, i) => {
    const l = 88 + Math.floor(i / rows) * 193, t = 1072 + (i % rows) * (rows === 3 ? 32 : 48)
    x.strokeStyle = INK; x.lineWidth = 1.8; x.beginPath(); x.roundRect(l, t, 19, 19, 4); x.stroke()
    if (b.name) {
      let f = 22
      do x.font = `500 ${f--}px ${SANS}`; while (x.measureText(b.name).width > 145 && f > 11)
      x.fillText(b.name, l + 41, t + 16)
    } else x.fillRect(l + 34, t + 18, 116, 1.4)
    if (marks && b.foundAt) { x.save(); x.strokeStyle = RED; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(l + 3, t + 9); x.lineTo(l + 9, t + 16); x.lineTo(l + 23, t - 5); x.stroke(); x.restore() }
  })
  return c
}

export const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, bad) => c.toBlob((b) => {
    c.width = c.height = 0 // iPhones run out of canvas memory if several big cards are kept around
    if (b) ok(b); else bad(new Error('Could not make the card image.'))
  }, 'image/png'))

/** Share sheet on a phone (Print, Save Image, AirDrop…), plain download elsewhere. */
export async function shareFiles(files: File[]) {
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  for (const f of files) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f); a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
  }
}
