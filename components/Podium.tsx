import { Portrait } from './Photos'
import { useEffect, useState } from 'react'
import { Trophy, Crown, Snowflake, Star, RotateCcw, Tv } from 'lucide-react'
import confetti from 'canvas-confetti'
import { type Props } from './Common'
import { podiumSteps, revealTime } from '../game'

// Gold and red rockets rise from the baseline. Sparks slow down and fall under gravity.
function Fireworks() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = document.createElement('canvas')
    canvas.className = 'fireworks'
    document.body.appendChild(canvas)
    const ctx = canvas.getContext('2d')!
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight)
    const start = performance.now()
    const rockets = Array.from({ length: 10 }, (_, i) => ({
      x: w * (i % 2 ? 0.76 + Math.random() * 0.11 : 0.13 + Math.random() * 0.11),
      y: h * (0.19 + Math.random() * 0.36),
      delay: Math.floor(i / 2) * 1050 + (i % 2) * 170,
      color: ['#ffda80', '#ff8383', '#91ffda', '#fffce5'][i % 4],
      sparks: Array.from({ length: 65 }, () => ({
        angle: Math.random() * Math.PI * 2,
        speed: (0.09 + Math.random() * 0.25) * h,
      })),
    }))
    let frame = 0
    function draw(now: number) {
      ctx.clearRect(0, 0, w, h)
      for (const r of rockets) {
        const t = (now - start - r.delay) / 1000
        if (t < 0 || t > 2) continue
        ctx.strokeStyle = r.color
        ctx.lineCap = 'round'
        ctx.shadowBlur = 5
        ctx.shadowColor = r.color
        ctx.lineWidth = Math.max(2, w / 630)
        ctx.beginPath()
        if (t < 0.5) {
          ctx.globalAlpha = 1
          const y = r.y + (h - r.y) * (1 - t * 2) ** 2
          ctx.moveTo(r.x, y)
          ctx.lineTo(r.x, y + h * 0.06)
        } else {
          const age = t - 0.5
          ctx.globalAlpha = Math.max(0, 1 - age / 1.5)
          for (const spark of r.sparks) {
            for (const dt of [0, 0.125]) {
              const a = Math.max(0, age - dt)
              const distance = spark.speed * (1 - Math.exp(-1.6 * a)) * 0.625
              const x = r.x + Math.cos(spark.angle) * distance
              const y = r.y + Math.sin(spark.angle) * distance + h * 0.065 * a * a
              if (dt) ctx.lineTo(x, y)
              else ctx.moveTo(x, y)
            }
          }
        }
        ctx.stroke()
      }
      if (now - start < 6500) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    const paper = document.createElement('canvas')
    paper.className = 'fireworks confetti'
    document.body.appendChild(paper)
    // Render on the page so confetti works under the room's local-only CSP.
    const launch = confetti.create(paper, { resize: true, useWorker: false })
    const burst = setTimeout(() => {
      for (const x of [0.1, 0.9])
        launch({
          particleCount: 95,
          angle: x < 0.5 ? 64 : 116,
          spread: 78,
          startVelocity: 49,
          ticks: 260,
          gravity: 0.82,
          origin: { x, y: 0.85 },
          zIndex: 100,
        })
    }, 280)
    return () => {
      clearTimeout(burst)
      cancelAnimationFrame(frame)
      canvas.remove()
      launch.reset()
      paper.remove()
    }
  }, [])
  return null
}

function Stage() {
  return (
    <div aria-hidden className="scenery">
      <i className="beam left" />
      <i className="beam right" />
      {Array.from({ length: 54 }, (_, i) => (
        <i
          key={i}
          className="flake"
          style={{
            left: ((i * 37.31) % 100) + '%',
            top: ((i * i * 11.37) % 94) + '%',
            animationDelay: -(i % 9) * 0.39 + 's',
          }}
        />
      ))}
      <svg viewBox="0 0 1600 260" preserveAspectRatio="none">
        <defs>
          <g id="fir">
            <path fill="#092f37" d="M0 0l-28 55h13l-30 47h19l-34 51H60l-34-51h19L15 55h13Z" />
            <path
              fill="#aacdc3"
              d="M0 0l-22 44 14-8 9 5 19-4ZM-16 56l-16 26 24-10 15 6 22-4-10-13-15 6ZM-27 105l-20 27 23-8 12 4 25-11Z"
            />
          </g>
        </defs>
        <path d="M0 56Q260 198 641 161T1600 35V260H0Z" fill="#125053" />
        {Array.from({ length: 22 }, (_, i) => (
          <use
            key={i}
            href="#fir"
            transform={
              'translate(' +
              (i * 77 - 8) +
              ' ' +
              (60 + 100 * Math.sin((Math.PI * i) / 21) + (i % 3) * 13) +
              ') scale(' +
              (1.15 - (i % 4) * 0.16) +
              ')'
            }
          />
        ))}
        <path d="M0 171 Q310 258 756 209 T1600 174V260H0Z" fill="#082d33" />
      </svg>
    </div>
  )
}

export default function Podium({
  s,
  send,
  display = false,
  remote = false,
  offset,
}: Props & { display?: boolean; remote?: boolean; offset: number }) {
  const steps = podiumSteps(s.teams)
  const start = s.podiumAt ?? 0
  const [, refresh] = useState(0)
  const shown = steps.filter((_, i) => Date.now() + offset >= start + revealTime(i))
  const place = shown.at(-1)?.rank
  const title = place === 1 ? 'Parabéns!' : place ? place + '.º lugar' : 'Quem venceu?'
  useEffect(() => {
    const timers = steps.map((_, i) =>
      setTimeout(
        () => refresh((v) => v + 1),
        Math.max(0, start + revealTime(i) - offset - Date.now()) + 15,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [start, offset, steps.length])
  const controls = (
    <div className="actions ceremony-controls">
      {place !== 1 ? (
        <button className="primary" onClick={() => send({ type: 'advancePodium' })}>
          Revelar próximo
        </button>
      ) : (
        <button className="primary" onClick={() => send({ type: 'view', view: 'podium' })}>
          <RotateCcw />
          Repetir pódio
        </button>
      )}
      <button className="soft" onClick={() => send({ type: 'view', view: 'scoreboard' })}>
        Voltar à classificação
      </button>
    </div>
  )
  if (remote)
    return (
      <section className="panel stack ceremony-remote">
        <b className="line">
          <Tv /> Pódio na TV
        </b>
        <h2>{title}</h2>
        {steps.map((step) => (
          <div className="row" key={step.rank}>
            <strong>{step.rank}.º</strong>
            <b>{shown.includes(step) ? step.teams.map((t) => t.name).join(' · ') : 'Por revelar'}</b>
          </div>
        ))}
        {controls}
      </section>
    )
  return (
    <>
      <section className={'ceremony' + (display ? ' tv-final' : '') + (place === 1 ? ' victory' : '')}>
        <Stage />
        {place === 1 && <Fireworks />}
        <div className="marquee">
          <div>
            <Snowflake /> Natal em Família <Snowflake />
          </div>
          <h1>{title}</h1>
        </div>
        <div className={'stairs places-' + steps.length}>
          {steps
            .slice()
            .sort((a, b) => [2, 1, 3].indexOf(a.rank) - [2, 1, 3].indexOf(b.rank))
            .map((step) => {
              const visible = shown.includes(step)
              const first = step.rank === 1
              return (
                <div
                  key={step.rank}
                  className={'stair place-' + step.rank + (visible ? ' revealed' : '')}
                >
                  {visible ? (
                    <div
                      className={
                        'medals' +
                        (step.teams.length > 1 ? ' shared' : '') +
                        (step.teams.length > 3 ? ' many' : '')
                      }
                    >
                      {step.teams.map((t) => {
                        const people = s.members.filter((m) => t.members.includes(m.id))
                        return (
                          <article className={first ? 'champion' : 'runner'} key={t.id}>
                            <div className="award-photo">
                              {first && <Crown className="crown" fill="#ffd46c" />}
                              {t.photo ? (
                                <img className="winning-photo" src={t.photo} alt={'Equipa ' + t.name} />
                              ) : people.length ? (
                                <div className="faces">
                                  {people.slice(0, 8).map((m) => (
                                    <Portrait key={m.id} member={m} />
                                  ))}
                                </div>
                              ) : (
                                <Trophy className="cup" strokeWidth={1.4} />
                              )}
                            </div>
                            <h2>{t.name}</h2>
                            <b>
                              {t.points} {t.points === 1 ? 'ponto' : 'pontos'}
                            </b>
                            {first && people.length > 0 && (
                              <div className="names">
                                {people.map((m) => (
                                  <span key={m.id}>
                                    {m.photo && t.photo && <Portrait member={m} />}
                                    {m.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </article>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="mystery">?</div>
                  )}
                  <div className="plinth">
                    <span>
                      <Star fill="currentColor" />
                      {step.rank}
                      <Star fill="currentColor" />
                    </span>
                  </div>
                </div>
              )
            })}
        </div>
        <div className="stage-base" />
      </section>
      {!display && controls}
    </>
  )
}
