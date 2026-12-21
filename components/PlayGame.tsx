import { useEffect, useState } from 'react'
import { Check, Minus, Pause, Play, Plus, Trophy } from 'lucide-react'
import { clock, elapsed, rank, plan } from '../game'
import { Badge, Heading, type Props } from './Common'
import type { Duel, Room } from '../types'
import { Portrait } from './Photos'

export function Player({ room, id }: { room: Room; id?: string }) {
  const who = room.members.find((m) => m.id === id)
  return who ? (
    <span className="player contender">
      <Portrait member={who} />
      {who.name}
    </span>
  ) : null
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
export default function PlayGame({ s, send, offset }: Props & { offset: number }) {
  const round = s.round!
  const game = s.games.find((g) => g.id === round.game)!
  const timed = game.type === 'time-based'
  const duel = round.duel
  const { pair, player, pending, remaining } = plan(s)
  const waiting = useWaiting(duel?.goAt, offset)
  const individual = round.individual
  const unassigned = s.members.filter((m) => !s.teams.some((t) => t.members.includes(m.id)))

  function award(podium = false) {
    if (!pending || confirm('Ainda há participantes por jogar. Atribuir os pontos agora?'))
      send({ type: 'award', podium })
  }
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
                <Player room={s} id={duel.players?.[id]} />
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
          {timed && !done && duel.started === null && (
            <button
              className="soft"
              onClick={() => {
                if (confirm('Recomeçar do zero e apagar as chegadas deste duelo?'))
                  send({ type: 'restart' })
              }}
            >
              Recomeçar do zero
            </button>
          )}
          <button
            className="primary"
            disabled={waiting || !done}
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
          <div className="actions">
            <button className={pending ? 'soft' : 'primary'} onClick={() => award()}>
              <Trophy />
              Atribuir pontos
            </button>
            {!pending && (
              <button className="soft" onClick={() => award(true)}>
                Atribuir e abrir pódio
              </button>
            )}
          </div>
        </section>
      )}
      <Heading title={standings.length ? 'Novo duelo' : 'Quem joga agora?'} />
      {s.teams.length >= 2 && (
        <section className="panel stack match-plan">
          {!standings.length && s.teams.some((t) => t.members.length > 0) && (
            <div className="line wrap">
              <button
                className="pill"
                aria-pressed={!individual}
                onClick={() => send({ type: 'individual', on: false })}
              >
                Equipa inteira
              </button>
              <button
                className="pill"
                aria-pressed={!!individual}
                onClick={() => send({ type: 'individual', on: true })}
              >
                Um de cada vez
              </button>
            </div>
          )}
          {!!unassigned.length && (
            <button className="text" onClick={() => send({ type: 'view', view: 'teams' })}>
              Sem equipa · {unassigned.map((m) => m.name).join(', ')} — Distribuir jogadores
            </button>
          )}
          <div className="row wrap">
            <b>
              {pending
                ? (individual ? 'Por jogar' : 'Equipas por jogar') + ' · ' + pending
                : unassigned.length
                  ? 'Todas as equipas já jogaram!'
                  : 'Todos já jogaram!'}
            </b>
            {round.picked && (
              <button className="text" onClick={() => send({ type: 'autoPair' })}>
                Voltar ao automático
              </button>
            )}
          </div>
          <small>
            {round.picked ? 'Escolha manual.' : 'Confronto automático.'}{' '}
            {s.teams.length > 2 ? 'Desmarca uma equipa para trocar. ' : ''}{' '}
            {individual
              ? 'Cada jogador tem a sua vez. As equipas mais pequenas repetem por turnos. '
              : ''}
            Conta o melhor resultado de cada equipa.
          </small>
          <label className="line">
            <input
              type="checkbox"
              checked={round.countdown !== false}
              onChange={(e) => send({ type: 'countdown', on: e.target.checked })}
            />
            Contagem 3, 2, 1
          </label>
        </section>
      )}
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
                <span className="team-choice">
                  {t.name}
                  <Player room={s} id={player(t)} />
                  <small>
                    {!remaining(t)
                      ? 'Já jogou'
                      : individual && t.members.length
                        ? remaining(t) + ' por jogar'
                        : 'Por jogar'}
                  </small>
                </span>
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
