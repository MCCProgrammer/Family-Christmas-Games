import { useEffect, useState } from 'react'
import { Trophy, Crown, Snowflake, Star, RotateCcw, Tv } from 'lucide-react'
import type { Room, Team } from '../types'
import { beats, blackout, closeUp, podiumSteps, showdown } from '../ceremony'
import { Badge, type Props } from './Common'
import { Portrait } from './Photos'
import Fireworks from './Fireworks'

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

function Picture({ team, s, alt = '' }: { team: Team; s: Room; alt?: string }) {
  const people = s.members.filter((m) => team.members.includes(m.id))
  const photo = team.photo ?? team.solo?.photo
  if (photo) return <img className="winning-photo" src={photo} alt={alt} />
  if (!people.length) return <Trophy className="cup" strokeWidth={1.4} />
  return (
    <div className={'faces' + (people.length === 1 ? ' one' : '')}>
      {people.slice(0, 8).map((m) => (
        <Portrait key={m.id} member={m} />
      ))}
    </div>
  )
}
const points = (t: Team) => t.points + (t.points === 1 ? ' ponto' : ' pontos')

// Flips through everyone who could still take this step.
function Roulette({ teams }: { teams: Team[] }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setIndex((i) => i + 1), 340)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="mystery rolling" aria-hidden="true">
      <Badge team={teams[index % teams.length]} />
    </div>
  )
}

function Showdown({ s, teams, elapsed }: { s: Room; teams: Team[]; elapsed: () => number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60)
    return () => clearInterval(id)
  }, [])
  const now = elapsed()
  const beat = beats.filter((at) => at <= now).length - 1
  const climax = now > showdown - 2600
  const dark = now > showdown - blackout
  return (
    <div
      className={
        'showdown' +
        (climax ? ' climax' : '') +
        (dark ? ' dark' : '') +
        (teams.length > 3 ? ' crowded' : '')
      }
    >
      {teams.map((t, i) => (
        <article key={t.id} className={!climax && beat % teams.length === i ? 'lit' : ''}>
          <Picture team={t} s={s} />
          <h2>{t.name}</h2>
        </article>
      ))}
    </div>
  )
}

function CloseUp({ s, teams }: { s: Room; teams: Team[] }) {
  return (
    <div className={'close-up' + (teams.length > 1 ? ' shared' : '')}>
      <i className="rays" />
      {teams.map((t) => (
        <article key={t.id}>
          <div className="award-photo">
            <Crown className="crown" fill="#ffd46c" />
            <Picture team={t} s={s} />
          </div>
          <h2 aria-label={t.name}>
            {t.name.split(' ').map((word, i, words) => (
              <span key={i} className="word" aria-hidden="true">
                {[...word].map((letter, j) => (
                  <span
                    key={j}
                    style={{
                      animationDelay: 0.5 + (words.slice(0, i).join('').length + j) * 0.07 + 's',
                    }}
                  >
                    {letter}
                  </span>
                ))}
              </span>
            ))}
          </h2>
          <b>{points(t)}</b>
        </article>
      ))}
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
  const elapsed = () => Date.now() + offset - start
  const win = steps.at(-1)?.at ?? 0
  const shown = steps.filter((step) => elapsed() >= step.at)
  const next = steps.find((step) => !shown.includes(step))
  const place = shown.at(-1)?.rank
  const won = place === 1
  const final = !won && elapsed() >= win - showdown
  const climax = final && elapsed() >= win - 2600
  const closing = won && elapsed() < win + closeUp
  // Keep the order people know. Sorting the finalists by points would reveal the winner.
  const finalists = s.teams.filter((t) => steps.some((step) => step.rank < 3 && step.teams.includes(t)))
  const hidden = s.teams.filter((t) => !shown.some((step) => step.teams.includes(t)))
  const rest = steps.find((step) => step.rank === 4)
  const title = won
    ? 'Parabéns!'
    : climax
      ? 'E quem vence é…'
      : final
        ? 'A grande final'
        : place === 4
          ? 'Quase no pódio!'
          : place
            ? place + '.º lugar'
            : 'Quem venceu?'
  useEffect(() => {
    const cues = [...steps.map((step) => step.at), win - showdown, win - 2600, win + closeUp]
    const timers = cues
      .filter((at) => at > elapsed())
      .map((at) => setTimeout(() => refresh((v) => v + 1), at - elapsed() + 15))
    return () => timers.forEach(clearTimeout)
  }, [start, offset, win])
  const controls = (
    <div className="actions ceremony-controls">
      {!won ? (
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
            <strong>{step.rank === 4 ? '4.º…' : step.rank + '.º'}</strong>
            <b>{shown.includes(step) ? step.teams.map((t) => t.name).join(' · ') : 'Por revelar'}</b>
          </div>
        ))}
        {controls}
      </section>
    )
  return (
    <>
      <section
        className={
          'ceremony' +
          (display ? ' tv-final' : '') +
          (won ? ' victory' : ' suspense') +
          (rest ? ' with-rest' : '')
        }
      >
        <Stage />
        {won && <Fireworks at={start + win} offset={offset} />}
        <div className="marquee">
          <div>
            <Snowflake /> Natal em Família <Snowflake />
          </div>
          <h1 key={title}>{title}</h1>
        </div>
        {final ? (
          <Showdown s={s} teams={finalists} elapsed={() => elapsed() - win + showdown} />
        ) : (
          <div
            className={'stairs places-' + steps.filter((step) => step.rank < 4).length}
            aria-hidden={closing}
          >
            {steps
              .filter((step) => step.rank < 4)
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
                                <Picture team={t} s={s} alt={(t.solo ? '' : 'Equipa ') + t.name} />
                              </div>
                              <h2>{t.name}</h2>
                              <b>{points(t)}</b>
                              {first && !t.solo && people.length > 0 && (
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
                    ) : step === next && step.rank === 3 ? (
                      <Roulette teams={hidden} />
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
        )}
        {rest && !final && shown.includes(rest) && (
          <div className="others">
            {rest.teams.map((t, i) => (
              <span key={t.id} style={{ animationDelay: (rest.teams.length - i - 1) * 0.18 + 's' }}>
                {s.teams.filter((o) => o.points > t.points).length + 1}.º {t.name} · {t.points}
              </span>
            ))}
          </div>
        )}
        <div className="stage-base" />
        {closing && <CloseUp s={s} teams={steps.at(-1)!.teams} />}
        {won && <div className="flash" />}
      </section>
      {!display && controls}
    </>
  )
}
