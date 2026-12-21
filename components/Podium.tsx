import { useEffect, useState } from 'react'
import { Trophy } from 'lucide-react'
import confetti from 'canvas-confetti'
import { Badge, type Props } from './Common'

export default function Podium({
  s,
  send,
  display = false,
  sound = true,
}: Props & { display?: boolean; sound?: boolean }) {
  const sorted = [...s.teams].sort((a, b) => b.points - a.points)
  const podium = sorted.filter((t) => sorted.findIndex((x) => x.points === t.points) < 3)
  const [place, setPlace] = useState(4)
  useEffect(() => {
    let audio: AudioContext | undefined
    try {
      if (sound) audio = new AudioContext()
    } catch {}
    const timers = [3, 2, 1].map((p, i) =>
      window.setTimeout(
        () => {
          setPlace(p)
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
            confetti({
              particleCount: p === 1 ? 200 : 45,
              spread: 110,
              origin: { y: 0.65 },
              zIndex: 100,
            })
          if (!audio || audio.state !== 'running') return
          const ctx = audio
          ;(p === 1 ? [523, 659, 784, 1047] : [392 + 100 * i]).forEach((freq, j) => {
            const tone = ctx.createOscillator(),
              gain = ctx.createGain(),
              start = ctx.currentTime + j * 0.14
            tone.frequency.value = freq
            gain.gain.setValueAtTime(0.12, start)
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.8)
            tone.connect(gain).connect(ctx.destination)
            tone.start(start)
            tone.stop(start + 0.8)
          })
        },
        800 + i * 1400,
      ),
    )
    return () => {
      timers.forEach(clearTimeout)
      audio?.close()
      confetti.reset()
    }
  }, [])
  return (
    <section className={display ? 'podium stack tv-final' : 'podium stack'}>
      <Trophy size={60} />
      <h1>{place === 1 ? 'Parabéns!' : 'Quem venceu?'}</h1>
      <div className="actions">
        {podium.map((t) => {
          const pos = sorted.findIndex((x) => x.points === t.points) + 1
          return (
            <div
              key={t.id}
              className="stack"
              style={{ visibility: pos >= place ? 'visible' : 'hidden' }}
            >
              <Badge team={t} />
              <h2>
                {pos}º · {t.name}
              </h2>
              <h3>{t.points} pts</h3>
            </div>
          )
        })}
      </div>
      {!display && (
        <button className="soft" onClick={() => send({ type: 'view', view: 'scoreboard' })}>
          Voltar à classificação
        </button>
      )}
    </section>
  )
}
