// Every sound is synthesized, so there is nothing to download.
const KEY = 'bingo-muted'
let muted = localStorage.getItem(KEY) === '1'
export const isMuted = () => muted
export function setMuted(m: boolean) { muted = m; localStorage.setItem(KEY, m ? '1' : '0') }

let ctx: AudioContext | undefined
function audio(): AudioContext | undefined {
  if (muted) return undefined
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume()
    return ctx
  } catch { return undefined }
}
function tone(a: AudioContext, f: number, at: number, len: number, vol = 0.16, type: OscillatorType = 'triangle') {
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at
  o.type = type; o.frequency.value = f
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + len)
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.05)
}
function noise(a: AudioContext, at: number, len: number, vol: number, freq: number, q = 1, sweep = 1) {
  const n = Math.ceil(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at
  s.buffer = b; f.type = 'bandpass'; f.Q.value = q
  f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * sweep, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.2); g.gain.linearRampToValueAtTime(0, t + len)
  s.connect(f).connect(g).connect(a.destination); s.start(t)
}
const claps = (a: AudioContext, from: number, len: number) => {
  for (let i = 0; i < len * 26; i++) noise(a, from + Math.random() * len, 0.05, 0.1 + Math.random() * 0.12, 1100 + Math.random() * 1200, 0.8)
}
export const sfx = {
  circle() { const a = audio(); if (!a) return; noise(a, 0, 0.2, 0.22, 2600, 1.4, 1.5); noise(a, 0.17, 0.22, 0.2, 3600, 1.4, 0.7) },
  erase() { const a = audio(); if (!a) return; for (let i = 0; i < 3; i++) noise(a, i * 0.09, 0.08, 0.16, 900, 0.8, 1.3) },
  rare() { const a = audio(); if (!a) return; [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(a, f, i * 0.09, 0.7, 0.12, 'sine')) },
  bingo() {
    const a = audio(); if (!a) return
    ;[[523, 0], [659, 0.13], [784, 0.26], [1047, 0.4]].forEach(([f, t]) => tone(a, f, t, 0.35))
    ;[523, 659, 784, 1047].forEach((f) => tone(a, f, 0.62, 1.2, 0.1)); claps(a, 0.5, 1.8)
  },
  blackout() {
    const a = audio(); if (!a) return
    ;[392, 523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => tone(a, f, i * 0.15, 0.4))
    for (const [t, ch] of [[1.3, [523, 659, 784]], [1.8, [587, 740, 880]], [2.3, [659, 784, 1047, 1319]]] as [number, number[]][]) ch.forEach((f) => tone(a, f, t, 1.3, 0.1))
    for (let i = 0; i < 6; i++) noise(a, 0.8 + i * 0.7, 0.7, 0.3, 260, 0.6, 0.4)
    claps(a, 1.2, 4)
  },
}
