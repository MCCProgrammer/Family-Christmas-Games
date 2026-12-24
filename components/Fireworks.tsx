import { useEffect } from 'react'
import confetti from 'canvas-confetti'
import { finale, flight, laterRocket, rockets, type Rocket } from '../ceremony'

const palettes = [
  ['#ffd66b', '#fff6d5'],
  ['#ff6b6b', '#ffd0c2'],
  ['#6fffc4', '#e2fff4'],
  ['#7cc7ff', '#eaf6ff'],
  ['#ff9ae0', '#ffe9f8'],
]
type Spark = { angle: number; speed: number }
function sparks(shape: Rocket['shape']): Spark[] {
  if (shape === 'ring')
    return Array.from({ length: 80 }, (_, i) => ({
      angle: (i / 40) * Math.PI * 2,
      speed: i < 40 ? 1 : 0.55,
    }))
  if (shape === 'snowflake')
    return Array.from({ length: 6 }, (_, arm) => {
      const angle = (arm / 6) * Math.PI * 2 - Math.PI / 2
      return [
        ...Array.from({ length: 8 }, (_, i) => ({ angle, speed: (i + 1) / 8 })),
        // Two small branches on each arm.
        ...[-1, 1].flatMap((side) =>
          [0.12, 0.22].map((spread) => ({ angle: angle + side * spread, speed: 0.62 + spread })),
        ),
      ]
    }).flat()
  return Array.from({ length: shape === 'willow' ? 60 : 85 }, () => ({
    angle: Math.random() * Math.PI * 2,
    speed: 0.25 + 0.75 * Math.sqrt(Math.random()),
  }))
}

// Follows the shared clock, so each burst lands on its boom.
export default function Fireworks({ at, offset }: { at: number; offset: number }) {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const elapsed = () => Date.now() + offset - at
    const add = (name: string) => {
      const canvas = document.createElement('canvas')
      canvas.className = name
      canvas.setAttribute('aria-hidden', 'true')
      document.body.appendChild(canvas)
      return canvas
    }
    const canvas = add('fireworks')
    const ctx = canvas.getContext('2d')!
    let w = 0,
      h = 0
    const resize = () => {
      w = canvas.width = innerWidth
      h = canvas.height = innerHeight
    }
    resize()
    addEventListener('resize', resize)

    const shells = new Map<Rocket, Spark[]>()
    function draw(r: Rocket, now: number) {
      const [color, core] = palettes[r.hue % palettes.length]
      const x = r.x * w,
        y = r.y * h
      const width = Math.max(1.6, h / 420)
      if (now < r.at + flight) {
        const climb = (1 - (now - r.at) / flight) ** 2
        const top = y + (h - y) * climb
        const trail = ctx.createLinearGradient(0, top, 0, top + h * 0.12)
        trail.addColorStop(0, '#fff3cf')
        trail.addColorStop(1, '#ffb84d00')
        ctx.globalAlpha = 1
        ctx.strokeStyle = trail
        ctx.lineWidth = width * 1.5
        ctx.beginPath()
        ctx.moveTo(x, top)
        ctx.lineTo(x, top + h * 0.12)
        ctx.stroke()
        return
      }
      const age = (now - r.at - flight) / 1000
      const willow = r.shape === 'willow'
      const life = willow ? 2.5 : 1.9
      const radius = r.size * h
      if (age < 0.35) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
        glow.addColorStop(0, color)
        glow.addColorStop(1, 'transparent')
        ctx.globalAlpha = 0.4 * (1 - age / 0.35)
        ctx.fillStyle = glow
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      }
      if (!shells.has(r)) shells.set(r, sparks(r.shape))
      const travelled = (t: number) => radius * (1 - Math.exp((willow ? -1.5 : -2.4) * t))
      const drop = (t: number) => h * (willow ? 0.03 : 0.04) * t * t
      const tail = willow ? 0.9 : 0.13
      const bends = willow ? 6 : 1
      ctx.beginPath()
      shells.get(r)!.forEach(({ angle, speed }, i) => {
        // The last embers crackle.
        if (age > life * 0.6 && (i + Math.floor(now / 70)) % 3 === 0) return
        // Long tails follow the curve of the fall.
        for (let k = 0; k <= bends; k++) {
          const t = Math.max(0, age - tail * (1 - k / bends))
          const px = x + Math.cos(angle) * travelled(t) * speed
          const py = y + Math.sin(angle) * travelled(t) * speed + drop(t)
          if (k) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        }
      })
      const fade = Math.max(0, 1 - (age / life) ** 2)
      for (const [stroke, size, alpha] of [
        [willow ? '#ffb347' : color, 3.4, 0.28],
        [willow ? '#ffe2a0' : age < 0.45 ? core : color, 1.1, 1],
      ] as const) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = width * size
        ctx.globalAlpha = fade * alpha
        ctx.stroke()
      }
    }
    let frame = 0
    function loop() {
      const now = elapsed()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      const later = Math.max(0, Math.floor((now - finale - 5500) / 2300))
      for (const r of now < finale + 1500 ? rockets : [0, 1, 2].map((i) => laterCache(later + i)))
        if (now >= r.at && now < r.at + flight + 2700) draw(r, now)
      for (const r of shells.keys()) if (now > r.at + flight + 2700) shells.delete(r)
      frame = requestAnimationFrame(loop)
    }
    const upcoming = new Map<number, Rocket>()
    function laterCache(i: number) {
      if (!upcoming.has(i)) upcoming.set(i, laterRocket(i))
      upcoming.delete(i - 3)
      return upcoming.get(i)!
    }
    frame = requestAnimationFrame(loop)

    const paper = add('fireworks confetti')
    // Render on the page so confetti works under the room's local-only CSP.
    const launch = confetti.create(paper, { resize: true, useWorker: false })
    const colors = ['#ffd66b', '#d33e32', '#24735b', '#fff9e9', '#7cc7ff']
    const cannons = () => {
      for (const x of [0, 1])
        void launch({
          particleCount: 90,
          angle: x ? 120 : 60,
          spread: 62,
          startVelocity: innerHeight / 14,
          ticks: 320,
          gravity: 0.85,
          scalar: 1.25,
          origin: { x, y: 0.8 },
          colors,
        })
    }
    const timers: number[] = []
    const cue = (ms: number, run: () => void) => {
      const wait = ms - elapsed()
      if (wait > -400) timers.push(window.setTimeout(run, Math.max(0, wait)))
    }
    cue(0, () => {
      void launch({
        particleCount: 170,
        spread: 360,
        startVelocity: innerHeight / 17,
        ticks: 260,
        scalar: 1.3,
        origin: { x: 0.5, y: 0.45 },
        colors,
      })
    })
    for (const ms of [500, 1150, 2480, 8000, 15000, 24000, 26000, 28000]) cue(ms, cannons)
    // Golden rain between the big moments.
    for (let ms = 3000; ms < 27000; ms += 420)
      cue(ms, () => {
        void launch({
          particleCount: 3,
          angle: 270,
          spread: 100,
          startVelocity: 7,
          ticks: 420,
          gravity: 0.45,
          drift: Math.random() - 0.5,
          shapes: ['star', 'circle'],
          colors: ['#ffd66b', '#fff1bd', '#ffb84d'],
          origin: { x: Math.random(), y: -0.05 },
        })
      })
    return () => {
      timers.forEach(clearTimeout)
      removeEventListener('resize', resize)
      cancelAnimationFrame(frame)
      canvas.remove()
      launch.reset()
      paper.remove()
    }
  }, [at, offset])
  return null
}
