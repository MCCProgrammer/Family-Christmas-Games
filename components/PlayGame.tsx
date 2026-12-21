import { useEffect, useState } from 'react'
import { Check, Minus, Pause, Play, Plus, Trophy } from 'lucide-react'
import { clock, elapsed, rank } from '../game'
import { Badge, Heading, type Props } from './Common'
import type { Duel } from '../types'

export function Timer({ duel, offset }: { duel: Duel; offset: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (duel.started === null) return
    const timer = setInterval(() => tick((x) => x + 1), 32)
    return () => clearInterval(timer)
  }, [duel.started])
  return <strong className="clock">{clock(elapsed(duel, Date.now() + offset))}</strong>
}
export default function PlayGame({ s, send, offset }: Props & { offset: number }) {
  const round = s.round!
  const game = s.games.find((g) => g.id === round.game)!
  const timed = game.type === 'time-based'
  const duel = round.duel
  const picked = round.picked ?? []
  const pair = s.teams.length === 2 ? s.teams.map((t) => t.id) : picked
  const standings = rank(round.best, timed)
  if (duel) {
    const done = Object.keys(duel.values).length === 2
    return (
      <div className="duel stack">
        <h2>{game.name}</h2>
        {timed ? <Timer duel={duel} offset={offset} /> : <h3>{game.scoreMetric || 'Pontos'}</h3>}
        <div className="grid two">
          {duel.teams.map((id) => {
            const team = s.teams.find((t) => t.id === id)!
            return (
              <div className="panel stack" key={id}>
                <Badge team={team} />
                <h2>{team.name}</h2>
                {timed ? (
                  id in duel.values ? (
                    <strong className="result">{clock(duel.values[id])}</strong>
                  ) : (
                    <button
                      className="primary big"
                      disabled={duel.started === null}
                      onClick={() => send({ type: 'done', id })}
                    >
                      <Check />
                      Terminou!
                    </button>
                  )
                ) : (
                  <div className="line counter">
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
            )
          })}
        </div>
        <div className="actions">
          <button
            className="text"
            onClick={() => {
              if (confirm('Cancelar este duelo?')) send({ type: 'cancel' })
            }}
          >
            Cancelar
          </button>
          {timed && !done && (
            <button className="soft" onClick={() => send({ type: 'pause' })}>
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
          <button
            className="primary"
            disabled={!done}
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
  return (
    <>
      <Heading title={game.name}>
        <button
          className="text"
          onClick={() => {
            if (!standings.length || confirm('Descartar resultados por atribuir?'))
              send({ type: 'discard' })
          }}
        >
          Sair do jogo
        </button>
      </Heading>
      <p className="rules">
        {game.description} {timed ? 'Ganha o menor tempo.' : 'Ganha a maior pontuação.'}
      </p>
      {!!standings.length && (
        <section className="panel stack">
          <h3>Melhores resultados</h3>
          {standings.map((r) => (
            <div key={r.teamId} className="row">
              <b>
                {r.place}.º {s.teams.find((t) => t.id === r.teamId)?.name}
              </b>
              <span>
                {timed ? clock(round.best[r.teamId]) : round.best[r.teamId]} · <b>+{r.points} pts</b>
              </span>
            </div>
          ))}
          <button className="primary" onClick={() => send({ type: 'award' })}>
            <Trophy />
            Atribuir pontos
          </button>
        </section>
      )}
      <Heading title={standings.length ? 'Novo duelo' : 'Escolhe duas equipas'} />
      {s.teams.length < 2 ? (
        <button className="primary" onClick={() => send({ type: 'view', view: 'teams' })}>
          Criar equipas
        </button>
      ) : (
        <>
          <div className="grid two">
            {s.teams.map((t) => (
              <button
                key={t.id}
                className="panel choose"
                aria-pressed={pair.includes(t.id)}
                disabled={s.teams.length === 2 || (!pair.includes(t.id) && pair.length === 2)}
                onClick={() => send({ type: 'pick', id: t.id })}
              >
                <Badge team={t} />
                {t.name}
                {pair.includes(t.id) && <Check />}
              </button>
            ))}
          </div>
          <button
            className="primary next"
            disabled={pair.length !== 2}
            onClick={() => send({ type: 'start', teams: pair })}
          >
            <Play />
            {timed ? 'Iniciar cronómetro' : 'Marcar pontos'}
          </button>
        </>
      )}
    </>
  )
}
