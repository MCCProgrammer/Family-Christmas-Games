import { Portrait } from './Photos'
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
  const score = (points: number) => points + (points === 1 ? ' pt' : ' pts')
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
  const winners = podium.filter((t) => t.points === sorted[0].points)
  const runners = podium.filter((t) => t.points !== sorted[0].points)
  return (
    <section className={display ? 'podium stack tv-final' : 'podium stack'}>
      <div className="line">
        <Trophy size={48} />
        <h1>{place === 1 ? 'Parabéns!' : 'Quem venceu?'}</h1>
      </div>
      {place === 1 && (
        <div className={'champions' + (winners.length > 2 ? ' many' : '')}>
          {winners.map((t) => {
            const players = s.members.filter((m) => t.members.includes(m.id))
            return (
              <article className="champion stack" key={t.id}>
                {t.photo ? (
                  <img className="winning-photo" src={t.photo} alt={'Equipa ' + t.name} />
                ) : (
                  !players.some((m) => m.photo) && <Badge team={t} />
                )}
                <h2>
                  {t.name} <span>· {score(t.points)}</span>
                </h2>
                {!!players.length && (
                  <div className={'roster' + (!t.photo ? ' featured' : '')}>
                    {players.map((m) => (
                      <span className="player" key={m.id}>
                        <Portrait member={m} />
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
      <div className="runners">
        {runners.map((t) => {
          const pos = sorted.findIndex((x) => x.points === t.points) + 1
          return (
            pos >= place && (
              <div key={t.id} className="line">
                <Badge team={t} />
                <b>
                  {pos}º · {t.name} · {score(t.points)}
                </b>
              </div>
            )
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
