import { useEffect, useMemo, useRef } from 'react'
import type { Celebration } from '../lib/game'
import { shuffle } from '../lib/game'
import { sfx } from '../lib/sound'
import { Ink } from './ui'
import bingoUrl from '../bingo.webp'

const COLORS = ['#d9412b', '#f0a52b', '#2f7f6d', '#2c6fa8', '#e77fa0', '#7a4f9c', '#f6d54a']
const PARADE = ['moose', 'elk', 'beaver', 'coyote', 'buck', 'squirrel', 'fox', 'bison', 'rabbit', 'duck']
const LENGTH = { rare: 3400, bingo: 5200, blackout: 10500 }

interface Bit { x: number; y: number; vx: number; vy: number; s: number; r: number; vr: number; c: string; round: boolean; life: number }

export function Celebrate({ what, icons, onDone }: { what: Celebration; icons: string[]; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const type = what.type
  const marchers = useMemo(() => {
    const own = icons.filter((i) => PARADE.includes(i))
    const cast = [...new Set([...shuffle(own), ...shuffle(PARADE)])]
    return type === 'blackout' ? cast.slice(0, 7) : cast.slice(0, 3)
  }, [icons, type])

  useEffect(() => {
    sfx[type]()
    const end = setTimeout(() => done.current(), LENGTH[type])
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') done.current() }
    window.addEventListener('keydown', esc)
    const cleanup = () => { clearTimeout(end); window.removeEventListener('keydown', esc) }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return cleanup

    const c = canvas.current!, x = c.getContext('2d')!, k = Math.min(devicePixelRatio, 2)
    const w = innerWidth, h = innerHeight
    c.width = w * k; c.height = h * k; x.scale(k, k)
    let bits: Bit[] = []
    const burst = (bx: number, by: number, n: number, power: number, aim?: number) => {
      for (let i = 0; i < n; i++) {
        const a = aim === undefined ? Math.random() * Math.PI * 2 : aim + (Math.random() - 0.5) * 1.1
        const v = power * (0.35 + Math.random() * 0.65)
        bits.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, c: COLORS[Math.floor(Math.random() * COLORS.length)], round: Math.random() < 0.3, life: 1 })
      }
    }
    const cue: [number, () => void][] = []
    if (type === 'rare') cue.push([150, () => burst(w / 2, h * 0.42, 70, 11)])
    else {
      const rounds = type === 'bingo' ? 3 : 4
      for (let i = 0; i < rounds; i++) cue.push([i * 650, () => { burst(0, h * 0.85, 55, 21, -1.05); burst(w, h * 0.85, 55, 21, -2.09) }])
      if (type === 'blackout') for (let i = 0; i < 14; i++) cue.push([900 + i * 520, () => burst(w * (0.15 + Math.random() * 0.7), h * (0.1 + Math.random() * 0.4), 46, 9)])
    }
    const start = performance.now()
    let last = start, frame = 0
    const tick = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.7); last = now
      while (cue.length && now - start > cue[0][0]) cue.shift()![1]()
      x.clearRect(0, 0, w, h)
      for (const b of bits) {
        b.vy += 0.24 * dt; b.vx *= 0.985 ** dt; b.vy *= 0.985 ** dt
        b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.life -= 0.0055 * dt
        x.save(); x.globalAlpha = Math.max(0, Math.min(1, b.life * 3)); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c
        if (b.round) { x.beginPath(); x.arc(0, 0, b.s / 2, 0, 7); x.fill() } else x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s * 0.5 * Math.abs(Math.cos(b.r * 1.7)) + 1)
        x.restore()
      }
      bits = bits.filter((b) => b.life > 0 && b.y < h + 30)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => { cleanup(); cancelAnimationFrame(frame) }
  }, [type])

  return (
    <button className={`celebrate ${type}`} onClick={onDone} aria-label="Keep playing">
      <canvas ref={canvas} />
      <span className="burst" aria-live="assertive">
        {what.type === 'rare' ? (
          <><span className="script">Rare sighting!</span><Ink icon={what.icon} className="star" /><strong>{what.name}</strong></>
        ) : (
          <>
            <span className="script">{type === 'blackout' ? 'You found them all!' : what.type === 'bingo' && what.lines > 1 ? ['', '', 'Double', 'Triple', 'Quadruple'][what.lines] ?? 'Super' : 'You got a'}</span>
            <img className="word" src={bingoUrl} alt="Bingo!" />
            <strong>{what.type === 'blackout' ? 'Every square circled' : what.total > 1 ? `${what.total} bingos so far` : 'Your first bingo!'}</strong>
            {what.type === 'bingo' && <span className="togo">{what.left} more to fill the board</span>}
          </>
        )}
      </span>
      {type !== 'rare' && (
        <span className="parade" aria-hidden="true">
          {marchers.map((m, i) => <span key={m} style={{ animationDelay: `${i * (type === "blackout" ? 0.95 : 0.55)}s` }}><Ink icon={m} /></span>)}
        </span>
      )}
      <span className="hint">Tap to keep playing</span>
    </button>
  )
}
