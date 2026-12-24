import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Trophy,
  Undo2,
} from 'lucide-react'
import { clock, elapsed, finished, gameOf } from '../game'
import { contenders, current, isSolo, label, roster } from '../program'
import { Badge, Heading, type Props } from './Common'
import type { Duel, Room } from '../types'
import { Portrait } from './Photos'

export function Players({ room, ids = [] }: { room: Room; ids?: string[] }) {
  return ids.map((id) => {
    const who = room.members.find((m) => m.id === id)
    return (
      who && (
        <span className="player contender" key={id}>
          <Portrait member={who} />
          {who.name}
        </span>
      )
    )
  })
}

export function Countdown({ at, offset }: { at?: number; offset: number }) {
  const [, update] = useState(0)
  const now = Date.now()
  useEffect(() => {
    if (!at || Date.now() + offset > at + 750) return
    const id = setInterval(() => {
      update((n) => n + 1)
      if (Date.now() + offset > at + 750) clearInterval(id)
    }, 40)
    return () => clearInterval(id)
  }, [at, offset])
  if (!at || now + offset > at + 750) return null
  const n = Math.min(3, Math.ceil((at - now - offset) / 1000))
  return (
    <div className={'countdown' + (n <= 0 ? ' started' : '')} role="status">
      <strong key={n}>{n > 0 ? n : 'Já!'}</strong>
    </div>
  )
}

function useWaiting(at: number | undefined, offset: number) {
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!at) return
    const id = setTimeout(() => refresh((v) => v + 1), Math.max(0, at - Date.now() - offset) + 10)
    return () => clearTimeout(id)
  }, [at, offset])
  return !!at && Date.now() + offset < at
}

export function Timer({ duel, offset }: { duel: Duel; offset: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (duel.started === null) return
    const timer = setInterval(() => tick((x) => x + 1), 32)
    return () => clearInterval(timer)
  }, [duel.started])
  return <strong className="clock">{clock(elapsed(duel, Date.now() + offset))}</strong>
}
// Who won the last match, so a mistake can be seen and undone straight away.
export function lastResult(s: Room) {
  const last = s.program?.done.at(-1)
  if (!last) return
  const won = s.history.filter((h) => h.timestamp === last.at)
  const sides = last.sides.map((who) => ({
    name: label(s, { ...last, sides: [who] }),
    points: won.find((h) => h.who.join() === who.join())?.points ?? 0,
  }))
  return { game: gameOf(last)!.name, sides: sides.sort((a, b) => b.points - a.points) }
}
function LastResult({ s, send }: Props) {
  const last = lastResult(s)
  return (
    last && (
      <section className="panel row wrap" role="status">
        <span>
          <small>{last.game}</small>
          <br />
          {last.sides.map((side, i) => (
            <b key={i}>
              {i > 0 && ' · '}
              {side.name} +{side.points}
            </b>
          ))}
        </span>
        <button
          className="text"
          onClick={() => {
            if (confirm('Anular o último resultado e repetir a partida?')) send({ type: 'undo' })
          }}
        >
          <Undo2 />
          Anular
        </button>
      </section>
    )
  )
}
export default function PlayGame({ s, send, offset }: Props & { offset: number }) {
  const { duel } = s
  const { queue, done, games } = s.program!
  const match = current(s)
  const waiting = useWaiting(duel?.goAt, offset)
  if (!match)
    return roster(s).size ? (
      <>
        <Heading title="Programa completo!" />
        <LastResult s={s} send={send} />
        <p>
          {isSolo(s)
            ? 'Já todos jogaram. Podem ver quem ganhou ou fazer mais uma volta.'
            : 'Já todos jogaram. Podem ver que equipa ganhou ou fazer mais uma volta.'}
        </p>
        <div className="actions">
          <button className="primary" onClick={() => send({ type: 'view', view: 'podium' })}>
            <Trophy />
            Abrir pódio final
          </button>
          <button className="soft" onClick={() => send({ type: 'begin', games })}>
            <RotateCcw />
            Mais uma volta
          </button>
        </div>
      </>
    ) : (
      <>
        <Heading title="Faltam jogadores" />
        <p>Adiciona pessoas ou distribui-as por pelo menos duas equipas para continuar.</p>
        <button
          className="primary"
          onClick={() => send({ type: 'view', view: isSolo(s) ? 'setup' : 'teams' })}
        >
          {isSolo(s) ? 'Adicionar pessoas' : 'Ver equipas'}
        </button>
      </>
    )
  const game = gameOf(match)!
  const timed = game.type === 'time-based'
  const sides = contenders(s, match)
  const columns = 'grid two' + (sides.length > 2 ? ' three' : '')
  if (duel) {
    const over = finished(match, duel)
    return (
      <div className="duel stack">
        <h2>{game.name}</h2>
        {timed ? <Timer duel={duel} offset={offset} /> : <h3>{game.scoreMetric}</h3>}
        <div className={columns}>
          {sides.map(({ id, team, players }) => (
            <div className="panel stack" key={id}>
              <Badge team={team} />
              <h2>{team.name}</h2>
              <Players room={s} ids={players} />
              {timed ? (
                id in duel.values ? (
                  <strong className="result">{clock(duel.values[id])}</strong>
                ) : (
                  <button
                    className="primary big"
                    disabled={waiting || duel.started === null}
                    onClick={() => send({ type: 'done', id })}
                  >
                    <Check />
                    Terminou!
                  </button>
                )
              ) : (
                <div className="line counter" inert={waiting}>
                  <button
                    aria-label={'Menos um para ' + team.name}
                    className="soft"
                    onClick={() => send({ type: 'step', id, delta: -1 })}
                  >
                    <Minus />
                  </button>
                  <input
                    aria-label={team.name}
                    type="number"
                    inputMode="numeric"
                    value={duel.values[id]}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => send({ type: 'score', id, value: Number(e.target.value) })}
                  />
                  <button
                    aria-label={'Mais um para ' + team.name}
                    className="primary"
                    onClick={() => send({ type: 'step', id, delta: 1 })}
                  >
                    <Plus />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="actions">
          <button
            className="text"
            onClick={() => {
              if (confirm('Cancelar esta partida?')) send({ type: 'cancel' })
            }}
          >
            Cancelar
          </button>
          {timed && !over && (
            <button className="soft" disabled={waiting} onClick={() => send({ type: 'pause' })}>
              {duel.started === null ? (
                <>
                  <Play />
                  Retomar
                </>
              ) : (
                <>
                  <Pause />
                  Pausa
                </>
              )}
            </button>
          )}
          {timed && !over && duel.started === null && (
            <button
              className="soft"
              onClick={() => {
                if (confirm('Recomeçar do zero e apagar as chegadas desta partida?'))
                  send({ type: 'restart' })
              }}
            >
              Recomeçar do zero
            </button>
          )}
          <button
            className="primary"
            disabled={waiting || !over}
            onClick={() => {
              send({ type: 'save' })
            }}
          >
            Guardar resultados
          </button>
        </div>
      </div>
    )
  }
  const [, next] = queue
  return (
    <>
      <LastResult s={s} send={send} />
      <Heading title={game.name}>
        <b>
          Partida {done.length + 1} de {done.length + queue.length}
        </b>
      </Heading>
      <p className="rules">
        {game.description} {timed ? 'Ganha o menor tempo.' : 'Ganha a maior pontuação.'}
      </p>
      <div className={columns}>
        {sides.map(({ id, team, players }) => (
          <div className="panel choose line" key={id}>
            <Badge team={team} />
            <span className="team-choice">
              {team.name}
              <Players room={s} ids={players} />
            </span>
          </div>
        ))}
      </div>
      <button className="primary next" onClick={() => send({ type: 'start' })}>
        <Play />
        {timed ? 'Iniciar cronómetro' : 'Marcar pontos'}
      </button>
      <section className="panel stack match-plan">
        {next && (
          <div className="row wrap">
            <span>
              <small>Depois</small>
              <br />
              <b>{gameOf(next)?.name}</b> · {label(s, next)}
            </span>
            <button className="text" onClick={() => send({ type: 'view', view: 'games' })}>
              Ver programa <ArrowRight />
            </button>
          </div>
        )}
        <div className="row wrap">
          <label className="line">
            <input
              type="checkbox"
              checked={s.countdown !== false}
              onChange={(e) => send({ type: 'countdown', on: e.target.checked })}
            />
            Contagem 3, 2, 1
          </label>
          {next && (
            <button className="soft" onClick={() => send({ type: 'later' })}>
              <SkipForward />
              Deixar para depois
            </button>
          )}
        </div>
      </section>
    </>
  )
}
