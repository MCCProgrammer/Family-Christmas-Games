import { useMemo, useState } from 'react'
import { Play, RotateCcw, Users } from 'lucide-react'
import { gameOf, games } from '../game'
import { label, roster, schedule, turns } from '../program'
import { GameCard, Heading, type Props } from './Common'

// Always leads to the next useful step.
export function PlayButton({ s, send }: Props) {
  const ready = roster(s).size > 0
  const view = ready ? (s.program ? 'play' : 'games') : 'setup'
  return (
    <button className="primary" onClick={() => send({ type: 'view', view })}>
      {ready ? <Play fill="currentColor" /> : <Users />}
      {!ready ? 'Adicionar pessoas' : s.program ? 'Continuar a jogar' : 'Começar a jogar'}
    </button>
  )
}

export function range(counts: Map<string, number>) {
  const [min, max] = [Math.min(...counts.values()), Math.max(...counts.values())]
  return min === max ? min + (min === 1 ? ' vez' : ' vezes') : `entre ${min} e ${max} vezes`
}

export default function GameManager({ s, send }: Props) {
  const [off, setOff] = useState<string[]>([])
  const [editing, setEditing] = useState(false)
  const team = roster(s)
  const chosen = games.map((g) => g.id).filter((id) => !off.includes(id))
  const people = [...team].join()
  // The real draw happens on the server. This one only gives the numbers.
  const sample = useMemo(() => schedule(s, chosen), [people, off])
  const missing = chosen.filter((id) => !sample.some((m) => m.game === id))
  const { program } = s
  if (program && !editing) {
    const { queue, done } = program
    return (
      <>
        <Heading title="Programa">
          {!s.duel && (
            <button className="text" onClick={() => setEditing(true)}>
              <RotateCcw />
              Refazer programa
            </button>
          )}
        </Heading>
        <PlayButton s={s} send={send} />
        <Heading title={'Por jogar · ' + queue.length} />
        {!s.duel && queue.length > 1 && <p>Toca numa partida para a jogar já.</p>}
        <ol className="stack program">
          {queue.map((m) => (
            <li key={m.id}>
              <button
                className="row panel"
                disabled={!!s.duel}
                onClick={() => send({ type: 'now', id: m.id })}
              >
                <b>{gameOf(m)?.name}</b>
                <span>{label(s, m)}</span>
              </button>
            </li>
          ))}
        </ol>
        {done.length > 0 && <Heading title={'Já jogadas · ' + done.length} />}
        <div className="stack">
          {[...done].reverse().map((m) => (
            <div className="row" key={m.id}>
              <b>{gameOf(m)?.name}</b>
              <span>{label(s, m)}</span>
            </div>
          ))}
        </div>
      </>
    )
  }
  return (
    <>
      <Heading title="Jogos da noite">
        {program && (
          <button className="text" onClick={() => setEditing(false)}>
            Voltar ao programa
          </button>
        )}
      </Heading>
      <p>Toca num jogo para o tirar ou pôr no programa.</p>
      <div className="grid">
        {games.map((g) => (
          <GameCard
            key={g.id}
            g={g}
            on={!off.includes(g.id)}
            play={() => setOff(off.includes(g.id) ? off.filter((id) => id !== g.id) : [...off, g.id])}
          />
        ))}
      </div>
      <section className="panel stack begin">
        {!team.size ? (
          <>
            <b>São precisas pelo menos duas pessoas, em equipas diferentes se houver equipas.</b>
            <PlayButton s={s} send={send} />
          </>
        ) : !sample.length ? (
          <b>
            {chosen.length
              ? 'São precisas quatro pessoas para o embrulho.'
              : 'Escolhe pelo menos um jogo.'}
          </b>
        ) : (
          <>
            <h3>
              {team.size} pessoas · {sample.length} {sample.length === 1 ? 'partida' : 'partidas'}
            </h3>
            <p>
              Cada pessoa joga {range(turns(s, sample))}. Os jogos vão rodando e os adversários mudam.
            </p>
            {new Set(turns(s, sample).values()).size > 1 && (
              <small>As equipas têm tamanhos diferentes, por isso algumas pessoas jogam mais.</small>
            )}
            {missing.includes('gift') && (
              <small>
                O embrulho a dois fica de fora: faltam pessoas para formar dois pares mistos.
              </small>
            )}
            <button
              className="primary"
              onClick={() => {
                if (
                  program?.queue.length &&
                  !confirm(
                    'Sortear um programa novo? As partidas por jogar são trocadas. Os pontos ficam.',
                  )
                )
                  return
                send({ type: 'begin', games: chosen })
              }}
            >
              <Play />
              Sortear e começar
            </button>
          </>
        )}
      </section>
    </>
  )
}
