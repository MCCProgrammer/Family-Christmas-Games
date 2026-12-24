import { Trophy } from 'lucide-react'
import { clock, games } from '../game'
import { isSolo } from '../program'
import { Badge, Heading, type Props } from './Common'
export default function Scoreboard({ s, send }: Props) {
  const sorted = [...s.teams].sort((a, b) => b.points - a.points)
  return (
    <>
      <Heading title="Classificação">
        <button
          className="primary"
          disabled={!sorted.length}
          onClick={() => send({ type: 'view', view: 'podium' })}
        >
          <Trophy />
          Pódio final
        </button>
      </Heading>
      {!sorted.length && (
        <button className="soft" onClick={() => send({ type: 'view', view: 'setup' })}>
          Adicionar pessoas
        </button>
      )}
      <div className="stack">
        {sorted.map((t) => (
          <div key={t.id} className="row panel position">
            <div className="line">
              <strong>{sorted.findIndex((x) => x.points === t.points) + 1}º</strong>
              <Badge team={t} />
              {t.name}
            </div>
            <b>{t.points} pts</b>
          </div>
        ))}
      </div>
      <Heading title="Histórico" />
      {s.history.length === 0 ? (
        <p>Os resultados aparecem aqui ao guardares cada partida.</p>
      ) : (
        <div className="panel stack">
          {[...s.history].reverse().map((h, i) => (
            <div className="row" key={i}>
              <div>
                <b>{s.teams.find((t) => t.id === h.teamId)?.name}</b>
                {(!isSolo(s) || h.who.length > 1) &&
                  ' (' +
                    h.who.map((id) => s.members.find((m) => m.id === id)?.name ?? '?').join(' e ') +
                    ')'}{' '}
                · {games.find((g) => g.id === h.gameId)?.name}
              </div>
              <span>
                {h.timeSpent !== undefined ? clock(h.timeSpent * 1000) : h.numericScore} ·{' '}
                <b>+{h.points} pts</b>
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
