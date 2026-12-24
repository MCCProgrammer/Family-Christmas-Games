import { useEffect, useState } from 'react'
import { Check, Minus, Pause, Play, Plus, Shuffle, Trophy } from 'lucide-react'
import { clock, elapsed, finished, isSolo, rank, plan } from '../game'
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
function Count({ s, send }: Props) {
  return (
    <label className="line">
      <input
        type="checkbox"
        checked={s.round!.countdown !== false}
        onChange={(e) => send({ type: 'countdown', on: e.target.checked })}
      />
      Contagem 3, 2, 1
    </label>
  )
}
export default function PlayGame({ s, send, offset }: Props & { offset: number }) {
  const round = s.round!
  const game = s.games.find((g) => g.id === round.game)!
  const timed = game.type === 'time-based'
  const duel = round.duel
  const { pair, players, pending, remaining, seats } = plan(s)
  const solo = isSolo(s)
  const waiting = useWaiting(duel?.goAt, offset)
  const individual = !solo && !!round.size
  const drawn = !!round.drawnAt
  const populated = !solo && s.teams.some((t) => t.members.length > 0)
  // Two whole teams always face each other, so there is nothing to draw.
  const canDraw = s.teams.length > 2 || (individual && populated)
  const unassigned = s.members.filter((m) => !s.teams.some((t) => t.members.includes(m.id)))

  function award(podium = false) {
    // Playing alone, people pick their games. Nobody has to join every one.
    if (solo || !pending || confirm('Ainda há participantes por jogar. Atribuir os pontos agora?'))
      send({ type: 'award', podium })
  }
  const standings = rank(round.best, timed)
  if (duel) {
    const done = finished(duel)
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
                <Players room={s} ids={duel.players?.[id]} />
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
            <button className={pending && !solo ? 'soft' : 'primary'} onClick={() => award()}>
              <Trophy />
              Atribuir pontos
            </button>
            {(solo || !pending) && (
              <button className="soft" onClick={() => award(true)}>
                Atribuir e abrir pódio
              </button>
            )}
          </div>
        </section>
      )}
      <Heading
        title={solo ? 'Quem entra neste jogo?' : standings.length ? 'Novo duelo' : 'Quem joga agora?'}
      />
      {solo && s.teams.length >= 2 && (
        <section className="panel stack match-plan">
          <small>
            Toca nas pessoas para as pôr ou tirar do jogo. Entram todas ao mesmo tempo e só elas ganham
            pontos.
          </small>
          <div className="row wrap">
            <b>
              {pair.length} {pair.length === 1 ? 'pessoa' : 'pessoas'} no jogo
            </b>
            {(round.picked || drawn) && (
              <button className="text" onClick={() => send({ type: 'autoPair' })}>
                Voltar ao automático
              </button>
            )}
          </div>
          {s.teams.length > 2 && (
            <>
              <div className="line wrap">
                {[2, 3, 4, 0]
                  .filter((n) => n < s.teams.length)
                  .map((n) => (
                    <button
                      key={n}
                      className="pill"
                      aria-label={n ? n + ' pessoas' : 'Todos'}
                      aria-pressed={!round.picked || drawn ? seats === (n || s.teams.length) : false}
                      onClick={() => send({ type: 'seats', seats: n })}
                    >
                      {n || 'Todos'}
                    </button>
                  ))}
              </div>
              <button className="soft" onClick={() => send({ type: 'draw' })}>
                <Shuffle />
                {drawn ? 'Sortear de novo' : 'Sortear quem joga'}
              </button>
              <small>O sorteio dá prioridade a quem jogou menos esta noite.</small>
            </>
          )}
          <Count s={s} send={send} />
        </section>
      )}
      {!solo && s.teams.length >= 2 && (
        <section className="panel stack match-plan">
          {!standings.length && populated && (
            <div className="line wrap">
              {([undefined, 1, 2] as const).map((size) => (
                <button
                  key={size ?? 0}
                  className="pill"
                  aria-pressed={round.size === size}
                  onClick={() => send({ type: 'size', size })}
                >
                  {size ? ['Um', 'Dois'][size - 1] + ' de cada vez' : 'Equipa inteira'}
                </button>
              ))}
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
            {(round.picked || drawn) && (
              <button className="text" onClick={() => send({ type: 'autoPair' })}>
                Voltar ao automático
              </button>
            )}
          </div>
          <small>
            {drawn ? 'Sorteio feito.' : round.picked ? 'Escolha manual.' : 'Confronto automático.'}{' '}
            {s.teams.length > 2 ? 'Desmarca uma equipa para trocar. ' : ''}{' '}
            {individual
              ? 'Cada jogador tem a sua vez. As equipas mais pequenas repetem por turnos. '
              : ''}
            Conta o melhor resultado de cada equipa.
          </small>
          {canDraw ? (
            <button className="soft" onClick={() => send({ type: 'draw' })}>
              <Shuffle />
              {drawn ? 'Sortear de novo' : 'Sortear quem joga'}
            </button>
          ) : (
            populated &&
            !standings.length && (
              <small>Para sortear quem joga, escolhe «Um de cada vez» ou «Dois de cada vez».</small>
            )
          )}
          {canDraw && <small>O sorteio dá prioridade a quem jogou menos esta noite.</small>}
          <Count s={s} send={send} />
        </section>
      )}
      {s.teams.length < 2 ? (
        <button
          className="primary"
          onClick={() => send({ type: 'view', view: solo ? 'setup' : 'teams' })}
        >
          {solo ? 'Adicionar pessoas' : 'Criar equipas'}
        </button>
      ) : (
        <>
          <div className={'grid two' + (solo ? ' people' : '')}>
            {s.teams.map((t) => (
              <button
                key={t.id}
                className="panel choose"
                aria-pressed={pair.includes(t.id)}
                disabled={s.teams.length === 2 || (!solo && !pair.includes(t.id) && pair.length === 2)}
                onClick={() => send({ type: 'pick', id: t.id })}
              >
                <Badge team={t} />
                <span className="team-choice">
                  {t.name}
                  <Players room={s} ids={players(t)} />
                  <small>
                    {solo
                      ? !remaining(t) && 'Já jogou'
                      : !remaining(t)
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
            disabled={solo ? pair.length < 2 : pair.length !== 2}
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
